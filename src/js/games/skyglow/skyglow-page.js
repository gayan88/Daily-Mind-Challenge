// Skyglow (/skyglow): the renewed Connections, with the same ids, data, scoring and history underneath
// (docs/wordle-connections-plan.md). Only the board, the texts and the share line are its own.
import { openGamePage, renderOrder } from '../open-game-page.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { icon } from '../../utils/icons.js';
import { showToast, escapeHtml, getQueryParam, getTodayDateString } from '../../utils/helpers.js';
import { checkPlayedToday } from '../../utils/points.js';
import { noteLookFirst } from '../../utils/early-start.js';
import { rewardDailyCompletion } from '../../progression/daily-rewards.js';
import { showPictureStep } from '../../progression/picture-step.js';
import { initGamePage } from '../../progression/game-page.js';
import { playSkyglowRound, finishedSkyHtml } from './skyglow-engine.js';
import { MAX_MISTAKES, CLASSIC_COMPLETION_POINTS, markSharedToFacebook, markSharedWithFriends } from '../connections/connections-scoring.js';
import { getTodayChallenge, recordDailyResult, getDailyAttemptState, recordDailyAttempt } from '../connections/connections-daily-data.js';
import { getRandomClassicPuzzle, recordClassicResult } from '../connections/connections-classic-data.js';
import { listActiveTournaments, getAttempt, getOrStartAttempt, recordPuzzleResult, finalizeTournament } from '../connections/connections-tournament-data.js';
import { showConnectionsSummaryModal } from '../connections/connections-summary-modal.js';
import { trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const TOURNAMENTS_TAB_URL = `${window.location.origin}/skyglow?tab=tournaments`;
const DIFFICULTY_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

// Daily: how long a failed attempt locks the player out before retrying today's puzzle. Same
// unlimited-hourly-retry model as Wordle's Daily Challenge -- no reveal on a loss, no score.
const DAILY_RETRY_COOLDOWN_MS = 60 * 60 * 1000;

const ICON_CALENDAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
const ICON_TARGET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`;
const ICON_LIGHTNING = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z"/></svg>`;

function formatCountdown(msRemaining) {
    const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function mistakesLabel(mistakes) {
    return mistakes === 0 ? 'no mistakes' : `${mistakes} mistake${mistakes === 1 ? '' : 's'}`;
}

/** One star per group found and one cloud per mistake, in the order they came: no words given away. */
function skyLine(guesses) {
    return guesses.map((hit) => (hit ? '\u2B50' : '\u2601\uFE0F')).join('');
}

// The page's shared part (progression/game-page.js), set in wireModeTabs() once there is a player.
let gamePage = null;

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

/** Shown in place of the game when there's no session, so /skyglow stays a real, crawlable page. */
function renderSignInPrompt(mount) {
    renderPlayGate(mount, 'Skyglow');
}

function renderLoadError(mount, err) {
    console.error(err);
    mount.innerHTML = `<div class="empty-state">Something went wrong loading this &mdash; check the browser console for details (often a Firestore rules/index that hasn't been deployed yet).</div>`;
}

/* ---------------------------------- Daily Challenge ---------------------------------- */

function renderRetryCountdown(mount, challengeId, retryAtMs, onReady) {
    mount.innerHTML = `
        <div class="empty-state">
            😅 Not quite &mdash; that was the last try on today's Skyglow #${challengeId}.
            <br><br>
            Try again in <strong id="cx-retry-countdown"></strong>.
        </div>
    `;
    const el = document.getElementById('cx-retry-countdown');

    const tick = () => {
        const liveEl = document.getElementById('cx-retry-countdown');
        if (!liveEl) {
            clearInterval(interval);
            return;
        }
        const remaining = retryAtMs - Date.now();
        if (remaining <= 0) {
            clearInterval(interval);
            onReady();
            return;
        }
        liveEl.textContent = formatCountdown(remaining);
    };

    el.textContent = formatCountdown(retryAtMs - Date.now());
    const interval = setInterval(tick, 1000);
}

function shareTextForDaily(challengeId, guesses, mistakes, score) {
    return `🧠 Daily Mind Challenge\n\n🌌 Daily Skyglow #${challengeId}\n🎉 Solved with ${mistakesLabel(mistakes)}\n⭐ Score: ${score.toLocaleString()} points\n\n${skyLine(guesses)}\n\nCan you beat my result? 👀\n\nPlay today's challenge:\n${window.location.origin}/skyglow`;
}

function renderAlreadyPlayedDaily(mount, played) {
    gamePage.setLabel(`#${played.challengeId}`);
    const sky = getTodayChallenge().then((challenge) => (challenge ? finishedSkyHtml(challenge.groups) : ''));
    gamePage.renderDailyDone(mount, {
        title: "Today's Skyglow is done!",
        moreLabel: 'Play Classic Skyglow',
        onMore: () => document.querySelector('.cx-mode-tab[data-mode="classic"]').click(),
        fold: { label: "See today's sky", html: sky },
    });
}

const retryTime = (attemptState) => (attemptState?.lastAttemptAt?.toMillis?.() ?? 0) + DAILY_RETRY_COOLDOWN_MS;

/** `early`: today's puzzle is drawn before the player is known (games/open-game-page.js). */
async function renderDailyMode(mount, uid, profile, setActiveRound, early = null) {
    // A gameScores doc for today only exists once solved -- the terminal state for the day.
    const [played, challenge, attemptState] = await Promise.all([
        early ? null : checkPlayedToday(uid, 'connections'),
        getTodayChallenge(),
        early ? null : getDailyAttemptState(uid),
    ]);
    if (early && !early.isCurrent()) return;
    if (played) {
        renderAlreadyPlayedDaily(mount, played);
        return;
    }
    if (!challenge) {
        mount.innerHTML = `<div class="empty-state">Today's Skyglow isn't ready yet &mdash; check back soon.</div>`;
        return;
    }
    gamePage.setLabel(`#${challenge.challengeId}`);

    if (attemptState) {
        const retryAtMs = retryTime(attemptState);
        if (Date.now() < retryAtMs) {
            renderRetryCountdown(mount, challenge.challengeId, retryAtMs, () => renderDailyMode(mount, uid, profile, setActiveRound));
            return;
        }
    }

    mount.innerHTML = `
        <div id="cx-round-mount"></div>
        <p class="cx-subtitle game-hint">Draw a line through four neighbouring stars that belong together. Everyone gets the same sky today.</p>
    `;

    setActiveRound(playSkyglowRound({
        container: watchFirstMove(document.getElementById('cx-round-mount'), 'connections'),
        groups: challenge.groups,
        maxMistakes: MAX_MISTAKES,
        revealAnswersOnLoss: false,
        onComplete: async ({ won, mistakes, guesses, timeTakenSeconds }) => {
            if (early) {
                const session = await early.session;
                if (!session) return;
                ({ uid, profile } = session);
            }
            await recordDailyAttempt(uid, won);

            if (!won) {
                noteLookFirst('connections'); // an hour's wait: the next visit looks at that first
                renderRetryCountdown(mount, challenge.challengeId, Date.now() + DAILY_RETRY_COOLDOWN_MS, () => renderDailyMode(mount, uid, profile, setActiveRound));
                return;
            }

            const result = await recordDailyResult(uid, profile, { challengeId: challenge.challengeId, mistakes, timeTakenSeconds });
            if (!result) return;
            trackGameCompleted('connections');

            await rewardDailyCompletion(uid); // XP and streak, members and guests

            showConnectionsSummaryModal({
                title: 'You lit the whole sky!',
                subtitle: `Daily Skyglow #${challenge.challengeId}`,
                celebrate: true,
                breakdown: [
                    { label: 'Playing today', points: result.playPoints, icon: ICON_CALENDAR },
                    { label: `Mistakes bonus (${mistakesLabel(result.mistakes)})`, points: result.mistakesPoints, icon: ICON_TARGET },
                    { label: `Speed bonus (${result.timeTaken})`, points: result.timePoints, icon: ICON_LIGHTNING },
                ],
                totalPoints: result.score,
                shareText: shareTextForDaily(challenge.challengeId, guesses, mistakes, result.score),
                communityUrl: FACEBOOK_GROUP_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'connections', getTodayDateString()),
                onShareFriends: () => markSharedWithFriends(uid, 'connections', getTodayDateString()),
                onClose: () => document.querySelector('.cx-mode-tab[data-mode="daily"]').click(), // now shows it is done
            });
            showPictureStep(uid, 'connections', { feat: mistakes === 0 ? 'No mistakes!' : '' });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

/* -------------------------------------- Classic -------------------------------------- */

function renderDifficultyPicker(mount, onPick) {
    gamePage.setLabel('Classic');
    mount.innerHTML = `
        <p class="cx-subtitle">Pick a difficulty. Play as many skies as you like &mdash; every win scores.</p>
        <div class="cx-difficulty-list">
            ${Object.entries(DIFFICULTY_LABELS).map(([key, label]) => `
                <button class="cx-difficulty-card" data-difficulty="${key}" type="button">
                    <span class="cx-difficulty-name">${label}</span>
                    <span class="cx-difficulty-points">${CLASSIC_COMPLETION_POINTS[key]} pts + bonuses</span>
                </button>
            `).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-difficulty]').forEach((btn) => {
        btn.addEventListener('click', () => onPick(btn.dataset.difficulty));
    });
}

function shareTextForClassic(difficulty, mistakes, guesses, score) {
    return `🧠 Daily Mind Challenge\n\n🌌 Classic Skyglow — ${DIFFICULTY_LABELS[difficulty]}\n🎉 Solved with ${mistakesLabel(mistakes)}\n⭐ Score: ${score.toLocaleString()} points\n\n${skyLine(guesses)}\n\nCan you beat my result? 👀\n\nPlay here:\n${window.location.origin}/skyglow`;
}

async function playClassicRound(mount, uid, profile, difficulty, setActiveRound, lastPuzzleId = null) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    let puzzle;
    try {
        puzzle = await getRandomClassicPuzzle(difficulty, lastPuzzleId);
    } catch (err) {
        renderLoadError(mount, err);
        return;
    }
    const backToPicker = () => renderDifficultyPicker(mount, (d) => playClassicRound(mount, uid, profile, d, setActiveRound));

    if (!puzzle) {
        mount.innerHTML = `
            <div class="empty-state">No ${DIFFICULTY_LABELS[difficulty]} puzzles are ready yet &mdash; check back soon.</div>
            <div class="cx-tournament-actions"><button class="btn" id="cx-back-btn" type="button">Back</button></div>
        `;
        document.getElementById('cx-back-btn').addEventListener('click', backToPicker);
        return;
    }

    gamePage.setLabel(`Classic, ${DIFFICULTY_LABELS[difficulty]}`);
    mount.innerHTML = `
        <div id="cx-round-mount"></div>
        <p class="cx-subtitle game-hint">Draw a line through four neighbouring stars that belong together.</p>
    `;

    setActiveRound(playSkyglowRound({
        container: watchFirstMove(document.getElementById('cx-round-mount'), 'connections-classic'),
        groups: puzzle.groups,
        maxMistakes: MAX_MISTAKES,
        onComplete: async ({ won, mistakes, guesses, timeTakenSeconds }) => {
            if (!won) {
                mount.innerHTML = `
                    <div class="empty-state">No points this time. Ready for another sky?</div>
                    <div class="cx-tournament-actions">
                        <button class="btn primary" id="cx-next-btn" type="button">Play Another</button>
                        <button class="btn" id="cx-back-btn" type="button">Change Difficulty</button>
                    </div>
                `;
                document.getElementById('cx-next-btn').addEventListener('click', () => playClassicRound(mount, uid, profile, difficulty, setActiveRound, puzzle.puzzleId));
                document.getElementById('cx-back-btn').addEventListener('click', backToPicker);
                return;
            }

            const result = await recordClassicResult(uid, profile, { puzzleId: puzzle.puzzleId, difficulty, mistakes, timeTakenSeconds });
            if (!result) {
                showToast("Couldn't save your points");
                backToPicker();
                return;
            }
            trackGameCompleted('connections-classic');
            gamePage.refresh();

            showConnectionsSummaryModal({
                title: 'You lit the whole sky!',
                subtitle: `Classic Skyglow — ${DIFFICULTY_LABELS[difficulty]}`,
                celebrate: true,
                breakdown: [
                    { label: `${DIFFICULTY_LABELS[difficulty]} puzzle`, points: result.completionPoints, icon: ICON_CALENDAR },
                    { label: `Mistakes bonus (${mistakesLabel(result.mistakes)})`, points: result.mistakesPoints, icon: ICON_TARGET },
                    { label: `Speed bonus (${result.timeTaken})`, points: result.timePoints, icon: ICON_LIGHTNING },
                ],
                totalPoints: result.score,
                shareText: shareTextForClassic(difficulty, mistakes, guesses, result.score),
                communityUrl: FACEBOOK_GROUP_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'connections-classic', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'connections-classic', result.gameDate),
                onClose: backToPicker,
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderClassicMode(mount, uid, profile, setActiveRound) {
    renderDifficultyPicker(mount, (difficulty) => playClassicRound(mount, uid, profile, difficulty, setActiveRound));
}

/* ------------------------------------ Tournament ------------------------------------ */

async function renderTournamentsMode(mount, uid, profile, setActiveRound) {
    const tournaments = await listActiveTournaments();
    if (tournaments.length === 0) {
        mount.innerHTML = `<div class="empty-state">No tournaments running right now. Check back soon!</div>`;
        return;
    }

    const attempts = await Promise.all(tournaments.map((t) => getAttempt(t.id, uid)));

    mount.innerHTML = `
        <div class="cx-tournament-list">
            ${tournaments.map((t, i) => {
                const attempt = attempts[i];
                const numPuzzles = t.puzzles.length;
                let statusLabel = 'Start';
                if (attempt?.completed) statusLabel = 'Completed';
                else if (attempt && attempt.currentPuzzleIndex > 0) statusLabel = `Continue (puzzle ${attempt.currentPuzzleIndex + 1}/${numPuzzles})`;

                return `
                    <div class="cx-tournament-card">
                        <div class="cx-tournament-name">${escapeHtml(t.name)}</div>
                        <div class="cx-tournament-divider"></div>
                        <div class="cx-tournament-footer">
                            <div class="cx-tournament-meta-row">
                                <span class="cx-tournament-meta-item">${icon('WORDS')} ${numPuzzles} puzzles</span>
                                <span class="cx-tournament-sep">|</span>
                                <span class="cx-tournament-meta-item">${icon('STOPWATCH')} ${t.timePerPuzzleSeconds}s/puzzle</span>
                                <span class="cx-tournament-sep">|</span>
                                <span class="cx-tournament-meta-item">${icon('STAR')} +${(t.bonusPoints || 0).toLocaleString()} bonus</span>
                            </div>
                            <button class="btn primary" data-play-tournament="${t.id}" ${attempt?.completed ? 'disabled' : ''} type="button">${statusLabel}</button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;

    mount.querySelectorAll('[data-play-tournament]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const tournament = tournaments.find((t) => t.id === btn.dataset.playTournament);
            playTournamentRound(mount, uid, profile, tournament, setActiveRound);
        });
    });
}

function shareTextForTournament(tournament, numPuzzles, score, puzzleMistakes) {
    const lines = puzzleMistakes.map((m, i) => `Puzzle ${i + 1} - ${mistakesLabel(m)}`).join('\n');
    return `🏆 Skyglow Tournament Complete!\n\nI completed ${tournament.name} 🎉\n\n🌌 Skies: ${numPuzzles}/${numPuzzles}\n⭐ Score: ${score.toLocaleString()} points\n\n${lines}\n\nThink you can beat my score? 👀\n\nJoin the tournament:\n${TOURNAMENTS_TAB_URL}`;
}

async function finishTournament(mount, uid, profile, tournament, numPuzzles, setActiveRound) {
    const result = await finalizeTournament(uid, profile, tournament);
    if (!result) {
        mount.innerHTML = `
            <div class="empty-state">You solved every puzzle, but saving your points failed &mdash; check the browser console for the error, then try again.</div>
            <div class="cx-tournament-actions">
                <button class="btn primary" id="cx-finalize-retry-btn" type="button">Try Again</button>
                <button class="btn" id="cx-back-btn" type="button">Back to Tournaments</button>
            </div>
        `;
        showToast("Couldn't save your tournament points");
        document.getElementById('cx-finalize-retry-btn').addEventListener('click', () => finishTournament(mount, uid, profile, tournament, numPuzzles, setActiveRound));
        document.getElementById('cx-back-btn').addEventListener('click', () => renderTournamentsMode(mount, uid, profile, setActiveRound));
        return;
    }
    trackGameCompleted('connections-tournament');
    gamePage.refresh();

    const puzzleMistakes = result.puzzleMistakes || [];

    showConnectionsSummaryModal({
        title: 'Tournament complete!',
        subtitle: tournament.name,
        celebrate: true,
        breakdown: [
            { label: 'Starting the tournament', points: 30 },
            ...puzzleMistakes.map((m, i) => ({ label: `Puzzle ${i + 1}: solved with ${mistakesLabel(m)}`, points: 15 })),
            { label: 'Tournament bonus', points: tournament.bonusPoints || 0 },
        ],
        totalPoints: result.score,
        shareText: shareTextForTournament(tournament, numPuzzles, result.score, puzzleMistakes),
        communityUrl: FACEBOOK_GROUP_URL,
        shareLink: TOURNAMENTS_TAB_URL,
        onShareCommunity: () => markSharedToFacebook(uid, 'connections-tournament', tournament.id),
        onShareFriends: () => markSharedWithFriends(uid, 'connections-tournament', tournament.id),
        onClose: () => renderTournamentsMode(mount, uid, profile, setActiveRound),
    });
    showToast(`Tournament complete! +${result.score.toLocaleString()} points`);
}

async function playTournamentRound(mount, uid, profile, tournament, setActiveRound) {
    const attempt = await getOrStartAttempt(tournament.id, uid, profile);
    const numPuzzles = tournament.puzzles.length;

    if (attempt.completed) {
        mount.innerHTML = `<div class="empty-state">You already completed "${escapeHtml(tournament.name)}".</div>`;
        return;
    }

    if (attempt.currentPuzzleIndex >= numPuzzles) {
        // Every puzzle was already won on a prior run, but finalizing failed -- retry that instead.
        mount.innerHTML = `<div class="loading-text">Saving your points&hellip;</div>`;
        await finishTournament(mount, uid, profile, tournament, numPuzzles, setActiveRound);
        return;
    }

    const puzzleIndex = attempt.currentPuzzleIndex;

    mount.innerHTML = `
        <h2 class="cx-title">${escapeHtml(tournament.name)}</h2>
        <div id="cx-round-mount"></div>
    `;

    setActiveRound(playSkyglowRound({
        container: watchFirstMove(document.getElementById('cx-round-mount'), 'connections-tournament'),
        groups: tournament.puzzles[puzzleIndex].groups,
        maxMistakes: MAX_MISTAKES,
        timeLimitSeconds: tournament.timePerPuzzleSeconds,
        roundLabel: `Puzzle ${puzzleIndex + 1} of ${numPuzzles}`,
        onComplete: async ({ won, mistakes }) => {
            const updated = await recordPuzzleResult(tournament.id, uid, won, mistakes);

            if (!won) {
                mount.innerHTML = `
                    <div class="empty-state">
                        Puzzle ${puzzleIndex + 1} failed &mdash; progress reset. Try "${escapeHtml(tournament.name)}" again from puzzle 1 whenever you're ready.
                    </div>
                    <div class="cx-tournament-actions">
                        <button class="btn primary" id="cx-retry-btn" type="button">Retry from Puzzle 1</button>
                        <button class="btn" id="cx-back-btn" type="button">Back to Tournaments</button>
                    </div>
                `;
                document.getElementById('cx-retry-btn').addEventListener('click', () => playTournamentRound(mount, uid, profile, tournament, setActiveRound));
                document.getElementById('cx-back-btn').addEventListener('click', () => renderTournamentsMode(mount, uid, profile, setActiveRound));
                return;
            }

            if (updated.currentPuzzleIndex >= numPuzzles) {
                await finishTournament(mount, uid, profile, tournament, numPuzzles, setActiveRound);
            } else {
                showToast(`Puzzle ${puzzleIndex + 1} solved! On to the next one.`);
                playTournamentRound(mount, uid, profile, tournament, setActiveRound);
            }
        },
    }));
}

/* ------------------------------------- Page wiring ------------------------------------- */

function wireModeTabs(player, initialMode, early) {
    const tabs = Array.from(document.querySelectorAll('.cx-mode-tab'));
    const mount = document.getElementById('game-mount');
    let activeRound = null;
    const order = renderOrder(player, early);
    const setActiveRound = (round) => { activeRound = round; };

    async function render(mode) {
        if (order.stopped) return;
        const turn = order.next(mode);
        // Destroy first, so an abandoned round's timer/keydown listener can't fire on top of the next mode.
        activeRound?.destroy();
        activeRound = null;
        tabs.forEach((tab) => {
            tab.classList.toggle('active', tab.dataset.mode === mode);
            tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
        });
        gamePage.setLabel('');
        mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
        const who = await turn.player();
        if (!who) return;
        const { uid, profile } = who;
        try {
            if (mode === 'daily') await renderDailyMode(mount, uid, profile, setActiveRound, who.early);
            else if (mode === 'classic') renderClassicMode(mount, uid, profile, setActiveRound);
            else await renderTournamentsMode(mount, uid, profile, setActiveRound);
        } catch (err) {
            renderLoadError(mount, err);
        }
    }

    gamePage = initGamePage({ player, gameId: 'connections' });
    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
    return {
        stop() { order.stop(); activeRound?.destroy(); },
        dailyAgain() { if (order.isEarlyPuzzle()) render('daily'); },
    };
}

function init() {
    const mount = document.getElementById('game-mount');
    const tab = getQueryParam('tab');
    const initialMode = tab === 'tournaments' ? 'tournaments' : tab === 'classic' ? 'classic' : 'daily';
    openGamePage({
        game: 'connections',
        mode: initialMode,
        wireModeTabs,
        onNoPlayer: () => renderSignInPrompt(mount),
        onAdmin: () => renderAdminBlocked(mount),
        mustWait: async (uid) => {
            const [played, attemptState] = await Promise.all([checkPlayedToday(uid, 'connections'), getDailyAttemptState(uid)]);
            return Boolean(played) || Date.now() < retryTime(attemptState);
        },
    });
}

init();
