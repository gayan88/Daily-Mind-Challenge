/**
 * Bygone page glue (T-301 page + routing, T-302 Daily; session BY-10).
 *
 * Same shape as waypoint-page.js: `trySessionOrGuest()` (the page stays crawlable for a visitor with
 * no session), three mode tabs with one `activeRound` handle that is destroyed on every switch,
 * `?tab=daily|classic|tournament` picks the first tab.
 *
 * Daily (BY-10): one attempt a day (D10) -- the round's result is saved whether or not the set was
 * solved (an unsolved set gets partial points, D6) and shown in a plain result panel. BY-11 replaces
 * the panel with the summary popup + shares and adds XP/streak (once Bygone is in `GAMES`). Classic
 * and Odyssey arrive in BY-12 (their tabs say "coming soon").
 */
import { trySessionOrGuest, showLoggedOutHeader } from '../../app.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { icon } from '../../utils/icons.js';
import { getQueryParam, showToast } from '../../utils/helpers.js';
import { checkPlayedToday } from '../../utils/points.js';
import { trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';
import { playBygoneRound, staticSetHtml } from './bygone-engine.js';
import { getTodayChallenge, recordDailyResult } from './bygone-daily-data.js';

const MODES = ['daily', 'classic', 'tournament'];
const HOW_TO = 'Put each event on the date it happened. Drag a card onto another to swap them, or tap one then the other. You have three checks.';

/** How to Play example: six events from the bank, solved. Fixed here so the page never changes. */
const HTP_EXAMPLE = {
    events: [
        {"id": "battle-of-hastings", "title": "William of Normandy wins the Battle of Hastings", "detail": "The victory began the Norman conquest of England.", "year": 1066, "category": "conflict"},
        {"id": "magna-carta", "title": "King John seals Magna Carta at Runnymede", "detail": "The charter limited the king’s power and became a symbol of the rule of law.", "year": 1215, "category": "politics"},
        {"id": "columbus-reaches-americas", "title": "Columbus’s expedition reaches the Americas", "detail": "His ships landed in the Bahamas after crossing the Atlantic from Spain.", "year": 1492, "category": "exploration"},
        {"id": "declaration-of-independence", "title": "The American Declaration of Independence is adopted", "detail": "The Continental Congress approved it in Philadelphia.", "year": 1776, "category": "politics"},
        {"id": "wright-first-flight", "title": "The Wright brothers make the first powered aeroplane flight", "detail": "Orville flew 12 seconds at Kitty Hawk, North Carolina.", "year": 1903, "category": "inventions"},
        {"id": "apollo-11-moon-landing", "title": "Neil Armstrong and Buzz Aldrin land on the Moon", "detail": "Armstrong spoke of \"one small step for man\".", "year": 1969, "category": "space"},
    ],
};

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Bygone isn't ready yet &mdash; check back soon.</div>`;
}

/** Already played today: the solved timeline (no spoiler -- they've seen the answer). */
async function renderAlreadyPlayedDaily(mount, played) {
    const how = played.won
        ? `solved today's Daily Bygone #${played.challengeId}${played.spotOn ? ' &mdash; Spot On!' : ''}`
        : `played today's Daily Bygone #${played.challengeId} (${played.correct} of 6 on the right date)`;
    mount.innerHTML = `
        <div class="empty-state">${icon('CHECK')} You ${how} (+${played.score.toLocaleString()} points). Come back tomorrow for a new set!</div>
        <div id="bygone-played-set"></div>
    `;
    const challenge = await getTodayChallenge().catch(() => null);
    const holder = mount.querySelector('#bygone-played-set');
    if (!challenge || !holder) return;
    holder.innerHTML = staticSetHtml(challenge.set, { label: "Today's set, solved", className: 'bygone-played-set' });
}

/** Plain result panel after a Daily (the summary popup with shares replaces it in BY-11). */
function resultPanelHtml(result) {
    const line = (label, points) => `
        <div class="bygone-result-line"><span>${label}</span><span>${points < 0 ? '&minus;' : '+'}${Math.abs(points)}</span></div>`;
    const lines = result.won
        ? [
            line('Solving the set', result.completionPoints),
            line(`Solved on check ${result.checksUsed}`, result.checkBonusPoints),
            result.penaltyPoints ? line(`Era Clues (${result.clues})`, result.penaltyPoints) : '',
            result.spotOnPoints ? line('Spot On', result.spotOnPoints) : '',
        ].join('')
        : line(`${result.correct} of 6 on the right date`, result.partialPoints);
    return `
        <div class="bygone-result" data-bygone-result>
            <div class="bygone-result-title">${result.won ? (result.spotOn ? 'Spot On!' : 'All six in place!') : 'Out of checks'}</div>
            <div class="bygone-result-sub">Daily Bygone #${result.challengeId} · ${result.timeTaken}</div>
            ${lines}
            <div class="bygone-result-line bygone-result-total"><span>Total</span><span>${result.score} points</span></div>
        </div>
    `;
}

async function renderDailyMode(mount, uid, profile, setActiveRound) {
    const played = await checkPlayedToday(uid, 'bygone');
    if (played) {
        await renderAlreadyPlayedDaily(mount, played);
        return;
    }
    const challenge = await getTodayChallenge();
    if (!challenge) {
        renderNoPuzzlesSeeded(mount);
        return;
    }
    mount.innerHTML = `
        <h2 class="bygone-title">Daily Bygone #${challenge.challengeId}</h2>
        <p class="bygone-subtitle">${HOW_TO}</p>
        <div id="bygone-round-mount"></div>
        <div id="bygone-result-mount"></div>
    `;
    setActiveRound(playBygoneRound({
        container: watchFirstMove(document.getElementById('bygone-round-mount'), 'bygone'),
        set: challenge.set,
        seed: `daily-${challenge.challengeId}`,
        mode: 'daily',
        onComplete: async ({ won, checksUsed, correct, clues, spotOn, timeTakenSeconds }) => {
            let result;
            try {
                result = await recordDailyResult(uid, profile, { challengeId: challenge.challengeId, won, checksUsed, correct, clues, spotOn, timeTakenSeconds });
            } catch (err) {
                console.error('Saving the Daily Bygone failed', err);
                showToast("Couldn't save this result -- check the browser console");
                return;
            }
            if (!result) return; // already recorded (another tab)
            trackGameCompleted('bygone');
            const holder = document.getElementById('bygone-result-mount');
            if (holder) holder.innerHTML = resultPanelHtml(result);
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderComingSoon(mount, title, text) {
    mount.innerHTML = `
        <h2 class="bygone-title">${title}</h2>
        <div class="empty-state">${text}</div>
    `;
}

function wireModeTabs(uid, profile, initialMode) {
    const tabs = Array.from(document.querySelectorAll('.bygone-mode-tab'));
    const mount = document.getElementById('game-mount');
    let activeRound = null;
    let renderId = 0;

    async function render(mode) {
        const id = ++renderId;
        activeRound?.destroy();
        activeRound = null;
        const setActiveRound = (round) => {
            // A slow load must not mount a round after the player switched tabs.
            if (id !== renderId) round?.destroy();
            else activeRound = round;
        };
        tabs.forEach((tab) => {
            const active = tab.dataset.mode === mode;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
        try {
            if (mode === 'daily') await renderDailyMode(mount, uid, profile, setActiveRound);
            else if (mode === 'classic') renderComingSoon(mount, 'Classic Bygone', 'Pick a theme (science, sport, exploration and more) or a level, as many sets as you like &mdash; coming soon.');
            else renderComingSoon(mount, 'Odyssey', 'Five timed sets in a row, from Easy to Hard &mdash; coming soon.');
        } catch (err) {
            console.error('Bygone failed to load', err);
            if (id === renderId) mount.innerHTML = `<div class="empty-state">Something went wrong loading Bygone &mdash; please refresh the page.</div>`;
        }
    }

    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
}

function renderHowToPlayExample() {
    const holder = document.getElementById('htp-bygone-example');
    if (holder) holder.innerHTML = staticSetHtml(HTP_EXAMPLE, { label: 'A solved Bygone set of six events', className: 'htp-mini-bygone' });
}

async function init() {
    renderHowToPlayExample();
    const session = await trySessionOrGuest();
    const mount = document.getElementById('game-mount');
    if (!session) {
        showLoggedOutHeader();
        renderPlayGate(mount, 'Bygone');
        return;
    }
    const { uid, profile } = session;
    if (profile.isAdmin) {
        renderAdminBlocked(mount);
        return;
    }
    const tab = getQueryParam('tab');
    wireModeTabs(uid, profile, MODES.includes(tab) ? tab : 'daily');
}

init();
