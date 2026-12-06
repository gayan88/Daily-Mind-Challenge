// Waypoint puzzle-core soak test (ticket T-105, session WP-04). No emulators or browser needed.
//   1. Solver vs brute force on 500 random 3x3–5x5 boards (walls that may cut the route included).
//   2. Validator: broken boards are caught with readable errors.
//   3. Generator soak: 1000 boards per difficulty (and Expedition board 4): validatePuzzle() finds
//      no errors, all different, seed-stable (first 20), timing, pin / search-effort spread,
//      warnings counted.
//   4. Route Tips on every board: from an empty line, from a correct line, from a line that has
//      left the route; tips always follow the route, stop at the next pin (or `size` cells), and
//      repeated tips finish the board.
//   5. 10 Expeditions build and validate.
//   node tools/waypoint-soak-test.mjs [boardsPerDifficulty=1000]
// Exits non-zero on any failure.
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/games/waypoint');
const load = (f) => import(pathToFileURL(join(dir, f)).href);
const { generatePuzzle, buildExpedition, randomPath, validatePuzzle, puzzleWarnings, gradePuzzle, DIFFICULTIES, EXPEDITION_BOARDS, pinBand } = await load('waypoint-generator.js');
const { countSolutions, checkLine, buildGrid } = await load('waypoint-solver.js');
const { routeTip } = await load('waypoint-hints.js');
const { mulberry32 } = await load('../../utils/helpers.js');

const PER = Number(process.argv[2] || 1000);
const DESKTOP_MS = 250; // per board; a mid-range phone is about 4x slower, target 1 s
const TIP_MS = 50;
let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const spread = (values) => {
    const s = [...values].sort((a, b) => a - b);
    return `${s[0]}–${s[s.length - 1]} (median ${pct(s, 0.5)}, 99% under ${pct(s, 0.99)})`;
};
const histogram = (values) => {
    const counts = {};
    values.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
    return Object.keys(counts).map(Number).sort((a, b) => a - b).map((k) => `${k}:${counts[k]}`).join(' ');
};

// ---------- 1. Solver vs brute force ----------
{
    const rng = mulberry32(2026);
    const randInt = (k) => Math.floor(rng() * k);
    const brute = (board) => {
        const { n, adj, pinCell } = buildGrid(board);
        const used = new Uint8Array(n);
        const line = [pinCell[1]];
        used[line[0]] = 1;
        let count = 0;
        const go = () => {
            if (line.length === n) { if (checkLine(board, line).complete) count++; return; }
            for (const j of adj[line[line.length - 1]]) {
                if (used[j]) continue;
                used[j] = 1; line.push(j); go(); line.pop(); used[j] = 0;
            }
        };
        go();
        return count;
    };
    let agree = 0;
    const kinds = [0, 0, 0];
    for (let t = 0; t < 500; t++) {
        const size = 3 + (t % 3);
        const n = size * size;
        const path = randomPath(size, rng);
        const positions = new Set([0, n - 1]);
        const extra = randInt(size + 1);
        while (positions.size < Math.min(n, extra + 2)) positions.add(1 + randInt(n - 2));
        const checkpoints = [...positions].sort((a, b) => a - b).map((pos, k) => ({ x: path[pos] % size, y: Math.floor(path[pos] / size), n: k + 1 }));
        const walls = [];
        const keys = new Set();
        for (let w = randInt(5); w > 0; w--) {
            const x = randInt(size), y = randInt(size), side = rng() < 0.5 ? 'right' : 'down';
            if ((side === 'right' && x === size - 1) || (side === 'down' && y === size - 1) || keys.has(`${x},${y},${side}`)) continue;
            keys.add(`${x},${y},${side}`);
            walls.push({ x, y, side });
        }
        const board = { size, checkpoints, walls };
        const expected = brute(board);
        const got = countSolutions(board, { limit: Infinity });
        if (!got.exhausted && got.count === expected) agree++;
        else console.log(`  board ${t}: solver ${got.count}, brute force ${expected} -- ${JSON.stringify(board)}`);
        kinds[Math.min(expected, 2)]++;
    }
    check(agree === 500, `solver agrees with brute force on ${agree}/500 random 3x3–5x5 boards (${kinds[0]} with no solution, ${kinds[1]} unique, ${kinds[2]} with several)`);
}

// ---------- 2. Validator catches broken boards ----------
{
    const good = generatePuzzle({ difficulty: 'daily', seed: 'validator' });
    const errorsOf = (change) => validatePuzzle(change(structuredClone(good)));
    check(validatePuzzle(good).length === 0, 'a generated board passes the validator');
    const cases = [
        ['unknown difficulty', (p) => { p.difficulty = 'expert'; return p; }, /Unknown difficulty/],
        ['size out of range', (p) => { p.size = 12; return p; }, /Size must be/],
        ['pin numbers with a gap', (p) => { p.checkpoints[1].n = 99; return p; }, /numbered 1 to/],
        ['two pins on one cell', (p) => { p.checkpoints[1].x = p.checkpoints[0].x; p.checkpoints[1].y = p.checkpoints[0].y; return p; }, /share row/],
        ['wall off the board', (p) => { p.walls = [{ x: p.size - 1, y: 0, side: 'right' }]; return p; }, /inside the board/],
        ['wall listed twice', (p) => { const free = wallOffRoute(p); p.walls = [free, { ...free }]; return p; }, /listed twice/],
        ['wall across the route', (p) => { const a = p.solution[3], b = p.solution[4]; p.walls = [a + 1 === b || b + 1 === a ? { x: Math.min(a, b) % p.size, y: Math.floor(a / p.size), side: 'right' } : { x: a % p.size, y: Math.floor(Math.min(a, b) / p.size), side: 'down' }]; return p; }, /breaks the rules at step 5: A wall blocks that way/],
        ['solution too short', (p) => { p.solution = p.solution.slice(1); return p; }, /must list all 49 cells/],
        ['solution out of order', (p) => { [p.solution[5], p.solution[20]] = [p.solution[20], p.solution[5]]; return p; }, /breaks the rules at step/],
        ['grade from another board', (p) => { p.grade = { ...p.grade, checkpoints: p.grade.checkpoints + 1 }; return p; }, /grade doesn't match/],
        ['too few pins (several solutions)', (p) => { const keep = [p.checkpoints[0], p.checkpoints[p.checkpoints.length - 1]]; keep[1] = { ...keep[1], n: 2 }; p.checkpoints = keep; p.grade = null; return p; }, /more than one solution|too open to check/],
    ];
    function wallOffRoute(p) {
        const used = new Set();
        for (let i = 1; i < p.solution.length; i++) used.add(`${Math.min(p.solution[i - 1], p.solution[i])}-${Math.max(p.solution[i - 1], p.solution[i])}`);
        for (let c = 0; c < p.size * p.size; c++) if (c % p.size < p.size - 1 && !used.has(`${c}-${c + 1}`)) return { x: c % p.size, y: Math.floor(c / p.size), side: 'right' };
        return null;
    }
    for (const [name, change, expected] of cases) {
        const errors = errorsOf(change);
        check(errors.some((e) => expected.test(e)), `validator: ${name} -> "${errors[0] ?? 'no error'}"`);
    }
    check(validatePuzzle(null).length > 0, 'validator: a missing board returns errors, not a crash');
    check(gradePuzzle(good).checkpoints === good.checkpoints.length && gradePuzzle({ ...good, checkpoints: good.checkpoints.slice(0, 1) }) === null, 'gradePuzzle grades a good board and returns null for a broken one');
}

// ---------- 3 + 4. Generator soak, with Route Tips on every board ----------
function tipChecks(p, rng, problems, tipTimes, kinds, tipsToFinish) {
    const board = { size: p.size, checkpoints: p.checkpoints, walls: p.walls };
    const route = p.solution;
    const n = route.length;
    const { pin } = buildGrid(board);
    const isRoutePrefix = (line) => line.every((c, i) => c === route[i]);
    const tip = (line) => {
        const t0 = performance.now();
        const r = routeTip(board, line, { solution: route });
        tipTimes.push(performance.now() - t0);
        if (!r.done) kinds[r.kind] = (kinds[r.kind] || 0) + 1;
        return r;
    };
    const checkTip = (r, line, expectKeep, label) => {
        if (r.done) { problems.push(`${label}: tip said done`); return; }
        if (r.keep !== expectKeep) problems.push(`${label}: kept ${r.keep}, expected ${expectKeep}`);
        if (r.cut !== (expectKeep < line.length)) problems.push(`${label}: cut flag wrong`);
        if (r.cut && !r.cutSentence) problems.push(`${label}: cut without a sentence`);
        if (!isRoutePrefix(r.line) || r.line.length !== r.keep + r.stretch.length) problems.push(`${label}: tip line is off the route`);
        if (!r.stretch.length || r.stretch.length > p.size) problems.push(`${label}: stretch of ${r.stretch.length} cells`);
        const lastCell = r.line[r.line.length - 1];
        if (r.line.length >= 2 && !pin[lastCell] && r.stretch.length < p.size) problems.push(`${label}: stretch stops before the next pin`);
        if (r.line.slice(Math.max(r.keep, 1), -1).some((c) => pin[c])) problems.push(`${label}: stretch runs past a pin`);
        if (!r.sentence || r.sentence.length > 220 || !/^[A-Z0-9].*\.$/.test(r.sentence)) problems.push(`${label}: sentence "${r.sentence}"`);
        if (!Number.isInteger(r.focus) || r.focus < 0 || r.focus >= n) problems.push(`${label}: focus ${r.focus}`);
        if (!checkLine(board, r.line).ok) problems.push(`${label}: tip line breaks the rules`);
    };

    checkTip(tip([]), [], 0, 'empty line');
    const k = 1 + Math.floor(rng() * (n - 2));
    checkTip(tip(route.slice(0, k)), route.slice(0, k), k, `correct line of ${k}`);
    // Leave the route at k and wander 1–3 cells.
    const { adj } = buildGrid(board);
    const wrong = route.slice(0, k);
    const used = new Set(wrong);
    for (let s = 0; s < 1 + Math.floor(rng() * 3); s++) {
        const head = wrong[wrong.length - 1];
        const options = adj[head].filter((v) => !used.has(v) && (wrong.length > k || v !== route[k]));
        if (!options.length) break;
        const v = options[Math.floor(rng() * options.length)];
        wrong.push(v);
        used.add(v);
    }
    if (wrong.length > k) checkTip(tip(wrong), wrong, k, `line off the route after ${k}`);
    // Tips alone finish the board.
    let line = [];
    let count = 0;
    for (; count <= n; count++) {
        const r = tip(line);
        if (r.done) break;
        line = r.line;
    }
    if (line.length !== n || !checkLine(board, line).complete) problems.push('repeated tips did not finish the board');
    tipsToFinish.push(count);
    if (!tip(route).done) problems.push('a finished line did not get "done"');
}

const runs = [
    ...Object.entries(DIFFICULTIES).map(([difficulty, spec]) => ({ difficulty, size: spec.size, name: `${difficulty} ${spec.size}x${spec.size}` })),
    { ...EXPEDITION_BOARDS[3], name: 'expedition board 4 (8x8, a few walls)' },
];
const tipTimes = [];
const kinds = {};
const tipsToFinish = [];
const rng = mulberry32(99);
for (const { difficulty, size, walls, name } of runs) {
    const times = [];
    const pins = [];
    const nodes = [];
    const fingerprints = new Set();
    const problems = [];
    let warned = 0;
    const warningSamples = new Set();
    const t0All = performance.now();
    for (let i = 0; i < PER; i++) {
        const seed = `soak-${i}`;
        const t0 = performance.now();
        let p;
        try {
            p = generatePuzzle({ difficulty, size, walls, seed });
        } catch (e) {
            problems.push(`seed ${seed}: threw "${e.message}"`);
            continue;
        }
        times.push(performance.now() - t0);
        pins.push(p.checkpoints.length);
        nodes.push(p.grade.nodes);
        fingerprints.add(JSON.stringify([p.checkpoints, p.walls]));
        const errors = validatePuzzle(p);
        if (errors.length) problems.push(`seed ${seed}: ${errors.join(' ')}`);
        const warnings = puzzleWarnings(p);
        if (warnings.length) { warned++; warnings.forEach((w) => warningSamples.add(w.replace(/^\d+/, 'N'))); }
        if (i < 20 && JSON.stringify(generatePuzzle({ difficulty, size, walls, seed })) !== JSON.stringify(p)) problems.push(`seed ${seed}: same seed gave a different board`);
        tipChecks(p, rng, problems, tipTimes, kinds, tipsToFinish);
    }
    const secs = ((performance.now() - t0All) / 1000).toFixed(0);
    problems.slice(0, 5).forEach((m) => console.log(`  ${m}`));
    check(problems.length === 0, `${name}: ${PER} boards valid + unique (validator), seed-stable, Route Tips correct${problems.length ? ` (${problems.length} problems)` : ''} [${secs} s]`);
    check(fingerprints.size === PER, `${name}: all ${fingerprints.size}/${PER} boards different`);
    check(Math.max(...times) < DESKTOP_MS, `${name}: ${spread(times.map((t) => Math.round(t)))} ms per board`);
    console.log(`     pins ${histogram(pins)}  (band ${pinBand(difficulty, size).join('–')})`);
    console.log(`     search effort ${spread(nodes)}`);
    console.log(`     ${warned} board(s) with warnings${warningSamples.size ? `: ${[...warningSamples].slice(0, 3).join(' | ')}` : ''}`);
}
const sortedTips = [...tipTimes].sort((a, b) => a - b);
check(sortedTips[sortedTips.length - 1] < TIP_MS, `${tipTimes.length} Route Tips, each under ${TIP_MS} ms (worst ${sortedTips[sortedTips.length - 1].toFixed(1)} ms, median ${pct(sortedTips, 0.5).toFixed(2)} ms)`);
const kindTotal = Object.values(kinds).reduce((a, b) => a + b, 0);
console.log(`     reasons: ${Object.entries(kinds).map(([k, v]) => `${k} ${(100 * v / kindTotal).toFixed(0)}%`).join(', ')}`);
console.log(`     tips to finish a board from empty: ${spread(tipsToFinish)}`);

// ---------- 5. Expeditions ----------
{
    const problems = [];
    for (let i = 0; i < 10; i++) {
        try {
            buildExpedition({ seed: `soak-exp-${i}` }).forEach((b, k) => {
                const errors = validatePuzzle(b);
                if (errors.length) problems.push(`expedition ${i} board ${k + 1}: ${errors.join(' ')}`);
                if (b.size !== EXPEDITION_BOARDS[k].size) problems.push(`expedition ${i} board ${k + 1}: size ${b.size}`);
            });
        } catch (e) {
            problems.push(`expedition ${i}: ${e.message}`);
        }
    }
    problems.slice(0, 5).forEach((m) => console.log(`  ${m}`));
    check(problems.length === 0, '10 Expeditions build and pass the validator (5 boards each, 5x5 rising to 8x8)');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
