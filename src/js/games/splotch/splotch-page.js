// Splotch (/splotch): the renewed Wordle, with the same ids, data, scoring and history underneath
// (docs/wordle-connections-plan.md). The painting, the board, the texts and the share line are its own.
import { openGamePage, renderOrder } from '../open-game-page.js';
import { renderPlayGate } from '../../utils/guest-start.js';
import { icon } from '../../utils/icons.js';
import { showToast, escapeHtml, getQueryParam, getTodayDateString, shareUrl } from '../../utils/helpers.js';
import { checkPlayedToday } from '../../utils/points.js';
import { noteLookFirst } from '../../utils/early-start.js';
import { rewardDailyCompletion } from '../../progression/daily-rewards.js';
import { showPictureStep } from '../../progression/picture-step.js';
import { initGamePage } from '../../progression/game-page.js';
import { getConfig } from '../../utils/config.js';
import { playSplotchRound } from './splotch-engine.js';
import { WEEK_DAYS, mondayOf, paintingHtml } from './splotch-painting.js';
import { getUnfinishedLastWeek, getWeek, isWeekPainted, paintEarlierDay, sceneOf } from './splotch-data.js';
import { isRealWord } from '../wordle/wordle-word-validation.js';
import {
    getTodayChallenge, recordDailyResult, getDailyAttemptState, recordDailyAttempt,
    markSharedToFacebook as markDailySharedToFacebook,
    markSharedWithFriends as markDailySharedWithFriends,
} from '../wordle/wordle-daily-data.js';
import {
    listActiveTournaments, getAttempt, getOrStartAttempt, recordWordResult, finalizeTournament,
    markSharedToFacebook as markTournamentSharedToFacebook,
    markSharedWithFriends as markTournamentSharedWithFriends,
} from '../wordle/wordle-tournament-data.js';
import {
    createWordleChallenge, getWordleChallenge, isWordleChallengeExpired,
    listPublicWordleChallengesPage, listMyWordleChallenges, listMyWordleChallengesPage,
    listWordleChallengeCompletionsPage, getWordleChallengeCompletion,
    getWordleChallengeSolveCount, getWordleChallengeAttemptCount,
    recordWordleChallengeCompletion, syncCreatorRewards,
    markSharedToFacebook as markChallengeSharedToFacebook,
    markSharedWithFriends as markChallengeSharedWithFriends,
} from '../wordle/wordle-challenge-data.js';
import { showWordleSummaryModal } from '../wordle/wordle-summary-modal.js';
import { trackEvent, trackGameCompleted, watchFirstMove } from '../../utils/game-events.js';

const MAX_GUESSES = 6;
const SHARE_EMOJI = { correct: '🟠', present: '⭕', absent: '⚪' };
const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const TOURNAMENTS_TAB_URL = `${window.location.origin}/splotch?tab=tournaments`;

// Daily Challenge: how long a failed attempt locks the player out before they can retry today's
// word again. No answer reveal on a loss (see splotch-engine.js's revealAnswerOnLoss), and retries
// are unlimited -- fail, wait an hour, try again -- until either they solve it or the calendar
// date rolls over to a new word.
const DAILY_RETRY_COOLDOWN_MS = 60 * 60 * 1000;

/** "1:23:45" once past an hour, else "23:45" -- used by the retry countdown below. */
function formatCountdown(msRemaining) {
    const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// Outlined line icons for the Daily Challenge points breakdown (not this app's usual emoji set,
// see icons.js) -- Tournament/Challenge a Friend's breakdown lines don't pass an icon, so they're
// unaffected.
const ICON_CALENDAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
const ICON_TARGET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`;
const ICON_LIGHTNING = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z"/></svg>`;
// Same icon as wordle-summary-modal.js's "Share with Friends" option, reused here for visual
// consistency across the app's two other Wordle-challenge-link share entry points.
const ICON_SHARE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.6" x2="15.4" y2="6.4"/><line x1="8.6" y1="13.4" x2="15.4" y2="17.6"/></svg>`;

// The page's shared part (progression/game-page.js), set in wireModeTabs() once there is a player.
let gamePage = null;

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

/** Shown in place of the game when there's no session, instead of the old hard redirect to `/` --
 * this keeps `/splotch` itself a real page with visible content (see the static "How to Play"
 * block in splotch.html) rather than one that always bounces an anonymous visitor away before
 * anything renders, which made the page invisible to crawlers/an AdSense reviewer. */
function renderSignInPrompt(mount) {
    renderPlayGate(mount, 'Splotch');
}

function renderNoWordsSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Splotch isn't ready yet &mdash; check back soon.</div>`;
}

/** Counts down in `target` to the next try, then calls `onReady`. Stops by itself once `target` has left the page. */
function startRetryCountdown(target, retryAtMs, onReady) {
    const tick = () => {
        const remaining = retryAtMs - Date.now();
        if (target.isConnected && remaining > 0) {
            target.textContent = formatCountdown(remaining);
            return;
        }
        clearInterval(interval);
        if (target.isConnected) onReady();
    };
    const interval = setInterval(tick, 1000);
    tick();
}

const shareGrid = (guessStates) => guessStates.map((row) => row.map((state) => SHARE_EMOJI[state]).join('')).join('\n');

function shareTextForDaily(challengeId, guessStates, attempts, score, week) {
    const painting = week ? `🎨 Painting: ${week.days.filter((d) => d.painted).length} of 7 parts in colour\n` : '';
    return `🧠 Daily Mind Challenge\n\n🖌️ Daily Splotch #${challengeId}\n🎉 Solved in ${attempts}/${MAX_GUESSES}\n${painting}⭐ Score: ${score.toLocaleString()} points\n\n${shareGrid(guessStates)}\n\nCan you beat my result? 👀\n\nPlay today's challenge:\n${window.location.origin}/splotch`;
}

const stillPainting = (week) => `<div class="sp-board sp-board-wide">${paintingHtml(sceneOf(week), 7)}</div>`;

/** The seven days of a painting: done, today, to catch up, or still to come. */
function weekStripHtml(week, selected, today) {
    const buttons = week.days.map((day, i) => {
        const state = day.painted ? 'painted' : day.future ? 'comes later' : day.missing ? 'has no word' : day.date === today ? "today's word" : 'still grey, play it now';
        return `<button type="button" data-date="${day.date}" class="${day.painted ? 'sp-day-done' : ''}" aria-current="${day.date === selected}" aria-label="${WEEK_DAYS[i]}, ${state}"${day.future || day.missing ? ' disabled' : ''}>${WEEK_DAYS[i].slice(0, 2)}<i></i></button>`;
    }).join('');
    const painted = week.days.filter((day) => day.painted).length;
    const text = painted === 7 ? `<b>${escapeHtml(week.title)}</b> is finished. It hangs in <a href="/profile#profile-pictures">My pictures</a>.` : `${painted} of 7 parts in colour`;
    return `<div class="sp-week" role="group" aria-label="The days of this painting">${buttons}</div><p class="sp-week-text">${text}</p>`;
}

/**
 * The Daily tab. `date` = the day on view: today, or an earlier day of this week's (or last week's) painting. Earlier
 * days are played for the painting only: no points, no streak.
 */
const retryTime = (attempt) => (attempt?.lastAttemptAt?.toMillis?.() ?? 0) + DAILY_RETRY_COOLDOWN_MS;

/** `early`: today's puzzle is drawn before the player is known (games/open-game-page.js). */
async function renderDailyMode(mount, uid, profile, setActiveRound, date = getTodayDateString(), early = null) {
    /** False when there is no player after all (the page then shows something else). */
    const knowPlayer = async () => {
        if (!early) return true;
        const session = await early.session;
        if (session) ({ uid, profile } = session);
        return Boolean(session);
    };
    const today = getTodayDateString();
    const isToday = date === today;
    const [played, challenge, week, lastWeek] = await Promise.all([
        early ? null : checkPlayedToday(uid, 'wordle'),
        getTodayChallenge(),
        getWeek(uid, date, today),
        early ? null : getUnfinishedLastWeek(uid, today).catch(() => null),
    ]);
    if (early && !early.isCurrent()) return;
    if (!challenge && !week && !(isToday && played)) {
        renderNoWordsSeeded(mount);
        return;
    }

    const show = async (day) => {
        if (!await knowPlayer()) return;
        setActiveRound(null);
        return renderDailyMode(mount, uid, profile, setActiveRound, day);
    };
    mount.innerHTML = '<div data-play></div><div data-week></div>';
    const play = mount.querySelector('[data-play]');
    const day = week?.days.find((d) => d.date === date);
    // Today's word comes from the painting; a day without one falls back to the plain word of the calendar.
    const word = day?.word ?? (isToday ? challenge?.word : null);
    const number = isToday ? challenge?.challengeId : day?.challengeId;
    gamePage.setLabel(number ? `#${number}` : '');

    function drawWeek() {
        const box = mount.querySelector('[data-week]');
        if (!box) return;
        const thisWeek = mondayOf(date) === mondayOf(today);
        const other = thisWeek
            ? (lastWeek ? `<button type="button" class="picture-second" data-date="${lastWeek.days.find((d) => d.word && !d.painted).date}">Finish last week's painting</button>` : '')
            : `<button type="button" class="picture-second" data-date="${today}">Back to this week</button>`;
        box.innerHTML = (week ? weekStripHtml(week, date, today) : '') + other;
        box.onclick = (event) => {
            const target = event.target.closest('button[data-date]');
            if (target) show(target.dataset.date);
        };
    }
    drawWeek();

    if (isToday && played) {
        const painting = document.createElement('div');
        if (week) painting.innerHTML = `${stillPainting(week)}${day?.line ? `<p class="sp-line"><b>${escapeHtml(day.word)}</b> ${escapeHtml(day.line)}</p>` : ''}`;
        mount.querySelector('[data-week]').prepend(painting);
        gamePage.renderDailyDone(play, {
            title: "Today's Splotch is done!",
            moreLabel: 'Play a Splotch Tournament',
            onMore: () => document.querySelector('.wordle-mode-tab[data-mode="tournaments"]').click(),
        });
        return;
    }
    if (!isToday && day?.painted) {
        play.innerHTML = `${stillPainting(week)}<p class="sp-line"><b>${escapeHtml(day.word)}</b> ${escapeHtml(day.line ?? '')}</p>`;
        return;
    }
    if (!word) {
        renderNoWordsSeeded(play);
        return;
    }

    // Today, after a failed try: the word stays hidden for an hour. `lastAttemptAt` is the server's time.
    const waitForRetry = (retryAtMs) => {
        play.innerHTML = `${week ? stillPainting(week) : ''}
            <div class="empty-state">😅 Not quite: that was the last guess for today's Splotch #${number}.<br><br>Try again in <strong data-retry></strong>.</div>`;
        startRetryCountdown(play.querySelector('[data-retry]'), retryAtMs, () => show(today));
    };
    if (isToday && !early) {
        const retryAtMs = retryTime(await getDailyAttemptState(uid));
        if (Date.now() < retryAtMs) {
            waitForRetry(retryAtMs);
            return;
        }
    }

    play.innerHTML = '<div id="wordle-round-mount"></div>';
    const roundMount = play.querySelector('#wordle-round-mount');
    const hint = document.createElement('p');
    hint.className = 'wordle-subtitle game-hint';
    hint.textContent = !isToday ? 'An earlier day: play it for the painting. Points and streak come from today\'s word.'
        : week ? 'Guess the five-letter word in 6 tries. It is something in the painting. Everyone gets the same word today.'
            : 'Guess the five-letter word in 6 tries. Everyone gets the same word today.';
    mount.append(hint);

    setActiveRound(playSplotchRound({
        container: isToday ? watchFirstMove(roundMount, 'wordle') : roundMount,
        targetWord: word,
        scene: day?.shape ? sceneOf(week, date) : null,
        maxGuesses: MAX_GUESSES,
        validateGuess: isRealWord,
        revealAnswerOnLoss: false,
        line: day?.line,
        onComplete: (round) => (isToday ? finishToday(round) : finishEarlierDay(round)),
    }));

    function painted() {
        if (!day) return;
        day.painted = true;
        drawWeek();
        if (isWeekPainted(week)) trackEvent('painting_completed', { week: week.monday });
    }

    async function finishEarlierDay({ won, settled }) {
        if (won) {
            await paintEarlierDay(uid, date);
            painted();
            return;
        }
        if (!await settled) return;
        const message = play.querySelector('.sp-message');
        message.insertAdjacentHTML('afterend', `
            <div class="wordle-tournament-actions">
                <button class="btn primary" data-again type="button">Try again</button>
                <button class="btn" data-show type="button">Show me</button>
            </div>`);
        play.querySelector('[data-again]').addEventListener('click', () => show(date));
        play.querySelector('[data-show]').addEventListener('click', async (event) => {
            event.currentTarget.disabled = true; // one click, one write
            await paintEarlierDay(uid, date);
            painted();
            show(date);
        });
    }

    async function finishToday({ won, attempts, guessStates, timeTakenSeconds, settled }) {
        if (!await knowPlayer()) return;
        await recordDailyAttempt(uid, won);
        if (!won) {
            // No points, no word, no popup: straight to the countdown.
            noteLookFirst('wordle'); // the next visit looks at the wait first
            const retryAtMs = Date.now() + DAILY_RETRY_COOLDOWN_MS;
            if (await settled) {
                hint.remove();
                waitForRetry(retryAtMs);
            }
            return;
        }
        const result = await recordDailyResult(uid, profile, { challengeId: number, won, attempts, timeTakenSeconds });
        painted();
        if (!result) return;
        trackGameCompleted('wordle');
        await rewardDailyCompletion(uid); // XP and streak, members and guests
        if (!await settled) return;

        showWordleSummaryModal({
            title: 'You solved it!',
            subtitle: `Daily Splotch #${number}`,
            celebrate: true,
            breakdown: [
                { label: 'Playing today', points: result.playPoints, icon: ICON_CALENDAR },
                { label: `Guesses bonus (${result.attempts}/${MAX_GUESSES})`, points: result.attemptsPoints, icon: ICON_TARGET },
                { label: `Speed bonus (${result.timeTaken})`, points: result.timePoints, icon: ICON_LIGHTNING },
            ],
            totalPoints: result.score,
            shareText: shareTextForDaily(number, guessStates, attempts, result.score, week),
            communityUrl: FACEBOOK_GROUP_URL,
            shareLink: `${window.location.origin}/splotch`,
            onShareCommunity: () => markDailySharedToFacebook(uid, today),
            onShareFriends: () => markDailySharedWithFriends(uid, today),
            onClose: () => document.querySelector('.wordle-mode-tab[data-mode="daily"]').click(), // now shows it is done
        });
        showPictureStep(uid, 'wordle', { feat: attempts <= 3 ? `Solved in ${attempts} ${attempts === 1 ? 'try' : 'tries'}!` : '' });
        showToast(`+${result.score.toLocaleString()} points!`);
    }
}

/**
 * The painting of a themed tournament (`picture`: { file, title }, `parts`: one { shape, at, line } per word), with the first
 * `solved` parts in colour. null for a tournament without a painting.
 */
function tournamentScene(tournament, solved) {
    if (!tournament.picture) return null;
    const parts = tournament.parts.map((part, i) => ({ ...part, painted: i < solved }));
    return { ...tournament.picture, parts, count: parts.length, current: solved };
}

async function renderTournamentsMode(mount, uid, profile, setActiveRound) {
    const tournaments = await listActiveTournaments();
    if (tournaments.length === 0) {
        mount.innerHTML = `<div class="empty-state">No tournaments running right now. Check back soon!</div>`;
        return;
    }

    const attempts = await Promise.all(tournaments.map((t) => getAttempt(t.id, uid)));

    mount.innerHTML = `
        <div class="wordle-tournament-list">
            ${tournaments.map((t, i) => {
                const attempt = attempts[i];
                const numWords = t.words.length;
                let statusLabel = 'Start';
                if (attempt?.completed) statusLabel = 'Completed';
                else if (attempt && attempt.currentWordIndex > 0) statusLabel = `Continue (word ${attempt.currentWordIndex + 1}/${numWords})`;

                return `
                    <div class="wordle-tournament-card">
                        ${t.picture ? `<div class="sp-tournament-picture">${paintingHtml(tournamentScene(t, attempt?.completed ? numWords : attempt?.currentWordIndex ?? 0), numWords)}</div>` : ''}
                        <div class="wordle-tournament-name">${escapeHtml(t.name)}</div>
                        <div class="wordle-tournament-divider"></div>
                        <div class="wordle-tournament-footer">
                            <div class="wordle-tournament-meta-row">
                                <span class="wordle-tournament-meta-item">${icon('WORDS')} ${numWords} words</span>
                                <span class="wordle-tournament-sep">|</span>
                                <span class="wordle-tournament-meta-item">${icon('STOPWATCH')} ${t.timePerWordSeconds}s/word</span>
                                <span class="wordle-tournament-sep">|</span>
                                <span class="wordle-tournament-meta-item">${icon('STAR')} +${t.bonusPoints.toLocaleString()} bonus</span>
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

function shareTextForTournament(tournament, numWords, score, wordAttempts) {
    const wordLines = wordAttempts.map((attempts, i) => `Word ${i + 1} - ${attempts}/${MAX_GUESSES}`).join('\n');
    return `🏆 Splotch Tournament Complete!\n\nI completed ${tournament.name} 🎉\n\n🧩 Puzzles: ${numWords}/${numWords}\n⭐ Score: ${score.toLocaleString()} points\n\n${wordLines}\n\nThink you can beat my score? 👀\n\nJoin the tournament:\n${TOURNAMENTS_TAB_URL}`;
}

async function finishTournament(mount, uid, profile, tournament, numWords, setActiveRound) {
    const result = await finalizeTournament(uid, profile, tournament);
    if (!result) {
        mount.innerHTML = `
            <div class="empty-state">You solved every word, but saving your points failed &mdash; check the browser console for the error, then try again.</div>
            <div class="wordle-tournament-actions">
                <button class="btn primary" id="tournament-finalize-retry-btn" type="button">Try Again</button>
                <button class="btn" id="tournament-back-btn" type="button">Back to Tournaments</button>
            </div>
        `;
        showToast("Couldn't save your tournament points");
        document.getElementById('tournament-finalize-retry-btn').addEventListener('click', () => {
            finishTournament(mount, uid, profile, tournament, numWords, setActiveRound);
        });
        document.getElementById('tournament-back-btn').addEventListener('click', () => {
            renderTournamentsMode(mount, uid, profile, setActiveRound);
        });
        return;
    }
    trackGameCompleted('wordle-tournament');
    gamePage.refresh();

    const wordAttempts = result.wordAttempts || [];

    showWordleSummaryModal({
        title: 'Tournament complete!',
        subtitle: tournament.name,
        celebrate: true,
        breakdown: [
            { label: 'Starting the tournament', points: 30 },
            ...wordAttempts.map((attempts, i) => ({
                label: `Word ${i + 1}: solved in ${attempts}/${MAX_GUESSES}`,
                points: 15,
            })),
            { label: 'Tournament bonus', points: tournament.bonusPoints || 0 },
        ],
        totalPoints: result.score,
        shareText: shareTextForTournament(tournament, numWords, result.score, wordAttempts),
        communityUrl: FACEBOOK_GROUP_URL,
        shareLink: TOURNAMENTS_TAB_URL,
        onShareCommunity: () => markTournamentSharedToFacebook(uid, tournament.id),
        onShareFriends: () => markTournamentSharedWithFriends(uid, tournament.id),
        onClose: () => renderTournamentsMode(mount, uid, profile, setActiveRound),
    });
    showToast(`Tournament complete! +${result.score.toLocaleString()} points`);
}

async function playTournamentRound(mount, uid, profile, tournament, setActiveRound) {
    const attempt = await getOrStartAttempt(tournament.id, uid, profile);
    const numWords = tournament.words.length;

    if (attempt.completed) {
        mount.innerHTML = `<div class="empty-state">You already completed "${escapeHtml(tournament.name)}".</div>`;
        return;
    }

    if (attempt.currentWordIndex >= numWords) {
        // Every word was already won on a prior run, but finalizing (saving points) failed --
        // retry that instead of trying to play a word index that doesn't exist.
        mount.innerHTML = `<div class="loading-text">Saving your points&hellip;</div>`;
        await finishTournament(mount, uid, profile, tournament, numWords, setActiveRound);
        return;
    }

    const wordIndex = attempt.currentWordIndex;
    const word = tournament.words[wordIndex];

    mount.innerHTML = `
        <h2 class="wordle-title">${escapeHtml(tournament.name)}</h2>
        <div id="wordle-round-mount"></div>
    `;
    const roundMount = document.getElementById('wordle-round-mount');

    // A painting keeps its colours: a missed word is played again, the solved ones stay solved.
    const scene = tournamentScene(tournament, wordIndex);
    setActiveRound(playSplotchRound({
        container: watchFirstMove(roundMount, 'wordle-tournament'),
        targetWord: word,
        scene,
        revealAnswerOnLoss: !scene,
        line: scene?.parts[wordIndex].line,
        maxGuesses: MAX_GUESSES,
        timeLimitSeconds: tournament.timePerWordSeconds,
        roundLabel: `Word ${wordIndex + 1} of ${numWords}`,
        validateGuess: isRealWord,
        onComplete: async ({ won, attempts, settled }) => {
            const updated = won || !scene ? await recordWordResult(tournament.id, uid, won, attempts) : attempt;
            if (!await settled) return;

            if (!won) {
                mount.innerHTML = `
                    <div class="empty-state">
                        ${scene ? `Word ${wordIndex + 1} is still hidden. Everything you painted stays in colour.` : `Word ${wordIndex + 1} failed &mdash; progress reset. Try "${escapeHtml(tournament.name)}" again from word 1 whenever you're ready.`}
                    </div>
                    <div class="wordle-tournament-actions">
                        <button class="btn primary" id="tournament-retry-btn" type="button">${scene ? 'Try this word again' : 'Retry from Word 1'}</button>
                        <button class="btn" id="tournament-back-btn" type="button">Back to Tournaments</button>
                    </div>
                `;
                document.getElementById('tournament-retry-btn').addEventListener('click', () => {
                    playTournamentRound(mount, uid, profile, tournament, setActiveRound);
                });
                document.getElementById('tournament-back-btn').addEventListener('click', () => {
                    renderTournamentsMode(mount, uid, profile, setActiveRound);
                });
                return;
            }

            if (updated.currentWordIndex >= numWords) {
                await finishTournament(mount, uid, profile, tournament, numWords, setActiveRound);
            } else {
                showToast(`Word ${wordIndex + 1} solved! On to the next one.`);
                playTournamentRound(mount, uid, profile, tournament, setActiveRound);
            }
        },
    }));
}

function shareLinkForChallenge(challengeId) {
    const url = new URL(window.location.href);
    url.search = `?challenge=${encodeURIComponent(challengeId)}`;
    return url.toString();
}

function challengeTitle(c) {
    return c.challengeNumber ? `${c.creatorDisplayName}'s Challenge #${c.challengeNumber}` : `${c.creatorDisplayName}'s Challenge`;
}

function solveCountLabel(count) {
    if (count === 0) return 'No one has solved it yet';
    if (count === 1) return '1 person solved it';
    return `${count} people solved it`;
}

function challengeShareText(link) {
    return `🖌️ I’ve got a Splotch challenge for you!\n\nThink you can crack my word in 6 attempts or fewer? 👀🧠\n\nGive it a try and see how quickly you can solve it:\n\n${link}\n\nCan you beat the challenge? 🔥`;
}

function wireCopyLink(btn, link) {
    btn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(challengeShareText(link));
            showToast('Link copied!');
        } catch {
            showToast('Copy failed — select and copy manually');
        }
    });
}

// Only rendered/wired when the native Web Share API exists (mobile browsers, mostly) -- desktop
// browsers mostly lack it, and shareUrl()'s non-native fallback opens a Facebook popup rather
// than copying to the clipboard, which would be a worse experience than the copy button already
// sitting right next to this one.
function shareButtonHtml(idAttr) {
    return navigator.share
        ? `<button class="btn wc-copy-btn wc-share-btn" ${idAttr} type="button" aria-label="Share" title="Share">${ICON_SHARE}</button>`
        : '';
}

function wireShareLink(btn, link) {
    if (!btn) return;
    btn.addEventListener('click', () => shareUrl(link, challengeShareText(link)));
}

async function renderChallengeCreate(container, profile) {
    if (profile.kind !== 'registered') {
        container.innerHTML = `<div class="empty-state">Sign up for an account to create a challenge. Guests can still solve and browse them!</div>`;
        return;
    }

    container.innerHTML = `
        <div class="form-field">
            <label for="wc-word-input">5-letter word</label>
            <input type="text" id="wc-word-input" maxlength="5" placeholder="e.g. BRAVE">
        </div>
        <div class="wc-visibility-row">
            <label><input type="radio" name="wc-visibility" value="public" checked> Public &mdash; anyone can browse &amp; solve it</label>
            <label><input type="radio" name="wc-visibility" value="private"> Private &mdash; link only</label>
        </div>
        <button class="btn primary" id="wc-create-btn" type="button">Create Challenge</button>
        <div id="wc-share-result"></div>
    `;

    document.getElementById('wc-create-btn').addEventListener('click', async () => {
        const word = document.getElementById('wc-word-input').value.trim();
        if (!/^[A-Za-z]{5}$/.test(word)) {
            showToast('Enter a 5-letter word');
            return;
        }
        const visibility = document.querySelector('input[name="wc-visibility"]:checked').value;

        try {
            const id = await createWordleChallenge(profile, word, visibility);
            const link = shareLinkForChallenge(id);
            document.getElementById('wc-share-result').innerHTML = `
                <div class="share-box">
                    <input type="text" readonly value="${escapeHtml(link)}" id="wc-share-link-input">
                    ${shareButtonHtml('id="wc-share-link-btn"')}
                    <button class="btn primary wc-copy-btn" id="wc-copy-link-btn" type="button" aria-label="Copy link" title="Copy link">${icon('CLIPBOARD')}</button>
                </div>
            `;
            wireCopyLink(document.getElementById('wc-copy-link-btn'), link);
            wireShareLink(document.getElementById('wc-share-link-btn'), link);
            showToast('Challenge created!');
        } catch (err) {
            showToast(err.message);
        }
    });
}

function renderBrowseCard(c, solveCount) {
    return `
        <div class="challenge-card">
            <div class="challenge-info">
                <div class="challenge-name">${escapeHtml(challengeTitle(c))}</div>
                <div class="challenge-meta">${solveCountLabel(solveCount)}</div>
            </div>
            <a href="/splotch?challenge=${encodeURIComponent(c.id)}" class="challenge-btn">Solve</a>
        </div>
    `;
}

async function renderChallengeBrowse(container, uid) {
    const { size: pageSize } = await getConfig('browseChallengesPageSize');

    container.innerHTML = `<div class="wc-browse-list" id="wc-browse-list"></div>`;
    const listEl = document.getElementById('wc-browse-list');
    let cursor = null;
    let shownAny = false;

    async function loadPage() {
        // A raw page can come back entirely filtered out (all the viewer's own challenges, or
        // all expired) -- keep fetching silently rather than showing an empty "Load More" screen
        // with nothing on it and no explanation.
        let open = [];
        let hasMore = true;
        while (open.length === 0 && hasMore) {
            const page = await listPublicWordleChallengesPage(pageSize, cursor);
            cursor = page.lastDoc;
            hasMore = page.hasMore;
            open = page.challenges.filter((c) => c.creatorUid !== uid);
        }

        if (open.length > 0) {
            shownAny = true;
            const solveCounts = await Promise.all(open.map((c) => getWordleChallengeSolveCount(c.id)));
            open.forEach((c, i) => {
                listEl.insertAdjacentHTML('beforeend', renderBrowseCard(c, solveCounts[i]));
            });
        }

        document.getElementById('wc-browse-load-more')?.remove();
        if (hasMore) {
            listEl.insertAdjacentHTML(
                'afterend',
                `<button class="btn wc-load-more" id="wc-browse-load-more" type="button">Load More</button>`
            );
            document.getElementById('wc-browse-load-more').addEventListener('click', loadPage);
        } else if (!shownAny) {
            container.innerHTML = `<div class="empty-state">No public challenges right now. Create one to get started!</div>`;
        }
    }

    await loadPage();
}

function formatChallengeDate(c) {
    const date = c.createdAt?.toDate ? c.createdAt.toDate() : null;
    return date ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
}

function renderMineCardCompact(c, attemptCount) {
    const dateLabel = formatChallengeDate(c);
    return `
        <div class="wc-mine-item" data-mine-item="${c.id}">
            <div class="challenge-card wc-mine-summary-card">
                <div class="challenge-info">
                    <div class="wc-mine-title">${c.challengeNumber ? `#${c.challengeNumber} &bull; ` : ''}${escapeHtml(c.word)}</div>
                    <div class="wc-mine-meta-row">
                        ${dateLabel ? `<span class="wc-mine-meta">${icon('CALENDAR')} ${dateLabel}</span>` : ''}
                        <span class="wc-mine-meta">${icon('PEOPLE')} ${attemptCount} Attempt${attemptCount === 1 ? '' : 's'}</span>
                        <span class="wc-mine-meta">${icon('GLOBE')} ${c.visibility === 'public' ? 'Public' : 'Private'}</span>
                        ${isWordleChallengeExpired(c) ? '<span class="wc-mine-meta wc-expired">Expired</span>' : ''}
                    </div>
                </div>
                <button class="btn wc-more-info-btn" data-more-info type="button">More Info</button>
            </div>
            <div class="wc-mine-detail" id="wc-mine-detail-${c.id}" hidden></div>
        </div>
    `;
}

function renderDetailShell(c) {
    const link = shareLinkForChallenge(c.id);
    return `
        <div class="wc-detail-header">
            <div class="wc-mine-title">${c.challengeNumber ? `#${c.challengeNumber} &bull; ` : ''}${escapeHtml(c.word)}</div>
            <button class="wc-detail-close" data-close-detail type="button" aria-label="Close">&times;</button>
        </div>
        <div class="share-box">
            <input type="text" readonly value="${escapeHtml(link)}">
            ${shareButtonHtml('data-share-mine')}
            <button class="btn wc-copy-btn" data-copy-mine type="button" aria-label="Copy link" title="Copy link">${icon('CLIPBOARD')}</button>
        </div>
        <div class="wc-attempts-title">Attempts</div>
        <div class="wc-attempts-table" id="wc-attempts-table-${c.id}"></div>
    `;
}

function renderAttemptRow(comp, index) {
    return `
        <div class="wc-attempt-row">
            <span class="wc-attempt-index">${index}</span>
            <span class="wc-attempt-user">${escapeHtml(comp.displayName)}</span>
            <span class="wc-attempt-count">${comp.attempts}/${MAX_GUESSES}</span>
            <span class="wc-attempt-result ${comp.won ? 'solved' : 'failed'}">${comp.won ? 'Solved' : 'Failed'}</span>
        </div>
    `;
}

/**
 * Wires one card's "More Info" toggle. The attempts list is lazy: nothing is fetched until the
 * card is expanded for the first time (avoids fetching completions for all 40-50 cards up front
 * just to render a compact summary), and from there it's paginated with its own "Load More"
 * (`config/challengeAttemptsPageSize.size` at a time). Re-opening after collapsing doesn't
 * re-fetch -- `loaded` just toggles `hidden`.
 */
function wireMineDetailToggle(itemEl, c, attemptsPageSize) {
    const btn = itemEl.querySelector('[data-more-info]');
    const detailEl = itemEl.querySelector('.wc-mine-detail');
    let loaded = false;
    let cursor = null;
    let rowIndex = 0;

    async function loadAttemptsPage() {
        const tableEl = document.getElementById(`wc-attempts-table-${c.id}`);
        const { completions, lastDoc, hasMore } = await listWordleChallengeCompletionsPage(c.id, attemptsPageSize, cursor);
        cursor = lastDoc;

        if (rowIndex === 0 && completions.length === 0) {
            tableEl.innerHTML = `<div class="wc-no-completions">No one has attempted this yet.</div>`;
            return;
        }
        if (rowIndex === 0) {
            tableEl.insertAdjacentHTML('beforeend', `
                <div class="wc-attempt-row wc-attempt-header">
                    <span>#</span><span>User</span><span>Attempts</span><span>Result</span>
                </div>
            `);
        }

        document.getElementById(`wc-attempts-load-more-${c.id}`)?.remove();
        completions.forEach((comp) => {
            rowIndex += 1;
            tableEl.insertAdjacentHTML('beforeend', renderAttemptRow(comp, rowIndex));
        });

        if (hasMore) {
            tableEl.insertAdjacentHTML(
                'afterend',
                `<button class="btn wc-load-more" id="wc-attempts-load-more-${c.id}" type="button">Load More</button>`
            );
            document.getElementById(`wc-attempts-load-more-${c.id}`).addEventListener('click', loadAttemptsPage);
        }
    }

    btn.addEventListener('click', async () => {
        if (!loaded) {
            loaded = true;
            detailEl.innerHTML = renderDetailShell(c);
            wireCopyLink(detailEl.querySelector('[data-copy-mine]'), shareLinkForChallenge(c.id));
            wireShareLink(detailEl.querySelector('[data-share-mine]'), shareLinkForChallenge(c.id));
            detailEl.querySelector('[data-close-detail]').addEventListener('click', () => {
                detailEl.hidden = true;
            });
            detailEl.hidden = false;
            await loadAttemptsPage();
            return;
        }
        detailEl.hidden = !detailEl.hidden;
    });
}

/**
 * "My Challenges": paginated for display (see listMyWordleChallengesPage()'s doc comment), but
 * the reward sync below always scans the creator's FULL challenge list regardless of pagination
 * -- otherwise completions on challenges past the first page would sit uncredited until the
 * creator happened to click "Load More" far enough to reach them.
 */
async function renderChallengeMine(container, uid, profile) {
    const allMine = await listMyWordleChallenges(uid);
    if (allMine.length === 0) {
        container.innerHTML = `<div class="empty-state">You haven't created any challenges yet.</div>`;
        return;
    }

    const newlyAwarded = await syncCreatorRewards(uid, profile, allMine);
    if (newlyAwarded > 0) showToast(`+${newlyAwarded} points from friends completing your challenges!`);

    const [{ size: pageSize }, { size: attemptsPageSize }] = await Promise.all([
        getConfig('myChallengesPageSize'),
        getConfig('challengeAttemptsPageSize'),
    ]);

    container.innerHTML = `<div class="wc-mine-list" id="wc-mine-list"></div>`;
    const listEl = document.getElementById('wc-mine-list');
    let cursor = null;

    async function loadPage() {
        const { challenges, lastDoc, hasMore } = await listMyWordleChallengesPage(uid, pageSize, cursor);
        cursor = lastDoc;

        const attemptCounts = await Promise.all(challenges.map((c) => getWordleChallengeAttemptCount(c.id)));

        challenges.forEach((c, i) => {
            listEl.insertAdjacentHTML('beforeend', renderMineCardCompact(c, attemptCounts[i]));
            const itemEl = listEl.querySelector(`[data-mine-item="${c.id}"]`);
            wireMineDetailToggle(itemEl, c, attemptsPageSize);
        });

        document.getElementById('wc-mine-load-more')?.remove();
        if (hasMore) {
            listEl.insertAdjacentHTML(
                'afterend',
                `<button class="btn wc-load-more" id="wc-mine-load-more" type="button">Load More</button>`
            );
            document.getElementById('wc-mine-load-more').addEventListener('click', loadPage);
        }
    }

    await loadPage();
}

function shareTextForChallenge(challenge, guessStates, won, attempts, score, challengeId) {
    const resultLine = won ? `Solved in ${attempts}/${MAX_GUESSES} 🎉` : `😅 X/${MAX_GUESSES} — so close!`;
    return `🎯 Daily Mind Challenge\n\n${challengeTitle(challenge)}\n${resultLine}\nScore: ${score.toLocaleString()} points\n\n${shareGrid(guessStates)}\n\nCan you beat my result? 👀\nPlay here:\n${shareLinkForChallenge(challengeId)}`;
}

async function renderChallengeSolve(mount, uid, profile, challengeId, setActiveRound) {
    const challenge = await getWordleChallenge(challengeId);
    if (!challenge) {
        mount.innerHTML = `<div class="empty-state">This challenge doesn't exist or was removed.</div>`;
        return;
    }
    if (isWordleChallengeExpired(challenge)) {
        mount.innerHTML = `<div class="empty-state">This challenge has expired.</div>`;
        return;
    }
    if (challenge.creatorUid === uid) {
        mount.innerHTML = `<div class="empty-state">This is your own challenge &mdash; share the link with a friend so they can solve it! Check "My Challenges" to see who's completed it.</div>`;
        return;
    }

    const existing = await getWordleChallengeCompletion(challengeId, uid);
    if (existing) {
        const status = existing.won ? `solved it in ${existing.attempts} ${existing.attempts === 1 ? 'try' : 'tries'}` : 'did not solve it';
        mount.innerHTML = `<div class="empty-state">${icon('CHECK')} You already attempted this challenge and ${status}.</div>`;
        return;
    }

    mount.innerHTML = `
        <h2 class="wordle-title">${escapeHtml(challengeTitle(challenge))}</h2>
        <p class="wordle-subtitle">Guess the ${challenge.word.length}-letter word in 6 tries.</p>
        <div id="wordle-round-mount"></div>
    `;
    const roundMount = document.getElementById('wordle-round-mount');

    setActiveRound(playSplotchRound({
        container: watchFirstMove(roundMount, 'wordle-challenge'),
        targetWord: challenge.word,
        maxGuesses: MAX_GUESSES,
        validateGuess: isRealWord,
        onComplete: async ({ won, attempts, guessStates, timeTakenSeconds, settled }) => {
            const result = await recordWordleChallengeCompletion(challengeId, uid, profile, { won, attempts, timeTakenSeconds });
            if (!result) {
                showToast("Couldn't save your points -- check the browser console for the error");
                return;
            }
            trackGameCompleted('wordle-challenge');
            gamePage.refresh();
            if (!await settled) return;

            showWordleSummaryModal({
                title: won ? 'Challenge solved!' : `The word was ${challenge.word}`,
                subtitle: challengeTitle(challenge),
                celebrate: won,
                breakdown: [
                    { label: 'Attempting the challenge', points: 10 },
                    { label: 'Solved it', points: won ? 20 : 0 },
                ],
                totalPoints: result.score,
                shareText: shareTextForChallenge(challenge, guessStates, won, attempts, result.score, challengeId),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: shareLinkForChallenge(challengeId),
                onShareCommunity: () => markChallengeSharedToFacebook(uid, challengeId),
                onShareFriends: () => markChallengeSharedWithFriends(uid, challengeId),
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

async function renderChallengeMode(mount, uid, profile, deepLinkChallengeId, setActiveRound) {
    if (deepLinkChallengeId) {
        mount.innerHTML = `<div id="wc-solve-mount"></div>`;
        await renderChallengeSolve(document.getElementById('wc-solve-mount'), uid, profile, deepLinkChallengeId, setActiveRound);
        return;
    }

    mount.innerHTML = `
        <div class="wc-subtabs">
            <button class="wc-subtab active" data-subtab="browse" type="button">Browse</button>
            <button class="wc-subtab" data-subtab="create" type="button">Create</button>
            <button class="wc-subtab" data-subtab="mine" type="button">My Challenges</button>
        </div>
        <div id="wc-subtab-content"></div>
    `;

    const subtabs = Array.from(mount.querySelectorAll('.wc-subtab'));
    const content = document.getElementById('wc-subtab-content');

    async function renderSub(name) {
        subtabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.subtab === name));
        content.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
        try {
            if (name === 'browse') await renderChallengeBrowse(content, uid);
            else if (name === 'create') await renderChallengeCreate(content, profile);
            else await renderChallengeMine(content, uid, profile);
        } catch (err) {
            console.error(err);
            content.innerHTML = `<div class="empty-state">Something went wrong loading this &mdash; check the browser console for details (often a Firestore rules/index that hasn't been deployed yet).</div>`;
        }
    }

    subtabs.forEach((btn) => btn.addEventListener('click', () => renderSub(btn.dataset.subtab)));
    renderSub('browse');
}

function wireModeTabs(player, initialMode, early, deepLinkChallengeId) {
    const tabs = Array.from(document.querySelectorAll('.wordle-mode-tab'));
    const mount = document.getElementById('game-mount');
    let pendingDeepLink = deepLinkChallengeId;
    let activeRound = null;
    const order = renderOrder(player, early);
    const setActiveRound = (round) => { activeRound?.destroy(); activeRound = round; };

    async function render(mode) {
        if (order.stopped) return;
        const turn = order.next(mode);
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
        if (mode === 'daily') {
            await renderDailyMode(mount, uid, profile, setActiveRound, getTodayDateString(), who.early);
        } else if (mode === 'tournaments') {
            await renderTournamentsMode(mount, uid, profile, setActiveRound);
        } else {
            await renderChallengeMode(mount, uid, profile, pendingDeepLink, setActiveRound);
            pendingDeepLink = null;
        }
    }

    gamePage = initGamePage({ player, gameId: 'wordle' });
    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
    return {
        stop() { order.stop(); activeRound?.destroy(); },
        dailyAgain() { if (order.isEarlyPuzzle()) render('daily'); },
    };
}

function init() {
    const mount = document.getElementById('game-mount');
    const deepLinkChallengeId = getQueryParam('challenge');
    openGamePage({
        game: 'wordle',
        mode: deepLinkChallengeId ? 'challenges' : (getQueryParam('tab') === 'tournaments' ? 'tournaments' : 'daily'),
        wireModeTabs: (player, mode, early) => wireModeTabs(player, mode, early, deepLinkChallengeId),
        onNoPlayer: () => renderSignInPrompt(mount),
        onAdmin: () => renderAdminBlocked(mount),
        newPlayersOnly: true,
        mustWait: async (uid) => {
            const today = getTodayDateString();
            const [played, attempt, week] = await Promise.all([checkPlayedToday(uid, 'wordle'), getDailyAttemptState(uid), getWeek(uid, today)]);
            return Boolean(played) || Date.now() < retryTime(attempt) || Boolean(week?.days.some((d) => d.painted));
        },
    });
}

init();
