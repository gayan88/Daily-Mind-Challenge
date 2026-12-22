// Tally generator test (ticket T-101, session TA-03). No emulators or browser needed.
// For each difficulty, N boards: well-formed, the stored solution replays to the target with legal
// joins and is a shortest one, the solver agrees with the grade, the grade sits inside the
// difficulty's band, Medium and harder need × or ÷, the same seed gives the same board, different
// seeds give different boards, and each board takes well under the time limit (the target is < 1 s
// on a mid-range phone; on a desktop the test asks for under 250 ms each, a phone being ~4× slower).
// Also: 10 Number Runs build (3×3, 3×3, 3×3, 4×4, 4×4).
//   node tools/tally-generator-test.mjs [boardsPerDifficulty=100]
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/games/tally');
const G = await import(pathToFileURL(join(dir, 'tally-generator.js')).href);
const S = await import(pathToFileURL(join(dir, 'tally-solver.js')).href);

const PER = Number(process.argv[2] || 100);
const DESKTOP_MS = 250;
let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};
const stats = (a) => {
    const s = [...a].sort((x, y) => x - y);
    return `${s[0]}–${s[s.length - 1]} (median ${s[s.length >> 1]})`;
};

for (const [difficulty, d] of Object.entries(G.DIFFICULTIES)) {
    const ms = []; const moves = []; const ways = []; const targets = [];
    const problems = [];
    const sigs = new Set();
    for (let i = 0; i < PER; i++) {
        const t0 = performance.now();
        const p = G.generatePuzzle({ difficulty, seed: `test-${i}` });
        ms.push(Math.round(performance.now() - t0));
        moves.push(p.grade.moves); ways.push(p.grade.ways); targets.push(p.target);
        sigs.add(`${p.tiles.join(',')}>${p.target}`);
        const bp = S.boardProblem(p);
        if (bp) problems.push(`${i}: ${bp}`);
        if (p.size !== d.size || p.difficulty !== difficulty) problems.push(`${i}: wrong size/difficulty`);
        const r = S.replay(p, p.solution);
        if (!r.ok || r.solvedAt !== p.solution.length - 1) problems.push(`${i}: solution doesn't replay (${r.error || 'no win'})`);
        if (p.solution.length !== p.grade.moves) problems.push(`${i}: solution has ${p.solution.length} joins, grade says ${p.grade.moves}`);
        const again = S.solve(p, { maxDepth: p.grade.moves, countWays: true, waysCap: 50, maxSteps: 50_000_000 });
        if (again.moves !== p.grade.moves || again.ways !== p.grade.ways) problems.push(`${i}: solver says ${again.moves}/${again.ways}, grade ${p.grade.moves}/${p.grade.ways}`);
        if (p.grade.moves < d.moves[0] || p.grade.moves > d.moves[1]) problems.push(`${i}: ${p.grade.moves} joins outside ${d.moves}`);
        if (p.grade.ways > d.maxWays) problems.push(`${i}: ${p.grade.ways} ways > ${d.maxWays}`);
        if (p.target < d.target[0] || p.target > d.target[1]) problems.push(`${i}: target ${p.target} outside ${d.target}`);
        if (d.needsTimes && !G.needsTimesOrDivide(p.tiles, p.target)) problems.push(`${i}: target reachable by + and − alone`);
        if (i < 5) {
            const same = G.generatePuzzle({ difficulty, seed: `test-${i}` });
            if (JSON.stringify(same) !== JSON.stringify(p)) problems.push(`${i}: same seed gave a different board`);
        }
    }
    check(problems.length === 0, `${difficulty}: ${PER} boards valid, solvable, graded inside the band${problems.length ? ` -- ${problems.slice(0, 5).join('; ')}` : ''}`);
    check(sigs.size === PER, `${difficulty}: ${sigs.size}/${PER} different boards`);
    check(Math.max(...ms) < DESKTOP_MS, `${difficulty}: time per board ${stats(ms)} ms (< ${DESKTOP_MS})`);
    console.log(`     joins ${JSON.stringify(moves.reduce((o, m) => ({ ...o, [m]: (o[m] || 0) + 1 }), {}))}, ways ${stats(ways)}, targets ${stats(targets)}`);
}

const runs = [];
for (let i = 0; i < 10; i++) runs.push(G.buildRun({ seed: `run-${i}` }));
check(runs.every((r) => r.length === 5 && r.map((p) => p.size).join() === '3,3,3,4,4'), '10 Number Runs build: 3×3, 3×3, 3×3, 4×4, 4×4');
check(runs.every((r) => r.every((p) => S.replay(p, p.solution).solvedAt === p.solution.length - 1)), 'every Number Run board solves');

console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
