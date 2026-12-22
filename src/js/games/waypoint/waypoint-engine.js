/**
 * Waypoint board (tickets T-201 board render + T-202 drawing input, session WP-05).
 *
 * mountWaypointBoard() draws a board and lets the player draw the line. The round around it (stats,
 * Route Tips panel, timer, solve animation) comes in WP-06 and uses this board's API.
 *
 * Render: a CSS grid of tiles with fixed equal tracks (`minmax(0, 1fr)`: a plain 1fr track can
 * grow to fit its content, which Safari does -- the Pounce lesson), and one SVG layer over it
 * (viewBox = one unit per cell) holding the walls, the line (a golden footpath) and the map pins,
 * so everything stays sharp at any size.
 *
 * Input (pointer events, so mouse, touch and pen behave the same):
 *   - press on 1 (or the line's end) and drag through side-by-side cells to extend the line;
 *   - drag back along the line to take cells off it;
 *   - press a cell already on the line to cut the line back to it (and carry on from there);
 *   - a fast drag along a row or column fills the cells it skipped;
 *   - keyboard: the board is one focusable control; arrows extend the line from its end (or take
 *     the last cell off when pointing back), Enter/Space starts on 1, Backspace takes one cell
 *     off, Ctrl/⌘+Z undoes.
 * Every move is checked with waypoint-solver.js#checkLine, so the rules and their wording live in
 * one place: a move that breaks a rule is refused and `onNudge(message, cell)` fires (the engine
 * also shakes that cell). The line is checked by the rules, never against the stored solution.
 */

import { buildGrid, checkLine, cellLabel, boardProblem } from './waypoint-solver.js';
import { escapeHtml } from '../../utils/helpers.js';
import { icon } from '../../utils/icons.js';
import { routeTip } from './waypoint-hints.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Pin colours (from the logo): 1 is always green and the last pin always red, so start and finish
 * stand out; the pins between cycle through the rest. Numbers are always printed on the pins, so
 * colour is never the only cue.
 */
export const FIRST_PIN_COLOUR = '#1FA34A';
export const LAST_PIN_COLOUR = '#E03131';
export const PIN_COLOURS = ['#2B6FE8', '#7B3FE4', '#F08A14', '#0E9F9A', '#D6336C'];

export function pinColour(n, last) {
    if (n === last) return LAST_PIN_COLOUR;
    if (n === 1) return FIRST_PIN_COLOUR;
    return PIN_COLOURS[(n - 2) % PIN_COLOURS.length];
}

/** A map pin centred on (0, 0) in cell units: round head above, point just below the centre. */
const PIN_PATH = 'M0 0.36 C-0.1 0.22 -0.29 0.08 -0.29 -0.1 A0.29 0.29 0 1 1 0.29 -0.1 C0.29 0.08 0.1 0.22 0 0.36Z';

const NUDGE_REPEAT_MS = 700;
const SHAKE_MS = 380;
/** A dragged pointer counts as in a new cell only once it is this far inside it (0.5 = centre). */
const DRAG_INSET = 0.18;
/** Dragging back onto the line retracts it only to one of its last few cells (not across it). */
const DRAG_BACK_CELLS = 4;

function svgEl(name, attrs = {}) {
    const el = document.createElementNS(SVG_NS, name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
}

/** The SVG markup for the walls of a board (also used by static boards later). */
function wallsSvg(walls = []) {
    return walls.map((w) => {
        const [x1, y1, x2, y2] = w.side === 'right'
            ? [w.x + 1, w.y, w.x + 1, w.y + 1]
            : [w.x, w.y + 1, w.x + 1, w.y + 1];
        return `<line class="wp-wall" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    }).join('');
}

function pinsSvg(size, checkpoints) {
    const last = checkpoints.length;
    return [...checkpoints].sort((a, b) => a.n - b.n).map((c) => {
        const idx = c.y * size + c.x;
        // The inner group carries the CSS animations (a CSS transform on the outer one would replace
        // its translate attribute).
        return `<g class="wp-pin${c.n === last ? ' wp-pin-last' : ''}" data-pin="${c.n}" data-idx="${idx}" transform="translate(${c.x + 0.5} ${c.y + 0.5})">
            <g class="wp-pin-inner">
                <circle class="wp-pin-ring" cy="-0.1" r="0.36"/>
                <path class="wp-pin-body" d="${PIN_PATH}" fill="${pinColour(c.n, last)}"/>
                <text class="wp-pin-n" y="-0.1" font-size="${c.n > 9 ? 0.24 : 0.3}">${c.n}</text>
            </g>
        </g>`;
    }).join('');
}

/** Cell centres of a line as an SVG path (a zero-length first segment draws a dot for one cell). */
function linePath(size, line) {
    if (!line.length) return '';
    const pt = (i) => `${(i % size) + 0.5} ${Math.floor(i / size) + 0.5}`;
    return `M${pt(line[0])} L${line.map(pt).join(' L')}`;
}

/**
 * A non-interactive board as an HTML string (WP-07): the already-solved Daily and the How to Play
 * example. `line` (cell indices, e.g. the stored `solution`) is drawn as the golden route; omit it
 * for an empty board. Same look as the live board, without focus, input or motion.
 */
export function staticBoardHtml(puzzle, { line = [], label = 'Waypoint board', className = '' } = {}) {
    const { size, checkpoints, walls = [] } = puzzle;
    const on = new Set(line);
    const d = linePath(size, line);
    return `
        <div class="wp-board wp-static ${escapeHtml(className)}" role="img" style="--wp-n: ${size};"
             aria-label="${escapeHtml(label)}">
            ${Array.from({ length: size * size }, (_, i) => `<div class="wp-cell${on.has(i) ? ' wp-on' : ''}"></div>`).join('')}
            <svg class="wp-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">
                <g class="wp-walls">${wallsSvg(walls)}</g>
                ${d ? `<path class="wp-line-edge" d="${d}"/><path class="wp-line" d="${d}"/>` : ''}
                <g class="wp-pins">${pinsSvg(size, checkpoints)}</g>
            </svg>
        </div>`;
}

/**
 * Mounts a Waypoint board into `container`. `puzzle` is `{ size, checkpoints, walls }` (extra
 * fields such as `solution` are ignored here). Callbacks:
 *   - `onChange({ line, action, nextPin, filled, total })` after every change; `action` is
 *     'start' | 'extend' | 'retract' | 'cut' | 'undo' | 'clear' | 'set';
 *   - `onNudge(message, cell)` when a move breaks a rule;
 *   - `onSolved({ line })` once, when the line is complete (the board then stops taking input).
 * Returns `{ element, getLine, setLine, undo, clear, canUndo, highlight, lock, destroy }`.
 * `setLine(line)` (Route Tips) records an undo step; `highlight({ cells, focus })` marks cells
 * (a tip's stretch and the cell its reason is about); `lock()` stops input.
 */
export function mountWaypointBoard({
    container, puzzle, label = 'Waypoint board', onChange = () => {}, onNudge = () => {}, onSolved = () => {},
}) {
    const problem = boardProblem(puzzle);
    if (problem) throw new Error(problem);
    const board = { size: puzzle.size, checkpoints: puzzle.checkpoints, walls: puzzle.walls || [] };
    const { size, n, pin, pinCell, last } = buildGrid(board);

    let line = [];
    const history = [];
    let locked = false;
    let solved = false;

    container.innerHTML = `
        <div class="wp-board" tabindex="0" role="application" style="--wp-n: ${size};"
             aria-roledescription="path puzzle"
             aria-label="${escapeHtml(label)}, ${size} by ${size}. Draw one line from 1 through every cell, passing the numbers in order and finishing on ${last}. Arrow keys draw from the end of the line.">
            ${Array.from({ length: n }, (_, i) => `<div class="wp-cell" data-idx="${i}"></div>`).join('')}
            <svg class="wp-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true" focusable="false">
                <g class="wp-walls">${wallsSvg(board.walls)}</g>
                <path class="wp-line-edge" d="" pathLength="1"/>
                <path class="wp-line" d="" pathLength="1"/>
                <circle class="wp-head" r="0.13" cx="-1" cy="-1"/>
                <g class="wp-pins">${pinsSvg(size, board.checkpoints)}</g>
            </svg>
        </div>
        <p class="visually-hidden" aria-live="polite" data-wp-live></p>`;
    const boardEl = container.querySelector('.wp-board');
    const svg = boardEl.querySelector('.wp-svg');
    const cells = [...boardEl.querySelectorAll('.wp-cell')];
    const lineEls = [svg.querySelector('.wp-line-edge'), svg.querySelector('.wp-line')];
    const headEl = svg.querySelector('.wp-head');
    const pinEls = new Map([...svg.querySelectorAll('.wp-pin')].map((g) => [Number(g.dataset.pin), g]));
    const live = container.querySelector('[data-wp-live]');

    const nextPinOf = (l) => {
        let next = 1;
        for (const c of l) if (pin[c] === next) next++;
        return next;
    };

    function render() {
        const d = linePath(size, line);
        lineEls.forEach((el) => el.setAttribute('d', d));
        const head = line[line.length - 1];
        if (head === undefined) {
            headEl.setAttribute('cx', -1);
            headEl.setAttribute('cy', -1);
        } else {
            headEl.setAttribute('cx', (head % size) + 0.5);
            headEl.setAttribute('cy', Math.floor(head / size) + 0.5);
        }
        const on = new Uint8Array(n);
        line.forEach((c) => { on[c] = 1; });
        cells.forEach((el, i) => el.classList.toggle('wp-on', on[i] === 1));
        const next = nextPinOf(line);
        pinEls.forEach((g, k) => {
            g.classList.toggle('wp-reached', k < next);
            g.classList.toggle('wp-next', k === next && !solved);
        });
        boardEl.classList.toggle('wp-solved', solved);
    }

    function announce(text) {
        live.textContent = text;
    }

    function describe() {
        if (!line.length) return 'The line is empty. Press Enter to start on 1.';
        const next = nextPinOf(line);
        const where = cellLabel(size, line[line.length - 1]);
        return `Line ends at ${where}. ${line.length} of ${n} cells.${next <= last ? ` Next: ${next}.` : ''}`;
    }

    function changed(action) {
        render();
        const complete = line.length === n && checkLine(board, line).complete;
        onChange({ line: line.slice(), action, nextPin: nextPinOf(line), filled: line.length, total: n });
        if (complete && !solved) {
            solved = true;
            locked = true;
            render();
            announce('Solved! The line passes every cell.');
            onSolved({ line: line.slice() });
        }
    }

    let lastNudge = { message: '', at: 0 };
    function nudge(message, cell) {
        const now = performance.now();
        if (message === lastNudge.message && now - lastNudge.at < NUDGE_REPEAT_MS) return;
        lastNudge = { message, at: now };
        if (cell >= 0 && cell < n) {
            const el = cells[cell];
            el.classList.remove('wp-shake');
            void el.offsetWidth; // restart the animation
            el.classList.add('wp-shake');
            setTimeout(() => el.classList.remove('wp-shake'), SHAKE_MS);
        }
        announce(message);
        onNudge(message, cell);
    }

    /** Adds `v` to the line if the rules allow it; otherwise nudges (unless quiet). */
    function tryExtend(v, { quiet = false } = {}) {
        const result = checkLine(board, [...line, v]);
        if (!result.ok) {
            if (!quiet) nudge(result.error, v);
            return false;
        }
        line.push(v);
        return true;
    }

    /** Fills a straight run of cells from the line's end towards `target` (fast drags). */
    function extendTowards(target) {
        const head = line[line.length - 1];
        const hx = head % size, hy = Math.floor(head / size);
        const tx = target % size, ty = Math.floor(target / size);
        if (hx !== tx && hy !== ty) return false;
        const step = hx === tx ? (ty > hy ? size : -size) : (tx > hx ? 1 : -1);
        let moved = false;
        for (let c = head + step; ; c += step) {
            if (!tryExtend(c)) break;
            moved = true;
            if (c === target) break;
        }
        return moved;
    }

    // ---------- Pointer input ----------
    let gesture = null; // { pointerId, before }

    function cellFromPoint(clientX, clientY, inset = 0) {
        const r = svg.getBoundingClientRect();
        const fx = ((clientX - r.left) / r.width) * size;
        const fy = ((clientY - r.top) / r.height) * size;
        if (fx < 0 || fy < 0 || fx >= size || fy >= size) return -1;
        const x = Math.floor(fx), y = Math.floor(fy);
        const ix = fx - x, iy = fy - y;
        if (ix < inset || ix > 1 - inset || iy < inset || iy > 1 - inset) return -1;
        return y * size + x;
    }

    function onPointerDown(e) {
        if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const c = cellFromPoint(e.clientX, e.clientY);
        if (c < 0) return;
        e.preventDefault();
        boardEl.focus({ preventScroll: true });
        const before = line.slice();
        let action = null;
        if (!line.length) {
            if (c !== pinCell[1]) { nudge('Start the line on 1.', c); return; }
            line = [c];
            action = 'start';
        } else {
            const i = line.indexOf(c);
            if (i >= 0) {
                if (i < line.length - 1) { line.length = i + 1; action = 'cut'; }
            } else if (tryExtend(c)) {
                action = 'extend';
            } else {
                return;
            }
        }
        gesture = { pointerId: e.pointerId, before };
        try { boardEl.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        if (action) changed(action);
    }

    function onPointerMove(e) {
        if (!gesture || e.pointerId !== gesture.pointerId || locked) return;
        const c = cellFromPoint(e.clientX, e.clientY, DRAG_INSET);
        const head = line[line.length - 1];
        if (c < 0 || c === head) return;
        const i = line.indexOf(c);
        if (i >= 0) {
            if (i >= line.length - 1 - DRAG_BACK_CELLS) {
                line.length = i + 1;
                changed('retract');
            }
            return;
        }
        // Same row or column: step there cell by cell (one step for a neighbour). A diagonal jump is
        // ignored until the pointer reaches a cell beside the end.
        if (extendTowards(c)) changed('extend');
    }

    function endGesture(e) {
        if (!gesture || e.pointerId !== gesture.pointerId) return;
        const { before } = gesture;
        gesture = null;
        if (before.length !== line.length || before.some((c, i) => c !== line[i])) history.push(before);
    }

    // ---------- Keyboard ----------
    function onKeyDown(e) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
            e.preventDefault();
            undo();
            return;
        }
        if (locked) return;
        const before = line.slice();
        const record = (action) => {
            history.push(before);
            changed(action);
            announce(describe());
        };
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!line.length) { line = [pinCell[1]]; record('start'); }
            return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            if (line.length) { line.pop(); record('retract'); }
            return;
        }
        const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
        const d = dirs[e.key];
        if (!d) return;
        e.preventDefault();
        if (!line.length) { line = [pinCell[1]]; record('start'); return; }
        const head = line[line.length - 1];
        const x = (head % size) + d[0], y = Math.floor(head / size) + d[1];
        if (x < 0 || y < 0 || x >= size || y >= size) { nudge('That is the edge of the board.', head); return; }
        const v = y * size + x;
        if (line.length >= 2 && v === line[line.length - 2]) { line.pop(); record('retract'); return; }
        if (tryExtend(v)) record('extend');
    }

    // ---------- API ----------
    function undo() {
        if (locked || !history.length) return false;
        line = history.pop();
        changed('undo');
        announce(describe());
        return true;
    }

    function clear() {
        if (locked || !line.length) return false;
        history.push(line.slice());
        line = [];
        changed('clear');
        announce(describe());
        return true;
    }

    function setLine(next) {
        if (locked) return false;
        const result = checkLine(board, next);
        if (!result.ok) throw new Error(`setLine: ${result.error}`);
        history.push(line.slice());
        line = next.slice();
        changed('set');
        return true;
    }

    function highlight({ cells: marked = [], focus = null } = {}) {
        const set = new Set(marked);
        cells.forEach((el, i) => {
            el.classList.toggle('wp-hint', set.has(i));
            el.classList.toggle('wp-focus', i === focus);
        });
    }

    boardEl.addEventListener('pointerdown', onPointerDown);
    boardEl.addEventListener('pointermove', onPointerMove);
    boardEl.addEventListener('pointerup', endGesture);
    boardEl.addEventListener('pointercancel', endGesture);
    boardEl.addEventListener('lostpointercapture', endGesture);
    boardEl.addEventListener('keydown', onKeyDown);
    render();

    return {
        element: boardEl,
        getLine: () => line.slice(),
        setLine,
        undo,
        clear,
        canUndo: () => !locked && history.length > 0,
        highlight,
        lock: () => { locked = true; gesture = null; },
        isSolved: () => solved,
        destroy: () => { locked = true; container.innerHTML = ''; },
    };
}

// ---------------------------------------------------------------------------------------------
// The round (tickets T-203 feedback + motion, T-204 Route Tips panel, T-205 stats + lifecycle).

/** Time from a solve to onComplete, so the route can draw itself and the last pin drop in. */
const FINISH_DELAY_MS = 2000;
const TIMEOUT_DELAY_MS = 1200;
const MESSAGE_MS = 2600;
const COUNTDOWN_WARN_SECONDS = 30;

export function formatClock(totalSeconds) {
    const t = Math.max(0, Math.round(totalSeconds));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/**
 * Mounts a playable Waypoint round into `container`. `puzzle` is the stored shape from
 * waypoint-generator.js (`{ size, checkpoints, walls, solution }`; Route Tips use `solution`).
 *
 * Modes: 'daily' / 'classic' -- a stopwatch from the first touch; 'expedition' -- a countdown of
 * `timeLimitSeconds` from mount, and the round ends as a loss when it reaches 0. `roundLabel`
 * ("Board 2 of 5") shows in the stats bar.
 *
 * Route Tip (unlimited, D7; each one counted -- the mode's data file turns tips into points): keeps
 * the part of the line that is on the route (cutting back the rest), draws the next stretch,
 * highlights it and the cell its reason is about, and shows the reason sentence.
 *
 * `onComplete({ won, timedOut, timeTakenSeconds, tips, clears, trueNorth })` fires once,
 * FINISH_DELAY_MS after a solve (the route draws itself and the last pin drops in) or
 * TIMEOUT_DELAY_MS after time runs out. True North = solved with no Route Tips and no "Clear line"
 * (D4). The engine knows nothing about Firebase or sessions. Returns `{ board, destroy }` (`board` =
 * the mountWaypointBoard API, for the page and tests).
 */
export function playWaypointRound({
    container, puzzle, mode = 'daily', timeLimitSeconds = null, roundLabel = null, onComplete = () => {},
}) {
    const countdown = mode === 'expedition' && timeLimitSeconds > 0;
    const total = puzzle.size * puzzle.size;
    container.innerHTML = `
        <div class="wp-round">
            <div class="wp-stats">
                ${roundLabel ? `<span class="wp-stat wp-round-label">${escapeHtml(roundLabel)}</span>` : ''}
                <span class="wp-stat">
                    <span class="wp-stat-icon">${icon('STOPWATCH')}</span>
                    <span class="wp-stat-label">${countdown ? 'Left' : 'Time'}</span>
                    <span class="wp-stat-value" data-wp-time>${countdown ? formatClock(timeLimitSeconds) : '0:00'}</span>
                </span>
                <span class="wp-stat">
                    <span class="wp-stat-icon" aria-hidden="true">🗺️</span>
                    <span class="wp-stat-label">Cells</span>
                    <span class="wp-stat-value" data-wp-cells>0/${total}</span>
                </span>
                <span class="wp-stat">
                    <span class="wp-stat-icon" aria-hidden="true">🧭</span>
                    <span class="wp-stat-label">Tips</span>
                    <span class="wp-stat-value" data-wp-tips>0</span>
                </span>
            </div>
            <div data-wp-board></div>
            <div class="wp-message" aria-live="polite" data-wp-message></div>
            <div class="wp-tip" aria-live="polite" hidden>
                <span class="wp-tip-icon" aria-hidden="true">🧭</span>
                <span class="wp-tip-text" data-wp-tip-text></span>
            </div>
            <div class="wp-controls">
                <button type="button" class="wp-control-btn" data-wp-undo disabled>${icon('UNDO')} Undo</button>
                <button type="button" class="wp-control-btn" data-wp-clear disabled>Clear line</button>
                <button type="button" class="wp-control-btn wp-tip-btn" data-wp-tip>📍 Route Tip</button>
            </div>
        </div>`;
    const $ = (sel) => container.querySelector(sel);
    const timeEl = $('[data-wp-time]');
    const cellsEl = $('[data-wp-cells]');
    const tipsEl = $('[data-wp-tips]');
    const messageEl = $('[data-wp-message]');
    const tipEl = $('.wp-tip');
    const tipTextEl = $('[data-wp-tip-text]');
    const undoBtn = $('[data-wp-undo]');
    const clearBtn = $('[data-wp-clear]');
    const tipBtn = $('[data-wp-tip]');

    let tips = 0;
    let clears = 0;
    let startedAt = countdown ? Date.now() : null;
    let ticker = null;
    let messageTimer = null;
    let finishTimer = null;
    let finished = false;
    let destroyed = false;

    const elapsedSeconds = () => (startedAt ? (Date.now() - startedAt) / 1000 : 0);

    function tick() {
        if (countdown) {
            const left = timeLimitSeconds - elapsedSeconds();
            timeEl.textContent = formatClock(Math.ceil(left));
            timeEl.classList.toggle('wp-warn', left <= COUNTDOWN_WARN_SECONDS);
            if (left <= 0) timeUp();
        } else {
            timeEl.textContent = formatClock(Math.floor(elapsedSeconds()));
        }
    }

    function startClock() {
        if (!startedAt) startedAt = Date.now();
        if (!ticker) ticker = setInterval(tick, 250);
    }

    function showMessage(text, kind = 'nudge') {
        messageEl.textContent = text;
        messageEl.dataset.kind = kind;
        clearTimeout(messageTimer);
        if (kind === 'nudge') messageTimer = setTimeout(() => { messageEl.textContent = ''; }, MESSAGE_MS);
    }

    function hideTip() {
        tipEl.hidden = true;
        board.highlight();
    }

    function refreshControls() {
        const locked = finished || board.isSolved();
        undoBtn.disabled = locked || !board.canUndo();
        clearBtn.disabled = locked || board.getLine().length === 0;
        tipBtn.disabled = locked;
    }

    function finish(result, delay) {
        if (finished) return;
        finished = true;
        clearInterval(ticker);
        board.lock();
        refreshControls();
        finishTimer = setTimeout(() => {
            if (!destroyed) onComplete(result);
        }, delay);
    }

    function timeUp() {
        if (finished) return;
        timeEl.textContent = '0:00';
        showMessage('Time\'s up!', 'end');
        board.element.classList.add('wp-timed-out');
        finish({ won: false, timedOut: true, timeTakenSeconds: timeLimitSeconds, tips, clears, trueNorth: false }, TIMEOUT_DELAY_MS);
    }

    const board = mountWaypointBoard({
        container: $('[data-wp-board]'),
        puzzle,
        label: roundLabel ? `Waypoint board, ${roundLabel}` : 'Waypoint board',
        onChange: ({ action, filled }) => {
            startClock();
            cellsEl.textContent = `${filled}/${total}`;
            if (action !== 'set') hideTip();
            if (action === 'clear') clears++;
            refreshControls();
        },
        onNudge: (message) => {
            startClock();
            showMessage(message);
        },
        onSolved: () => {
            const timeTakenSeconds = Math.max(1, Math.round(elapsedSeconds()));
            clearInterval(ticker);
            tick();
            const trueNorth = tips === 0 && clears === 0;
            hideTip();
            showMessage(trueNorth ? 'Solved — True North! No tips, no fresh starts.' : 'Solved! Every cell, every pin in order.', 'end');
            board.element.classList.add('wp-celebrate');
            finish({ won: true, timedOut: false, timeTakenSeconds, tips, clears, trueNorth }, FINISH_DELAY_MS);
        },
    });

    undoBtn.addEventListener('click', () => { board.undo(); board.element.focus({ preventScroll: true }); });
    clearBtn.addEventListener('click', () => { board.clear(); });
    tipBtn.addEventListener('click', () => {
        if (finished || board.isSolved()) return;
        let tip;
        try {
            tip = routeTip(puzzle, board.getLine(), { solution: puzzle.solution });
        } catch (e) {
            showMessage(e.message);
            return;
        }
        if (tip.done) return;
        startClock();
        tips++;
        tipsEl.textContent = String(tips);
        board.setLine(tip.line);
        if (board.isSolved()) return;
        board.highlight({ cells: tip.stretch, focus: tip.focus });
        tipTextEl.textContent = [tip.cutSentence, tip.sentence].filter(Boolean).join(' ');
        tipEl.hidden = false;
        refreshControls();
    });

    if (countdown) startClock();
    refreshControls();

    return {
        board,
        destroy() {
            destroyed = true;
            clearInterval(ticker);
            clearTimeout(messageTimer);
            clearTimeout(finishTimer);
            board.destroy();
            container.innerHTML = '';
        },
    };
}
