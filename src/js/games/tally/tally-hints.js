/**
 * Tally Nudges (ticket T-103 in docs/tally-backlog.md, decision D7). Pure logic -- no DOM, no
 * Firebase.
 *
 * A Nudge works from the player's **current** board: the solver finds a shortest way to the target
 * from there and the Nudge shows its next join (the two tiles, in tap order, and the operator) with
 * one sentence. If the target can't be reached from the current board any more (or not within the
 * search budget), the Nudge goes back to the latest earlier board that can, and says so.
 */

import { solve, replay, joinText } from './tally-solver.js';

/** Solver step budget for one Nudge search (a few hundred ms on a phone at worst). */
export const NUDGE_STEPS = 1_500_000;
/** Deepest search from a part-played board (the game's boards need 2–4 joins from the start). */
export const NUDGE_DEPTH = 5;

const tilesLeft = (tiles) => tiles.filter((v) => v !== null && v !== undefined).length;

function sentenceFor(tiles, solution, target) {
    const [first] = solution;
    const a = tiles[first.from];
    const b = tiles[first.to];
    const step = joinText(a, b, first.op, first.value);
    const tap = `tap the ${a}, then ${first.op}, then the ${b}`;
    if (solution.length === 1) return `${step}: that’s the target! (${tap})`;
    // The last join of the plan, on the board just before it.
    let board = tiles.slice();
    for (const j of solution.slice(0, -1)) {
        board = board.slice();
        board[j.to] = j.value;
        board[j.from] = null;
    }
    const last = solution[solution.length - 1];
    const x = board[last.from];
    const y = board[last.to];
    const finalText = joinText(x, y, last.op, target).replace(/ = \d+$/, '');
    if (solution.length === 2 && (first.value === x || first.value === y)) {
        return `${target} is ${finalText}: make ${first.value} first with ${step.replace(/ = \d+$/, '')} (${tap}).`;
    }
    return `${target} is ${finalText}. Start with ${step} (${tap}).`;
}

/**
 * `board`: the puzzle `{ size, tiles, target, solution? }` (start tiles). `joins`: the player's joins
 * so far, in order (each `{ from, to, op }`).
 *
 * → one of
 *   `{ kind: 'next', keep, from, to, op, value, sentence, remaining }` -- make this join next
 *     (`keep` = joins.length: nothing is undone; `remaining` = joins left including this one);
 *   `{ kind: 'back', keep, from, to, op, value, sentence, proven, remaining }` -- first undo back to
 *     the board after `keep` joins, then make this join; `proven` = the current board really can't
 *     reach the target (false = not within NUDGE_DEPTH joins or the step budget: "no short way");
 *   `{ kind: 'done' }` -- the board is already solved.
 */
export function nudge(board, joins = [], { maxSteps = NUDGE_STEPS } = {}) {
    // Boards after 0, 1, … joins.
    const states = [board.tiles.slice()];
    for (let k = 0; k < joins.length; k++) {
        const r = replay({ ...board, target: -1 }, joins.slice(0, k + 1));
        if (!r.ok) throw new Error(`Nudge: the player's join ${k + 1} isn't legal (${r.error}).`);
        states.push(r.tiles);
    }
    const current = states[states.length - 1];
    if (current.includes(board.target) && joins.length) return { kind: 'done' };

    const tryFrom = (k) => {
        const tiles = states[k];
        if (k === 0 && Array.isArray(board.solution) && board.solution.length) {
            const r = replay(board, board.solution);
            if (r.ok && r.solvedAt === board.solution.length - 1) return { solution: board.solution, proven: false };
        }
        const most = tilesLeft(tiles) - 1;
        if (most < 1) return { solution: null, proven: true };
        const depth = Math.min(NUDGE_DEPTH, most);
        const res = solve({ size: board.size, tiles, target: board.target }, { maxDepth: depth, maxSteps });
        // "Can't" only when every possible number of joins was searched in full.
        return { solution: res.moves === null ? null : res.solution, proven: !res.exhausted && depth === most };
    };

    const here = tryFrom(states.length - 1);
    if (here.solution) {
        const [j] = here.solution;
        return {
            kind: 'next', keep: joins.length, from: j.from, to: j.to, op: j.op, value: j.value,
            remaining: here.solution.length, sentence: sentenceFor(current, here.solution, board.target),
        };
    }
    for (let k = states.length - 2; k >= 0; k--) {
        const back = tryFrom(k);
        if (!back.solution) continue;
        const [j] = back.solution;
        const why = here.proven
            ? `This board can’t make ${board.target} any more`
            : `There’s no short way to ${board.target} from here`;
        const where = k === 0 ? 'back to the start' : `back to your board after join ${k}`;
        return {
            kind: 'back', keep: k, from: j.from, to: j.to, op: j.op, value: j.value, proven: here.proven,
            remaining: back.solution.length,
            sentence: `${why}, so the Nudge went ${where}. ${sentenceFor(states[k], back.solution, board.target)}`,
        };
    }
    throw new Error('Nudge: no board on the way can reach the target (the puzzle is broken).');
}
