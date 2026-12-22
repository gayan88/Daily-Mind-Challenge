/**
 * Tally board generator (ticket T-101 in docs/tally-backlog.md). Pure logic -- no DOM, no Firebase --
 * runs in the admin page's browser tab when content is generated (as Pounce's and Waypoint's do).
 *
 * Pipeline (generatePuzzle):
 *   1. Tiles: small numbers 1–9 plus a few middle (10–25) and large (25–100) ones, shuffled.
 *   2. A random chain of joins with the Neighbours rule, mostly building on the last answer (so the
 *      target comes from one line of working), skipping ×1 / ÷1 and answers over 999.
 *   3. The chain's last answer is the target. tally-solver.js then finds the **fewest** joins that
 *      make it and how many shortest ways there are; the board is kept only if those fall inside
 *      the difficulty's band (and, on Medium and harder, the target needs × or ÷).
 *
 * Seeded (`seed` string -> mulberry32), and the solver's effort is capped in steps, never seconds,
 * so the same seed gives the same board on every device.
 */

import { mulberry32, stringToSeed } from '../../utils/helpers.js';
import { legalJoins, applyJoin, solve, boardProblem, replay } from './tally-solver.js';

/**
 * `target`: the target range. `chain`: joins in the random chain. `moves`: the fewest joins the
 * solver must need. `maxWays`: the most different shortest solutions allowed (fewer = harder).
 * `needsTimes`: the target can't be made with + and − alone (it's bigger than every tile added up).
 * Measured in TA-03 (2026-12-22): random 4×4 chains of 5 collapse to 2–3 joins almost every time,
 * and proving a 4×4 board needs 4 costs ~1M solver steps (up to 1.4 s a board), so Hard is "at most
 * 8 ways, in exactly 3 joins, among 16 tiles" rather than "more joins" (≤ 70 ms a board on a Mac).
 */
export const DIFFICULTIES = {
    easy: { label: 'Easy', size: 3, target: [20, 100], chain: [2, 3], moves: [2, 3], maxWays: 50 },
    medium: { label: 'Medium', size: 3, target: [101, 500], chain: [3, 4], moves: [3, 4], maxWays: 50, needsTimes: true },
    daily: { label: 'Daily', size: 3, target: [100, 999], chain: [3, 5], moves: [3, 4], maxWays: 24, needsTimes: true },
    hard: { label: 'Hard', size: 4, target: [200, 999], chain: [3, 5], moves: [3, 3], maxWays: 8, needsTimes: true },
};

/** Number Run boards, in order: three 3×3 boards, then two 4×4 (D3, D8). */
export const RUN_BOARDS = ['easy', 'medium', 'daily', 'hard', 'hard'];

/** Solver step budget for one candidate board; a candidate that needs more is skipped. */
export const GEN_STEPS = 1_500_000;
const MAX_TRIES = 400;

const MIDDLE = [10, 12, 15, 20, 25];
const LARGE = [25, 50, 75, 100];

function makeTiles(rand, size) {
    const n = size * size;
    const extra = size === 3 ? 1 : 2;
    const tiles = [];
    for (let i = 0; i < n - 2 * extra; i++) tiles.push(1 + Math.floor(rand() * 9));
    for (let i = 0; i < extra; i++) tiles.push(MIDDLE[Math.floor(rand() * MIDDLE.length)]);
    for (let i = 0; i < extra; i++) tiles.push(LARGE[Math.floor(rand() * LARGE.length)]);
    for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    return tiles;
}

/** Joins worth putting in a puzzle's own working: no ×1 or ÷1 (they change nothing), ≤ 999. */
function usefulJoins(tiles, size) {
    return legalJoins(tiles, size, { cap: 999 }).filter((j) =>
        !((j.op === '×' || j.op === '÷') && (tiles[j.from] === 1 || tiles[j.to] === 1)));
}

const pickFrom = (rand, arr) => arr[Math.floor(rand() * arr.length)];
const intIn = (rand, [lo, hi]) => lo + Math.floor(rand() * (hi - lo + 1));

/** True if `target` can't be made with + and − alone (it's more than all the tiles added up). */
export function needsTimesOrDivide(tiles, target) {
    return target > tiles.reduce((a, b) => a + (b || 0), 0);
}

/**
 * One board. → `{ difficulty, size, tiles, target, solution, grade: { moves, ways, nodes } }`.
 * Throws only if no board fits in MAX_TRIES candidates (never seen in testing).
 */
export function generatePuzzle({ difficulty = 'daily', seed = '' } = {}) {
    const d = DIFFICULTIES[difficulty];
    if (!d) throw new Error(`Unknown difficulty "${difficulty}".`);
    const rand = mulberry32(stringToSeed(`tally|${difficulty}|${seed}`));
    const { size } = d;
    for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
        const tiles = makeTiles(rand, size);
        let cur = tiles.slice();
        let last = -1;
        const chainLength = intIn(rand, d.chain);
        let ok = true;
        for (let s = 0; s < chainLength; s++) {
            const joins = usefulJoins(cur, size);
            if (!joins.length) { ok = false; break; }
            const onChain = joins.filter((j) => j.from === last || j.to === last);
            const j = pickFrom(rand, last >= 0 && onChain.length && rand() < 0.85 ? onChain : joins);
            cur = applyJoin(cur, j);
            last = j.to;
        }
        if (!ok) continue;
        const target = cur[last];
        if (target < d.target[0] || target > d.target[1] || tiles.includes(target)) continue;
        if (d.needsTimes && !needsTimesOrDivide(tiles, target)) continue;

        const res = solve({ size, tiles, target }, { maxDepth: d.moves[1], maxSteps: GEN_STEPS, countWays: true, waysCap: 50 });
        if (res.exhausted || res.moves === null) continue;
        if (res.moves < d.moves[0] || res.moves > d.moves[1] || res.ways > d.maxWays) continue;
        return {
            difficulty,
            size,
            tiles,
            target,
            solution: res.solution.map(({ from, to, op, value }) => ({ from, to, op, value })),
            grade: { moves: res.moves, ways: res.ways, nodes: res.steps },
        };
    }
    throw new Error(`No ${difficulty} board found for seed "${seed}".`);
}

/** Five boards for a Number Run (RUN_BOARDS). */
export function buildRun({ seed = '' } = {}) {
    return RUN_BOARDS.map((difficulty, i) => generatePuzzle({ difficulty, seed: `${seed}|run|${i}` }));
}

/** Work out a board's grade again (Admin import). → `{ moves, ways, nodes }` or null if unsolvable / too costly. */
export function gradePuzzle(board, { maxDepth = 5, maxSteps = 20_000_000 } = {}) {
    if (boardProblem(board)) return null;
    const res = solve(board, { maxDepth, maxSteps, countWays: true, waysCap: 50 });
    if (res.moves === null) return null;
    return { moves: res.moves, ways: res.ways, nodes: res.steps };
}

/** Solver budget when Admin checks a stored board (an imported board may be harder than ours). */
export const VALIDATE_STEPS = 20_000_000;

const isJoin = (j) => j && Number.isInteger(j.from) && Number.isInteger(j.to) && typeof j.op === 'string';

/**
 * Readable errors for a stored or imported board (empty = valid): difficulty, structure, the stored
 * solution replays with legal joins and makes the target on its last join, the grade's numbers, and
 * (unless `checkSolve: false`) the solver agrees that solution is a shortest one.
 */
export function validatePuzzle(puzzle, { checkSolve = true } = {}) {
    const errors = [];
    if (!puzzle || typeof puzzle !== 'object') return ['The board is missing.'];
    const d = DIFFICULTIES[puzzle.difficulty];
    if (!d) errors.push(`Unknown difficulty "${puzzle.difficulty}" (easy, medium, daily or hard).`);
    const problem = boardProblem(puzzle);
    if (problem) return [...errors, problem];
    if (d && puzzle.size !== d.size) errors.push(`${d.label} boards are ${d.size}×${d.size}, this one is ${puzzle.size}×${puzzle.size}.`);
    const sol = puzzle.solution;
    if (!Array.isArray(sol) || !sol.length || !sol.every(isJoin)) {
        errors.push('The solution must be a list of joins { from, to, op, value }.');
        return errors;
    }
    const r = replay(puzzle, sol);
    if (!r.ok) errors.push(`The solution doesn’t work: ${r.error}`);
    else if (r.solvedAt !== sol.length - 1) errors.push(r.solvedAt === -1 ? 'The solution doesn’t make the target.' : `The solution makes the target on join ${r.solvedAt + 1}, before its end.`);
    const g = puzzle.grade;
    if (!g || !Number.isInteger(g.moves) || !Number.isInteger(g.ways)) errors.push('The grade must have whole numbers for moves and ways.');
    else if (g.moves !== sol.length) errors.push(`The grade says ${g.moves} joins but the solution has ${sol.length}.`);
    if (errors.length || !checkSolve) return errors;
    const res = solve(puzzle, { maxDepth: sol.length, maxSteps: VALIDATE_STEPS, countWays: true, waysCap: 50 });
    if (res.exhausted) errors.push('The board is too big to check (the solver ran out of steps).');
    else if (res.moves !== sol.length) errors.push(`The target can be made in ${res.moves} joins, fewer than the solution’s ${sol.length}.`);
    else if (res.ways !== g.ways) errors.push(`The grade says ${g.ways} ways but there are ${res.ways}.`);
    return errors;
}

/** Soft warnings (the board works but is outside its level's band). */
export function puzzleWarnings(puzzle) {
    const d = DIFFICULTIES[puzzle?.difficulty];
    if (!d || !puzzle.grade) return [];
    const w = [];
    const { moves, ways, nodes } = puzzle.grade;
    if (moves < d.moves[0] || moves > d.moves[1]) w.push(`${moves} joins (${d.label} is ${d.moves[0]}–${d.moves[1]}).`);
    if (ways > d.maxWays) w.push(`${ways} ways (${d.label} allows up to ${d.maxWays}).`);
    if (puzzle.target < d.target[0] || puzzle.target > d.target[1]) w.push(`Target ${puzzle.target} (${d.label} is ${d.target[0]}–${d.target[1]}).`);
    if (d.needsTimes && !needsTimesOrDivide(puzzle.tiles, puzzle.target)) w.push('The target can be made with + and − alone.');
    if (nodes > GEN_STEPS) w.push(`Hard to check (${nodes.toLocaleString('en-GB')} solver steps).`);
    return w;
}

export { replay };
