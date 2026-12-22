/**
 * Waypoint page glue (T-301 page + routing, T-302 Daily; session WP-07).
 *
 * Same shape as pounce-page.js: `trySessionOrGuest()` (the page stays crawlable for a visitor with
 * no session), three mode tabs with one `activeRound` handle that is destroyed on every switch,
 * `?tab=daily|classic|tournament` picks the first tab.
 *
 * Still to come (docs/next-three-games-plan.md section 9):
 *   - WP-08: summary popup + share bonuses, XP/streak, firestore.rules for every collection, the
 *     game in GAMES (with `launched: false`), tiles. Until then a Daily solve is saved to
 *     gameScores and shown in a plain result panel here.
 *   - WP-09 / WP-10: Classic and the Expedition (their tabs show a "coming" note for now).
 */
import { trySessionOrGuest, showLoggedOutHeader } from '../../app.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { icon } from '../../utils/icons.js';
import { getQueryParam, showToast } from '../../utils/helpers.js';
import { checkPlayedToday } from '../../utils/points.js';
import { trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';
import { playWaypointRound, staticBoardHtml } from './waypoint-engine.js';
import { getTodayChallenge, recordDailyResult } from './waypoint-daily-data.js';

const MODES = ['daily', 'classic', 'tournament'];

const HOW_TO = 'Draw one line from 1 through every cell, passing the numbered pins in order. Drag from 1 (or the end of your line); drag back to undo a step.';

/**
 * How to Play example: a solved 5×5, its route drawn. Generated once
 * (`generatePuzzle({ difficulty: 'easy', size: 5, seed: 'htp-example' })`) and pasted here so the
 * page's static content never changes.
 */
const HTP_EXAMPLE = {
    size: 5,
    checkpoints: [
        { x: 0, y: 0, n: 1 }, { x: 2, y: 4, n: 2 }, { x: 4, y: 4, n: 3 }, { x: 4, y: 1, n: 4 },
        { x: 3, y: 1, n: 5 }, { x: 1, y: 2, n: 6 }, { x: 2, y: 0, n: 7 }, { x: 1, y: 1, n: 8 },
    ],
    walls: [],
    solution: [0, 5, 10, 15, 20, 21, 22, 23, 24, 19, 14, 9, 4, 3, 8, 13, 18, 17, 16, 11, 12, 7, 2, 1, 6],
};

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Waypoint isn't ready yet &mdash; check back soon.</div>`;
}

/** Already solved today: the board with its route drawn (no spoiler -- they've drawn it). */
async function renderAlreadyPlayedDaily(mount, played) {
    mount.innerHTML = `
        <div class="empty-state">
            ${icon('CHECK')} You already solved today's Daily Waypoint #${played.challengeId} (+${played.score.toLocaleString()} points)${played.trueNorth ? ' &mdash; True North!' : ''}. Come back tomorrow for a new board!
        </div>
        <div id="waypoint-played-board"></div>
    `;
    const challenge = await getTodayChallenge().catch(() => null);
    const holder = mount.querySelector('#waypoint-played-board');
    if (!challenge || !holder) return;
    holder.innerHTML = staticBoardHtml(challenge.puzzle, {
        line: challenge.puzzle.solution, label: "Today's solved board", className: 'waypoint-played-board',
    });
}

/** Plain result panel after a Daily solve (the summary popup with shares replaces it in WP-08). */
function resultPanelHtml(result) {
    const line = (label, points) => `
        <div class="waypoint-result-line"><span>${label}</span><span>${points < 0 ? '&minus;' : '+'}${Math.abs(points)}</span></div>`;
    return `
        <div class="waypoint-result" data-waypoint-result>
            <div class="waypoint-result-title">${result.trueNorth ? 'True North! 🧭' : 'Route complete!'}</div>
            <div class="waypoint-result-sub">Daily Waypoint #${result.challengeId} · ${result.timeTaken}</div>
            ${line('Solving the board', result.completionPoints)}
            ${line('Speed bonus', result.timeBonusPoints)}
            ${result.penaltyPoints ? line(`Route Tips (${result.tips})`, result.penaltyPoints) : ''}
            ${result.trueNorthPoints ? line('True North', result.trueNorthPoints) : ''}
            <div class="waypoint-result-line waypoint-result-total"><span>Total</span><span>${result.score} points</span></div>
        </div>
    `;
}

async function renderDailyMode(mount, uid, profile, setActiveRound) {
    const played = await checkPlayedToday(uid, 'waypoint');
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
        <h2 class="waypoint-title">Daily Waypoint #${challenge.challengeId}</h2>
        <p class="waypoint-subtitle">${HOW_TO}</p>
        <div id="waypoint-round-mount"></div>
        <div id="waypoint-result-mount"></div>
    `;

    setActiveRound(playWaypointRound({
        container: watchFirstMove(document.getElementById('waypoint-round-mount'), 'waypoint'),
        puzzle: challenge.puzzle,
        mode: 'daily',
        onComplete: async ({ timeTakenSeconds, tips, clears, trueNorth }) => {
            let result;
            try {
                result = await recordDailyResult(uid, profile, {
                    challengeId: challenge.challengeId, timeTakenSeconds, tips, clears, trueNorth,
                });
            } catch (err) {
                console.error('Saving the Daily Waypoint failed', err);
                showToast("Couldn't save this result -- check the browser console");
                return;
            }
            if (!result) return; // already recorded (another tab)
            trackGameCompleted('waypoint');
            const holder = document.getElementById('waypoint-result-mount');
            if (holder) holder.innerHTML = resultPanelHtml(result);
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderComingSoon(mount, title, text) {
    mount.innerHTML = `
        <h2 class="waypoint-title">${title}</h2>
        <div class="empty-state">${text}</div>
    `;
}

function wireModeTabs(uid, profile, initialMode) {
    const tabs = Array.from(document.querySelectorAll('.waypoint-mode-tab'));
    const mount = document.getElementById('game-mount');
    let activeRound = null;
    let renderId = 0;

    function setActiveRound(round) {
        activeRound = round;
    }

    async function render(mode) {
        const id = ++renderId;
        activeRound?.destroy();
        activeRound = null;
        tabs.forEach((tab) => {
            const active = tab.dataset.mode === mode;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
        try {
            if (mode === 'daily') await renderDailyMode(mount, uid, profile, (round) => {
                // A slow load must not mount a round after the player switched tabs.
                if (id !== renderId) round?.destroy();
                else setActiveRound(round);
            });
            else if (mode === 'classic') renderComingSoon(mount, 'Classic Waypoint', 'Easy 5&times;5, Medium 6&times;6 and Hard 8&times;8 boards, as many as you like &mdash; coming soon.');
            else renderComingSoon(mount, 'Expedition', 'Five timed boards from 5&times;5 to 8&times;8, one map route &mdash; coming soon.');
        } catch (err) {
            console.error('Waypoint failed to load', err);
            if (id === renderId) mount.innerHTML = `<div class="empty-state">Something went wrong loading Waypoint &mdash; please refresh the page.</div>`;
        }
    }

    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
}

function renderHowToPlayExample() {
    const holder = document.getElementById('htp-waypoint-example');
    if (holder) {
        holder.innerHTML = staticBoardHtml(HTP_EXAMPLE, {
            line: HTP_EXAMPLE.solution, label: 'A solved 5 by 5 Waypoint board', className: 'htp-mini-waypoint',
        });
    }
}

async function init() {
    renderHowToPlayExample();
    const session = await trySessionOrGuest();
    const mount = document.getElementById('game-mount');
    if (!session) {
        showLoggedOutHeader();
        renderPlayGate(mount, 'Waypoint');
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
