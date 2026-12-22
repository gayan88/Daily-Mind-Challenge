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
import { formatYear } from './bygone-bank.js';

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
            el.innerHTML = `<span class="bg-card-title">${escapeHtml(ev.title)}</span>${finished ? `<span class="bg-card-detail">${escapeHtml(ev.detail || '')}</span>` : ''}`;
            el.classList.toggle('bg-locked', isLocked);
            el.classList.toggle('bg-missed', missed.has(slot));
            el.classList.toggle('bg-selected', selected === slot);
            el.setAttribute('aria-pressed', String(selected === slot));
            el.setAttribute('aria-label', `${ev.title}. On ${formatYear(slots[slot])}.${isLocked ? ' Locked, right.' : ''}${missed.has(slot) ? ' This was its right date.' : ''}`);
            el.disabled = disabled && !finished ? true : false;
            slotEls[slot].classList.toggle('bg-slot-locked', isLocked);
        });
        boardEl.classList.toggle('bg-finished', finished);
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
            if (locked.has(slot)) { shake(slot); return; }
            selected = selected === slot ? null : slot;
            render();
            announce(selected === slot ? `Picked up "${events[order[slot]].title}". Use the up and down arrows to move it, Enter to put it down.` : 'Put down.');
            onChange({ order: [...order], action: selected === slot ? 'pick' : 'drop' });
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
        lock(on = true) { disabled = on; selected = null; render(); },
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
