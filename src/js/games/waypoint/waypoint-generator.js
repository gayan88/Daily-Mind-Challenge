/**
 * Waypoint board generator (ticket T-101 in docs/waypoint-backlog.md). Pure logic -- no DOM, no
 * Firebase -- runs in the admin page's browser tab when content is generated (as Pounce's does).
 *
 * Pipeline (generatePuzzle):
 *   1. A random route through every cell: start from a snake and apply many random "backbite" moves
 *      (join an end to one of its grid neighbours on the route and reverse the loose part). This
 *      mixes well, so routes don't hug the edges the way a greedy walk's do.
 *   2. Hard: walls on random edges the route doesn't use. They can never break the intended
 *      route, only cut off others, which lets the board keep fewer pins.
 *   3. A pin on every cell (always exactly one solution), then remove pins in random order while
 *      waypoint-solver.js still proves the board unique, until the difficulty's pin target. Pin 1
 *      and the last pin (the route's two ends) always stay.
 *
 * Seeded (`seed` string -> mulberry32), so the same seed always gives the same board.
 */

import { mulberry32, stringToSeed } from '../../utils/helpers.js';
import { countSolutions, boardProblem, checkLine, cellLabel } from './waypoint-solver.js';

/**
 * `pins`: the target pin count is picked in this range; pins are removed until it is reached or no
 * more can go without a second solution (`[2, 2]` = as few as possible). `walls`: how many walls a
 * board gets (Hard only, D2). Measured over 40 boards each (WP-03, 2026-12-06): as few as possible
 * leaves 5–8 pins on 5×5, 6–11 on 6×6, 8–14 on 7×7 and 7–14 on 8×8 with walls -- so Easy keeps
 * extra pins, Medium a few, and Daily / Hard are minimal.
 */
export const DIFFICULTIES = {
    easy: { label: 'Easy', size: 5, pins: [8, 10], walls: [0, 0] },
    medium: { label: 'Medium', size: 6, pins: [8, 10], walls: [0, 0] },
    daily: { label: 'Daily', size: 7, pins: [2, 2], walls: [0, 0] },
    hard: { label: 'Hard', size: 8, pins: [2, 2], walls: [8, 12] },
};

/**
 * Expedition boards, in order: 5x5 up to 8x8 (D2, D6). Board 4 gets a few walls: an 8x8 board with
 * none needs many more pins (up to 22 in WP-03's measurements) and much longer searches.
 */
export const EXPEDITION_BOARDS = [
    { size: 5, difficulty: 'easy' },
    { size: 6, difficulty: 'medium' },
    { size: 7, difficulty: 'daily' },
    { size: 8, difficulty: 'daily', walls: [4, 6] },
    { size: 8, difficulty: 'hard' },
];

/**
 * Search-effort caps, in solver steps (not seconds, so a seed gives the same board on every device).
 * A pin whose removal can't be proven safe within PIN_CHECK_STEPS stays; once a board has used
 * BOARD_STEPS in total, no more pins are tried. This also caps how hard a board is to search, which
 * keeps it fair for players and quick for Route Tips (which reuse the solver). Measured in WP-03:
 * uncapped, 2–3% of 8×8 boards needed over 150,000 steps and up to 1.4 s on a Mac.
 */
export const PIN_CHECK_STEPS = 30_000;
const BOARD_STEPS = 150_000;

function shuffle(items, rng) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

function gridNeighbours(size, i) {
    const x = i % size;
    const y = (i - x) / size;
    const out = [];
    if (y > 0) out.push(i - size);
    if (x < size - 1) out.push(i + 1);
    if (y < size - 1) out.push(i + size);
    if (x > 0) out.push(i - 1);
    return out;
}

/** A random route through every cell of a size x size grid, as cell indices. */
export function randomPath(size, rng, moves = 25 * size * size) {
    const n = size * size;
    const path = [];
    for (let y = 0; y < size; y++) {
        for (let k = 0; k < size; k++) path.push(y * size + (y % 2 ? size - 1 - k : k));
    }
    if (rng() < 0.5) transpose(path, size);
    const pos = new Int32Array(n);
    const reindex = (from) => { for (let i = from; i < n; i++) pos[path[i]] = i; };
    reindex(0);
    const reverse = (from, to) => {
        for (let a = from, b = to; a < b; a++, b--) [path[a], path[b]] = [path[b], path[a]];
        for (let i = from; i <= to; i++) pos[path[i]] = i;
    };
    for (let m = 0; m < moves; m++) {
        if (rng() < 0.5) reverse(0, n - 1); // work on the other end
        const end = path[n - 1];
        const options = gridNeighbours(size, end).filter((v) => v !== path[n - 2]);
        const v = options[Math.floor(rng() * options.length)];
        reverse(pos[v] + 1, n - 1);
    }
    return path;
}

function transpose(path, size) {
    for (let i = 0; i < path.length; i++) {
        const x = path[i] % size;
        const y = (path[i] - x) / size;
        path[i] = x * size + y;
    }
}

/** Walls on `count` random edges the route doesn't use. */
function wallsOffRoute(size, path, count, rng) {
    const used = new Set();
    for (let i = 1; i < path.length; i++) used.add(`${Math.min(path[i - 1], path[i])}-${Math.max(path[i - 1], path[i])}`);
    const free = [];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const a = y * size + x;
            if (x < size - 1 && !used.has(`${a}-${a + 1}`)) free.push({ x, y, side: 'right' });
            if (y < size - 1 && !used.has(`${a}-${a + size}`)) free.push({ x, y, side: 'down' });
        }
    }
    return shuffle(free, rng).slice(0, count);
}

const pinsFor = (size, path, positions) => positions.map((pos, k) => ({
    x: path[pos] % size,
    y: Math.floor(path[pos] / size),
    n: k + 1,
}));

/**
 * Generates a board. Returns `{ difficulty, size, checkpoints, walls, solution, grade }`, where
 * `solution` is the route (cell indices) and `grade` is `{ checkpoints, walls, nodes }` (`nodes` =
 * solver steps to prove the board unique: higher means harder to search). `size` overrides the
 * difficulty's size and `walls` ([min, max]) its wall range (Expedition boards). Throws an Error
 * whose message is safe to show the admin.
 */
export function generatePuzzle({ difficulty = 'daily', size, walls: wallRange, seed = '' } = {}) {
    const spec = DIFFICULTIES[difficulty];
    if (!spec) throw new Error(`Unknown difficulty "${difficulty}".`);
    const boardSize = size ?? spec.size;
    const rng = mulberry32(stringToSeed(`waypoint|${difficulty}|${boardSize}|${seed}`));
    const pick = ([lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));

    const path = randomPath(boardSize, rng);
    const walls = wallsOffRoute(boardSize, path, pick(wallRange ?? spec.walls), rng);
    const target = pick(spec.pins);

    // Every cell a pin to start with; drop the middle ones in random order while still unique.
    let positions = path.map((_, i) => i);
    const order = shuffle(positions.slice(1, -1), rng);
    let spent = 0;
    for (const pos of order) {
        if (positions.length <= target || spent >= BOARD_STEPS) break;
        const candidate = positions.filter((p) => p !== pos);
        const result = countSolutions(
            { size: boardSize, checkpoints: pinsFor(boardSize, path, candidate), walls },
            { limit: 2, maxSteps: PIN_CHECK_STEPS }
        );
        spent += result.steps;
        if (result.count === 1 && !result.exhausted) positions = candidate;
    }

    const board = { size: boardSize, checkpoints: pinsFor(boardSize, path, positions), walls };
    const final = countSolutions(board, { limit: 2, maxSteps: PIN_CHECK_STEPS });
    if (final.count !== 1 || final.exhausted) {
        throw new Error(`Couldn't prove a ${boardSize}×${boardSize} board unique (seed "${seed}") — try another seed.`);
    }
    return {
        difficulty,
        size: boardSize,
        checkpoints: board.checkpoints,
        walls,
        solution: path,
        grade: { checkpoints: positions.length, walls: walls.length, nodes: final.steps },
    };
}

/** The 5 boards of an Expedition. Throws an admin-readable Error naming the board. */
export function buildExpedition({ seed = '' } = {}) {
    return EXPEDITION_BOARDS.map(({ size, difficulty, walls }, i) => {
        try {
            return generatePuzzle({ difficulty, size, walls, seed: `${seed}|expedition|${i}` });
        } catch (e) {
            throw new Error(`Expedition board ${i + 1}: ${e.message}`);
        }
    });
}

// ---------------------------------------------------------------------------------------------
// Grader + validator (ticket T-104): for stored and imported boards, with errors Admin can read.

/**
 * The usual pin count for each difficulty (measured over 1,000 boards each in WP-04's soak test),
 * keyed `difficulty` or, for an Expedition board of another size, `difficulty-size`. A board
 * outside its band is still valid; Admin gets a warning.
 */
export const PIN_BANDS = {
    easy: [8, 12],
    medium: [8, 13],
    daily: [6, 15],
    'daily-8': [7, 17],
    hard: [6, 16],
};

/** The pin band for a board of this difficulty and size. */
export const pinBand = (difficulty, size) => PIN_BANDS[`${difficulty}-${size}`] ?? PIN_BANDS[difficulty];

/** Search effort Admin's checker allows an imported board before giving up (about 1–3 s). */
export const VALIDATE_STEPS = 2_000_000;

/**
 * Grades a board: `{ checkpoints, walls, nodes }`, where `nodes` is the solver steps needed to prove
 * it unique (higher = harder to search). Returns null if the board is broken or not unique.
 */
export function gradePuzzle(board, { maxSteps = VALIDATE_STEPS } = {}) {
    if (boardProblem(board)) return null;
    const result = countSolutions(board, { limit: 2, maxSteps });
    if (result.count !== 1 || result.exhausted) return null;
    return { checkpoints: board.checkpoints.length, walls: (board.walls || []).length, nodes: result.steps };
}

/**
 * Full check of a stored or imported board. Returns a list of readable errors (empty = valid).
 * `checkUnique: false` skips the solver (for quick checks while a form is being filled in).
 */
export function validatePuzzle(puzzle, { checkUnique = true, maxSteps = VALIDATE_STEPS } = {}) {
    const errors = [];
    const { difficulty, size, checkpoints, walls = [], solution, grade } = puzzle ?? {};
    if (!DIFFICULTIES[difficulty]) errors.push(`Unknown difficulty "${difficulty}".`);
    const board = { size, checkpoints, walls };
    const problem = boardProblem(board);
    if (problem) return [...errors, problem];
    const wallKeys = new Set();
    for (const w of walls) {
        const key = `${w.x},${w.y},${w.side}`;
        if (wallKeys.has(key)) errors.push(`The wall on the ${w.side === 'right' ? 'right' : 'bottom'} of ${cellLabel(size, w.y * size + w.x)} is listed twice.`);
        wallKeys.add(key);
    }
    const n = size * size;
    if (!Array.isArray(solution) || solution.length !== n) {
        errors.push(`The solution must list all ${n} cells in order.`);
    } else {
        const check = checkLine(board, solution);
        if (!check.ok) errors.push(`The solution breaks the rules at step ${check.at + 1}: ${check.error}`);
        else if (!check.complete) errors.push('The solution doesn\'t finish the board.');
    }
    if (grade && (grade.checkpoints !== checkpoints.length || grade.walls !== walls.length)) {
        errors.push('The grade doesn\'t match the board (pin or wall count) -- regrade it.');
    }
    if (errors.length || !checkUnique) return errors;

    const result = countSolutions(board, { limit: 2, maxSteps });
    if (result.exhausted) errors.push('The board is too open to check -- add pins or walls.');
    else if (result.count === 0) errors.push('The board has no solution.');
    else if (result.count > 1) errors.push('The board has more than one solution -- add a pin or a wall.');
    return errors;
}

/** Soft warnings for Admin's preview (the board is still valid). */
export function puzzleWarnings(puzzle) {
    const warnings = [];
    const { difficulty, size, checkpoints = [], walls = [], grade } = puzzle ?? {};
    const spec = DIFFICULTIES[difficulty];
    if (!spec) return warnings;
    const band = pinBand(difficulty, size);
    if (checkpoints.length < band[0] || checkpoints.length > band[1]) {
        warnings.push(`${checkpoints.length} pins -- ${spec.label} boards usually have ${band[0]}–${band[1]}.`);
    }
    if (size !== spec.size && !EXPEDITION_BOARDS.some((b) => b.size === size && b.difficulty === difficulty)) {
        warnings.push(`${size}×${size} -- ${spec.label} boards are usually ${spec.size}×${spec.size}.`);
    }
    if (walls.length && spec.walls[1] === 0 && !EXPEDITION_BOARDS.some((b) => b.difficulty === difficulty && b.walls)) {
        warnings.push(`${walls.length} walls -- ${spec.label} boards usually have none.`);
    }
    if (grade?.nodes > PIN_CHECK_STEPS) {
        warnings.push(`Search effort ${grade.nodes.toLocaleString('en-GB')} -- much harder to reason through than generated boards (at most ${PIN_CHECK_STEPS.toLocaleString('en-GB')}).`);
    }
    return warnings;
}
