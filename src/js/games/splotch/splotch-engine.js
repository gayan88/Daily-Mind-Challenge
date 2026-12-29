import { icon } from '../../utils/icons.js';
import { escapeHtml } from '../../utils/helpers.js';
import { evaluateGuess } from '../wordle/wordle-engine.js';
import { glowPart, paintPart, paintingHtml } from './splotch-painting.js';

const KEYBOARD_ROWS = [[...'QWERTYUIOP'], [...'ASDFGHJKL'], ['ENTER', ...'ZXCVBNM', 'BACK']];
const GLOW_AFTER = 4; // wrong guesses before the painting shows where to look
const RANK = { absent: 0, present: 1, correct: 2 };
const STATE_NAMES = { correct: 'right place', present: 'other place', absent: 'not in the word' };

export const formatClock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Mounts a playable Splotch round into `container`: guess the word in `maxGuesses` tries. Rules and results are those of
 * the older Wordle engine, so the scoring stays the same.
 *
 * `scene` (Daily, themed tournament) = { file, title, parts, count, current }: the painting stands beside the guesses,
 * glows at part `current` after the 4th wrong guess, and that part turns to colour when the word is found. Without a
 * scene (Challenge a Friend) it is a plain word round.
 *
 * Calls `onComplete({ won, attempts, guessStates, timeTakenSeconds, timedOut, settled })` once, at the moment the round is
 * decided, so the result can be saved at once. `settled` is a promise for the end of the closing animation: true, or
 * false when the player has left the round meanwhile (then don't draw over what they see now).
 *
 * `timeLimitSeconds`: counts down from the start. Without it the clock starts on the first letter.
 * `validateGuess`: async (word) => boolean; a refused word costs no guess.
 * `line`: said when the word is found ("The apples are ripe.").
 */
export function playSplotchRound({
    container, targetWord, scene = null, maxGuesses = 6, timeLimitSeconds = null, roundLabel = null,
    validateGuess = null, revealAnswerOnLoss = true, line = '', onComplete,
}) {
    const target = targetWord.toUpperCase();
    const size = target.length;
    const guesses = []; // { word, states }
    let current = '';
    let over = false;
    let checking = false;
    let destroyed = false;
    let elapsed = 0;
    let clock = null;

    container.innerHTML = `
        <div class="wordle-stats">
            ${roundLabel ? `<span class="wordle-stat"><span class="wordle-stat-value">${escapeHtml(roundLabel)}</span></span>` : ''}
            <span class="wordle-stat">
                <span class="wordle-stat-icon">${icon('TARGET')}</span>
                <span class="wordle-stat-label">Guesses</span>
                <span class="wordle-stat-value" data-count>0/${maxGuesses}</span>
            </span>
            <span class="wordle-stat">
                <span class="wordle-stat-icon">${icon('STOPWATCH')}</span>
                <span class="wordle-stat-label">Time</span>
                <span class="wordle-stat-value" data-clock>${formatClock(timeLimitSeconds ?? 0)}</span>
            </span>
        </div>
        <div class="sp-board${scene ? '' : ' sp-board-plain'}">
            ${scene ? paintingHtml(scene, scene.count) : ''}
            <div class="sp-guesses" style="--letters:${size}"></div>
        </div>
        <div class="wordle-message sp-message" aria-live="polite"></div>
        <div class="sp-keyboard">
            ${KEYBOARD_ROWS.map((row) => `<div>${row.map((key) => (key.length > 1
        ? `<button type="button" class="sp-key sp-key-wide" data-key="${key}" aria-label="${key === 'ENTER' ? 'Enter' : 'Delete'}">${key === 'ENTER' ? 'Enter' : 'Del'}</button>`
        : `<button type="button" class="sp-key" data-key="${key}">${key}</button>`)).join('')}</div>`).join('')}
        </div>
        <div class="sp-legend"><span><i data-state="correct"></i>Right place</span><span><i data-state="present"></i>In the word, other place</span></div>`;

    const $ = (selector) => container.querySelector(selector);
    const say = (text) => { $('.sp-message').textContent = text; };

    function draw() {
        const rows = guesses.map(({ word, states }) => `
            <div class="sp-guess" role="img" aria-label="${word}: ${[...word].map((letter, i) => `${letter} ${STATE_NAMES[states[i]]}`).join(', ')}">
                ${[...word].map((letter, i) => `<span data-state="${states[i]}">${letter}</span>`).join('')}
            </div>`);
        if (!over) rows.push(`<div class="sp-guess sp-guess-now">${Array.from({ length: size }, (_, i) => `<span>${current[i] ?? ''}</span>`).join('')}</div>`);
        const left = maxGuesses - guesses.length;
        // Without a painting the board keeps its height: the tries still to come are dots.
        if (!scene && !over) rows.push(...Array(left - 1).fill(`<div class="sp-guess sp-guess-later" aria-hidden="true">${'<span></span>'.repeat(size)}</div>`));
        $('.sp-guesses').innerHTML = `${rows.join('')}${over ? '' : `<p class="sp-left">${left} ${left === 1 ? 'guess' : 'guesses'} left</p>`}`;
        $('[data-count]').textContent = `${guesses.length}/${maxGuesses}`;
        const best = {};
        guesses.forEach(({ word, states }) => [...word].forEach((letter, i) => {
            if (!(RANK[best[letter]] >= RANK[states[i]])) best[letter] = states[i];
        }));
        container.querySelectorAll('.sp-key').forEach((key) => {
            const state = best[key.dataset.key];
            if (!state) return;
            key.dataset.state = state;
            key.setAttribute('aria-label', `${key.dataset.key}, ${STATE_NAMES[state]}`);
        });
    }

    function refuse(text) {
        say(text);
        const row = $('.sp-guess-now');
        row?.classList.remove('sp-shake');
        void row?.offsetWidth; // restarts the animation
        row?.classList.add('sp-shake');
    }

    async function submit() {
        if (current.length !== size) return refuse(`That needs ${size === 5 ? 'five' : size} letters.`);
        const word = current;
        if (validateGuess && word !== target) {
            checking = true;
            say('Checking word…');
            const real = await validateGuess(word).catch(() => true);
            checking = false;
            if (over || destroyed) return undefined;
            if (!real) return refuse('Not a word in the dictionary. Try another one.');
        }
        guesses.push({ word, states: evaluateGuess(word, target) });
        current = '';
        if (word === target) return finish(true);
        if (guesses.length === maxGuesses) return finish(false);
        draw();
        if (scene && guesses.length >= GLOW_AFTER) {
            glowPart(container, scene.current);
            say('Look where the painting glows.');
        } else say('');
        return undefined;
    }

    function press(key) {
        if (over || checking || destroyed) return;
        if (key === 'ENTER') { submit(); return; }
        if (key === 'BACK') current = current.slice(0, -1);
        else if (current.length < size) { startClock(); current += key; }
        draw();
    }

    function onKeydown(event) {
        if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input, textarea')) return;
        if ((event.key === 'Enter' || event.key === ' ') && !current && event.target.closest?.('button, a, summary')) return;
        const key = { Enter: 'ENTER', Backspace: 'BACK' }[event.key] ?? (/^[a-z]$/i.test(event.key) ? event.key.toUpperCase() : null);
        if (!key) return;
        event.preventDefault();
        press(key);
    }

    function startClock() {
        if (clock || over) return;
        clock = setInterval(() => {
            elapsed += 1;
            const left = timeLimitSeconds ? Math.max(timeLimitSeconds - elapsed, 0) : null;
            $('[data-clock]').textContent = formatClock(left ?? elapsed);
            $('[data-clock]').classList.toggle('urgent', left !== null && left <= 10);
            if (left === 0) finish(false, true);
        }, 1000);
    }

    function stop() {
        clearInterval(clock);
        document.removeEventListener('keydown', onKeydown);
    }

    function finish(won, timedOut = false) {
        over = true;
        current = '';
        stop();
        draw();
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let pause = 1000;
        if (won) {
            const full = scene ? paintPart(container, scene.current) : false;
            if (scene) $('.sp-board').classList.add('sp-board-wide');
            say(full ? `${target}! The whole painting is alive.` : `${target}! ${line}`.trim());
            if (scene) pause = calm ? 1200 : full ? 4200 : 2800;
        } else {
            const text = timedOut ? "Time's up!" : 'That was the last guess.';
            say(revealAnswerOnLoss ? `${text} The word was ${target}.` : text);
        }
        container.classList.add('sp-over');
        onComplete({
            won,
            attempts: guesses.length,
            guessStates: guesses.map((g) => g.states),
            timeTakenSeconds: elapsed,
            timedOut,
            settled: new Promise((resolve) => { setTimeout(() => resolve(!destroyed), pause); }),
        });
    }

    $('.sp-keyboard').addEventListener('click', (event) => {
        const key = event.target.closest('.sp-key');
        if (key) press(key.dataset.key);
    });
    document.addEventListener('keydown', onKeydown);
    draw();
    say(scene ? 'The word is something in the painting.' : '');
    if (timeLimitSeconds) startClock();

    return { destroy() { destroyed = true; stop(); } };
}
