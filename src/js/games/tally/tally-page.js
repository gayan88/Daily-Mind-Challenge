/**
 * Tally page glue (T-301 page + routing, T-302 Daily; session TA-07).
 *
 * Same shape as waypoint-page.js: `openGamePage()` (the page stays crawlable for a visitor with
 * no session), three mode tabs with one `activeRound` handle that is destroyed on every switch,
 * `?tab=daily|classic|tournament` picks the first tab.
 *
 * Daily (TA-08): save → XP + streak for registered players → summary popup with the two share
 * bonuses. Shared links carry `?utm_source=share` (docs/marketing-plan.md section 5). Share text
 * never shows the working.
 *
 * Classic (TA-09): level picker → round → popup → "Next … Board" / "Choose another level"; boards
 * the player hasn't solved come first.
 *
 * Number Run (TA-10): list of active runs → each board against the clock, with the progress row
 * (five tile badges: ✓ solved, ✕ out of time, the current one highlighted, a finish badge) → inline
 * result + "Next Board" → final popup (banked boards, completion bonus, +25 clean) + shares.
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
import { playTallyRound, staticBoardHtml } from './tally-engine.js';
import { replay } from './tally-solver.js';
import { getTodayChallenge, recordDailyResult } from './tally-daily-data.js';
import { getClassicPuzzle, recordClassicResult } from './tally-classic-data.js';
import { classicPoints, runBonusFor, RUN_BOARD_PASS_POINTS, RUN_BOARD_FAIL_POINTS } from './tally-scoring.js';
import {
    listActiveTallyTournaments, getAttempt, getOrStartAttempt, recordBoardResult, runIsOver, completeTournamentIfNeeded,
    markSharedToFacebook as markRunSharedToFacebook, markSharedWithFriends as markRunSharedWithFriends,
} from './tally-tournament-data.js';
import { DIFFICULTIES } from './tally-generator.js';
import { showTallySummaryModal } from './tally-summary-modal.js';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const MODES = ['daily', 'classic', 'tournament'];
/** Links in shared results, tagged so Analytics counts the visitors they bring (marketing plan §5). */
const DAILY_SHARE_URL = `${window.location.origin}/tally?utm_source=share`;
const CLASSIC_SHARE_URL = `${window.location.origin}/tally?tab=classic&utm_source=share`;
const RUN_SHARE_URL = `${window.location.origin}/tally?tab=tournament&utm_source=share`;
const CLASSIC_LEVELS = ['easy', 'medium', 'hard'];
const DIFFICULTY_BLURB = {
    easy: 'Targets up to 100, in two or three joins.',
    medium: 'Bigger targets: you’ll need × or ÷.',
    hard: 'A 4×4 board with only a few ways in.',
};

// Outlined line icons for the points breakdown (same set as waypoint-page.js).
const ICON_TARGET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`;
const ICON_STOPWATCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="9" y1="2.5" x2="15" y2="2.5"/></svg>`;
const ICON_MINUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`;
const ICON_CHECK_SM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const ICON_BONUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const ICON_FLAG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4"/><path d="M4 4h12l-2 4 2 4H4"/></svg>`;
const ICON_CLOCK = `<svg class="tally-run-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/></svg>`;
const ICON_TILES = `<svg class="tally-run-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`;
const ICON_STAR = `<svg class="tally-run-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const ICON_BULLSEYE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l7-7"/><path d="M16 5h3v3"/></svg>`;

const HOW_TO = 'Join a tile with a neighbour using + − × ÷ to make the target. Tap a tile, an operator, then a tile next to it.';

/**
 * How to Play example: an Easy 3×3 (`generatePuzzle({ difficulty: 'easy', seed: 'htp-example-6' })`),
 * pasted here so the page's static content never changes: 6 + 3 = 9, then 9 × 9 = 81.
 */
const HTP_EXAMPLE = {
    size: 3,
    tiles: [4, 10, 6, 6, 7, 8, 3, 9, 75],
    target: 81,
    solution: [{ from: 3, to: 6, op: '+', value: 9 }, { from: 7, to: 6, op: '×', value: 81 }],
};

/** The board after the solution's joins, with the winning tile (for "already solved" and How to Play). */
function solvedTiles(puzzle) {
    const r = replay(puzzle, puzzle.solution || []);
    const last = puzzle.solution?.[puzzle.solution.length - 1];
    return { tiles: r.tiles, hit: last ? last.to : -1 };
}

// The page's shared part (progression/game-page.js), set in wireModeTabs() once there is a player.
let gamePage = null;

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Tally isn't ready yet &mdash; check back soon.</div>`;
}

/** Already solved today: the board as one shortest solution leaves it (no spoiler -- they've solved it). */
function renderAlreadyPlayedDaily(mount, played) {
    gamePage.setLabel(`#${played.challengeId}`);
    gamePage.renderDailyDone(mount, {
        title: "Today's Tally is done!",
        moreLabel: 'Play Classic Tally',
        onMore: () => document.querySelector('.tally-mode-tab[data-mode="classic"]').click(),
        fold: {
            label: "See today's solved board",
            html: getTodayChallenge().then((challenge) => {
                const { tiles, hit } = solvedTiles(challenge.puzzle);
                return staticBoardHtml(challenge.puzzle, { tiles, hit, label: "Today's solved board", className: 'tally-played-board' });
            }),
        },
    });
}

/** Daily share text: stats only, never the working -- it would spoil the puzzle for friends. */
function shareTextForDaily({ challengeId, target, timeTaken, joins, nudges, bullseye, score }) {
    const nudgeText = `${nudges} Nudge${nudges === 1 ? '' : 's'}`;
    return `🎯 Daily Mind Challenge\n\nDaily Tally #${challengeId}${bullseye ? ' — Bullseye! 🎯' : ''}\n🔢 Made ${target} in ${joins} join${joins === 1 ? '' : 's'} · ${timeTaken} · ${nudgeText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you make it? 👀\n\nPlay today's challenge:\n${DAILY_SHARE_URL}`;
}

/** `early`: today's puzzle is drawn before the player is known (games/open-game-page.js). */
async function renderDailyMode(mount, uid, profile, setActiveRound, early = null) {
    const [played, challenge] = await Promise.all([early ? null : checkPlayedToday(uid, 'tally'), getTodayChallenge()]);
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
        <div id="tally-round-mount"></div>
        <p class="tally-subtitle game-hint">${HOW_TO}</p>
    `;

    setActiveRound(playTallyRound({
        container: watchFirstMove(document.getElementById('tally-round-mount'), 'tally'),
        puzzle: challenge.puzzle,
        mode: 'daily',
        onComplete: async ({ timeTakenSeconds, joins, nudges, restarts, bullseye }) => {
            if (early) {
                const session = await early.session;
                if (!session) return;
                ({ uid, profile } = session);
            }
            let result;
            try {
                result = await recordDailyResult(uid, profile, {
                    challengeId: challenge.challengeId, timeTakenSeconds, joins, nudges, restarts, bullseye,
                });
            } catch (err) {
                console.error('Saving the Daily Tally failed', err);
                showToast("Couldn't save this result -- check the browser console");
                return;
            }
            if (!result) return; // already recorded (another tab)
            trackGameCompleted('tally');

            await rewardDailyCompletion(uid); // XP and streak, members and guests

            showTallySummaryModal({
                title: `${challenge.puzzle.target}! Target made`,
                subtitle: `Daily Tally #${challenge.challengeId} · ${result.timeTaken}`,
                celebrate: true,
                bullseye,
                breakdown: [
                    { label: 'Making the target', points: result.completionPoints, icon: ICON_TARGET },
                    { label: 'Speed bonus', points: result.timeBonusPoints, icon: ICON_STOPWATCH },
                    { label: `Nudges (${nudges})`, points: result.penaltyPoints, icon: ICON_MINUS },
                    { label: 'Bullseye', points: result.bullseyePoints, icon: ICON_BULLSEYE },
                ],
                totalPoints: result.score,
                shareText: shareTextForDaily({
                    challengeId: challenge.challengeId, target: challenge.puzzle.target, timeTaken: result.timeTaken,
                    joins, nudges, bullseye, score: result.score,
                }),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: DAILY_SHARE_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'tally', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'tally', result.gameDate),
                onClose: () => document.querySelector('.tally-mode-tab[data-mode="daily"]').click(), // now shows it is done
            });
            showPictureStep(uid, 'tally', { feat: bullseye ? 'Bullseye!' : '' });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

// ---------- Classic ----------

function shareTextForClassic({ difficulty, target, timeTaken, joins, nudges, bullseye, score }) {
    const nudgeText = `${nudges} Nudge${nudges === 1 ? '' : 's'}`;
    return `🎯 Daily Mind Challenge\n\nClassic Tally — ${DIFFICULTIES[difficulty].label}${bullseye ? ' — Bullseye! 🎯' : ''}\n🔢 Made ${target} in ${joins} join${joins === 1 ? '' : 's'} · ${timeTaken} · ${nudgeText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you make it? 👀\n\nPlay here:\n${CLASSIC_SHARE_URL}`;
}

/** Level buttons for Classic, each with its best possible score. */
function renderDifficultyPicker(mount, onPick) {
    gamePage.setLabel('Classic');
    mount.innerHTML = `
        <p class="tally-subtitle">Pick a level for a new board. Play as many as you like &mdash; boards you haven't solved come first.</p>
        <div class="tally-difficulty-picker">
            ${CLASSIC_LEVELS.map((difficulty) => {
                const d = DIFFICULTIES[difficulty];
                const best = classicPoints({ timeTakenSeconds: 0, nudges: 0, bullseye: true, difficulty }).score;
                return `
                <button class="tally-difficulty-btn" data-difficulty="${difficulty}" type="button">
                    <span class="tally-difficulty-text">
                        <span class="tally-difficulty-name">${d.label} &middot; ${d.size}&times;${d.size}</span>
                        <span class="tally-difficulty-blurb">${DIFFICULTY_BLURB[difficulty]}</span>
                    </span>
                    <span class="tally-difficulty-points">up to ${best} pts</span>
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
        <div class="tally-actions"><button class="btn" id="tally-back-btn" type="button">Choose another level</button></div>
    `;
    document.getElementById('tally-back-btn').addEventListener('click', onBack);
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

    gamePage.setLabel(`Classic, ${label}`);
    mount.innerHTML = `
        <div id="tally-round-mount"></div>
        <p class="tally-subtitle game-hint">${HOW_TO}</p>
    `;
    const playAgain = () => playClassicRound(mount, uid, profile, difficulty, setActiveRound, puzzleId);
    const roundMount = document.getElementById('tally-round-mount');

    setActiveRound(playTallyRound({
        container: watchFirstMove(roundMount, 'tally-classic'),
        puzzle,
        mode: 'classic',
        onComplete: async ({ timeTakenSeconds, joins, nudges, restarts, bullseye }) => {
            const result = await recordClassicResult(uid, profile, { puzzleId, difficulty, timeTakenSeconds, joins, nudges, restarts, bullseye });
            if (!result) {
                showToast("Couldn't save this result -- check the browser console");
                return;
            }
            trackGameCompleted('tally-classic');
            gamePage.refresh();

            showTallySummaryModal({
                title: `${puzzle.target}! Target made`,
                subtitle: `Classic Tally — ${label} · ${result.timeTaken}`,
                celebrate: true,
                bullseye,
                breakdown: [
                    { label: 'Making the target', points: result.completionPoints, icon: ICON_TARGET },
                    { label: 'Speed bonus', points: result.timeBonusPoints, icon: ICON_STOPWATCH },
                    { label: `Nudges (${nudges})`, points: result.penaltyPoints, icon: ICON_MINUS },
                    { label: 'Bullseye', points: result.bullseyePoints, icon: ICON_BULLSEYE },
                ],
                totalPoints: result.score,
                shareText: shareTextForClassic({ difficulty, target: puzzle.target, timeTaken: result.timeTaken, joins, nudges, bullseye, score: result.score }),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: CLASSIC_SHARE_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'tally-classic', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'tally-classic', result.gameDate),
                onClose: () => {
                    if (!roundMount.isConnected) return; // the player switched tabs meanwhile
                    setActiveRound(null);
                    mount.innerHTML = `
                        <div class="empty-state">${icon('CHECK')} ${label} board solved (+${result.score.toLocaleString()} points).</div>
                        <div class="tally-actions">
                            <button class="btn primary" id="tally-classic-again-btn" type="button">Next ${label} Board</button>
                            <button class="btn" id="tally-back-btn" type="button">Choose another level</button>
                        </div>
                    `;
                    document.getElementById('tally-classic-again-btn').addEventListener('click', playAgain);
                    document.getElementById('tally-back-btn').addEventListener('click', back);
                },
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderClassicMode(mount, uid, profile, setActiveRound) {
    renderDifficultyPicker(mount, (difficulty) => playClassicRound(mount, uid, profile, difficulty, setActiveRound));
}

// ---------- Number Run (Tournament) ----------

function formatLimit(seconds) {
    if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
    return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds} sec`;
}

function boardsTotal(results) {
    return results.reduce((sum, r) => sum + (r.passed ? RUN_BOARD_PASS_POINTS : RUN_BOARD_FAIL_POINTS), 0);
}

/**
 * The run's progress: one tile badge per board (✓ solved, ✕ out of time, the current board
 * highlighted, later ones showing their number), joined by a line, then a finish flag. Each badge
 * has its size underneath and a text label, so colour is never the only cue.
 */
function progressHtml(tournament, attempt, currentIndex = -1) {
    const results = attempt?.puzzleResults || [];
    const finished = results.length >= tournament.boards.length;
    const stops = tournament.boards.map((b, i) => {
        const r = results[i];
        const state = r ? (r.passed ? 'passed' : 'failed') : (i === currentIndex ? 'current' : 'ahead');
        const mark = r ? (r.passed ? '✓' : '✕') : String(i + 1);
        const what = r ? (r.passed ? 'solved' : 'out of time') : (i === currentIndex ? 'now' : 'ahead');
        return `
            <li class="tally-run-stop tally-run-${state}">
                <span class="tally-run-badge" aria-hidden="true">${mark}</span>
                <span class="tally-run-label">${b.size}&times;${b.size}</span>
                <span class="visually-hidden">Board ${i + 1}, ${b.size} by ${b.size}: ${what}.</span>
            </li>`;
    }).join('');
    return `
        <ol class="tally-run-progress${finished ? ' tally-run-finished' : ''}" aria-label="Number Run progress">
            ${stops}
            <li class="tally-run-stop tally-run-flag">
                <span class="tally-run-badge" aria-hidden="true">${ICON_FLAG}</span>
                <span class="tally-run-label">Finish</span>
                <span class="visually-hidden">${finished ? 'Finished.' : 'Finish.'}</span>
            </li>
        </ol>`;
}

function shareTextForRun(tournament, attempt, score) {
    const results = attempt.puzzleResults || [];
    const row = tournament.boards.map((_, i) => (results[i] ? (results[i].passed ? '✅' : '❌') : '⬜')).join('');
    const { clean } = runBonusFor(tournament, attempt);
    return `🎯 Tally Number Run complete!${clean ? ' 🎯' : ''}\n\n“${tournament.name}”\nBoards: ${row} 🏁\n⭐ Score: ${score.toLocaleString()} points\n\nCan you make all five? 👀\n\nJoin the Number Run:\n${RUN_SHARE_URL}`;
}

async function renderTournamentMode(mount, uid, profile, setActiveRound) {
    const [tournaments, settings] = await Promise.all([listActiveTallyTournaments(), getConfig('tallyTournamentSettings')]);
    if (tournaments.length === 0) {
        mount.innerHTML = `
            <h2 class="tally-title">Number Run</h2>
            <div class="empty-state">No Number Runs right now. Check back soon!</div>`;
        return;
    }
    const attempts = await Promise.all(tournaments.map((t) => getAttempt(t.id, uid)));

    mount.innerHTML = `
        <h2 class="tally-title">Number Run</h2>
        <p class="tally-subtitle">Five boards in a row, from 3&times;3 to 4&times;4, each against the clock. A solved board banks ${RUN_BOARD_PASS_POINTS} points and one that runs out of time banks ${RUN_BOARD_FAIL_POINTS} &mdash; either way you carry on. Finish the run for the bonus, with 25 more if you solve all five.</p>
        <div class="tally-run-list">
            ${tournaments.map((t, i) => {
                const attempt = attempts[i];
                const n = t.boards.length;
                let statusLabel = 'Start';
                if (attempt?.completed) statusLabel = 'Completed';
                else if (attempt && runIsOver(t, attempt)) statusLabel = 'Finish';
                else if (attempt && attempt.currentPuzzleIndex > 0) statusLabel = `Continue (board ${attempt.currentPuzzleIndex + 1}/${n})`;
                return `
                    <div class="tally-run-card">
                        <div class="tally-run-info">
                            <div class="tally-run-name">${escapeHtml(t.name)}</div>
                            <div class="tally-run-meta-row">
                                <span class="tally-run-meta-item">${ICON_TILES} ${n} Boards</span>
                                <span class="tally-run-sep">|</span>
                                <span class="tally-run-meta-item">${ICON_CLOCK} ${formatLimit(settings.timeLimitSeconds)} each</span>
                                <span class="tally-run-sep">|</span>
                                <span class="tally-run-meta-item">${ICON_STAR} +${t.completionBonus} Bonus</span>
                            </div>
                            ${attempt && attempt.currentPuzzleIndex > 0 ? progressHtml(t, attempt) : ''}
                        </div>
                        <button class="btn primary" data-play-tally-run="${t.id}" ${attempt?.completed ? 'disabled' : ''} type="button">${statusLabel}</button>
                    </div>
                `;
            }).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-play-tally-run]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tournament = tournaments.find((t) => t.id === btn.dataset.playTallyRun);
            playRunBoard(mount, uid, profile, tournament, settings, setActiveRound);
        });
    });
}

/** Awards the run's bonus (retry-safe) and shows the final popup. */
async function finishRun(mount, uid, profile, tournament, settings, setActiveRound) {
    const result = await completeTournamentIfNeeded(uid, profile, tournament).catch((err) => {
        console.error('finishRun failed', err);
        return null;
    });
    const backToList = () => renderTournamentMode(mount, uid, profile, setActiveRound);
    if (!result || !result.bonusAwarded) {
        mount.innerHTML = `
            <div class="empty-state">You finished the run, but saving it failed &mdash; check the browser console for the error, then try again.</div>
            <div class="tally-actions">
                <button class="btn primary" id="tally-run-retry-btn" type="button">Try Again</button>
                <button class="btn" id="tally-run-back-btn" type="button">Back to Number Runs</button>
            </div>
        `;
        showToast("Couldn't save your Number Run");
        document.getElementById('tally-run-retry-btn').addEventListener('click', () => finishRun(mount, uid, profile, tournament, settings, setActiveRound));
        document.getElementById('tally-run-back-btn').addEventListener('click', backToList);
        return;
    }
    trackGameCompleted('tally-tournament');
    gamePage.refresh();

    const results = result.puzzleResults || [];
    const bonus = runBonusFor(tournament, result);
    let currentTotal = boardsTotal(results) + bonus.score;

    mount.innerHTML = `
        <div class="empty-state">${icon('CHECK')} &ldquo;${escapeHtml(tournament.name)}&rdquo; complete!</div>
        ${progressHtml(tournament, result)}
        <div class="tally-actions"><button class="btn" id="tally-run-back-btn" type="button">Back to Number Runs</button></div>
    `;
    document.getElementById('tally-run-back-btn').addEventListener('click', backToList);

    showTallySummaryModal({
        title: bonus.clean ? 'Clean run!' : 'Number Run complete!',
        subtitle: tournament.name,
        celebrate: true,
        breakdown: [
            ...results.map((r, i) => ({
                label: `Board ${i + 1}: ${r.passed ? formatDuration(r.timeTakenSeconds * 1000) : 'out of time'}${r.bullseye ? ' • Bullseye' : ''}`,
                points: r.passed ? RUN_BOARD_PASS_POINTS : RUN_BOARD_FAIL_POINTS,
                icon: r.passed ? ICON_CHECK_SM : undefined,
            })),
            { label: 'Completion bonus', points: bonus.completionBonus, icon: ICON_BONUS },
            { label: 'All five solved', points: bonus.cleanBonus, icon: ICON_BULLSEYE },
        ],
        totalPoints: currentTotal,
        shareText: shareTextForRun(tournament, result, currentTotal),
        communityUrl: FACEBOOK_GROUP_URL,
        shareLink: RUN_SHARE_URL,
        onShareCommunity: async () => {
            const r = await markRunSharedToFacebook(uid, tournament.id);
            if (r.applied) currentTotal += 20;
            return { applied: r.applied, newScore: currentTotal };
        },
        onShareFriends: async () => {
            const r = await markRunSharedWithFriends(uid, tournament.id);
            if (r.applied) currentTotal += 10;
            return { applied: r.applied, newScore: currentTotal };
        },
    });
    showToast(`Number Run complete! +${currentTotal} points`);
}

async function playRunBoard(mount, uid, profile, tournament, settings, setActiveRound) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    const attempt = await getOrStartAttempt(tournament.id, uid, profile);
    const n = tournament.boards.length;

    if (attempt.completed) {
        mount.innerHTML = `<div class="empty-state">You already finished &ldquo;${escapeHtml(tournament.name)}&rdquo;.</div>${progressHtml(tournament, attempt)}`;
        return;
    }
    if (runIsOver(tournament, attempt)) {
        // Every board was played on an earlier visit but the finish never saved.
        mount.innerHTML = `<div class="loading-text">Saving your Number Run&hellip;</div>`;
        await finishRun(mount, uid, profile, tournament, settings, setActiveRound);
        return;
    }

    const boardIndex = attempt.currentPuzzleIndex;
    const puzzle = tournament.boards[boardIndex];
    mount.innerHTML = `
        <h2 class="tally-title">${escapeHtml(tournament.name)}</h2>
        <p class="tally-subtitle">Board ${boardIndex + 1} of ${n} &mdash; ${formatLimit(settings.timeLimitSeconds)} on the clock, starting now.</p>
        ${progressHtml(tournament, attempt, boardIndex)}
        <div id="tally-round-mount"></div>
    `;
    const roundMount = document.getElementById('tally-round-mount');

    setActiveRound(playTallyRound({
        container: watchFirstMove(roundMount, 'tally-tournament'),
        puzzle,
        mode: 'run',
        timeLimitSeconds: settings.timeLimitSeconds,
        roundLabel: `Board ${boardIndex + 1} of ${n}`,
        onComplete: async ({ won, timeTakenSeconds, joins, nudges, bullseye }) => {
            const updated = await recordBoardResult(tournament, uid, profile, {
                boardIndex, passed: won, timeTakenSeconds, joins, nudges, bullseye,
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
            trackGameCompleted('tally-tournament');
            gamePage.refresh();

            if (runIsOver(tournament, updated)) {
                await finishRun(mount, uid, profile, tournament, settings, setActiveRound);
                return;
            }
            const points = won ? RUN_BOARD_PASS_POINTS : RUN_BOARD_FAIL_POINTS;
            mount.innerHTML = `
                <div class="empty-state">Board ${boardIndex + 1} ${won ? `solved${bullseye ? ' &mdash; Bullseye \u{1F3AF}' : ''}` : 'ran out of time'} (+${points} points).</div>
                ${progressHtml(tournament, updated, updated.currentPuzzleIndex)}
                <div class="tally-actions">
                    <button class="btn primary" id="tally-run-next-btn" type="button">Next Board</button>
                </div>
            `;
            document.getElementById('tally-run-next-btn').addEventListener('click', () => playRunBoard(mount, uid, profile, tournament, settings, setActiveRound));
        },
    }));
}

function wireModeTabs(player, initialMode, early) {
    const tabs = Array.from(document.querySelectorAll('.tally-mode-tab'));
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
            console.error('Tally failed to load', err);
            if (turn.isCurrent()) mount.innerHTML = `<div class="empty-state">Something went wrong loading Tally &mdash; please refresh the page.</div>`;
        }
    }

    gamePage = initGamePage({ player, gameId: 'tally' });
    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
    return {
        stop() { order.stop(); activeRound?.destroy(); },
        dailyAgain() { if (order.isEarlyPuzzle()) render('daily'); },
    };
}

function renderHowToPlayExample() {
    const holder = document.getElementById('htp-tally-example');
    if (!holder) return;
    const { tiles, hit } = solvedTiles(HTP_EXAMPLE);
    holder.innerHTML = `
        <div class="htp-tally-pair">
            ${staticBoardHtml(HTP_EXAMPLE, { label: 'A Tally board: make 81', className: 'htp-mini-tally' })}
            <span class="htp-tally-arrow" aria-hidden="true">&rarr;</span>
            ${staticBoardHtml(HTP_EXAMPLE, { tiles, hit, label: 'Solved: 6 + 3 = 9, then 9 × 9 = 81', className: 'htp-mini-tally' })}
        </div>
        <p class="htp-tally-caption">6&nbsp;+&nbsp;3&nbsp;=&nbsp;9 lands on the&nbsp;3. Then 9&nbsp;&times;&nbsp;9&nbsp;=&nbsp;81.</p>`;
}

function init() {
    renderHowToPlayExample();
    const mount = document.getElementById('game-mount');
    const tab = getQueryParam('tab');
    openGamePage({
        game: 'tally',
        mode: MODES.includes(tab) ? tab : 'daily',
        wireModeTabs,
        onNoPlayer: () => renderPlayGate(mount, 'Tally'),
        onAdmin: () => renderAdminBlocked(mount),
    });
}

init();
