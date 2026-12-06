// Waypoint generator test (ticket T-101, session WP-03). No emulators or browser needed.
// For each difficulty (Easy 5x5, Medium 6x6, Daily 7x7, Hard 8x8 with walls) and the Expedition's
// 8x8 no-wall board, 100 boards: well-formed, the stored route passes the rules, exactly one
// solution, pins and walls inside the difficulty's range, the same seed gives the same board,
// different seeds give different boards, search effort stays under the cap, and each board takes
// well under 1 s.
// Also: 10 Expeditions build. The 1 s target is for a mid-range phone; on a desktop the test asks for
// under 250 ms each, leaving room for a phone being about 4x slower.
//   node tools/waypoint-generator-test.mjs [boardsPerDifficulty=100]
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/js/games/waypoint');
const { generatePuzzle, buildExpedition, randomPath, DIFFICULTIES, EXPEDITION_BOARDS, PIN_CHECK_STEPS } = await import(pathToFileURL(join(dir, 'waypoint-generator.js')).href);
const { boardProblem, checkLine, countSolutions } = await import(pathToFileURL(join(dir, 'waypoint-solver.js')).href);
const { mulberry32 } = await import(pathToFileURL(join(dir, '../../utils/helpers.js')).href);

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

// ---------- Random routes ----------
{
    const rng = mulberry32(7);
    let ok = true;
    let edgeShare = 0;
    for (let t = 0; t < 200; t++) {
        const size = 5 + (t % 4);
        const path = randomPath(size, rng);
        const seen = new Set(path);
        for (let i = 1; i < path.length; i++) {
            const d = Math.abs(path[i] - path[i - 1]);
            const sameRow = Math.floor(path[i] / size) === Math.floor(path[i - 1] / size);
            if (!(d === size || (d === 1 && sameRow))) ok = false;
        }
        if (seen.size !== size * size || path.length !== size * size) ok = false;
        // How much of the route runs along the board's edge (a greedy walk hugs it; a mixed route doesn't).
        const onEdge = path.filter((c) => { const x = c % size, y = (c - x) / size; return x === 0 || y === 0 || x === size - 1 || y === size - 1; });
        edgeShare += onEdge.length / path.length;
    }
    check(ok, '200 random routes (5x5 to 8x8) visit every cell once, moving side by side');
    const avg = edgeShare / 200;
    check(avg < 0.6, `routes are well mixed: on average ${(avg * 100).toFixed(0)}% of a route's cells are edge cells (the share of edge cells on the board itself)`);
}

// ---------- Boards per difficulty ----------
const runs = [
    ...Object.entries(DIFFICULTIES).map(([difficulty, spec]) => ({ difficulty, size: spec.size, spec })),
    { ...EXPEDITION_BOARDS[3], spec: { ...DIFFICULTIES[EXPEDITION_BOARDS[3].difficulty], walls: EXPEDITION_BOARDS[3].walls }, label: 'expedition board 4 (8x8, a few walls)' },
];
for (const { difficulty, size, walls, spec, label } of runs) {
    const name = label || `${difficulty} ${size}x${size}`;
    const times = [];
    const pins = [];
    const nodes = [];
    const fingerprints = new Set();
    const starts = new Set();
    const problems = [];
    for (let i = 0; i < PER; i++) {
        const seed = `test-${i}`;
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
        const board = { size: p.size, checkpoints: p.checkpoints, walls: p.walls };
        const fp = JSON.stringify(board);
        fingerprints.add(fp);
        starts.add(p.solution[0]);
        const problem = boardProblem(board);
        if (problem) problems.push(`seed ${seed}: ${problem}`);
        if (!checkLine(board, p.solution).complete) problems.push(`seed ${seed}: stored route fails the rules`);
        const c = countSolutions(board, { limit: 2 });
        if (c.count !== 1 || c.exhausted) problems.push(`seed ${seed}: ${c.count} solution(s)${c.exhausted ? ', search gave up' : ''}`);
        const [wLo, wHi] = spec.walls;
        if (p.walls.length < wLo || p.walls.length > wHi) problems.push(`seed ${seed}: ${p.walls.length} walls, expected ${wLo}–${wHi}`);
        if (p.checkpoints.length < 2 || p.checkpoints.length > Math.max(spec.pins[1], size * size / 3)) problems.push(`seed ${seed}: ${p.checkpoints.length} pins`);
        if (p.grade.nodes > PIN_CHECK_STEPS) problems.push(`seed ${seed}: search effort ${p.grade.nodes} over the cap`);
        if (p.grade.checkpoints !== p.checkpoints.length || p.grade.walls !== p.walls.length) problems.push(`seed ${seed}: grade doesn't match the board`);
        if (i < 10 && JSON.stringify(generatePuzzle({ difficulty, size, walls, seed })) !== JSON.stringify(p)) problems.push(`seed ${seed}: same seed gave a different board`);
    }
    problems.slice(0, 5).forEach((m) => console.log(`  ${m}`));
    check(problems.length === 0, `${name}: ${PER} boards valid, unique, inside the ranges, seed-stable${problems.length ? ` (${problems.length} problems)` : ''}`);
    check(fingerprints.size === PER, `${name}: all ${PER} boards different (${starts.size} different start cells)`);
    check(Math.max(...times) < DESKTOP_MS, `${name}: ${stats(times.map((t) => Math.round(t)))} ms each; pins ${stats(pins)}; search effort ${stats(nodes)}`);
}

// ---------- Expeditions ----------
{
    const problems = [];
    for (let i = 0; i < 10; i++) {
        try {
            const boards = buildExpedition({ seed: `exp-${i}` });
            if (boards.length !== EXPEDITION_BOARDS.length) problems.push(`expedition ${i}: ${boards.length} boards`);
            boards.forEach((b, k) => {
                if (b.size !== EXPEDITION_BOARDS[k].size) problems.push(`expedition ${i} board ${k + 1}: size ${b.size}`);
                if (k > 0 && b.size < boards[k - 1].size) problems.push(`expedition ${i}: sizes go down`);
            });
        } catch (e) {
            problems.push(`expedition ${i}: ${e.message}`);
        }
    }
    problems.forEach((m) => console.log(`  ${m}`));
    check(problems.length === 0, '10 Expeditions build: 5 boards each, 5x5 rising to 8x8');
}
try {
    generatePuzzle({ difficulty: 'impossible' });
    check(false, 'unknown difficulty throws');
} catch (e) {
    check(e.message === 'Unknown difficulty "impossible".', 'unknown difficulty throws a readable error');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
