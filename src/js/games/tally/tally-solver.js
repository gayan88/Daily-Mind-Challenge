/**
 * Tally solver (ticket T-102 in docs/tally-backlog.md). Pure logic -- no DOM, no Firebase -- used by
 * the generator, the grader, the Nudge engine and the engine itself (so the engine's rules and the
 * solver's can never disagree).
 *
 * A board: `{ size, tiles, target }`. `tiles` is row-major (`y * size + x`), a number per cell or
 * `null` once the cell is empty. A **join** `{ from, to, op, value }` puts `tiles[from] op tiles[to]`
 * on `to` and empties `from`. `to` must be a **neighbour** of `from`: the first tile straight up,
 * down, left or right (empty cells don't block). − and ÷ always take the bigger number first; a join
 * that would make 0, or a ÷ that isn't exact, isn't allowed. The board is solved by the first join
 * whose value is the target.
 */

export const OPS = ['+', '−', '×', '÷'];

/** Above this an answer is never useful for the targets the game uses (≤ 999); searches skip it. */
export const VALUE_CAP = 9999;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The value of `a op b`, or null if the join isn't allowed. */
export function joinValue(a, b, op) {
    if (op === '+') return a + b;
    if (op === '×') return a * b;
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    if (op === '−') return big === small ? null : big - small;
    if (op === '÷') return small > 0 && big % small === 0 ? big / small : null;
    return null;
}

/** Why `a op b` isn't allowed, as a sentence for the player (null if it is). */
export function joinProblem(a, b, op) {
    if (joinValue(a, b, op) !== null) return null;
    if (op === '−') return 'That would make 0.';
    if (op === '÷') return 'That doesn’t divide exactly.';
    return 'That join isn’t allowed.';
}

/** Index of the first tile from `i` in direction `[dx, dy]`, or -1. */
export function neighbourInDirection(tiles, size, i, dx, dy) {
    let x = (i % size) + dx;
    let y = Math.floor(i / size) + dy;
    while (x >= 0 && x < size && y >= 0 && y < size) {
        const j = y * size + x;
        if (tiles[j] !== null && tiles[j] !== undefined) return j;
        x += dx;
        y += dy;
    }
    return -1;
}

/** The tiles `i` can join: the first tile straight each way (up to four). */
export function neighboursOf(tiles, size, i) {
    const out = [];
    for (const [dx, dy] of DIRS) {
        const j = neighbourInDirection(tiles, size, i, dx, dy);
        if (j >= 0) out.push(j);
    }
    return out;
}

export function isNeighbour(tiles, size, from, to) {
    return neighboursOf(tiles, size, from).includes(to);
}

/** Every allowed join on the board, in a fixed order (cells, then directions, then OPS). */
export function legalJoins(tiles, size, { cap = VALUE_CAP } = {}) {
    const out = [];
    for (let from = 0; from < tiles.length; from++) {
        const a = tiles[from];
        if (a === null || a === undefined) continue;
        for (const to of neighboursOf(tiles, size, from)) {
            const b = tiles[to];
            for (const op of OPS) {
                const value = joinValue(a, b, op);
                if (value !== null && value <= cap) out.push({ from, to, op, value });
            }
        }
    }
    return out;
}

/** A new tiles array with the join made. */
export function applyJoin(tiles, join) {
    const next = tiles.slice();
    next[join.to] = join.value;
    next[join.from] = null;
    return next;
}

/**
 * Check a join the player wants to make. → `{ ok, value, error }`; `error` is a sentence for the
 * player.
 */
export function checkJoin(tiles, size, from, to, op) {
    const a = tiles[from];
    const b = tiles[to];
    if (a === null || a === undefined || b === null || b === undefined) return { ok: false, error: 'Pick two tiles.' };
    if (from === to) return { ok: false, error: 'Pick a second tile.' };
    if (!OPS.includes(op)) return { ok: false, error: 'Pick +, −, × or ÷.' };
    if (!isNeighbour(tiles, size, from, to)) {
        return { ok: false, error: 'Only a neighbour can join: the next tile straight up, down, left or right.' };
    }
    const value = joinValue(a, b, op);
    if (value === null) return { ok: false, error: joinProblem(a, b, op) };
    return { ok: true, value };
}

/** Replay joins from the start; → `{ ok, tiles, solvedAt, error }` (`solvedAt` = index of the winning join). */
export function replay(board, joins) {
    let tiles = board.tiles.slice();
    for (let k = 0; k < joins.length; k++) {
        const j = joins[k];
        const res = checkJoin(tiles, board.size, j.from, j.to, j.op);
        if (!res.ok) return { ok: false, tiles, error: `Join ${k + 1}: ${res.error}` };
        if (j.value !== undefined && j.value !== res.value) {
            return { ok: false, tiles, error: `Join ${k + 1} makes ${res.value}, not ${j.value}.` };
        }
        tiles = applyJoin(tiles, { ...j, value: res.value });
        if (res.value === board.target) return { ok: true, tiles, solvedAt: k };
    }
    return { ok: true, tiles, solvedAt: -1 };
}

/** Readable sentence if the board itself is malformed, else null. */
export function boardProblem(board) {
    if (!board || typeof board !== 'object') return 'The board is missing.';
    const { size, tiles, target } = board;
    if (!Number.isInteger(size) || size < 2 || size > 6) return 'The size must be a whole number from 2 to 6.';
    if (!Array.isArray(tiles) || tiles.length !== size * size) return `The board needs ${size * size} tiles.`;
    for (let i = 0; i < tiles.length; i++) {
        const v = tiles[i];
        if (!Number.isInteger(v) || v < 1 || v > 100) return `Tile ${i + 1} must be a whole number from 1 to 100.`;
    }
    if (!Number.isInteger(target) || target < 1 || target > VALUE_CAP) return `The target must be a whole number from 1 to ${VALUE_CAP}.`;
    if (tiles.includes(target)) return 'The target is already one of the tiles.';
    return null;
}

const keyOf = (tiles) => tiles.join(',');

/**
 * After `join` was made on a board that had no winning join, only pairs touching what changed can
 * win now: the new tile with each of its neighbours, and the tiles on either side of the cell that
 * just emptied (they may now be neighbours). → a winning join or null; `onWin` (optional) is called
 * for every winning join instead, for counting.
 */
function winAfter(tiles, size, target, join, onWin) {
    const pairs = [];
    for (const n of neighboursOf(tiles, size, join.to)) pairs.push(n, join.to);
    const f = join.from;
    const across = [
        [neighbourInDirection(tiles, size, f, -1, 0), neighbourInDirection(tiles, size, f, 1, 0)],
        [neighbourInDirection(tiles, size, f, 0, -1), neighbourInDirection(tiles, size, f, 0, 1)],
    ];
    for (const [p, q] of across) {
        if (p >= 0 && q >= 0 && p !== join.to && q !== join.to) pairs.push(p, q);
    }
    for (let k = 0; k < pairs.length; k += 2) {
        const from = pairs[k];
        const to = pairs[k + 1];
        for (const op of OPS) {
            if (joinValue(tiles[from], tiles[to], op) === target) {
                const win = { from, to, op, value: target };
                if (!onWin) return win;
                // Either tile can land the answer: two join sequences.
                onWin(win);
                onWin({ from: to, to: from, op, value: target });
            }
        }
    }
    return null;
}

/**
 * Find the shortest way to make the target (iterative deepening; boards already shown to fail at a
 * depth are remembered; the last join only checks what the join before it changed). Effort is
 * counted in **steps** (boards looked at), never in time, so the same board gives the same answer on
 * every device.
 *
 * → `{ moves, solution, ways, steps, exhausted }`:
 *   `moves`: fewest joins (null if none within `maxDepth`, or the budget ran out);
 *   `solution`: one shortest list of joins; `ways`: how many different shortest join sequences
 *   there are (only if `countWays`, capped at `waysCap`); `exhausted`: the step budget ran out, so
 *   "no solution" is unknown rather than proven.
 */
export function solve(board, { maxDepth = 6, maxSteps = 5_000_000, countWays = false, waysCap = 50, cap = VALUE_CAP, tiles: start } = {}) {
    const size = board.size;
    const target = board.target;
    const tiles0 = (start || board.tiles).slice();
    let steps = 0;
    let exhausted = false;
    const failedAt = new Map(); // key -> largest remaining depth proven to fail

    // `tiles` has no winning join (checked by the caller). Can it reach the target within `depth`
    // more joins (depth >= 2)? Fills `path` when it can.
    const search = (tiles, depth, path) => {
        const k = keyOf(tiles);
        const known = failedAt.get(k);
        if (known !== undefined && known >= depth) return false;
        const joins = legalJoins(tiles, size, { cap });
        for (const j of joins) {
            if (++steps > maxSteps) { exhausted = true; return false; }
            const next = applyJoin(tiles, j);
            const win = winAfter(next, size, target, j);
            if (win) { path.push(j, win); return true; }
            if (depth > 2) {
                path.push(j);
                if (search(next, depth - 1, path)) return true;
                path.pop();
                if (exhausted) return false;
            }
        }
        failedAt.set(k, depth);
        return false;
    };

    let moves = null;
    let solution = null;
    const first = legalJoins(tiles0, size, { cap }).find((j) => j.value === target);
    if (first) { moves = 1; solution = [first]; }
    for (let d = 2; moves === null && d <= maxDepth; d++) {
        const path = [];
        if (search(tiles0, d, path)) { moves = d; solution = path; break; }
        if (exhausted) break;
    }

    let ways = null;
    if (countWays && moves !== null) {
        ways = 0;
        if (moves === 1) {
            ways = legalJoins(tiles0, size, { cap }).filter((j) => j.value === target).length;
        } else {
            // Every shortest sequence. A board on the way never has a winning join of its own
            // (that would be a shorter solution), so only the last join can win.
            const seen = new Map(); // key -> ways found from there at that depth (0 = none)
            const count = (tiles, depth) => {
                const k = `${depth}|${keyOf(tiles)}`;
                if (seen.has(k)) return seen.get(k);
                let found = 0;
                for (const j of legalJoins(tiles, size, { cap })) {
                    if (++steps > maxSteps) { exhausted = true; break; }
                    const next = applyJoin(tiles, j);
                    if (depth === 2) winAfter(next, size, target, j, () => { found++; });
                    else found += count(next, depth - 1);
                    if (found >= waysCap) break;
                }
                found = Math.min(found, waysCap);
                seen.set(k, found);
                return found;
            };
            ways = count(tiles0, moves);
        }
        ways = Math.min(ways, waysCap);
    }
    return { moves, solution, ways, steps, exhausted };
}

/** Plain depth-limited search with no memory: the solver's test reference. → fewest joins or null. */
export function bruteForceMoves(board, maxDepth) {
    const go = (tiles, depth) => {
        const joins = legalJoins(tiles, board.size);
        if (joins.some((j) => j.value === board.target)) return 1;
        if (depth <= 1) return null;
        let best = null;
        for (const j of joins) {
            const r = go(applyJoin(tiles, j), depth - 1);
            if (r !== null && (best === null || r + 1 < best)) best = r + 1;
            if (best === 2) break;
        }
        return best;
    };
    return go(board.tiles.slice(), maxDepth);
}

/** "row 2, column 3" for cell `i` (screen readers and Admin). */
export function cellLabel(size, i) {
    return `row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`;
}

/** "25 × 4 = 100" (bigger number first for − and ÷). */
export function joinText(a, b, op, value) {
    const [x, y] = op === '−' || op === '÷' ? [Math.max(a, b), Math.min(a, b)] : [a, b];
    return `${x} ${op} ${y} = ${value}`;
}
