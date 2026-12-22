/**
 * Tally board (tickets T-201 board render + T-202 input, session TA-05).
 *
 * mountTallyBoard() draws a board and lets the player make joins. The round around it (stats, timer,
 * Nudge panel, solve motion) is playTallyRound() further down (TA-06) and uses this board's API.
 *
 * Render: the gold target, a CSS grid of tiles with fixed equal tracks (`minmax(0, 1fr)`: a plain 1fr
 * track can grow to fit its content, which Safari does -- the Pounce lesson), the four operator keys
 * and the player's working (one line per join).
 *
 * Input (click/tap; mouse, touch and pen behave the same):
 *   - tap a tile → it lifts; tap it again to drop it; tap another tile to move the lift there;
 *   - tap an operator → the lifted tile's neighbours glow, the rest dim (tap it again to drop it);
 *   - tap a neighbour → the join: the answer lands on that tile, the first cell empties.
 *   - keyboard: each tile is a button with a roving tab stop; the arrows move to the neighbouring tile
 *     in that direction (the same rule as joining, so empty cells are skipped), Enter/Space taps it,
 *     + − * x / (and the ×, ÷, − signs) pick the operator, Backspace or Ctrl/⌘+Z undoes, Escape
 *     drops the selection. Every join is announced for screen readers.
 * Every join is checked with tally-solver.js#checkJoin, so the rules and their wording live in one
 * place: a refused join fires `onNudge(message, cell)` and shakes that tile.
 */

import { checkJoin, applyJoin, neighboursOf, neighbourInDirection, cellLabel, joinText, OPS, boardProblem } from './tally-solver.js';
import { escapeHtml } from '../../utils/helpers.js';

/** Tile colours from the logo, by starting cell (an answer keeps the colour of the tile it lands on). */
export const TILE_COLOURS = ['#2B6FE8', '#1FA34A', '#7B3FE4', '#F08A14', '#0E9F9A', '#D6336C', '#E0A800', '#4A23B0', '#E03131'];
export const tileColour = (i) => TILE_COLOURS[i % TILE_COLOURS.length];

const OP_LABELS = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' };
const KEY_OPS = { '+': '+', '-': '−', '−': '−', '*': '×', x: '×', X: '×', '×': '×', '/': '÷', '÷': '÷' };
const SHAKE_MS = 380;

const isTile = (v) => v !== null && v !== undefined;

function tilesHtml(size, tiles, { interactive = true, focusIdx = -1, made = new Set(), hit = -1 } = {}) {
    return tiles.map((v, i) => {
        if (!isTile(v)) return '<span class="ta-cell ta-empty" aria-hidden="true"></span>';
        const style = `--ta-tile:${tileColour(i)}`;
        const cls = `ta-cell ta-tile${made.has(i) ? ' ta-made' : ''}${i === hit ? ' ta-hit' : ''}${v >= 1000 ? ' ta-long' : v >= 100 ? ' ta-mid' : ''}`;
        if (!interactive) return `<span class="${cls}" style="${style}">${v}</span>`;
        return `<button type="button" class="${cls}" style="${style}" data-idx="${i}" tabindex="${i === focusIdx ? 0 : -1}" aria-label="${v}, ${cellLabel(size, i)}">${v}</button>`;
    }).join('');
}

/** A board that can't be played (the already-solved Daily, How to Play examples). */
export function staticBoardHtml(puzzle, { tiles = puzzle.tiles, label = 'Tally board', className = '', hit = -1 } = {}) {
    return `
        <div class="ta-board ta-static ${className}" style="--ta-n:${puzzle.size}" role="img" aria-label="${escapeHtml(label)}">
            <div class="ta-target"><span class="ta-target-label">Make</span><b class="ta-target-value">${puzzle.target}</b></div>
            <div class="ta-grid">${tilesHtml(puzzle.size, tiles, { interactive: false, hit })}</div>
        </div>`;
}

/**
 * Mount a playable board into `container`.
 * Callbacks: `onChange({ action, joins, tiles })` after every change (action: join / undo / restart
 * / set); `onNudge(message, cell)` when a tap is refused; `onSelect()` when the selection changes;
 * `onSolved({ joins })` once, when a join makes the target.
 * → `{ element, getJoins, getTiles, join, setJoins, undo, restart, canUndo, highlight, lock,
 *     isSolved, destroy }`
 */
export function mountTallyBoard({
    container, puzzle, label = 'Tally board',
    onChange = () => {}, onNudge = () => {}, onSelect = () => {}, onSolved = () => {},
}) {
    const problem = boardProblem(puzzle);
    if (problem) throw new Error(`Tally board: ${problem}`);
    const { size, target } = puzzle;

    let tiles = puzzle.tiles.slice();
    let joins = [];
    let made = new Set(); // cells holding an answer (not a starting tile)
    let history = []; // { tiles, joins, made } before each change
    let selA = null;
    let selOp = null;
    let focusIdx = tiles.findIndex(isTile);
    let solved = false;
    let locked = false;
    let hint = null;

    container.innerHTML = `
        <div class="ta-board" style="--ta-n:${size}" aria-label="${escapeHtml(label)}">
            <div class="ta-target"><span class="ta-target-label">Make</span><b class="ta-target-value" data-ta-target>${target}</b></div>
            <div class="ta-grid" role="group" aria-label="Number tiles"></div>
            <div class="ta-ops" role="group" aria-label="Operators">
                ${OPS.map((op) => `<button type="button" class="ta-op" data-op="${op}" aria-label="${OP_LABELS[op]}" aria-pressed="false">${op}</button>`).join('')}
            </div>
            <ol class="ta-working" aria-label="Your working"></ol>
            <div class="ta-sr" aria-live="polite" data-ta-live></div>
        </div>`;
    const element = container.querySelector('.ta-board');
    const gridEl = element.querySelector('.ta-grid');
    const opsEl = element.querySelector('.ta-ops');
    const workingEl = element.querySelector('.ta-working');
    const liveEl = element.querySelector('[data-ta-live]');

    const announce = (text) => { liveEl.textContent = text; };

    function render({ keepFocus = false } = {}) {
        const hadFocus = keepFocus || gridEl.contains(document.activeElement);
        if (!isTile(tiles[focusIdx])) focusIdx = tiles.findIndex(isTile);
        gridEl.innerHTML = tilesHtml(size, tiles, { focusIdx, made });
        const near = selA !== null && selOp !== null ? neighboursOf(tiles, size, selA) : null;
        gridEl.querySelectorAll('.ta-tile').forEach((el) => {
            const i = Number(el.dataset.idx);
            el.classList.toggle('ta-sel', i === selA);
            el.setAttribute('aria-pressed', String(i === selA));
            if (near && i !== selA) {
                el.classList.toggle('ta-near', near.includes(i));
                el.classList.toggle('ta-far', !near.includes(i));
            }
            if (solved && tiles[i] === target && joins.length && joins[joins.length - 1].to === i) el.classList.add('ta-hit');
            if (hint && (i === hint.from || i === hint.to)) el.classList.add(i === hint.from ? 'ta-hint-from' : 'ta-hint-to');
        });
        opsEl.querySelectorAll('.ta-op').forEach((el) => {
            const on = el.dataset.op === selOp;
            el.classList.toggle('ta-sel', on);
            el.setAttribute('aria-pressed', String(on));
            el.classList.toggle('ta-hint', !!hint && el.dataset.op === hint.op);
            el.disabled = locked;
        });
        workingEl.innerHTML = joins.map((j) => `<li>${escapeHtml(j.text)}</li>`).join('');
        element.classList.toggle('ta-locked', locked);
        element.classList.toggle('ta-solved', solved);
        if (hadFocus && !locked) gridEl.querySelector(`[data-idx="${focusIdx}"]`)?.focus({ preventScroll: true });
    }

    function shake(i) {
        const el = gridEl.querySelector(`[data-idx="${i}"]`);
        if (!el) return;
        el.classList.remove('ta-shake');
        void el.offsetWidth; // restart the animation
        el.classList.add('ta-shake');
        setTimeout(() => el.classList.remove('ta-shake'), SHAKE_MS);
    }

    function select(a, op) {
        selA = a;
        selOp = a === null ? null : op;
        hint = null;
        render();
        onSelect({ from: selA, op: selOp });
    }

    function makeJoin(from, to, op, action = 'join') {
        const res = checkJoin(tiles, size, from, to, op);
        if (!res.ok) return res;
        const a = tiles[from];
        const b = tiles[to];
        history.push({ tiles, joins, made });
        tiles = applyJoin(tiles, { from, to, value: res.value });
        made = new Set(made);
        made.delete(from);
        made.add(to);
        joins = [...joins, { from, to, op, value: res.value, text: joinText(a, b, op, res.value) }];
        selA = null;
        selOp = null;
        hint = null;
        focusIdx = to;
        if (res.value === target) { solved = true; locked = true; }
        render({ keepFocus: action === 'join' });
        announce(`${joinText(a, b, op, res.value)}, on ${cellLabel(size, to)}.${solved ? ' That’s the target!' : ''}`);
        onChange({ action, joins: getJoins(), tiles: tiles.slice() });
        if (solved) onSolved({ joins: getJoins() });
        return res;
    }

    function tapTile(i) {
        if (locked || !isTile(tiles[i])) return;
        focusIdx = i;
        if (selA === null) return select(i, null);
        if (i === selA) return select(null, null);
        if (selOp === null) return select(i, null);
        const res = makeJoin(selA, i, selOp);
        if (!res.ok) {
            onNudge(res.error, i);
            shake(i);
        }
    }

    function tapOp(op) {
        if (locked) return;
        if (selA === null) {
            onNudge('Pick a tile first.', null);
            return;
        }
        select(selA, selOp === op ? null : op);
    }

    function getJoins() {
        return joins.map(({ from, to, op, value }) => ({ from, to, op, value }));
    }

    function reset(to) {
        ({ tiles, joins, made } = to);
        selA = null;
        selOp = null;
        hint = null;
        solved = false;
    }

    function undo() {
        if (locked || !history.length) return false;
        reset(history.pop());
        render({ keepFocus: true });
        announce(joins.length ? `Undone. Back to the board after ${joins.length} ${joins.length === 1 ? 'join' : 'joins'}.` : 'Undone. Back to the start.');
        onChange({ action: 'undo', joins: getJoins(), tiles: tiles.slice() });
        return true;
    }

    function restart() {
        if (locked || !joins.length) return false;
        history.push({ tiles, joins, made });
        reset({ tiles: puzzle.tiles.slice(), joins: [], made: new Set() });
        render({ keepFocus: true });
        announce('Back to the start.');
        onChange({ action: 'restart', joins: [], tiles: tiles.slice() });
        return true;
    }

    /** Replace the joins (a Nudge going back): replays from the start; one undo step. */
    function setJoins(list) {
        if (locked) return;
        const before = { tiles, joins, made };
        reset({ tiles: puzzle.tiles.slice(), joins: [], made: new Set() });
        for (const j of list) {
            const a = tiles[j.from];
            const b = tiles[j.to];
            const res = checkJoin(tiles, size, j.from, j.to, j.op);
            if (!res.ok) { reset(before); throw new Error(`Tally board: ${res.error}`); }
            tiles = applyJoin(tiles, { from: j.from, to: j.to, value: res.value });
            made = new Set(made); made.delete(j.from); made.add(j.to);
            joins = [...joins, { ...j, value: res.value, text: joinText(a, b, j.op, res.value) }];
        }
        history.push(before);
        render();
        onChange({ action: 'set', joins: getJoins(), tiles: tiles.slice() });
    }

    // Safari doesn't focus a button on click, so focus it here: the keys (Escape, + − × ÷, undo)
    // then still reach the board after a mouse or touch tap.
    gridEl.addEventListener('click', (e) => {
        const el = e.target.closest('.ta-tile[data-idx]');
        if (!el) return;
        tapTile(Number(el.dataset.idx));
        if (!locked) gridEl.querySelector(`[data-idx="${focusIdx}"]`)?.focus({ preventScroll: true });
    });
    opsEl.addEventListener('click', (e) => {
        const el = e.target.closest('.ta-op');
        if (!el) return;
        tapOp(el.dataset.op);
        if (!locked) el.focus({ preventScroll: true });
    });
    const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
    element.addEventListener('keydown', (e) => {
        if (locked) return;
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (ARROWS[e.key] && gridEl.contains(document.activeElement)) {
            e.preventDefault();
            const [dx, dy] = ARROWS[e.key];
            const j = neighbourInDirection(tiles, size, focusIdx, dx, dy);
            if (j >= 0) { focusIdx = j; render({ keepFocus: true }); }
            return;
        }
        if (KEY_OPS[e.key]) { e.preventDefault(); tapOp(KEY_OPS[e.key]); return; }
        if (e.key === 'Backspace') { e.preventDefault(); undo(); return; }
        if (e.key === 'Escape') { select(null, null); }
    });

    render();

    return {
        element,
        getJoins,
        getTiles: () => tiles.slice(),
        /** Programmatic join (tests, Nudges); same checks as a tap. → `{ ok, value, error }` */
        join: (from, to, op) => (locked ? { ok: false, error: 'The board is locked.' } : makeJoin(from, to, op)),
        setJoins,
        undo,
        restart,
        canUndo: () => !locked && history.length > 0,
        getSelection: () => ({ from: selA, op: selOp }),
        /** Mark a Nudge: `{ from, to, op }` (null clears). */
        highlight(h = null) { hint = h; render(); },
        lock() { locked = true; selA = null; selOp = null; render(); },
        isSolved: () => solved,
        destroy() { container.innerHTML = ''; },
    };
}
