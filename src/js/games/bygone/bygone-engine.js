/**
 * Bygone board (tickets T-201 board + T-202 checks, session BY-08).
 *
 * The six dates of a set are pins on a timeline that runs down the screen (earliest at the top; in
 * order, not to scale, so 490 BC and 1969 both fit a phone). The six event cards start shuffled
 * across the dates (never more than one already right) and the player **swaps** them:
 *   - drag a card onto another card (mouse, touch, pen -- pointer events);
 *   - or tap one card, then another;
 *   - keyboard: Tab to a card, Enter/Space picks it up, Up/Down moves it (swapping past its
 *     neighbours, skipping locked cards), Enter/Space/Escape puts it down.
 * Check (up to `maxChecks`, 3 by D3) locks every card that is on its own date; the rest shake and
 * stay movable. Solved = all six locked. After the last check without a solve, the cards move to
 * their right dates and the ones that were wrong are marked. At the end every card shows its
 * `detail` line.
 *
 * The board knows nothing about scoring, timers or Firebase: the round (BY-09) and the page do.
 */

import { escapeHtml, mulberry32, stringToSeed } from '../../utils/helpers.js';
import { formatYear, centuryLabel } from './bygone-bank.js';
import { icon } from '../../utils/icons.js';

const DRAG_START_PX = 6;
const SHAKE_MS = 420;

/** Shuffles `n` cards so at most `maxRight` start on their own date (tries a few times). */
function startOrder(events, slots, seed) {
    const rand = mulberry32(stringToSeed(`bygone|${seed}`));
    const ids = events.map((_, i) => i);
    let best = null;
    for (let attempt = 0; attempt < 60; attempt++) {
        const order = [...ids];
        for (let i = order.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [order[i], order[j]] = [order[j], order[i]];
        }
        const right = order.filter((ev, slot) => events[ev].year === slots[slot]).length;
        if (!best || right < best.right) best = { order, right };
        if (right <= 1) break;
    }
    return best.order;
}

/**
 * A non-interactive, solved timeline as an HTML string (BY-10): the How to Play example and the
 * already-played Daily. Every event sits on its own date, locked, with its detail line.
 */
export function staticSetHtml(set, { label = 'A solved Bygone set', className = '' } = {}) {
    const events = [...set.events].sort((a, b) => a.year - b.year);
    return `
        <div class="bg-board bg-static bg-finished ${escapeHtml(className)}" role="img" aria-label="${escapeHtml(label)}">
            <ol class="bg-slots">
                ${events.map((ev) => `
                    <li class="bg-slot bg-slot-locked">
                        <span class="bg-year">${escapeHtml(formatYear(ev.year))}</span>
                        <span class="bg-pin" aria-hidden="true"></span>
                        <span class="bg-card bg-locked"><span class="bg-card-title">${escapeHtml(ev.title)}</span>${ev.detail ? `<span class="bg-card-detail">${escapeHtml(ev.detail)}</span>` : ''}</span>
                    </li>`).join('')}
            </ol>
        </div>`;
}

/**
 * Mounts a board into `container`. `set` is `{ events: [{ id, title, detail, year }, ... 6] }`.
 * Callbacks: `onChange({ order, action })` after every swap ('swap' | 'pick' | 'drop');
 * `onCheck({ correct, newlyLocked, checksLeft, solved })` after each check;
 * `onFinished({ won, correct, checksUsed })` once, when solved or out of checks.
 * Returns `{ element, check, getOrder, isRight, checksLeft, isFinished, lock, highlight, destroy }`.
 */
export function mountBygoneBoard({
    container, set, seed = '', maxChecks = 3, label = 'Bygone board',
    onChange = () => {}, onCheck = () => {}, onFinished = () => {},
}) {
    const events = set.events;
    if (!Array.isArray(events) || events.length < 2) throw new Error('A set needs at least two events.');
    const slots = events.map((e) => e.year).sort((a, b) => a - b);
    let order = startOrder(events, slots, seed);
    const locked = new Set();
    const missed = new Set();
    let checksLeft = maxChecks;
    let finished = false;
    let disabled = false;
    let selected = null; // slot index of a picked-up card (tap or keyboard)
    let drag = null;
    let asking = null; // a callback waiting for the player to choose a card (the Era Clue)
    const clues = new Map(); // event id -> clue text shown on its card
    const n = events.length;

    container.innerHTML = `
        <div class="bg-board" role="group" aria-label="${escapeHtml(label)}">
            <ol class="bg-slots">
                ${slots.map((year, i) => `
                    <li class="bg-slot" data-slot="${i}">
                        <span class="bg-year">${escapeHtml(formatYear(year))}</span>
                        <span class="bg-pin" aria-hidden="true"></span>
                        <button type="button" class="bg-card" data-card-slot="${i}"></button>
                    </li>`).join('')}
            </ol>
            <div class="bg-actions">
                <button type="button" class="bg-check-btn" data-bg-check>Check</button>
                <span class="bg-checks-left" data-bg-left></span>
            </div>
            <p class="visually-hidden" aria-live="polite" data-bg-live></p>
        </div>`;
    const boardEl = container.querySelector('.bg-board');
    const slotEls = [...boardEl.querySelectorAll('.bg-slot')];
    const cardEls = [...boardEl.querySelectorAll('.bg-card')];
    const checkBtn = boardEl.querySelector('[data-bg-check]');
    const leftEl = boardEl.querySelector('[data-bg-left]');
    const live = boardEl.querySelector('[data-bg-live]');

    const isRight = (slot) => events[order[slot]].year === slots[slot];
    const announce = (text) => { live.textContent = text; };

    function render() {
        cardEls.forEach((el, slot) => {
            const ev = events[order[slot]];
            const isLocked = locked.has(slot);
            const clue = clues.get(ev.id);
            el.innerHTML = `<span class="bg-card-title">${escapeHtml(ev.title)}</span>${clue && !finished ? `<span class="bg-clue">${escapeHtml(clue)}</span>` : ''}${finished ? `<span class="bg-card-detail">${escapeHtml(ev.detail || '')}</span>` : ''}`;
            el.classList.toggle('bg-locked', isLocked);
            el.classList.toggle('bg-missed', missed.has(slot));
            el.classList.toggle('bg-selected', selected === slot);
            el.setAttribute('aria-pressed', String(selected === slot));
            el.setAttribute('aria-label', `${ev.title}. On ${formatYear(slots[slot])}.${clue && !finished ? ` Clue: ${clue}.` : ''}${isLocked ? ' Locked, right.' : ''}${missed.has(slot) ? ' This was its right date.' : ''}`);
            el.disabled = disabled && !finished ? true : false;
            slotEls[slot].classList.toggle('bg-slot-locked', isLocked);
        });
        boardEl.classList.toggle('bg-finished', finished);
        boardEl.classList.toggle('bg-asking', asking !== null);
        checkBtn.disabled = finished || disabled || checksLeft <= 0;
        leftEl.textContent = finished ? '' : `${checksLeft} check${checksLeft === 1 ? '' : 's'} left`;
    }

    function shake(slot) {
        const el = cardEls[slot];
        el.classList.remove('bg-shake');
        void el.offsetWidth; // restart the animation
        el.classList.add('bg-shake');
        setTimeout(() => el.classList.remove('bg-shake'), SHAKE_MS);
    }

    function swap(a, b, how = 'swap') {
        if (a === b || finished || disabled) return false;
        if (locked.has(a) || locked.has(b)) { shake(locked.has(a) ? a : b); return false; }
        [order[a], order[b]] = [order[b], order[a]];
        render();
        announce(`Moved "${events[order[b]].title}" to ${formatYear(slots[b])}.`);
        onChange({ order: [...order], action: how });
        return true;
    }

    function finish(won) {
        finished = true;
        selected = null;
        asking = null;
        const correct = locked.size;
        if (!won) {
            // Show the answer: put every card on its right date, marking the ones that were wrong.
            const byYear = slots.map(() => null);
            const pool = order.map((ev) => ev);
            const answer = slots.map((year) => {
                const k = pool.findIndex((ev) => ev !== null && events[ev].year === year);
                const ev = pool[k];
                pool[k] = null;
                return ev;
            });
            answer.forEach((ev, slot) => { if (!locked.has(slot)) missed.add(slot); byYear[slot] = ev; });
            order = byYear;
        }
        render();
        announce(won ? 'All six on the right dates!' : `Out of checks: ${correct} of ${n} were on the right date. The right dates are shown.`);
        onFinished({ won, correct, checksUsed: maxChecks - checksLeft });
    }

    function check() {
        if (finished || disabled || checksLeft <= 0) return null;
        selected = null;
        if (asking) { const cb = asking; asking = null; cb(null); }
        const newlyLocked = [];
        for (let slot = 0; slot < n; slot++) {
            if (!locked.has(slot) && isRight(slot)) { locked.add(slot); newlyLocked.push(slot); }
        }
        checksLeft--;
        const solved = locked.size === n;
        render();
        if (!solved) for (let slot = 0; slot < n; slot++) if (!locked.has(slot)) shake(slot);
        if (!solved && checksLeft > 0) announce(`${locked.size} of ${n} right. ${checksLeft} check${checksLeft === 1 ? '' : 's'} left.`);
        const result = { correct: locked.size, newlyLocked, checksLeft, solved };
        onCheck(result);
        if (solved) finish(true);
        else if (checksLeft <= 0) finish(false);
        return result;
    }

    /** Hands the chosen card to the waiting Era Clue (locked cards are refused: they're already right). */
    function answerAsk(slot) {
        if (locked.has(slot)) { shake(slot); return; }
        const cb = asking;
        asking = null;
        render();
        cb({ id: events[order[slot]].id, year: events[order[slot]].year, slot });
    }

    // ---- Pointer: drag a card onto another, or tap one then another ----
    /** The date row under the pointer (rows don't move; the dragged card does, so it isn't used). */
    function slotAt(clientY) {
        for (let i = 0; i < n; i++) {
            const r = slotEls[i].getBoundingClientRect();
            if (clientY >= r.top - 5 && clientY <= r.bottom + 5) return i;
        }
        return null;
    }

    function onPointerDown(e) {
        const el = e.target.closest('.bg-card');
        if (!el || finished || disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const slot = Number(el.dataset.cardSlot);
        drag = { pointerId: e.pointerId, slot, x: e.clientX, y: e.clientY, moved: false, over: null };
        try { el.setPointerCapture(e.pointerId); } catch { /* pointer gone */ }
    }

    function onPointerMove(e) {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < DRAG_START_PX) return;
        if (!drag.moved) {
            if (locked.has(drag.slot)) { shake(drag.slot); drag = null; return; }
            drag.moved = true;
            selected = null;
            render();
            cardEls[drag.slot].classList.add('bg-dragging');
        }
        e.preventDefault();
        cardEls[drag.slot].style.transform = `translate(${dx}px, ${dy}px)`;
        const over = slotAt(e.clientY);
        if (over !== drag.over) {
            if (drag.over !== null) cardEls[drag.over].classList.remove('bg-drop-target');
            drag.over = over;
            if (over !== null && over !== drag.slot && !locked.has(over)) cardEls[over].classList.add('bg-drop-target');
        }
    }

    function onPointerUp(e) {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const { slot, moved, over } = drag;
        drag = null;
        const el = cardEls[slot];
        el.classList.remove('bg-dragging');
        el.style.transform = '';
        cardEls.forEach((c) => c.classList.remove('bg-drop-target'));
        if (moved) {
            if (over !== null && over !== slot) swap(slot, over);
            return;
        }
        if (asking) { answerAsk(slot); return; }
        // A tap: pick up, put down, or swap with the picked-up card.
        if (locked.has(slot)) { shake(slot); return; }
        if (selected === null) { selected = slot; render(); announce(`Picked up "${events[order[slot]].title}". Tap another card to swap.`); onChange({ order: [...order], action: 'pick' }); }
        else if (selected === slot) { selected = null; render(); onChange({ order: [...order], action: 'drop' }); }
        else { const from = selected; selected = null; swap(from, slot); }
    }

    function onPointerCancel(e) {
        if (!drag || e.pointerId !== drag.pointerId) return;
        cardEls[drag.slot].classList.remove('bg-dragging');
        cardEls[drag.slot].style.transform = '';
        cardEls.forEach((c) => c.classList.remove('bg-drop-target'));
        drag = null;
    }

    // ---- Keyboard ----
    function onKeyDown(e) {
        const el = e.target.closest('.bg-card');
        if (!el || finished || disabled) return;
        const slot = Number(el.dataset.cardSlot);
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (asking) { answerAsk(slot); return; }
            if (locked.has(slot)) { shake(slot); return; }
            selected = selected === slot ? null : slot;
            render();
            announce(selected === slot ? `Picked up "${events[order[slot]].title}". Use the up and down arrows to move it, Enter to put it down.` : 'Put down.');
            onChange({ order: [...order], action: selected === slot ? 'pick' : 'drop' });
        } else if (e.key === 'Escape' && asking) {
            const cb = asking;
            asking = null;
            render();
            cb(null);
        } else if (e.key === 'Escape' && selected !== null) {
            selected = null;
            render();
        } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && selected === slot) {
            e.preventDefault();
            const step = e.key === 'ArrowUp' ? -1 : 1;
            let to = slot + step;
            while (to >= 0 && to < n && locked.has(to)) to += step;
            if (to < 0 || to >= n) return;
            if (swap(slot, to)) {
                selected = to;
                render();
                cardEls[to].focus();
            }
        }
    }

    boardEl.addEventListener('pointerdown', onPointerDown);
    boardEl.addEventListener('pointermove', onPointerMove);
    boardEl.addEventListener('pointerup', onPointerUp);
    boardEl.addEventListener('pointercancel', onPointerCancel);
    boardEl.addEventListener('keydown', onKeyDown);
    checkBtn.addEventListener('click', () => check());
    render();

    return {
        element: boardEl,
        check,
        getOrder: () => order.map((ev) => events[ev].id),
        isRight: (slot) => isRight(slot),
        checksLeft: () => checksLeft,
        isFinished: () => finished,
        /** Stops (or restarts) input, e.g. when an Odyssey countdown runs out. */
        lock(on = true) { disabled = on; selected = null; asking = null; render(); },
        /**
         * Waits for the player to choose a card (the Era Clue): the next tap or Enter on an unlocked
         * card calls `callback({ id, year, slot })` instead of picking it up; Escape calls
         * `callback(null)`. Calling again replaces the wait; `askForCard(null)` cancels it.
         */
        askForCard(callback) {
            if (finished || disabled) return;
            selected = null;
            asking = callback || null;
            render();
        },
        isAsking: () => asking !== null,
        /** Shows a clue on an event's card (it moves with the card); `null` text removes it. */
        setClue(id, text) { if (text) clues.set(id, text); else clues.delete(id); render(); },
        hasClue: (id) => clues.has(id),
        /** Marks one card (the Era Clue's), by event id; null clears. */
        highlight(id) { cardEls.forEach((el, slot) => el.classList.toggle('bg-hint', id !== null && events[order[slot]].id === id)); },
        /** Ends a timed-out round: shows the answer like running out of checks. */
        reveal() { if (!finished) finish(false); },
        destroy() {
            boardEl.removeEventListener('pointerdown', onPointerDown);
            boardEl.removeEventListener('pointermove', onPointerMove);
            boardEl.removeEventListener('pointerup', onPointerUp);
            boardEl.removeEventListener('pointercancel', onPointerCancel);
            boardEl.removeEventListener('keydown', onKeyDown);
            container.innerHTML = '';
        },
    };
}

// ---------------------------------------------------------------------------------------------
// The round (tickets T-203 – T-205, session BY-09): stats, Era Clue, timer, motion, one result.

const FINISH_DELAY_MS = 1700;
const TIMEOUT_DELAY_MS = 1400;
const MESSAGE_MS = 2800;
const COUNTDOWN_WARN_SECONDS = 20;

export function formatClock(totalSeconds) {
    const t = Math.max(0, Math.round(totalSeconds));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/**
 * Mounts a playable Bygone round. Modes: 'daily' / 'classic' -- a stopwatch from the first move;
 * 'odyssey' -- a countdown of `timeLimitSeconds` from mount; time up ends the set unsolved (the
 * answer is shown). `roundLabel` ("Set 2 of 5") shows in the stats bar.
 *
 * Era Clue (D5): the button asks for a card; that card shows its century ("1800s") until the end.
 * Unlimited, counted (the mode's data file turns clues into points); a card that already has its
 * clue isn't charged twice.
 *
 * `onComplete({ won, timedOut, checksUsed, correct, clues, timeTakenSeconds, spotOn })` fires once,
 * after the reveal. `correct` = cards on their right dates at the end (6 when won). Spot On = solved
 * on the first check with no Era Clues. Returns `{ board, destroy }`.
 */
export function playBygoneRound({
    container, set, seed = '', mode = 'daily', timeLimitSeconds = null, roundLabel = null, maxChecks = 3,
    onComplete = () => {},
}) {
    const countdown = mode === 'odyssey' && timeLimitSeconds > 0;
    container.innerHTML = `
        <div class="bg-round">
            <div class="bg-stats">
                ${roundLabel ? `<span class="bg-stat bg-round-label">${escapeHtml(roundLabel)}</span>` : ''}
                <span class="bg-stat">
                    <span class="bg-stat-icon">${icon('STOPWATCH')}</span>
                    <span class="bg-stat-label">${countdown ? 'Left' : 'Time'}</span>
                    <span class="bg-stat-value" data-bg-time>${countdown ? formatClock(timeLimitSeconds) : '0:00'}</span>
                </span>
                <span class="bg-stat">
                    <span class="bg-stat-label">Checks</span>
                    <span class="bg-stat-value" data-bg-checks>${maxChecks}</span>
                </span>
                <span class="bg-stat">
                    <span class="bg-stat-label">Clues</span>
                    <span class="bg-stat-value" data-bg-clues>0</span>
                </span>
            </div>
            <p class="bg-message" aria-live="polite" data-bg-message></p>
            <div data-bg-board></div>
            <button type="button" class="bg-clue-btn" data-bg-clue>Era Clue</button>
        </div>`;
    const $ = (sel) => container.querySelector(sel);
    const timeEl = $('[data-bg-time]');
    const checksEl = $('[data-bg-checks]');
    const cluesEl = $('[data-bg-clues]');
    const messageEl = $('[data-bg-message]');
    const clueBtn = $('[data-bg-clue]');

    let clues = 0;
    let startedAt = countdown ? Date.now() : null;
    let ticker = null;
    let messageTimer = null;
    let finishTimer = null;
    let done = false;
    let destroyed = false;
    let timedOut = false;

    const elapsed = () => (startedAt ? (Date.now() - startedAt) / 1000 : 0);

    function showMessage(text, kind = 'note', stay = false) {
        messageEl.textContent = text;
        messageEl.dataset.kind = kind;
        clearTimeout(messageTimer);
        if (!stay) messageTimer = setTimeout(() => { messageEl.textContent = ''; }, MESSAGE_MS);
    }

    function tick() {
        if (countdown) {
            const left = timeLimitSeconds - elapsed();
            timeEl.textContent = formatClock(Math.ceil(left));
            timeEl.classList.toggle('bg-warn', left <= COUNTDOWN_WARN_SECONDS);
            if (left <= 0) timeUp();
        } else {
            timeEl.textContent = formatClock(Math.floor(elapsed()));
        }
    }

    function startClock() {
        if (done) return;
        if (!startedAt) startedAt = Date.now();
        if (!ticker) ticker = setInterval(tick, 250);
    }

    function stopAsking() {
        clueBtn.classList.remove('bg-clue-active');
        clueBtn.setAttribute('aria-pressed', 'false');
    }

    function refresh() {
        checksEl.textContent = String(board.checksLeft());
        clueBtn.disabled = done;
    }

    function timeUp() {
        if (done) return;
        timedOut = true;
        timeEl.textContent = '0:00';
        showMessage('Time\u2019s up! Here are the right dates.', 'end', true);
        board.reveal();
    }

    const board = mountBygoneBoard({
        container: $('[data-bg-board]'),
        set,
        seed,
        maxChecks,
        label: roundLabel ? `Bygone board, ${roundLabel}` : 'Bygone board',
        onChange: () => startClock(),
        onCheck: ({ correct, checksLeft, solved }) => {
            startClock();
            stopAsking();
            refresh();
            if (!solved && checksLeft > 0) showMessage(`${correct} of ${set.events.length} on the right date \u2014 ${checksLeft} check${checksLeft === 1 ? '' : 's'} left.`);
        },
        onFinished: ({ won, correct, checksUsed }) => {
            done = true;
            clearInterval(ticker);
            if (!countdown) tick();
            stopAsking();
            refresh();
            const timeTakenSeconds = countdown ? Math.min(timeLimitSeconds, Math.max(1, Math.round(elapsed()))) : Math.max(1, Math.round(elapsed()));
            const spotOn = won && checksUsed === 1 && clues === 0;
            if (won) {
                showMessage(spotOn ? 'Spot On! Every date right on the first check.' : 'All six on the right dates!', 'end', true);
                board.element.classList.add('bg-celebrate');
            } else if (!timedOut) {
                showMessage(`Out of checks: ${correct} of ${set.events.length} were right. Here are the right dates.`, 'end', true);
            }
            const result = { won, timedOut, checksUsed, correct, clues, timeTakenSeconds, spotOn };
            finishTimer = setTimeout(() => { if (!destroyed) onComplete(result); }, won ? FINISH_DELAY_MS : TIMEOUT_DELAY_MS);
        },
    });
    container.querySelector('.bg-actions').append(clueBtn); // beside Check: one row less on a phone

    clueBtn.addEventListener('click', () => {
        if (done) return;
        if (board.isAsking()) {
            board.askForCard(null);
            stopAsking();
            showMessage('');
            return;
        }
        startClock();
        clueBtn.classList.add('bg-clue-active');
        clueBtn.setAttribute('aria-pressed', 'true');
        showMessage('Tap the card you want a clue for.', 'ask', true);
        board.askForCard((card) => {
            stopAsking();
            if (!card) { showMessage(''); return; }
            if (board.hasClue(card.id)) { showMessage('That card already shows its clue.'); return; }
            clues++;
            cluesEl.textContent = String(clues);
            const text = centuryLabel(card.year);
            board.setClue(card.id, text);
            showMessage(`Era Clue: that one happened in the ${text}.`);
        });
    });

    if (countdown) startClock();
    refresh();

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
