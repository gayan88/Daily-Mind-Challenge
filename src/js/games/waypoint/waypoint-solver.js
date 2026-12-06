/**
 * Waypoint solver and rules check (ticket T-102 in docs/waypoint-backlog.md). Pure logic -- no DOM,
 * no Firebase -- so the generator, the Route Tips engine, the admin validator and the game engine
 * all share it.
 *
 * A board is `{ size, checkpoints, walls }`:
 *   - `checkpoints`: `[{ x, y, n }]` -- the numbered pins, n = 1..K, each number once. The line
 *     starts on 1, passes the pins in order and finishes on K.
 *   - `walls`: `[{ x, y, side }]` -- `side` is 'right' (between (x, y) and (x+1, y)) or 'down'
 *     (between (x, y) and (x, y+1)). The line can't cross a wall. May be empty.
 * A line (the player's, or a solution) is an array of cell indices, `y * size + x`, in path order.
 * The rules: one continuous line through side-by-side cells, every cell exactly once, starting on 1,
 * reaching the pins in order and finishing on the last one. Objects and flat arrays only
 * (Firestore can't store arrays of arrays).
 */

export const MIN_SIZE = 3;
export const MAX_SIZE = 10;

export const cellIndex = (size, x, y) => y * size + x;

/** "row 2, column 5" -- 1-based, for messages players and admins read. */
export function cellLabel(size, idx) {
    return `row ${Math.floor(idx / size) + 1}, column ${(idx % size) + 1}`;
}

/** Structural problems with a board, as a readable sentence, or null if it is well-formed. */
export function boardProblem(board) {
    const size = board?.size;
    if (!Number.isInteger(size) || size < MIN_SIZE || size > MAX_SIZE) {
        return `Size must be a whole number from ${MIN_SIZE} to ${MAX_SIZE}.`;
    }
    const inRange = (v) => Number.isInteger(v) && v >= 0 && v < size;
    const checkpoints = board.checkpoints;
    if (!Array.isArray(checkpoints) || checkpoints.length < 2) return 'A board needs at least 2 numbered pins.';
    const seenCells = new Set();
    const numbers = new Set();
    for (const c of checkpoints) {
        if (!inRange(c?.x) || !inRange(c?.y)) return 'A pin is outside the board.';
        const idx = cellIndex(size, c.x, c.y);
        if (seenCells.has(idx)) return `Two pins share ${cellLabel(size, idx)}.`;
        seenCells.add(idx);
        if (!Number.isInteger(c.n) || c.n < 1) return 'Pin numbers must be whole numbers from 1.';
        if (numbers.has(c.n)) return `Pin ${c.n} appears twice.`;
        numbers.add(c.n);
    }
    for (let n = 1; n <= checkpoints.length; n++) {
        if (!numbers.has(n)) return `Pins must be numbered 1 to ${checkpoints.length} with none missing (no ${n}).`;
    }
    for (const w of board.walls || []) {
        if (!inRange(w?.x) || !inRange(w?.y)) return 'A wall is outside the board.';
        if (w.side === 'right' ? w.x === size - 1 : w.side === 'down' ? w.y === size - 1 : true) {
            return `A wall at ${cellLabel(size, cellIndex(size, w.x, w.y))} must be "right" or "down" and inside the board.`;
        }
    }
    return null;
}

/**
 * The board as lookup tables: `adj[i]` = the cells side by side with i that no wall separates,
 * `pin[i]` = the pin number on i (0 if none), `pinCell[n]` = the cell of pin n, `last` = K.
 * Assumes boardProblem(board) is null.
 */
export function buildGrid(board) {
    const { size } = board;
    const n = size * size;
    const blocked = new Set();
    for (const w of board.walls || []) {
        const a = cellIndex(size, w.x, w.y);
        const b = w.side === 'right' ? a + 1 : a + size;
        blocked.add(a * n + b);
        blocked.add(b * n + a);
    }
    const adj = [];
    for (let i = 0; i < n; i++) {
        const x = i % size;
        const y = (i - x) / size;
        const out = [];
        if (y > 0) out.push(i - size);
        if (x < size - 1) out.push(i + 1);
        if (y < size - 1) out.push(i + size);
        if (x > 0) out.push(i - 1);
        adj.push(out.filter((j) => !blocked.has(i * n + j)));
    }
    const pin = new Int16Array(n);
    const pinCell = [];
    for (const c of board.checkpoints) {
        const idx = cellIndex(size, c.x, c.y);
        pin[idx] = c.n;
        pinCell[c.n] = idx;
    }
    return { size, n, adj, pin, pinCell, last: board.checkpoints.length };
}

/**
 * Counts the board's solutions, stopping at `limit` (2 answers "is it unique?"), and returns the
 * ones it found as lines. `maxSteps` bounds the search so a bad import can't freeze a page --
 * `exhausted: true` means the count is unknown (only a lower bound).
 *
 * Depth-first from pin 1. A move may enter a pin only if it is the next number, and the last pin
 * only as the very last cell. Every position is pruned by:
 *   - colours: on a chessboard colouring the line alternates colours, so the cells left must split
 *     evenly (or by one) and the last pin must have the right colour;
 *   - dead ends: every cell left except the last pin needs two ways in/out (neighbours still free,
 *     or the line's end), the last pin needs one;
 *   - one region: every cell left must still be reachable from the line's end;
 *   - pin order: the next pin must be reachable without passing through a later pin;
 *   - forced moves: a free neighbour of the line's end (other than the last pin) whose only other
 *     way is one more cell must be entered now -- two such neighbours is a dead position.
 */
export function countSolutions(board, { limit = 2, maxSteps = 5_000_000 } = {}) {
    const error = boardProblem(board);
    if (error) return { count: 0, solutions: [], exhausted: false, steps: 0, error };

    const { size, n, adj, pin, pinCell, last } = buildGrid(board);
    const start = pinCell[1];
    const end = pinCell[last];
    const colour = (i) => ((i % size) + Math.floor(i / size)) & 1;
    const free = new Uint8Array(n).fill(1);
    free[start] = 0;
    const freeOfColour = [0, 0];
    for (let i = 0; i < n; i++) if (free[i]) freeOfColour[colour(i)]++;
    const path = [start];
    const stack = new Int32Array(n);
    const reached = new Uint8Array(n);
    const solutions = [];
    let remaining = n - 1;
    let steps = 0;
    let exhausted = false;

    // Returns HOPELESS, FREE_CHOICE, or the one cell the line is forced into next.
    const HOPELESS = -2;
    const FREE_CHOICE = -1;
    function analyse(head, nextPin) {
        // Colours: the cells left run from a neighbour of `head` (the other colour) to `end`.
        const first = colour(head) ^ 1;
        const other = first ^ 1;
        if (remaining % 2 === 0) {
            if (freeOfColour[first] !== freeOfColour[other] || colour(end) !== other) return HOPELESS;
        } else if (freeOfColour[first] !== freeOfColour[other] + 1 || colour(end) !== first) {
            return HOPELESS;
        }
        // Dead ends, and forced moves.
        let forced = FREE_CHOICE;
        for (let i = 0; i < n; i++) {
            if (!free[i]) continue;
            let ways = 0;
            let touchesHead = false;
            for (const j of adj[i]) {
                if (free[j]) ways++;
                else if (j === head) { ways++; touchesHead = true; }
            }
            if (ways < (i === end ? 1 : 2)) return HOPELESS;
            if (touchesHead && ways === 2 && i !== end && remaining > 1) {
                if (forced !== FREE_CHOICE) return HOPELESS;
                forced = i;
            }
        }
        // One region, reachable from the line's end.
        reached.fill(0);
        let top = 0;
        let count = 0;
        for (const j of adj[head]) {
            if (free[j] && !reached[j]) { reached[j] = 1; stack[top++] = j; count++; }
        }
        while (top > 0) {
            const i = stack[--top];
            for (const j of adj[i]) {
                if (free[j] && !reached[j]) { reached[j] = 1; stack[top++] = j; count++; }
            }
        }
        if (count !== remaining) return HOPELESS;
        // Pin order: reach the next pin without stepping on a later one.
        const target = pinCell[nextPin];
        if (target !== undefined && free[target]) {
            reached.fill(0);
            top = 0;
            let found = false;
            const enter = (j) => {
                if (!free[j] || reached[j] || (pin[j] && pin[j] !== nextPin)) return;
                reached[j] = 1;
                if (j === target) found = true;
                stack[top++] = j;
            };
            for (const j of adj[head]) enter(j);
            while (top > 0 && !found) {
                const i = stack[--top];
                for (const j of adj[i]) enter(j);
            }
            if (!found) return HOPELESS;
        }
        return forced;
    }

    function search(head, nextPin) {
        if (solutions.length >= limit || exhausted) return;
        if (++steps > maxSteps) { exhausted = true; return; }
        if (remaining === 0) {
            solutions.push(path.slice());
            return;
        }
        const forced = analyse(head, nextPin);
        if (forced === HOPELESS) return;
        for (const v of adj[head]) {
            if (!free[v] || (forced !== FREE_CHOICE && v !== forced)) continue;
            const p = pin[v];
            if (p && p !== nextPin) continue;
            if (v === end && remaining !== 1) continue;
            free[v] = 0;
            freeOfColour[colour(v)]--;
            remaining--;
            path.push(v);
            search(v, p ? nextPin + 1 : nextPin);
            path.pop();
            remaining++;
            freeOfColour[colour(v)]++;
            free[v] = 1;
            if (solutions.length >= limit || exhausted) return;
        }
    }

    search(start, 2);
    return { count: solutions.length, solutions, exhausted, steps, error: null };
}

/** True only when the board is proven to have exactly one solution. */
export function isUnique(board, options) {
    const result = countSolutions(board, { ...options, limit: 2 });
    return result.count === 1 && !result.exhausted;
}

/**
 * Rules check for a line in progress (the engine calls it on every move) or a finished one.
 * Returns `{ ok, complete, error, at, nextPin }`:
 *   - `ok`: no rule is broken so far; `error` is a short sentence for the player when it is, and
 *     `at` the position in `line` of the first bad step;
 *   - `complete`: the line is a full solution;
 *   - `nextPin`: the number the line must reach next.
 */
export function checkLine(board, line) {
    const problem = boardProblem(board);
    if (problem) return { ok: false, complete: false, error: problem, at: 0, nextPin: 1 };
    const { size, n, adj, pin, pinCell, last } = buildGrid(board);
    const fail = (error, at, nextPin) => ({ ok: false, complete: false, error, at, nextPin });

    if (!line.length) return { ok: true, complete: false, error: null, at: -1, nextPin: 1 };
    if (line[0] !== pinCell[1]) return fail('Start the line on 1.', 0, 1);

    const seen = new Uint8Array(n);
    seen[line[0]] = 1;
    let nextPin = 2;
    for (let i = 1; i < line.length; i++) {
        const prev = line[i - 1];
        const cell = line[i];
        if (!Number.isInteger(cell) || cell < 0 || cell >= n) return fail('That cell isn\'t on the board.', i, nextPin);
        if (!adj[prev].includes(cell)) {
            const sideBySide = Math.abs(cell - prev) === size
                || (Math.abs(cell - prev) === 1 && Math.floor(cell / size) === Math.floor(prev / size));
            return fail(sideBySide ? 'A wall blocks that way.' : 'Move to a cell next to the end of the line.', i, nextPin);
        }
        if (seen[cell]) return fail(`The line already passes through ${cellLabel(size, cell)}.`, i, nextPin);
        seen[cell] = 1;
        const p = pin[cell];
        if (p) {
            if (p !== nextPin) return fail(`Reach ${nextPin} before ${p}.`, i, nextPin);
            if (p === last && i !== n - 1) return fail(`Finish on ${last} only after every other cell.`, i, nextPin);
            nextPin++;
        }
    }
    return { ok: true, complete: line.length === n, error: null, at: -1, nextPin };
}
