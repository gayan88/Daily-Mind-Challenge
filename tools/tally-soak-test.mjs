// Tally soak test (tickets T-103 – T-105, session TA-04). No emulators or browser needed.
//   1. Solver vs brute force on 500 random small boards (fewest joins).
//   2. The validator catches broken boards (each case with its sentence).
//   3. N boards per difficulty: validator clean, no warnings, seed-stable, timing, grade spread.
//   4. Nudges on every board: from the start, and from a random part-played board (1–3 random
//      joins): the join is legal on the board it names, it keeps the target reachable in one join
//      fewer, a "back" Nudge only happens when the current board really is stuck (or the budget ran
//      out), and following Nudges alone solves every board in its shortest number of joins.
//   5. 10 Number Runs.
//   node tools/tally-soak-test.mjs [per=1000]
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/games/tally');
const G = await import(pathToFileURL(join(dir, 'tally-generator.js')).href);
const S = await import(pathToFileURL(join(dir, 'tally-solver.js')).href);
const H = await import(pathToFileURL(join(dir, 'tally-hints.js')).href);
const { mulberry32 } = await import(pathToFileURL(join(dir, '../../utils/helpers.js')).href);

const PER = Number(process.argv[2] || 1000);
const rand = mulberry32(20261222);
let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};
const stats = (a) => {
    const s = [...a].sort((x, y) => x - y);
    return `${s[0]}–${s[s.length - 1]} (median ${s[s.length >> 1]})`;
};
const t0All = Date.now();

// ---------- 1. Solver vs brute force ----------
{
    let agree = 0;
    for (let n = 0; n < 500; n++) {
        const size = n % 4 === 0 ? 2 : 3;
        const tiles = Array.from({ length: size * size }, () => 1 + Math.floor(rand() * 9));
        let target = 2 + Math.floor(rand() * 250);
        while (tiles.includes(target)) target++;
        const b = { size, tiles, target };
        if (S.solve(b, { maxDepth: 3 }).moves === S.bruteForceMoves(b, 3)) agree++;
    }
    check(agree === 500, `solver = brute force on ${agree}/500 random boards`);
}

// ---------- 2. Validator ----------
{
    const good = G.generatePuzzle({ difficulty: 'daily', seed: 'validator' });
    check(G.validatePuzzle(good).length === 0, 'a generated board passes the validator');
    const cases = [
        ['unknown difficulty', { ...good, difficulty: 'extreme' }, /Unknown difficulty/],
        ['wrong size for the level', { ...good, difficulty: 'hard' }, /4×4/],
        ['tile count', { ...good, tiles: good.tiles.slice(1) }, /needs 9 tiles/],
        ['tile out of range', { ...good, tiles: good.tiles.map((v, i) => (i ? v : 0)) }, /Tile 1/],
        ['target is a tile', { ...good, target: good.tiles[0] }, /already one of the tiles/],
        ['no solution', { ...good, solution: [] }, /list of joins/],
        ['illegal join', { ...good, solution: [{ from: 0, to: 8, op: '+' }, ...good.solution.slice(1)] }, /neighbour|Join 1/],
        ['wrong value', { ...good, solution: good.solution.map((j, i) => (i ? j : { ...j, value: j.value + 1 })) }, /makes/],
        ['solution falls short', { ...good, solution: good.solution.slice(0, -1), grade: { ...good.grade, moves: good.grade.moves - 1 } }, /doesn’t make the target/],
        ['grade moves wrong', { ...good, grade: { ...good.grade, moves: 9 } }, /grade says 9 joins/],
        ['grade ways wrong', { ...good, grade: { ...good.grade, ways: good.grade.ways + 1 } }, /ways but there are/],
    ];
    // A longer solution than needed: pad the start with a join that doesn't touch the plan, if any.
    for (const [name, p, re] of cases) {
        const errs = G.validatePuzzle(p);
        check(errs.some((e) => re.test(e)), `validator: ${name} → "${errs[0] || '(no error)'}"`);
    }
    const hardBoard = G.generatePuzzle({ difficulty: 'hard', seed: 'warn' });
    check(G.puzzleWarnings({ ...hardBoard, grade: { ...hardBoard.grade, ways: 30 } }).some((w) => /ways/.test(w)), 'warnings: too many ways for Hard');
}

// ---------- 3 + 4. Boards and Nudges ----------
const NUDGE_MS_LIMIT = 400;
for (const difficulty of Object.keys(G.DIFFICULTIES)) {
    const ms = []; const nudgeMs = []; const moves = []; const ways = [];
    const problems = [];
    const kinds = {};
    for (let i = 0; i < PER; i++) {
        const t0 = performance.now();
        const p = G.generatePuzzle({ difficulty, seed: `soak-${i}` });
        ms.push(Math.round(performance.now() - t0));
        moves.push(p.grade.moves); ways.push(p.grade.ways);
        const errs = G.validatePuzzle(p);
        if (errs.length) problems.push(`${i}: ${errs[0]}`);
        const warns = G.puzzleWarnings(p);
        if (warns.length) problems.push(`${i}: warning ${warns[0]}`);
        if (i % 50 === 0 && JSON.stringify(G.generatePuzzle({ difficulty, seed: `soak-${i}` })) !== JSON.stringify(p)) problems.push(`${i}: not seed-stable`);

        // Follow Nudges alone from the start.
        let joins = [];
        for (let step = 0; step < 8; step++) {
            const n = H.nudge(p, joins);
            if (n.kind === 'done') break;
            if (n.kind !== 'next') { problems.push(`${i}: a Nudge on the Nudges' own path went back`); break; }
            joins = [...joins, { from: n.from, to: n.to, op: n.op }];
        }
        const solvedBy = S.replay(p, joins);
        if (!(solvedBy.ok && solvedBy.solvedAt === joins.length - 1 && joins.length === p.grade.moves)) {
            problems.push(`${i}: Nudges alone took ${joins.length} joins (shortest ${p.grade.moves})`);
        }

        // A random part-played board.
        let tiles = p.tiles.slice();
        const played = [];
        const k = 1 + Math.floor(rand() * 3);
        for (let s = 0; s < k; s++) {
            const legal = S.legalJoins(tiles, p.size).filter((j) => j.value !== p.target);
            if (!legal.length) break;
            const j = legal[Math.floor(rand() * legal.length)];
            played.push({ from: j.from, to: j.to, op: j.op });
            tiles = S.applyJoin(tiles, j);
        }
        const t1 = performance.now();
        const n = H.nudge(p, played);
        nudgeMs.push(Math.round(performance.now() - t1));
        const kind = n.kind === 'back' ? (n.proven ? 'back (stuck)' : 'back (no short way)') : n.kind;
        kinds[kind] = (kinds[kind] || 0) + 1;
        const base = S.replay({ ...p, target: -1 }, played.slice(0, n.keep)).tiles;
        const c = S.checkJoin(base, p.size, n.from, n.to, n.op);
        if (!c.ok || c.value !== n.value) { problems.push(`${i}: Nudge join not legal (${c.error})`); continue; }
        if (!n.sentence || n.sentence.length > 220) problems.push(`${i}: Nudge sentence missing or too long`);
        if (n.value !== p.target) {
            const after = S.applyJoin(base, { from: n.from, to: n.to, value: n.value });
            const rest = S.solve({ size: p.size, tiles: after, target: p.target }, { maxDepth: n.remaining - 1, maxSteps: 5_000_000 });
            if (rest.moves === null || rest.moves > n.remaining - 1) problems.push(`${i}: after the Nudge the target isn't ${n.remaining - 1} joins away`);
        } else if (n.remaining !== 1) problems.push(`${i}: a winning Nudge says ${n.remaining} joins left`);
        if (n.kind === 'back' && n.proven) {
            const stuck = S.solve({ size: p.size, tiles, target: p.target }, { maxDepth: tiles.filter((v) => v !== null).length - 1, maxSteps: 50_000_000 });
            if (stuck.moves !== null) problems.push(`${i}: Nudge said stuck but the board solves in ${stuck.moves}`);
        }
    }
    check(problems.length === 0, `${difficulty}: ${PER} boards valid, no warnings, Nudges correct${problems.length ? ` -- ${problems.length} problems: ${problems.slice(0, 4).join('; ')}` : ''}`);
    check(Math.max(...ms) < 500, `${difficulty}: generate ${stats(ms)} ms`);
    check(Math.max(...nudgeMs) < NUDGE_MS_LIMIT, `${difficulty}: Nudge from a part-played board ${stats(nudgeMs)} ms (< ${NUDGE_MS_LIMIT})`);
    console.log(`     joins ${JSON.stringify(moves.reduce((o, m) => ({ ...o, [m]: (o[m] || 0) + 1 }), {}))}, ways ${stats(ways)}, Nudge kinds ${JSON.stringify(kinds)}`);
}

// ---------- 5. Number Runs ----------
{
    const runs = Array.from({ length: 10 }, (_, i) => G.buildRun({ seed: `soak-run-${i}` }));
    check(runs.every((r) => r.length === 5 && r.every((p) => G.validatePuzzle(p).length === 0)), '10 Number Runs: five valid boards each');
}

console.log(`\n${((Date.now() - t0All) / 1000).toFixed(0)} s`);
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
