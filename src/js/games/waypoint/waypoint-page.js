/**
 * Waypoint page glue (T-301 page + routing, T-302 Daily; session WP-07).
 *
 * Same shape as pounce-page.js: `trySessionOrGuest()` (the page stays crawlable for a visitor with
 * no session), three mode tabs with one `activeRound` handle that is destroyed on every switch,
 * `?tab=daily|classic|tournament` picks the first tab.
 *
 * Daily (WP-08): save → XP + streak for registered players → summary popup with the two share
 * bonuses. Shared links carry `?utm_source=share` (docs/marketing-plan.md section 5), so Google
 * Analytics shows the players that shared results bring in. Share text never shows the route.
 *
 * Classic (WP-09): difficulty picker → round → popup → "Next … Board" / "Choose another level";
 * boards the player hasn't solved come first.
 *
 * Still to come: the Expedition screens (WP-10; its tab says "coming soon" -- the data layer,
 * waypoint-tournament-data.js, is done).
 */
import { trySessionOrGuest, showLoggedOutHeader } from '../../app.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { icon } from '../../utils/icons.js';
import { getQueryParam, showToast } from '../../utils/helpers.js';
import { checkPlayedToday, checkPlayedTodayAll, markSharedToFacebook, markSharedWithFriends } from '../../utils/points.js';
import { awardDailyCompletionXp } from '../../progression/xp-service.js';
import { summarizeDailyDay } from '../../progression/progression-service.js';
import { advanceStreakForDailyCompletion } from '../../progression/streak-service.js';
import { trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';
import { playWaypointRound, staticBoardHtml } from './waypoint-engine.js';
import { getTodayChallenge, recordDailyResult } from './waypoint-daily-data.js';
import { getClassicPuzzle, recordClassicResult } from './waypoint-classic-data.js';
import { classicPoints } from './waypoint-scoring.js';
import { DIFFICULTIES } from './waypoint-generator.js';
import { showWaypointSummaryModal } from './waypoint-summary-modal.js';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const MODES = ['daily', 'classic', 'tournament'];
/** Links in shared results, tagged so Analytics counts the visitors they bring (marketing plan §5). */
const DAILY_SHARE_URL = `${window.location.origin}/waypoint?utm_source=share`;
const CLASSIC_SHARE_URL = `${window.location.origin}/waypoint?tab=classic&utm_source=share`;
const CLASSIC_LEVELS = ['easy', 'medium', 'hard'];
const DIFFICULTY_BLURB = {
    easy: 'A quick warm-up route.',
    medium: 'A longer route, fewer pins.',
    hard: 'The biggest board, with walls.',
};

// Outlined line icons for the points breakdown (same set as pounce-page.js).
const ICON_GRID = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`;
const ICON_STOPWATCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="9" y1="2.5" x2="15" y2="2.5"/></svg>`;
const ICON_MINUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`;
const ICON_COMPASS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`;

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

/** Daily share text: stats only, never the route -- it would spoil the puzzle for friends. */
function shareTextForDaily({ challengeId, size, timeTaken, tips, trueNorth, score }) {
    const tipText = `${tips} tip${tips === 1 ? '' : 's'}`;
    return `📍 Daily Mind Challenge\n\nDaily Waypoint #${challengeId}${trueNorth ? ' — True North! 🧭' : ''}\n🗺️ ${size}×${size} · ${timeTaken} · ${tipText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you find the one route? 👀\n\nPlay today's challenge:\n${DAILY_SHARE_URL}`;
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

            // Progression XP + streak for registered players, checked after the write so it
            // includes this completion (same as pounce-page.js). While Waypoint is hidden,
            // checkPlayedTodayAll() leaves it out of the "any 5 Dailies" count.
            if (profile.kind === 'registered') {
                const playedToday = await checkPlayedTodayAll(uid);
                const { fullDay, flawlessDay } = summarizeDailyDay(playedToday);
                await awardDailyCompletionXp(uid, fullDay, flawlessDay);
                await advanceStreakForDailyCompletion(uid);
            }

            showWaypointSummaryModal({
                title: 'Route complete!',
                subtitle: `Daily Waypoint #${challenge.challengeId} · ${result.timeTaken}`,
                celebrate: true,
                trueNorth,
                breakdown: [
                    { label: 'Solving the board', points: result.completionPoints, icon: ICON_GRID },
                    { label: 'Speed bonus', points: result.timeBonusPoints, icon: ICON_STOPWATCH },
                    { label: `Route Tips (${tips})`, points: result.penaltyPoints, icon: ICON_MINUS },
                    { label: 'True North', points: result.trueNorthPoints, icon: ICON_COMPASS },
                ],
                totalPoints: result.score,
                shareText: shareTextForDaily({
                    challengeId: challenge.challengeId, size: challenge.puzzle.size, timeTaken: result.timeTaken,
                    tips, trueNorth, score: result.score,
                }),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: DAILY_SHARE_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'waypoint', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'waypoint', result.gameDate),
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

// ---------- Classic ----------

function shareTextForClassic({ difficulty, size, timeTaken, tips, trueNorth, score }) {
    const tipText = `${tips} tip${tips === 1 ? '' : 's'}`;
    return `📍 Daily Mind Challenge\n\nClassic Waypoint — ${DIFFICULTIES[difficulty].label}${trueNorth ? ' — True North! 🧭' : ''}\n🗺️ ${size}×${size} · ${timeTaken} · ${tipText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you find the one route? 👀\n\nPlay here:\n${CLASSIC_SHARE_URL}`;
}

/** Difficulty buttons for Classic, each with its best possible score. */
function renderDifficultyPicker(mount, onPick) {
    mount.innerHTML = `
        <h2 class="waypoint-title">Classic Waypoint</h2>
        <p class="waypoint-subtitle">Pick a level for a new board. Play as many as you like &mdash; boards you haven't solved come first.</p>
        <div class="waypoint-difficulty-picker">
            ${CLASSIC_LEVELS.map((difficulty) => {
                const d = DIFFICULTIES[difficulty];
                const best = classicPoints({ timeTakenSeconds: 0, tips: 0, trueNorth: true, difficulty }).score;
                return `
                <button class="waypoint-difficulty-btn" data-difficulty="${difficulty}" type="button">
                    <span class="waypoint-difficulty-text">
                        <span class="waypoint-difficulty-name">${d.label} &middot; ${d.size}&times;${d.size}</span>
                        <span class="waypoint-difficulty-blurb">${DIFFICULTY_BLURB[difficulty]}</span>
                    </span>
                    <span class="waypoint-difficulty-points">up to ${best} pts</span>
                </button>`;
            }).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-difficulty]').forEach((btn) => {
        btn.addEventListener('click', () => onPick(btn.dataset.difficulty));
    });
}

function renderClassicNotReady(mount, difficulty, onBack) {
    mount.innerHTML = `
        <div class="empty-state">No ${DIFFICULTIES[difficulty].label.toLowerCase()} boards are ready yet &mdash; check back soon.</div>
        <div class="waypoint-actions"><button class="btn" id="waypoint-back-btn" type="button">Choose another level</button></div>
    `;
    document.getElementById('waypoint-back-btn').addEventListener('click', onBack);
}

async function playClassicRound(mount, uid, profile, difficulty, setActiveRound, lastPuzzleId = null) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    const back = () => renderClassicMode(mount, uid, profile, setActiveRound);
    const data = await getClassicPuzzle(uid, difficulty, lastPuzzleId);
    if (!data) {
        renderClassicNotReady(mount, difficulty, back);
        return;
    }
    const { puzzle, puzzleId } = data;
    const label = DIFFICULTIES[difficulty].label;
    const walls = puzzle.walls.length ? ' A thick dark line is a wall: the route can\'t cross it.' : '';

    mount.innerHTML = `
        <h2 class="waypoint-title">Classic Waypoint &mdash; ${label}</h2>
        <p class="waypoint-subtitle">${HOW_TO}${walls}</p>
        <div id="waypoint-round-mount"></div>
    `;
    const playAgain = () => playClassicRound(mount, uid, profile, difficulty, setActiveRound, puzzleId);
    const roundMount = document.getElementById('waypoint-round-mount');

    setActiveRound(playWaypointRound({
        container: watchFirstMove(roundMount, 'waypoint-classic'),
        puzzle,
        mode: 'classic',
        onComplete: async ({ timeTakenSeconds, tips, clears, trueNorth }) => {
            const result = await recordClassicResult(uid, profile, { puzzleId, difficulty, timeTakenSeconds, tips, clears, trueNorth });
            if (!result) {
                showToast("Couldn't save this result -- check the browser console");
                return;
            }
            trackGameCompleted('waypoint-classic');

            showWaypointSummaryModal({
                title: 'Route complete!',
                subtitle: `Classic Waypoint — ${label} · ${result.timeTaken}`,
                celebrate: true,
                trueNorth,
                breakdown: [
                    { label: 'Solving the board', points: result.completionPoints, icon: ICON_GRID },
                    { label: 'Speed bonus', points: result.timeBonusPoints, icon: ICON_STOPWATCH },
                    { label: `Route Tips (${tips})`, points: result.penaltyPoints, icon: ICON_MINUS },
                    { label: 'True North', points: result.trueNorthPoints, icon: ICON_COMPASS },
                ],
                totalPoints: result.score,
                shareText: shareTextForClassic({ difficulty, size: puzzle.size, timeTaken: result.timeTaken, tips, trueNorth, score: result.score }),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: CLASSIC_SHARE_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'waypoint-classic', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'waypoint-classic', result.gameDate),
                onClose: () => {
                    if (!roundMount.isConnected) return; // the player switched tabs meanwhile
                    setActiveRound(null);
                    mount.innerHTML = `
                        <div class="empty-state">${icon('CHECK')} ${label} board solved (+${result.score.toLocaleString()} points).</div>
                        <div class="waypoint-actions">
                            <button class="btn primary" id="waypoint-classic-again-btn" type="button">Next ${label} Board</button>
                            <button class="btn" id="waypoint-back-btn" type="button">Choose another level</button>
                        </div>
                    `;
                    document.getElementById('waypoint-classic-again-btn').addEventListener('click', playAgain);
                    document.getElementById('waypoint-back-btn').addEventListener('click', back);
                },
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderClassicMode(mount, uid, profile, setActiveRound) {
    renderDifficultyPicker(mount, (difficulty) => playClassicRound(mount, uid, profile, difficulty, setActiveRound));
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
            else if (mode === 'classic') renderClassicMode(mount, uid, profile, (round) => {
                if (id !== renderId) round?.destroy();
                else setActiveRound(round);
            });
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
