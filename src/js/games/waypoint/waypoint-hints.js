/**
 * Waypoint Route Tips (ticket T-103 in docs/waypoint-backlog.md, decision D7). Pure logic -- no DOM,
 * no Firebase.
 *
 * routeTip(board, line) looks at the player's line and returns the next stretch of the route:
 *   - the part of the line that is still on the route is kept; if the line has left the route the
 *     tip says so and cuts it back to the last correct cell;
 *   - the stretch runs from there to the next numbered pin (at most `size` cells, so one tip never
 *     gives away a long run on a sparse board);
 *   - one sentence explains why the first step of the stretch is forced, using the simplest reason
 *     that is true: only one way on (an edge, a wall, the line itself, a later pin in the way), a
 *     cell beside the line with only two ways in left (a dead end if skipped), or what goes wrong
 *     on every other way (a dead end, a cut-off part of the board, the next pin blocked off, or
 *     getting stuck within a few moves). If no simple reason fits, it says the route is the only one
 *     that fills every cell.
 * Every board is proven to have exactly one solution, so the stretch is always on that solution.
 */

import { buildGrid, cellLabel, countSolutions, boardProblem } from './waypoint-solver.js';

function direction(size, from, to) {
    if (to === from - size) return 'up';
    if (to === from + size) return 'down';
    return to === from - 1 ? 'left' : 'right';
}

function isCorner(size, i) {
    const x = i % size;
    const y = (i - x) / size;
    return (x === 0 || x === size - 1) && (y === 0 || y === size - 1);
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

/**
 * The position after `visited` (a correct start of the route, head = its last cell): free cells,
 * the next pin number, how many cells are left.
 */
function positionAfter(grid, visited) {
    const free = new Uint8Array(grid.n).fill(1);
    let nextPin = 1;
    for (const c of visited) {
        free[c] = 0;
        if (grid.pin[c]) nextPin = grid.pin[c] + 1;
    }
    return { free, nextPin, remaining: grid.n - visited.length };
}

/** Moves the rules allow from `head` (not counting what they lead to). */
function legalMoves(grid, { free, nextPin, remaining }, head) {
    const end = grid.pinCell[grid.last];
    return grid.adj[head].filter((v) => free[v]
        && !(grid.pin[v] && grid.pin[v] !== nextPin)
        && !(v === end && remaining !== 1));
}

/**
 * What goes wrong straight away after moving from `head` to `v`, as a phrase ("would leave row 1,
 * column 1 a dead end"), with the cell to highlight -- or null if nothing simple does.
 */
function quickFailure(grid, state, head, v) {
    const { size, n, adj, pin, pinCell, last } = grid;
    const end = pinCell[last];
    const { free, nextPin, remaining } = stepTo(grid, state, v);
    if (remaining === 0) return null;
    // Dead ends: a free cell (not the last pin) with fewer than two ways in, or the last pin with none.
    for (let i = 0; i < n; i++) {
        if (!free[i]) continue;
        let ways = 0;
        for (const j of adj[i]) if (free[j] || j === v) ways++;
        if (ways < (i === end ? 1 : 2)) {
            if (i === end) return { phrase: `would leave no way into ${last}`, focus: i };
            return { phrase: `would leave ${isCorner(size, i) ? 'the corner at ' : ''}${cellLabel(size, i)} a dead end`, focus: i };
        }
    }
    // One region: every free cell still reachable from v.
    const reached = new Uint8Array(n);
    const stack = [];
    let count = 0;
    for (const j of adj[v]) if (free[j] && !reached[j]) { reached[j] = 1; stack.push(j); count++; }
    while (stack.length) {
        const i = stack.pop();
        for (const j of adj[i]) if (free[j] && !reached[j]) { reached[j] = 1; stack.push(j); count++; }
    }
    if (count !== remaining) {
        let cutOff = -1;
        for (let i = 0; i < n && cutOff < 0; i++) if (free[i] && !reached[i]) cutOff = i;
        return { phrase: 'would cut the board in two', focus: cutOff };
    }
    // The next pin must be reachable without passing a later one.
    const target = pinCell[nextPin];
    if (target !== undefined && free[target]) {
        const seen = new Uint8Array(n);
        const queue = [];
        const enter = (j) => {
            if (!free[j] || seen[j] || (pin[j] && pin[j] !== nextPin)) return;
            seen[j] = 1;
            queue.push(j);
        };
        adj[v].forEach(enter);
        while (queue.length && !seen[target]) adj[queue.pop()].forEach(enter);
        if (!seen[target]) return { phrase: `would block the way to ${nextPin}`, focus: target };
    }
    return null;
}

/** The position after moving from a position to `v`. */
function stepTo(grid, state, v) {
    const free = state.free.slice();
    free[v] = 0;
    return { free, nextPin: grid.pin[v] ? grid.pin[v] + 1 : state.nextPin, remaining: state.remaining - 1 };
}

/**
 * If every way on after moving to `v` fails within `depth` moves (a quick failure, or no move
 * left), the number of moves it takes at most; otherwise null.
 */
function stuckWithin(grid, state, head, v, depth) {
    if (quickFailure(grid, state, head, v)) return 1;
    const after = stepTo(grid, state, v);
    if (after.remaining === 0) return null;
    const moves = legalMoves(grid, after, v);
    if (!moves.length) return 1;
    if (depth <= 1) return null;
    let worst = 0;
    for (const m of moves) {
        const r = stuckWithin(grid, after, v, m, depth - 1);
        if (r === null) return null;
        worst = Math.max(worst, r);
    }
    return worst + 1;
}

/** How far ahead Route Tips look for "going left gets stuck within 3 moves". */
const LOOK_AHEAD = 4;

/** One sentence on why the route goes from `head` to `next`, plus the cell to highlight. */
function explainStep(grid, visited, next) {
    const { size, adj, pin, pinCell, last } = grid;
    const head = visited[visited.length - 1];
    const state = positionAfter(grid, visited);
    const moves = legalMoves(grid, state, head);
    const at = cellLabel(size, head);
    const to = cellLabel(size, next);

    // 1. Only one way on.
    if (moves.length === 1) {
        const open = gridNeighbours(size, head).filter((j) => state.free[j]);
        const walled = open.filter((j) => !adj[head].includes(j));
        const laterPin = open.find((j) => adj[head].includes(j) && pin[j] && pin[j] !== state.nextPin);
        let sentence;
        if (walled.length) sentence = `${walled.length > 1 ? 'Walls block the other ways' : 'A wall blocks the other way'}, so from ${at} the only way on is ${direction(size, head, next)}.`;
        else if (laterPin !== undefined) sentence = `The line can't touch ${pin[laterPin]} before ${state.nextPin}, so from ${at} the only way on is ${direction(size, head, next)}.`;
        else if (open.includes(pinCell[last]) && pinCell[last] !== next) sentence = `${last} must be the very last cell, so from ${at} the only way on is ${direction(size, head, next)}.`;
        else sentence = `From ${at} there's only one way on: ${direction(size, head, next)}.`;
        return { kind: 'one-way', sentence, focus: head };
    }

    // 2. A cell beside the line with only two ways in left must be entered now.
    if (state.remaining > 1 && next !== pinCell[last]) {
        let ways = 0;
        for (const j of adj[next]) if (state.free[j] || j === head) ways++;
        if (ways === 2) {
            const place = isCorner(size, next) ? `The corner at ${to}` : to.charAt(0).toUpperCase() + to.slice(1);
            return {
                kind: 'two-ways',
                sentence: `${place} has only two ways in left, and one is from here, so the line must go into it now or it becomes a dead end.`,
                focus: next,
            };
        }
    }

    // 3. Every other way goes wrong straight away.
    const others = moves.filter((v) => v !== next).map((v) => {
        const quick = quickFailure(grid, state, head, v);
        if (quick) return { v, failure: quick };
        const moves = stuckWithin(grid, state, head, v, LOOK_AHEAD);
        return { v, failure: moves === null ? null : { phrase: `gets stuck within ${moves} moves`, focus: v } };
    });
    if (others.length && others.every((o) => o.failure)) {
        const parts = others.map((o) => `going ${direction(size, head, o.v)} ${o.failure.phrase}`);
        const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
        return {
            kind: 'other-ways-fail',
            sentence: `${joined.charAt(0).toUpperCase() + joined.slice(1)}, so the line goes ${direction(size, head, next)}.`,
            focus: others[0].failure.focus,
        };
    }

    // 4. Nothing simple: the search proves it.
    return {
        kind: 'only-route',
        sentence: `Every other way from ${at} runs out of room before the line can fill every cell, so it goes ${direction(size, head, next)}.`,
        focus: next,
    };
}

/**
 * The next Route Tip for `line` (cell indices, as the engine stores it). `solution` is the board's
 * stored route; if missing it is solved here. Returns:
 *   { done: true } when the line is already the whole route;
 *   otherwise { done: false, keep, cut, cutSentence, stretch, line, sentence, kind, focus } --
 *     `keep` = how many of the player's cells stay, `cut` = the line had left the route (and
 *     `cutSentence` says where), `stretch` = the cells the tip adds, `line` = the new line
 *     (kept part + stretch), `sentence` = why the stretch's first step is forced, `kind` =
 *     'start' | 'one-way' | 'two-ways' | 'other-ways-fail' | 'only-route', `focus` = cell to highlight.
 * Throws an Error with a readable message if the board is broken or has no single solution.
 */
export function routeTip(board, line = [], { solution } = {}) {
    const problem = boardProblem(board);
    if (problem) throw new Error(problem);
    let route = solution;
    if (!route) {
        const result = countSolutions(board, { limit: 2 });
        if (result.count !== 1 || result.exhausted) throw new Error('This board has no single solution, so Route Tips can\'t help.');
        route = result.solutions[0];
    }
    const grid = buildGrid(board);
    const { size, pin } = grid;

    let keep = 0;
    while (keep < line.length && keep < route.length && line[keep] === route[keep]) keep++;
    if (keep === route.length) return { done: true };
    const cut = keep < line.length;
    let cutSentence = null;
    if (cut) {
        cutSentence = keep === 0
            ? 'The line has to start on 1, so it has been cleared.'
            : `The line left the route after ${cellLabel(size, route[keep - 1])}, so it has been cut back to there.`;
    }

    // The stretch: up to the next pin, at most `size` cells.
    const from = keep;
    let to = Math.max(from, 1);
    while (to < route.length - 1 && !pin[route[to]]) to++;
    to = Math.min(to, from + size - 1);
    const stretch = route.slice(from, to + 1);

    let why;
    if (from === 0) {
        why = { kind: 'start', sentence: 'The line starts on 1.', focus: route[0] };
        if (stretch.length > 1) {
            const next = explainStep(grid, [route[0]], route[1]);
            why = { ...next, sentence: `The line starts on 1. ${next.sentence}` };
        }
    } else {
        why = explainStep(grid, route.slice(0, from), route[from]);
    }
    return {
        done: false,
        keep,
        cut,
        cutSentence,
        stretch,
        line: route.slice(0, to + 1),
        sentence: why.sentence,
        kind: why.kind,
        focus: why.focus,
    };
}
