import { trySessionOrGuest, showLoggedOutHeader } from '../../app.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { getTodayDateString, showToast, escapeHtml, getQueryParam, formatDuration } from '../../utils/helpers.js';
import { getConfig } from '../../utils/config.js';
import { checkPlayedToday, checkPlayedTodayAll, markSharedToFacebook, markSharedWithFriends } from '../../utils/points.js';
import { awardDailyCompletionXp } from '../../progression/xp-service.js';
import { showPictureStep } from '../../progression/picture-step.js';
import { initGamePage } from '../../progression/game-page.js';
import { summarizeDailyDay } from '../../progression/progression-service.js';
import { advanceStreakForDailyCompletion } from '../../progression/streak-service.js';
import { playSudokuRound } from './sudoku-engine.js';
import { getTodayChallenge, recordDailyResult } from './sudoku-daily-data.js';
import { getRandomClassicPuzzle, recordClassicResult } from './sudoku-classic-data.js';
import {
    listActiveSudokuTournaments, getAttempt, getOrStartAttempt,
    recordPuzzleResult, completeTournamentIfNeeded,
    markSharedToFacebook as markTournamentSharedToFacebook,
    markSharedWithFriends as markTournamentSharedWithFriends,
} from './sudoku-tournament-data.js';
import { showSudokuSummaryModal } from './sudoku-summary-modal.js';
import { trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';

const DIFFICULTY_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const DIFFICULTY_POINTS = { easy: 10, medium: 15, hard: 25 };
const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const TOURNAMENTS_TAB_URL = `${window.location.origin}/sudoku?tab=tournament`;

// Outlined line icons (not this app's usual emoji set, see icons.js) -- used only on the
// tournament list card, whose mockup called for a purple-outline look emoji can't reproduce.
const ICON_PUZZLES = `<svg class="sudoku-tournament-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>`;
const ICON_BONUS = `<svg class="sudoku-tournament-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

// Outlined line icons for the Daily/Classic points breakdown (mirrors wordle-page.js's own set) --
// Tournament's breakdown lines reuse ICON_BONUS above for its completion-bonus line.
const ICON_GRID = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`;
const ICON_STOPWATCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="9" y1="2.5" x2="15" y2="2.5"/></svg>`;
const ICON_TARGET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`;
const ICON_CHECK_SM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

// The instruction sits under the number keys, so the puzzle starts as high as possible.
const ROUND_HTML = `
    <div id="sudoku-round-mount"></div>
    <p class="sudoku-subtitle game-hint">Tap a cell, then tap a number to fill it in. Fill the whole grid to win.</p>
`;

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

/** Shown in place of the game when there's no session, instead of the old hard redirect to `/` --
 * this keeps `/sudoku` itself a real page with visible content (see the static "How to Play"
 * block in sudoku.html) rather than one that always bounces an anonymous visitor away before
 * anything renders, which made the page invisible to crawlers/an AdSense reviewer. */
function renderSignInPrompt(mount) {
    renderPlayGate(mount, 'Sudoku');
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Sudoku isn't ready yet &mdash; check back soon.</div>`;
}

// The page's picture part (progression/game-page.js), set in init() once there is a player.
let gamePage = null;

function renderAlreadyPlayedDaily(mount, played) {
    gamePage.setLabel(`#${played.challengeId}`);
    gamePage.renderDailyDone(mount, {
        title: "Today's Sudoku is done!",
        text: `You earned ${played.score.toLocaleString()} points. A new puzzle comes tomorrow.`,
        moreLabel: 'Play Classic Sudoku',
        onMore: () => document.querySelector('.sudoku-mode-tab[data-mode="classic"]').click(),
    });
}

function errorsLabel(errors) {
    return `${errors} error${errors === 1 ? '' : 's'}`;
}

function shareTextForDaily(challengeId, timeTaken, errors, score) {
    return `🧠 Daily Mind Challenge\n\n🔢 Daily Sudoku #${challengeId}\n🎉 Solved in ${timeTaken} with ${errorsLabel(errors)}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you beat my result? 👀\n\nPlay today's challenge:\n${window.location.href}`;
}

function shareTextForClassic(difficulty, timeTaken, errors, score) {
    return `🧩 Daily Mind Challenge\n\nClassic Sudoku — ${DIFFICULTY_LABELS[difficulty]}\n🎉 Solved in ${timeTaken} with ${errorsLabel(errors)}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you beat my result? 👀\n\nPlay here:\n${window.location.href}`;
}

function shareTextForTournament(tournament, numPuzzles, score, puzzleResults) {
    const puzzleLines = puzzleResults
        .map(({ passed, errors, timeTakenSeconds }, i) => `Puzzle ${i + 1} - ${passed ? 'Passed' : 'Failed'} (${formatDuration(timeTakenSeconds * 1000)}, ${errors} error${errors === 1 ? '' : 's'})`)
        .join('\n');
    return `🏆 Sudoku Tournament Complete!\n\nI completed ${tournament.name} 🎉\n\n🧩 Puzzles: ${numPuzzles}/${numPuzzles}\n⭐ Score: ${score.toLocaleString()} points\n\n${puzzleLines}\n\nThink you can beat my score? 👀\n\nJoin the tournament:\n${TOURNAMENTS_TAB_URL}`;
}

async function renderDailyMode(mount, uid, profile, setActiveRound) {
    const played = await checkPlayedToday(uid, 'sudoku');
    if (played) {
        renderAlreadyPlayedDaily(mount, played);
        return;
    }

    const challenge = await getTodayChallenge();
    if (!challenge) {
        renderNoPuzzlesSeeded(mount);
        return;
    }

    gamePage.setLabel(`#${challenge.challengeId}`);
    mount.innerHTML = ROUND_HTML;
    const roundMount = document.getElementById('sudoku-round-mount');

    setActiveRound(playSudokuRound({
        container: watchFirstMove(roundMount, 'sudoku'),
        puzzle: challenge.puzzle,
        solution: challenge.solution,
        onComplete: async ({ errors, timeTakenSeconds }) => {
            setActiveRound(null);
            const result = await recordDailyResult(uid, profile, {
                challengeId: challenge.challengeId,
                errors,
                timeTakenSeconds,
            });
            if (!result) return;
            trackGameCompleted('sudoku');

            // Phase 3 progression XP (registered players only, see docs/progression-gamification-roadmap.md)
            // -- checked *after* recordDailyResult() above, so it reflects this completion.
            if (profile.kind === 'registered') {
                const playedToday = await checkPlayedTodayAll(uid);
                const { fullDay, flawlessDay } = summarizeDailyDay(playedToday);
                await awardDailyCompletionXp(uid, fullDay, flawlessDay);
                await advanceStreakForDailyCompletion(uid);
            }

            showSudokuSummaryModal({
                title: 'Solved!',
                subtitle: `Daily Sudoku #${challenge.challengeId}`,
                celebrate: true,
                breakdown: [
                    { label: 'Completing the puzzle', points: result.completionPoints, icon: ICON_GRID },
                    { label: 'Speed bonus', points: result.timeBonusPoints, icon: ICON_STOPWATCH },
                    { label: 'Accuracy bonus', points: result.errorBonusPoints, icon: ICON_TARGET },
                ],
                totalPoints: result.score,
                shareText: shareTextForDaily(challenge.challengeId, result.timeTaken, errors, result.score),
                communityUrl: FACEBOOK_GROUP_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'sudoku', getTodayDateString()),
                onShareFriends: () => markSharedWithFriends(uid, 'sudoku', getTodayDateString()),
                onClose: () => renderDailyMode(mount, uid, profile, setActiveRound), // today's is done
            });
            showPictureStep(uid, 'sudoku');
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderDifficultyPicker(mount, onPick) {
    gamePage.setLabel('Classic');
    mount.innerHTML = `
        <p class="sudoku-subtitle">Pick a difficulty for a random puzzle. Play as many rounds as you like.</p>
        <div class="sudoku-difficulty-picker">
            ${Object.keys(DIFFICULTY_LABELS).map((difficulty) => `
                <button class="sudoku-difficulty-btn" data-difficulty="${difficulty}" type="button">
                    <span class="sudoku-difficulty-name">${DIFFICULTY_LABELS[difficulty]}</span>
                    <span class="sudoku-difficulty-points">+${DIFFICULTY_POINTS[difficulty].toLocaleString()} pts</span>
                </button>
            `).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-difficulty]').forEach((btn) => {
        btn.addEventListener('click', () => onPick(btn.dataset.difficulty));
    });
}

async function playClassicRound(mount, uid, profile, difficulty, setActiveRound) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    const puzzleData = await getRandomClassicPuzzle(difficulty);
    if (!puzzleData) {
        mount.innerHTML = `<div class="empty-state">No ${DIFFICULTY_LABELS[difficulty].toLowerCase()} puzzles are seeded yet &mdash; check back soon.</div>`;
        return;
    }

    gamePage.setLabel(`Classic, ${DIFFICULTY_LABELS[difficulty]}`);
    mount.innerHTML = ROUND_HTML;
    const roundMount = document.getElementById('sudoku-round-mount');

    setActiveRound(playSudokuRound({
        container: watchFirstMove(roundMount, 'sudoku-classic'),
        puzzle: puzzleData.puzzle,
        solution: puzzleData.solution,
        onComplete: async ({ errors, timeTakenSeconds }) => {
            setActiveRound(null);
            const result = await recordClassicResult(uid, profile, {
                puzzleId: puzzleData.puzzleId,
                difficulty,
                errors,
                timeTakenSeconds,
            });
            if (!result) return;
            trackGameCompleted('sudoku-classic');

            showSudokuSummaryModal({
                title: 'Solved!',
                subtitle: `Classic Sudoku — ${DIFFICULTY_LABELS[difficulty]}`,
                celebrate: true,
                breakdown: [
                    { label: 'Completing the puzzle', points: result.completionPoints, icon: ICON_GRID },
                    { label: 'Speed bonus', points: result.timeBonusPoints, icon: ICON_STOPWATCH },
                    { label: 'Accuracy bonus', points: result.errorBonusPoints, icon: ICON_TARGET },
                ],
                totalPoints: result.score,
                shareText: shareTextForClassic(difficulty, result.timeTaken, errors, result.score),
                communityUrl: FACEBOOK_GROUP_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'sudoku-classic', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'sudoku-classic', result.gameDate),
                onClose: () => renderDifficultyPicker(mount, (nextDifficulty) => playClassicRound(mount, uid, profile, nextDifficulty, setActiveRound)),
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderClassicMode(mount, uid, profile, setActiveRound) {
    renderDifficultyPicker(mount, (difficulty) => playClassicRound(mount, uid, profile, difficulty, setActiveRound));
}

async function renderTournamentMode(mount, uid, profile, setActiveRound) {
    const tournaments = await listActiveSudokuTournaments();
    if (tournaments.length === 0) {
        mount.innerHTML = `<div class="empty-state">No tournaments running right now. Check back soon!</div>`;
        return;
    }

    const attempts = await Promise.all(tournaments.map((t) => getAttempt(t.id, uid)));

    mount.innerHTML = `
        <div class="sudoku-tournament-list">
            ${tournaments.map((t, i) => {
                const attempt = attempts[i];
                const numPuzzles = t.puzzles.length;
                let statusLabel = 'Start';
                if (attempt?.completed) statusLabel = 'Completed';
                else if (attempt && attempt.currentPuzzleIndex > 0) statusLabel = `Continue (puzzle ${attempt.currentPuzzleIndex + 1}/${numPuzzles})`;

                return `
                    <div class="sudoku-tournament-card">
                        <div class="sudoku-tournament-info">
                            <div class="sudoku-tournament-name">${escapeHtml(t.name)}</div>
                            <div class="sudoku-tournament-meta-row">
                                <span class="sudoku-tournament-meta-item">${ICON_PUZZLES} ${numPuzzles} Puzzles</span>
                                <span class="sudoku-tournament-sep">|</span>
                                <span class="sudoku-tournament-meta-item">${ICON_BONUS} +${t.completionBonus} Bonus</span>
                            </div>
                        </div>
                        <button class="btn primary" data-play-sudoku-tournament="${t.id}" ${attempt?.completed ? 'disabled' : ''} type="button">${statusLabel}</button>
                    </div>
                `;
            }).join('')}
        </div>
    `;

    mount.querySelectorAll('[data-play-sudoku-tournament]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tournament = tournaments.find((t) => t.id === btn.dataset.playSudokuTournament);
            playSudokuTournamentRound(mount, uid, profile, tournament, setActiveRound);
        });
    });
}

/**
 * Awards the one-time completion bonus once every puzzle has been attempted. Unlike Wordle
 * Tournament's finalizeTournament(), this can be safely re-entered (see
 * completeTournamentIfNeeded()'s own docs) -- so both the "just finished the last puzzle" path and
 * the "resumed a tournament that finished attempting but the bonus never landed" path funnel
 * through here.
 */
async function finishSudokuTournament(mount, uid, profile, tournament, setActiveRound) {
    const result = await completeTournamentIfNeeded(uid, profile, tournament);
    if (!result || !result.bonusAwarded) {
        mount.innerHTML = `
            <div class="empty-state">You attempted every puzzle, but saving your bonus failed &mdash; check the browser console for the error, then try again.</div>
            <div class="sudoku-tournament-actions">
                <button class="btn primary" id="sudoku-tournament-finalize-retry-btn" type="button">Try Again</button>
                <button class="btn" id="sudoku-tournament-back-btn" type="button">Back to Tournaments</button>
            </div>
        `;
        showToast("Couldn't save your tournament bonus");
        document.getElementById('sudoku-tournament-finalize-retry-btn').addEventListener('click', () => {
            finishSudokuTournament(mount, uid, profile, tournament, setActiveRound);
        });
        document.getElementById('sudoku-tournament-back-btn').addEventListener('click', () => {
            renderTournamentMode(mount, uid, profile, setActiveRound);
        });
        return;
    }
    trackGameCompleted('sudoku-tournament');

    const numPuzzles = tournament.puzzles.length;
    const puzzleResults = result.puzzleResults || [];
    let currentTotal = result.puzzlesPassed * 50 + result.puzzlesFailed * 10 + tournament.completionBonus;

    showSudokuSummaryModal({
        title: 'Tournament complete!',
        subtitle: tournament.name,
        celebrate: true,
        breakdown: [
            ...puzzleResults.map(({ passed, errors, timeTakenSeconds }, i) => ({
                label: `Puzzle ${i + 1}: ${formatDuration(timeTakenSeconds * 1000)} • ${errors} error${errors === 1 ? '' : 's'}`,
                points: passed ? 50 : 10,
                icon: passed ? ICON_CHECK_SM : undefined,
            })),
            { label: 'Completion bonus', points: tournament.completionBonus, icon: ICON_BONUS },
        ],
        totalPoints: currentTotal,
        shareText: shareTextForTournament(tournament, numPuzzles, currentTotal, puzzleResults),
        communityUrl: FACEBOOK_GROUP_URL,
        shareLink: TOURNAMENTS_TAB_URL,
        onShareCommunity: async () => {
            const r = await markTournamentSharedToFacebook(uid, tournament.id);
            if (r.applied) currentTotal += 20;
            return { applied: r.applied, newScore: currentTotal };
        },
        onShareFriends: async () => {
            const r = await markTournamentSharedWithFriends(uid, tournament.id);
            if (r.applied) currentTotal += 10;
            return { applied: r.applied, newScore: currentTotal };
        },
        onClose: () => renderTournamentMode(mount, uid, profile, setActiveRound),
    });
    showToast(`Tournament complete! +${currentTotal} points`);
}

async function playSudokuTournamentRound(mount, uid, profile, tournament, setActiveRound) {
    const settings = await getConfig('sudokuTournamentSettings');
    const attempt = await getOrStartAttempt(tournament.id, uid, profile);
    const numPuzzles = tournament.puzzles.length;

    if (attempt.completed) {
        mount.innerHTML = `<div class="empty-state">You already completed "${escapeHtml(tournament.name)}".</div>`;
        return;
    }

    if (attempt.currentPuzzleIndex >= numPuzzles) {
        // Every puzzle was already attempted on a prior visit, but the completion bonus wasn't
        // saved yet (e.g. a dropped connection right after the last puzzle) -- retry that instead
        // of trying to play a puzzle index that doesn't exist.
        mount.innerHTML = `<div class="loading-text">Saving your bonus&hellip;</div>`;
        await finishSudokuTournament(mount, uid, profile, tournament, setActiveRound);
        return;
    }

    const puzzleIndex = attempt.currentPuzzleIndex;
    const puzzleData = tournament.puzzles[puzzleIndex];

    mount.innerHTML = `
        <h2 class="sudoku-title">${escapeHtml(tournament.name)}</h2>
        <p class="sudoku-subtitle">Puzzle ${puzzleIndex + 1} of ${numPuzzles}</p>
        <div id="sudoku-round-mount"></div>
    `;
    const roundMount = document.getElementById('sudoku-round-mount');

    setActiveRound(playSudokuRound({
        container: watchFirstMove(roundMount, 'sudoku-tournament'),
        puzzle: puzzleData.puzzle,
        solution: puzzleData.solution,
        timeLimitSeconds: settings.timeLimitSeconds,
        maxErrors: settings.maxErrors,
        onComplete: async ({ won, errors, timeTakenSeconds, timedOut }) => {
            setActiveRound(null);
            const updated = await recordPuzzleResult(tournament, uid, profile, { puzzleIndex, passed: won, errors, timeTakenSeconds });
            if (!updated) {
                mount.innerHTML = `<div class="empty-state">Couldn't save this puzzle's result &mdash; check the browser console, then try again.</div>`;
                showToast("Couldn't save this puzzle's result");
                return;
            }
            trackGameCompleted('sudoku-tournament');

            if (updated.currentPuzzleIndex >= numPuzzles) {
                await finishSudokuTournament(mount, uid, profile, tournament, setActiveRound);
                return;
            }

            const pointsEarned = won ? 50 : 10;
            const reasonText = won ? 'passed' : (timedOut ? 'failed — time ran out' : 'failed — too many errors');

            mount.innerHTML = `
                <div class="empty-state">Puzzle ${puzzleIndex + 1} ${reasonText} (+${pointsEarned} points).</div>
                <div class="sudoku-tournament-actions">
                    <button class="btn primary" id="sudoku-tournament-next-btn" type="button">Next Puzzle</button>
                </div>
            `;
            document.getElementById('sudoku-tournament-next-btn').addEventListener('click', () => {
                playSudokuTournamentRound(mount, uid, profile, tournament, setActiveRound);
            });
        },
    }));
}

function wireModeTabs(uid, profile, initialMode) {
    const tabs = Array.from(document.querySelectorAll('.sudoku-mode-tab'));
    const mount = document.getElementById('game-mount');
    let activeRound = null;

    function setActiveRound(round) {
        activeRound = round;
    }

    async function render(mode) {
        activeRound?.destroy();
        activeRound = null;
        tabs.forEach((tab) => {
            tab.classList.toggle('active', tab.dataset.mode === mode);
            tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
        });
        gamePage.setMode(mode);
        gamePage.setLabel('');
        mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
        if (mode === 'daily') {
            await renderDailyMode(mount, uid, profile, setActiveRound);
        } else if (mode === 'classic') {
            renderClassicMode(mount, uid, profile, setActiveRound);
        } else {
            await renderTournamentMode(mount, uid, profile, setActiveRound);
        }
    }

    gamePage = initGamePage({ uid, profile, gameId: 'sudoku', isPlaying: () => activeRound !== null });
    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
}

async function init() {
    const session = await trySessionOrGuest();
    const mount = document.getElementById('game-mount');
    if (!session) {
        showLoggedOutHeader();
        renderSignInPrompt(mount);
        return;
    }
    const { uid, profile } = session;

    if (profile.isAdmin) {
        renderAdminBlocked(mount);
        return;
    }

    const initialMode = getQueryParam('tab') === 'tournament' ? 'tournament' : 'daily';
    wireModeTabs(uid, profile, initialMode);
}

init();
