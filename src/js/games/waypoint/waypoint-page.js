/**
 * Waypoint page glue (T-301 page + routing, T-302 Daily; session WP-07).
 *
 * Same shape as pounce-page.js: `openGamePage()` (the page stays crawlable for a visitor with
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
 * Expedition (WP-10): list of active Expeditions → each board against the clock, with the map
 * route (five pins: ✓ solved, ✕ timed out, the current one highlighted, a flag at the end) →
 * inline result + "Next Board" → final popup (banked boards, completion bonus, +25 clean) + shares.
 */
import { openGamePage, renderOrder } from '../open-game-page.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { icon } from '../../utils/icons.js';
import { getQueryParam, showToast, escapeHtml, formatDuration } from '../../utils/helpers.js';
import { getConfig } from '../../utils/config.js';
import { checkPlayedToday, markSharedToFacebook, markSharedWithFriends } from '../../utils/points.js';
import { rewardDailyCompletion } from '../../progression/daily-rewards.js';
import { showPictureStep } from '../../progression/picture-step.js';
import { initGamePage } from '../../progression/game-page.js';
import { trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';
import { playWaypointRound, staticBoardHtml } from './waypoint-engine.js';
import { getTodayChallenge, recordDailyResult } from './waypoint-daily-data.js';
import { getClassicPuzzle, recordClassicResult } from './waypoint-classic-data.js';
import { classicPoints, expeditionBonusFor, EXPEDITION_BOARD_PASS_POINTS, EXPEDITION_BOARD_FAIL_POINTS } from './waypoint-scoring.js';
import {
    listActiveWaypointTournaments, getAttempt, getOrStartAttempt, recordBoardResult, completeTournamentIfNeeded,
    expeditionIsOver, markSharedToFacebook as markExpeditionSharedToFacebook,
    markSharedWithFriends as markExpeditionSharedWithFriends,
} from './waypoint-tournament-data.js';
import { DIFFICULTIES } from './waypoint-generator.js';
import { showWaypointSummaryModal } from './waypoint-summary-modal.js';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const MODES = ['daily', 'classic', 'tournament'];
/** Links in shared results, tagged so Analytics counts the visitors they bring (marketing plan §5). */
const DAILY_SHARE_URL = `${window.location.origin}/waypoint?utm_source=share`;
const CLASSIC_SHARE_URL = `${window.location.origin}/waypoint?tab=classic&utm_source=share`;
const EXPEDITION_SHARE_URL = `${window.location.origin}/waypoint?tab=tournament&utm_source=share`;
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
const ICON_CHECK_SM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const ICON_BONUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const ICON_FLAG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4"/><path d="M4 4h12l-2 4 2 4H4"/></svg>`;
const ICON_CLOCK = `<svg class="waypoint-expedition-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/></svg>`;
const ICON_PIN = `<svg class="waypoint-expedition-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s7-6.3 7-12a7 7 0 0 0-14 0c0 5.7 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>`;
const ICON_STAR = `<svg class="waypoint-expedition-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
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

// The page's shared part (progression/game-page.js), set in wireModeTabs() once there is a player.
let gamePage = null;

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Waypoint isn't ready yet &mdash; check back soon.</div>`;
}

/** Already solved today: the board with its route drawn (no spoiler -- they've drawn it). */
function renderAlreadyPlayedDaily(mount, played) {
    gamePage.setLabel(`#${played.challengeId}`);
    gamePage.renderDailyDone(mount, {
        title: "Today's Waypoint is done!",
        moreLabel: 'Play Classic Waypoint',
        onMore: () => document.querySelector('.waypoint-mode-tab[data-mode="classic"]').click(),
        fold: {
            label: "See today's route",
            html: getTodayChallenge().then((challenge) => staticBoardHtml(challenge.puzzle, {
                line: challenge.puzzle.solution, label: "Today's solved board", className: 'waypoint-played-board',
            })),
        },
    });
}

/** Daily share text: stats only, never the route -- it would spoil the puzzle for friends. */
function shareTextForDaily({ challengeId, size, timeTaken, tips, trueNorth, score }) {
    const tipText = `${tips} tip${tips === 1 ? '' : 's'}`;
    return `📍 Daily Mind Challenge\n\nDaily Waypoint #${challengeId}${trueNorth ? ' — True North! 🧭' : ''}\n🗺️ ${size}×${size} · ${timeTaken} · ${tipText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you find the one route? 👀\n\nPlay today's challenge:\n${DAILY_SHARE_URL}`;
}

/** `early`: today's puzzle is drawn before the player is known (games/open-game-page.js). */
async function renderDailyMode(mount, uid, profile, setActiveRound, early = null) {
    const [played, challenge] = await Promise.all([early ? null : checkPlayedToday(uid, 'waypoint'), getTodayChallenge()]);
    if (early && !early.isCurrent()) return;
    if (played) {
        renderAlreadyPlayedDaily(mount, played);
        return;
    }
    if (!challenge) {
        renderNoPuzzlesSeeded(mount);
        return;
    }

    gamePage.setLabel(`#${challenge.challengeId}`);
    mount.innerHTML = `
        <div id="waypoint-round-mount"></div>
        <p class="waypoint-subtitle game-hint">${HOW_TO}</p>
    `;


    setActiveRound(playWaypointRound({
        container: watchFirstMove(document.getElementById('waypoint-round-mount'), 'waypoint'),
        puzzle: challenge.puzzle,
        mode: 'daily',
        onComplete: async ({ timeTakenSeconds, tips, clears, trueNorth }) => {
            if (early) {
                const session = await early.session;
                if (!session) return;
                ({ uid, profile } = session);
            }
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

            await rewardDailyCompletion(uid); // XP and streak, members and guests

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
                onClose: () => document.querySelector('.waypoint-mode-tab[data-mode="daily"]').click(), // now shows it is done
            });
            showPictureStep(uid, 'waypoint', { feat: trueNorth ? 'True North!' : '' });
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
    gamePage.setLabel('Classic');
    mount.innerHTML = `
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

    gamePage.setLabel(`Classic, ${label}`);
    mount.innerHTML = `
        <div id="waypoint-round-mount"></div>
        <p class="waypoint-subtitle game-hint">${HOW_TO}${walls}</p>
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
            gamePage.refresh();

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

// ---------- Expedition (Tournament) ----------

function formatLimit(seconds) {
    if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
    return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds} sec`;
}

function boardsTotal(results) {
    return results.reduce((sum, r) => sum + (r.passed ? EXPEDITION_BOARD_PASS_POINTS : EXPEDITION_BOARD_FAIL_POINTS), 0);
}

/**
 * The Expedition as a map route: one pin per board (✓ solved, ✕ out of time, the current board
 * highlighted, later ones showing their size), joined by a dashed trail, with a flag at the end.
 * Text labels carry the meaning too, so colour is never the only cue.
 */
function routeHtml(tournament, attempt, currentIndex = -1) {
    const results = attempt?.puzzleResults || [];
    const finished = results.length >= tournament.boards.length;
    const stops = tournament.boards.map((b, i) => {
        const r = results[i];
        const state = r ? (r.passed ? 'passed' : 'failed') : (i === currentIndex ? 'current' : 'ahead');
        const mark = r ? (r.passed ? '✓' : '✕') : String(i + 1);
        const what = r ? (r.passed ? 'solved' : 'out of time') : (i === currentIndex ? 'now' : 'ahead');
        return `
            <li class="waypoint-route-stop waypoint-route-${state}">
                <span class="waypoint-route-pin" aria-hidden="true"><span>${mark}</span></span>
                <span class="waypoint-route-label">${b.size}&times;${b.size}</span>
                <span class="visually-hidden">Board ${i + 1}, ${b.size} by ${b.size}: ${what}.</span>
            </li>`;
    }).join('');
    return `
        <ol class="waypoint-route${finished ? ' waypoint-route-finished' : ''}" aria-label="Expedition route">
            ${stops}
            <li class="waypoint-route-stop waypoint-route-flag">
                <span class="waypoint-route-pin" aria-hidden="true">${ICON_FLAG}</span>
                <span class="waypoint-route-label">Finish</span>
                <span class="visually-hidden">${finished ? 'Finished.' : 'Finish.'}</span>
            </li>
        </ol>`;
}

function shareTextForExpedition(tournament, attempt, score) {
    const results = attempt.puzzleResults || [];
    const route = tournament.boards.map((_, i) => (results[i] ? (results[i].passed ? '✅' : '❌') : '⬜')).join('');
    const { clean } = expeditionBonusFor(tournament, attempt);
    return `📍 Waypoint Expedition complete!${clean ? ' 🧭' : ''}\n\n“${tournament.name}”\nRoute: ${route} 🏁\n⭐ Score: ${score.toLocaleString()} points\n\nCan you reach the flag? 👀\n\nJoin the Expedition:\n${EXPEDITION_SHARE_URL}`;
}

async function renderTournamentMode(mount, uid, profile, setActiveRound) {
    const [tournaments, settings] = await Promise.all([listActiveWaypointTournaments(), getConfig('waypointTournamentSettings')]);
    if (tournaments.length === 0) {
        mount.innerHTML = `
            <h2 class="waypoint-title">Expedition</h2>
            <div class="empty-state">No Expeditions right now. Check back soon!</div>`;
        return;
    }
    const attempts = await Promise.all(tournaments.map((t) => getAttempt(t.id, uid)));

    mount.innerHTML = `
        <h2 class="waypoint-title">Expedition</h2>
        <p class="waypoint-subtitle">Five boards in a row, from 5&times;5 to 8&times;8, each against the clock. A solved board banks ${EXPEDITION_BOARD_PASS_POINTS} points and one that runs out of time banks ${EXPEDITION_BOARD_FAIL_POINTS} &mdash; either way you carry on to the next pin. Reach the flag for the bonus, with 25 more if you solve all five.</p>
        <div class="waypoint-expedition-list">
            ${tournaments.map((t, i) => {
                const attempt = attempts[i];
                const n = t.boards.length;
                let statusLabel = 'Start';
                if (attempt?.completed) statusLabel = 'Completed';
                else if (attempt && expeditionIsOver(t, attempt)) statusLabel = 'Finish';
                else if (attempt && attempt.currentPuzzleIndex > 0) statusLabel = `Continue (board ${attempt.currentPuzzleIndex + 1}/${n})`;
                return `
                    <div class="waypoint-expedition-card">
                        <div class="waypoint-expedition-info">
                            <div class="waypoint-expedition-name">${escapeHtml(t.name)}</div>
                            <div class="waypoint-expedition-meta-row">
                                <span class="waypoint-expedition-meta-item">${ICON_PIN} ${n} Boards</span>
                                <span class="waypoint-expedition-sep">|</span>
                                <span class="waypoint-expedition-meta-item">${ICON_CLOCK} ${formatLimit(settings.timeLimitSeconds)} each</span>
                                <span class="waypoint-expedition-sep">|</span>
                                <span class="waypoint-expedition-meta-item">${ICON_STAR} +${t.completionBonus} Bonus</span>
                            </div>
                            ${attempt && attempt.currentPuzzleIndex > 0 ? routeHtml(t, attempt) : ''}
                        </div>
                        <button class="btn primary" data-play-waypoint-expedition="${t.id}" ${attempt?.completed ? 'disabled' : ''} type="button">${statusLabel}</button>
                    </div>
                `;
            }).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-play-waypoint-expedition]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tournament = tournaments.find((t) => t.id === btn.dataset.playWaypointExpedition);
            playExpeditionBoard(mount, uid, profile, tournament, settings, setActiveRound);
        });
    });
}

/** Awards the Expedition bonus (retry-safe) and shows the final popup. */
async function finishExpedition(mount, uid, profile, tournament, settings, setActiveRound) {
    const result = await completeTournamentIfNeeded(uid, profile, tournament).catch((err) => {
        console.error('finishExpedition failed', err);
        return null;
    });
    const backToList = () => renderTournamentMode(mount, uid, profile, setActiveRound);
    if (!result || !result.bonusAwarded) {
        mount.innerHTML = `
            <div class="empty-state">You reached the flag, but saving your Expedition failed &mdash; check the browser console for the error, then try again.</div>
            <div class="waypoint-actions">
                <button class="btn primary" id="waypoint-expedition-retry-btn" type="button">Try Again</button>
                <button class="btn" id="waypoint-expedition-back-btn" type="button">Back to Expeditions</button>
            </div>
        `;
        showToast("Couldn't save your Expedition");
        document.getElementById('waypoint-expedition-retry-btn').addEventListener('click', () => finishExpedition(mount, uid, profile, tournament, settings, setActiveRound));
        document.getElementById('waypoint-expedition-back-btn').addEventListener('click', backToList);
        return;
    }
    trackGameCompleted('waypoint-tournament');
    gamePage.refresh();

    const results = result.puzzleResults || [];
    const bonus = expeditionBonusFor(tournament, result);
    let currentTotal = boardsTotal(results) + bonus.score;

    mount.innerHTML = `
        <div class="empty-state">${icon('CHECK')} &ldquo;${escapeHtml(tournament.name)}&rdquo; complete!</div>
        ${routeHtml(tournament, result)}
        <div class="waypoint-actions"><button class="btn" id="waypoint-expedition-back-btn" type="button">Back to Expeditions</button></div>
    `;
    document.getElementById('waypoint-expedition-back-btn').addEventListener('click', backToList);

    showWaypointSummaryModal({
        title: bonus.clean ? 'Clean Expedition!' : 'Expedition complete!',
        subtitle: tournament.name,
        celebrate: true,
        breakdown: [
            ...results.map((r, i) => ({
                label: `Board ${i + 1}: ${r.passed ? formatDuration(r.timeTakenSeconds * 1000) : 'out of time'}${r.trueNorth ? ' • True North' : ''}`,
                points: r.passed ? EXPEDITION_BOARD_PASS_POINTS : EXPEDITION_BOARD_FAIL_POINTS,
                icon: r.passed ? ICON_CHECK_SM : undefined,
            })),
            { label: 'Completion bonus', points: bonus.completionBonus, icon: ICON_BONUS },
            { label: 'All five solved', points: bonus.cleanBonus, icon: ICON_COMPASS },
        ],
        totalPoints: currentTotal,
        shareText: shareTextForExpedition(tournament, result, currentTotal),
        communityUrl: FACEBOOK_GROUP_URL,
        shareLink: EXPEDITION_SHARE_URL,
        onShareCommunity: async () => {
            const r = await markExpeditionSharedToFacebook(uid, tournament.id);
            if (r.applied) currentTotal += 20;
            return { applied: r.applied, newScore: currentTotal };
        },
        onShareFriends: async () => {
            const r = await markExpeditionSharedWithFriends(uid, tournament.id);
            if (r.applied) currentTotal += 10;
            return { applied: r.applied, newScore: currentTotal };
        },
    });
    showToast(`Expedition complete! +${currentTotal} points`);
}

async function playExpeditionBoard(mount, uid, profile, tournament, settings, setActiveRound) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    const attempt = await getOrStartAttempt(tournament.id, uid, profile);
    const n = tournament.boards.length;

    if (attempt.completed) {
        mount.innerHTML = `<div class="empty-state">You already finished &ldquo;${escapeHtml(tournament.name)}&rdquo;.</div>${routeHtml(tournament, attempt)}`;
        return;
    }
    if (expeditionIsOver(tournament, attempt)) {
        // Every board was played on an earlier visit but the finish never saved.
        mount.innerHTML = `<div class="loading-text">Saving your Expedition&hellip;</div>`;
        await finishExpedition(mount, uid, profile, tournament, settings, setActiveRound);
        return;
    }

    const boardIndex = attempt.currentPuzzleIndex;
    const puzzle = tournament.boards[boardIndex];
    const walls = puzzle.walls?.length ? ' Thick dark lines are walls.' : '';
    mount.innerHTML = `
        <h2 class="waypoint-title">${escapeHtml(tournament.name)}</h2>
        <p class="waypoint-subtitle">Board ${boardIndex + 1} of ${n} &mdash; ${formatLimit(settings.timeLimitSeconds)} on the clock, starting now.${walls}</p>
        ${routeHtml(tournament, attempt, boardIndex)}
        <div id="waypoint-round-mount"></div>
    `;
    const roundMount = document.getElementById('waypoint-round-mount');

    setActiveRound(playWaypointRound({
        container: watchFirstMove(roundMount, 'waypoint-tournament'),
        puzzle,
        mode: 'expedition',
        timeLimitSeconds: settings.timeLimitSeconds,
        roundLabel: `Board ${boardIndex + 1} of ${n}`,
        onComplete: async ({ won, timeTakenSeconds, tips, trueNorth }) => {
            const updated = await recordBoardResult(tournament, uid, profile, {
                boardIndex, passed: won, timeTakenSeconds, tips, trueNorth,
            }).catch((err) => {
                console.error('recordBoardResult failed', err);
                return null;
            });
            if (!roundMount.isConnected) return; // the player switched tabs meanwhile
            setActiveRound(null);
            if (!updated) {
                mount.innerHTML = `<div class="empty-state">Couldn't save this board's result &mdash; check the browser console, then try again.</div>`;
                showToast("Couldn't save this board's result");
                return;
            }
            trackGameCompleted('waypoint-tournament');
            gamePage.refresh();

            if (expeditionIsOver(tournament, updated)) {
                await finishExpedition(mount, uid, profile, tournament, settings, setActiveRound);
                return;
            }
            const points = won ? EXPEDITION_BOARD_PASS_POINTS : EXPEDITION_BOARD_FAIL_POINTS;
            mount.innerHTML = `
                <div class="empty-state">Board ${boardIndex + 1} ${won ? `solved${trueNorth ? ' &mdash; True North \u{1F9ED}' : ''}` : 'ran out of time'} (+${points} points).</div>
                ${routeHtml(tournament, updated, updated.currentPuzzleIndex)}
                <div class="waypoint-actions">
                    <button class="btn primary" id="waypoint-expedition-next-btn" type="button">Next Board</button>
                </div>
            `;
            document.getElementById('waypoint-expedition-next-btn').addEventListener('click', () => playExpeditionBoard(mount, uid, profile, tournament, settings, setActiveRound));
        },
    }));
}

function wireModeTabs(player, initialMode, early) {
    const tabs = Array.from(document.querySelectorAll('.waypoint-mode-tab'));
    const mount = document.getElementById('game-mount');
    let activeRound = null;
    const order = renderOrder(player, early);

    function setActiveRound(round) {
        activeRound = round;
    }

    async function render(mode) {
        if (order.stopped) return;
        const turn = order.next(mode);
        activeRound?.destroy();
        activeRound = null;
        tabs.forEach((tab) => {
            const active = tab.dataset.mode === mode;
            tab.classList.toggle('active', active);
            tab.setAttribute('aria-selected', String(active));
        });
        gamePage.setLabel('');
        mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
        const who = await turn.player();
        if (!who) return;
        const { uid, profile } = who;
        try {
            if (mode === 'daily') await renderDailyMode(mount, uid, profile, (round) => {
                // A slow load must not mount a round after the player switched tabs.
                if (!turn.isCurrent()) round?.destroy();
                else setActiveRound(round);
            }, who.early);
            else if (mode === 'classic') renderClassicMode(mount, uid, profile, (round) => {
                if (!turn.isCurrent()) round?.destroy();
                else setActiveRound(round);
            });
            else await renderTournamentMode(mount, uid, profile, (round) => {
                if (!turn.isCurrent()) round?.destroy();
                else setActiveRound(round);
            });
        } catch (err) {
            console.error('Waypoint failed to load', err);
            if (turn.isCurrent()) mount.innerHTML = `<div class="empty-state">Something went wrong loading Waypoint &mdash; please refresh the page.</div>`;
        }
    }

    gamePage = initGamePage({ player, gameId: 'waypoint' });
    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
    return {
        stop() { order.stop(); activeRound?.destroy(); },
        dailyAgain() { if (order.isEarlyPuzzle()) render('daily'); },
    };
}

function renderHowToPlayExample() {
    const holder = document.getElementById('htp-waypoint-example');
    if (holder) {
        holder.innerHTML = staticBoardHtml(HTP_EXAMPLE, {
            line: HTP_EXAMPLE.solution, label: 'A solved 5 by 5 Waypoint board', className: 'htp-mini-waypoint',
        });
    }
}

function init() {
    renderHowToPlayExample();
    const mount = document.getElementById('game-mount');
    const tab = getQueryParam('tab');
    openGamePage({
        game: 'waypoint',
        mode: MODES.includes(tab) ? tab : 'daily',
        wireModeTabs,
        onNoPlayer: () => renderPlayGate(mount, 'Waypoint'),
        onAdmin: () => renderAdminBlocked(mount),
    });
}

init();
