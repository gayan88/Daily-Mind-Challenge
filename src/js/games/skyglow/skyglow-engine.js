import { icon } from '../../utils/icons.js';
import { escapeHtml } from '../../utils/helpers.js';
import { areNeighbours, makeSky, stepsCross } from './skyglow-sky.js';
import { FIGURES, figuresFor } from './skyglow-figures.js';

const GROUPS = 4;
const LINE = 4;
const WIDTH = 400;
const HEIGHT = 430;
// One colour per group, and its darker edge. Not tied to difficulty.
const COLOURS = ['#FFC22E', '#FF7D6B', '#4FD8C4', '#F59BE0'];
const EDGES = ['#C98F00', '#C4483A', '#1F9A89', '#B95BA6'];
const START = 'Join four stars that belong together.';

// Small steps off the grid, so the sky doesn't look like a table.
const NUDGE = [[4, -4], [-6, 8], [8, -6], [-4, 8], [-6, 8], [8, -8], [-8, 8], [6, -6], [8, -4], [-8, 8], [6, -8], [-6, 6], [-4, 4], [6, -6], [-6, 6], [4, -4]];
const PLACES = NUDGE.map(([x, y], cell) => [50 + (cell % 4) * 100 + x * 0.8, 40 + (cell >> 2) * 98 + y]);

function formatClock(totalSeconds) {
    return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function starPath(radius) {
    let path = '';
    for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? radius * 0.52 : radius;
        path += `${i ? 'L' : 'M'}${(Math.cos(angle) * r).toFixed(1)} ${(Math.sin(angle) * r).toFixed(1)}`;
    }
    return `${path}Z`;
}

const starSvg = (radius, colour, edge) => `
    <path d="${starPath(radius)}" transform="translate(0 2.5)" fill="${edge}" stroke="${edge}" stroke-width="5" stroke-linejoin="round"/>
    <path d="${starPath(radius)}" fill="${colour}" stroke="${colour}" stroke-width="5" stroke-linejoin="round"/>`;

const linePath = (points) => `M${points.map((p) => p.join(' ')).join('L')}`;

function skyBackground() {
    let dots = '';
    for (let i = 0; i < 54; i++) {
        dots += `<circle ${i % 5 ? '' : `class="sg-twinkle" style="animation-delay:-${((i % 7) * 0.6).toFixed(1)}s"`} cx="${((i * 149.7) % 400).toFixed(0)}" cy="${((i * 83.3) % 384).toFixed(0)}" r="${1 + (i % 3) * 0.5}" fill="#fff" opacity="${(0.3 + (i % 4) * 0.13).toFixed(2)}"/>`;
    }
    return `
        <rect width="400" height="430" fill="#1B2160"/>
        <path d="M-10 250Q90 90 210 170T410 20V120Q300 240 200 240T-10 340Z" fill="#2A3187"/>
        <path d="M-10 130Q120 10 240 70T410 -40V10Q300 120 220 120T-10 210Z" fill="#252B78"/>
        ${dots}
        <path d="M0 398Q90 372 190 396T400 384V430H0Z" fill="#34398F"/>
        <path d="M0 414Q120 392 230 412T400 404V430H0Z" fill="#141950"/>`;
}

const CORNERS = [[30, 14], [222, 14], [30, 206], [222, 206]];
const FIGURE_SCALE = 1.46;

/** The finished sky: the four drawings with their names. `still` = no drawing animation. */
function finishedSky(groups, figures, { still = false } = {}) {
    return groups.map((g, i) => `
        <g transform="translate(${CORNERS[i]})">
            <path class="${still ? '' : 'sg-draw'}" pathLength="1" style="animation-delay: 0.8s" transform="scale(${FIGURE_SCALE})" d="${FIGURES[figures[i]][0]}" fill="none" stroke="${COLOURS[i]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            <text class="${still ? '' : 'sg-fade'}" x="73" y="163" data-fit="184" font-size="${Math.min(18, 330 / g.name.length).toFixed(1)}" fill="${COLOURS[i]}">${escapeHtml(g.name)}</text>
        </g>`).join('');
}

const NARROW_FONTS = "'Avenir Next Condensed', 'Roboto Condensed', sans-serif-condensed, 'Arial Narrow', sans-serif";

/** Makes every text in the sky as large as its place allows. */
function fitTexts(root) {
    root.querySelectorAll('text[data-fit]').forEach((el) => {
        const room = Number(el.dataset.fit);
        let width = el.getComputedTextLength();
        if (width > room * 1.25) { // narrow letters, where the device has them, keep a long word readable
            el.setAttribute('style', `font-family: ${NARROW_FONTS}`);
            width = el.getComputedTextLength();
        }
        if (width > room) el.setAttribute('font-size', (Number(el.getAttribute('font-size')) * room / width).toFixed(1));
    });
}

const figureIcon = (figure, colour) => `
    <svg viewBox="-3 -3 106 106" aria-hidden="true"><path d="${FIGURES[figure][0]}" fill="none" stroke="${colour}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const foundHtml = (group, i, figure) => `
    <div>${figureIcon(figure, COLOURS[i])}<span><b>${escapeHtml(group.name)}</b>${group.words.map((w) => escapeHtml(w.toUpperCase())).join(', ')}</span></div>`;

/** A finished sky to look back at (the Daily tab once today's is solved). */
export function finishedSkyHtml(groups) {
    const figures = figuresFor(groups);
    const names = groups.map((g) => g.name).join(', ');
    return `
        <div class="sg-board sg-board-still"><svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeHtml(`Today's sky: ${names}`)}">${skyBackground()}${finishedSky(groups, figures, { still: true })}</svg></div>
        <div class="sg-found">${groups.map((g, i) => foundHtml(g, i, figures[i])).join('')}</div>`;
}

/**
 * Mounts a playable Skyglow round into `container`: 16 words as stars; a line through four neighbouring
 * stars is a guess. `groups`: 4 groups `{ name, words: [4], figure? }`, the same data as Connections.
 * Calls `onComplete({ won, mistakes, tips, guesses, timeTakenSeconds, timedOut })` once, after the
 * closing animation. `guesses` = true for a found group, false for a mistake or tip, in
 * order, for sharing.
 *
 * A Star Tip selects two stars that belong together and counts as one mistake, so the scoring stays
 * that of Connections (fewer mistakes, more points). It is never offered when it would end the round.
 *
 * `timeLimitSeconds` (Tournament): counts down from the start. Without it the clock starts on the first
 * star, so reading time is free. `revealAnswersOnLoss` false (Daily): the sky stays hidden after a loss,
 * because the same sky can be tried again an hour later.
 */
export function playSkyglowRound({ container, groups, maxMistakes = 4, timeLimitSeconds = null, roundLabel = null, revealAnswersOnLoss = true, onComplete }) {
    const { stars, lines } = makeSky(groups);
    const figures = figuresFor(groups);
    const found = [];
    const guesses = [];
    const wrongGuesses = new Set();
    let picked = []; // cells of the line being drawn
    let mistakes = 0;
    let tips = 0;
    let over = false;
    let busy = false;
    let elapsed = 0;
    let clock = null;
    let pressed = null; // the star a press started on
    let dragging = false;
    let pointer = null; // where the open end of the line is while dragging
    const timeouts = new Set();

    container.innerHTML = `
        <div class="cx-stats">
            ${roundLabel ? `<span class="cx-stat"><span class="cx-stat-value">${escapeHtml(roundLabel)}</span></span>` : `
            <span class="cx-stat">
                <span class="cx-stat-icon">${icon('STAR')}</span>
                <span class="cx-stat-label">Groups</span>
                <span class="cx-stat-value" data-found>0/${GROUPS}</span>
            </span>`}
            <span class="cx-stat">
                <span class="cx-stat-icon">${icon('TARGET')}</span>
                <span class="cx-stat-label">Mistakes</span>
                <span class="cx-stat-value" data-mistakes>0/${maxMistakes}</span>
            </span>
            <span class="cx-stat">
                <span class="cx-stat-icon">${icon('STOPWATCH')}</span>
                <span class="cx-stat-label sg-time-label">Time</span>
                <span class="cx-stat-value" data-clock>${formatClock(timeLimitSeconds ?? 0)}</span>
            </span>
        </div>
        <div class="sg-board">
            <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="group" aria-label="Night sky with sixteen words">
                ${skyBackground()}
                <g data-lines></g>
                <g data-figures></g>
                ${stars.map(({ word }, cell) => `
                    <g class="sg-star" data-cell="${cell}" tabindex="0" role="button" aria-label="${escapeHtml(word)}" style="transform: translate(${PLACES[cell][0]}px, ${PLACES[cell][1]}px)">
                        <rect class="sg-hit" x="-47" y="-30" width="94" height="78" rx="14" fill="transparent"/>
                        <g data-shape></g>
                        <text y="38" font-size="20" data-fit="96" stroke="#1B2160" stroke-width="5" paint-order="stroke">${escapeHtml(word)}</text>
                    </g>`).join('')}
                <g data-top pointer-events="none"></g>
            </svg>
        </div>
        <div class="cx-message" aria-live="polite">${START}</div>
        <div class="cx-actions sg-actions">
            <button class="btn" data-clear type="button">Deselect</button>
            <button class="btn sg-tip" data-tip type="button">Star Tip <small>counts as a mistake</small></button>
        </div>
        <div class="sg-found" data-list></div>
    `;

    const $ = (selector) => container.querySelector(selector);
    const board = $('.sg-board');
    const svg = board.querySelector('svg');
    const starEls = [...container.querySelectorAll('.sg-star')];
    const messageEl = $('.cx-message');
    const say = (text) => { messageEl.textContent = text; };
    fitTexts(svg);
    document.fonts?.ready.then(() => fitTexts(svg));

    function later(fn, ms) {
        const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms);
        timeouts.add(id);
    }

    const closed = () => over || busy;
    const isFound = (cell) => found.includes(stars[cell].group);

    function draw() {
        starEls.forEach((el, cell) => {
            const { group } = stars[cell];
            const lit = found.includes(group);
            const on = picked.includes(cell);
            el.querySelector('[data-shape]').innerHTML = starSvg(lit || on ? 15 : 12, lit ? COLOURS[group] : on ? '#fff' : '#C9CFFF', lit ? EDGES[group] : on ? '#9AA3F0' : '#7A83D6');
            el.querySelector('text').setAttribute('fill', lit ? COLOURS[group] : '#fff');
            el.setAttribute('aria-pressed', String(on || lit));
        });
        $('[data-lines]').innerHTML = found.map((g) => `<path class="sg-line" d="${linePath(lines[g].map((c) => PLACES[c]))}" stroke="${COLOURS[g]}" opacity="0.75"/>`).join('')
            + (picked.length ? `<path class="sg-line" data-current d="${linePath([...picked.map((c) => PLACES[c]), ...(pointer ? [pointer] : [])])}" stroke="#fff" opacity="0.85"/>` : '');
        $('[data-list]').innerHTML = found.map((g) => foundHtml(groups[g], g, figures[g])).join('');
        const foundEl = $('[data-found]');
        if (foundEl) foundEl.textContent = `${found.length}/${GROUPS}`;
        $('[data-mistakes]').textContent = `${mistakes}/${maxMistakes}`;
        $('[data-clear]').disabled = !picked.length || closed();
        $('[data-tip]').disabled = closed() || mistakes >= maxMistakes - 1;
    }

    /** The last scene: the stars fly to their drawings. */
    function showFinishedSky() {
        board.classList.add('sg-finished');
        $('[data-top]').innerHTML = '';
        $('[data-figures]').innerHTML = finishedSky(groups, figures);
        fitTexts($('[data-figures]'));
        groups.forEach((_, g) => lines[g].forEach((cell, i) => {
            const [x, y] = FIGURES[figures[g]][1][i];
            starEls[cell].style.transform = `translate(${CORNERS[g][0] + x * FIGURE_SCALE}px, ${CORNERS[g][1] + y * FIGURE_SCALE}px) scale(0.6)`;
        }));
    }

    /** A found group fills the sky for a moment as its drawing. */
    function lightUp(g, then) {
        const [path, places] = FIGURES[figures[g]];
        $('[data-top]').innerHTML = `
            <g class="sg-flash">
                <rect width="400" height="430" fill="#141950" opacity="0.93"/>
                <g transform="translate(75 40) scale(2.5)">
                    <path class="sg-draw" pathLength="1" d="${path}" fill="none" stroke="${COLOURS[g]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                    ${places.map((p) => `<g transform="translate(${p}) scale(0.45)">${starSvg(12, COLOURS[g], EDGES[g])}</g>`).join('')}
                </g>
                <text x="200" y="352" font-size="30" data-fit="370" fill="${COLOURS[g]}">${escapeHtml(groups[g].name)}</text>
            </g>`;
        fitTexts($('[data-top]'));
        later(then, 2000);
    }

    function finish(won, timedOut = false) {
        stopClock();
        cleanup();
        onComplete({ won, mistakes, tips, guesses: guesses.slice(), timeTakenSeconds: elapsed, timedOut });
    }

    function lose(timedOut = false) {
        over = true;
        stopClock();
        picked = [];
        pointer = null;
        draw();
        const text = timedOut ? "Time's up!" : 'That was the last try.';
        if (!revealAnswersOnLoss) {
            say(text);
            later(() => finish(false, timedOut), 1200);
            return;
        }
        say(`${text} Here is the whole sky.`);
        found.splice(0, found.length, ...groups.keys());
        draw();
        showFinishedSky();
        later(() => finish(false, timedOut), 5000);
    }

    function guess() {
        pointer = null;
        dragging = false;
        pressed = null;
        const counts = groups.map((_, g) => picked.filter((cell) => stars[cell].group === g).length);
        const group = counts.indexOf(LINE);
        if (group >= 0) {
            found.push(group);
            guesses.push(true);
            picked = [];
            busy = true;
            const last = found.length === GROUPS;
            if (last) { over = true; stopClock(); }
            draw();
            say(`${groups[group].name}!`);
            lightUp(group, () => {
                busy = false;
                $('[data-top]').innerHTML = '';
                draw();
                if (!last) return;
                showFinishedSky();
                say(mistakes ? 'The whole sky is lit. Well done!' : 'The whole sky, without a mistake!');
                later(() => finish(true), 3200);
            });
            return;
        }
        const key = picked.slice().sort((a, b) => a - b).join();
        if (wrongGuesses.has(key)) {
            say('You already tried these four.');
            picked = [];
            draw();
            return;
        }
        wrongGuesses.add(key);
        guesses.push(false);
        mistakes += 1;
        busy = true;
        draw();
        $('[data-current]').style.stroke = '#FF7D6B';
        const out = mistakes >= maxMistakes;
        say(Math.max(...counts) === LINE - 1 ? 'So close! Three of these belong together.' : 'Those four don\u2019t belong together.');
        later(() => {
            busy = false;
            picked = [];
            if (out) lose();
            else draw();
        }, 1000);
    }

    const crossesFound = (a, b) => found.some((g) => lines[g].some((cell, i) => i && stepsCross(a, b, lines[g][i - 1], cell)));

    /** Adds a star to the line. `tap`: tapping a picked star shortens the line, a far star starts a new one. */
    function addStar(cell, tap) {
        if (closed() || isFound(cell)) return;
        startClock();
        const at = picked.indexOf(cell);
        if (at >= 0) {
            if (tap) picked = picked.slice(0, at);
            else if (at === picked.length - 2) picked.pop(); // dragging back over the line
            draw();
            return;
        }
        if (picked.length) {
            const last = picked[picked.length - 1];
            if (!areNeighbours(last, cell)) {
                if (!tap) return;
                picked = [cell];
                draw();
                say(`New line from ${stars[cell].word}. Stars join neighbours only.`);
                return;
            }
            if (crossesFound(last, cell)) { say('That would cross a finished line.'); return; }
        }
        picked.push(cell);
        draw();
        if (picked.length < LINE) say(picked.map((c) => stars[c].word).join(' \u2013 '));
        else guess();
    }

    function clearLine() {
        if (closed()) return;
        picked = [];
        draw();
        say(START);
    }

    function giveTip() {
        if (closed() || mistakes >= maxMistakes - 1) return;
        startClock();
        const group = groups.findIndex((_, g) => !found.includes(g));
        const [a, b] = lines[group];
        tips += 1;
        mistakes += 1;
        guesses.push(false);
        picked = crossesFound(a, b) ? [a] : [a, b];
        draw();
        say(`${stars[a].word} and ${stars[b].word} belong together.`);
    }

    // ---- Drawing with a finger or mouse, tapping, and the keyboard
    function pointOf(event) {
        const box = svg.getBoundingClientRect();
        return [((event.clientX - box.left) * WIDTH) / box.width, ((event.clientY - box.top) * HEIGHT) / box.height];
    }
    const starAt = ([x, y], reach) => PLACES.findIndex((p) => Math.hypot(p[0] - x, (p[1] + 10 - y) * 1.1) < reach);

    board.addEventListener('pointerdown', (event) => {
        if (closed()) return;
        const cell = starAt(pointOf(event), 46);
        if (cell < 0) return;
        pressed = cell;
        dragging = false;
    });
    board.addEventListener('keydown', (event) => {
        const star = event.target.closest?.('[data-cell]');
        if (!star || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        addStar(Number(star.dataset.cell), true);
    });
    function onMove(event) {
        if (pressed === null || closed()) return;
        const point = pointOf(event);
        const cell = starAt(point, 33);
        if (!dragging) {
            if (cell === pressed || Math.hypot(point[0] - PLACES[pressed][0], point[1] - PLACES[pressed][1]) < 34) return;
            if (isFound(pressed)) return;
            dragging = true;
            if (picked[picked.length - 1] !== pressed) { picked = []; addStar(pressed); }
        }
        pointer = point;
        if (cell >= 0 && cell !== picked[picked.length - 1]) addStar(cell);
        else draw();
    }
    function onUp() {
        if (pressed === null) return;
        const cell = pressed;
        pressed = null;
        pointer = null;
        if (!dragging) addStar(cell, true);
        else if (!closed()) draw();
        dragging = false;
    }
    function onCancel() {
        pressed = null;
        pointer = null;
        dragging = false;
        if (!closed()) draw();
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    $('[data-clear]').addEventListener('click', clearLine);
    $('[data-tip]').addEventListener('click', giveTip);

    // ---- The clock
    function stopClock() {
        clearInterval(clock);
        clock = null;
    }
    function startClock() {
        if (clock || over) return;
        const el = $('[data-clock]');
        clock = setInterval(() => {
            elapsed += 1;
            if (!timeLimitSeconds) { el.textContent = formatClock(elapsed); return; }
            const left = timeLimitSeconds - elapsed;
            el.textContent = formatClock(Math.max(left, 0));
            el.classList.toggle('urgent', left <= 10);
            if (left > 0) return;
            stopClock();
            timeouts.forEach(clearTimeout); // a group or mistake that was still being shown
            timeouts.clear();
            busy = false;
            $('[data-top]').innerHTML = '';
            lose(true);
        }, 1000);
    }

    function cleanup() {
        stopClock();
        timeouts.forEach(clearTimeout);
        timeouts.clear();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
    }

    draw();
    if (timeLimitSeconds) startClock();
    return { destroy: cleanup };
}
