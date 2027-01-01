/**
 * Bygone page glue (T-301 page + routing, T-302 Daily; session BY-10).
 *
 * Same shape as waypoint-page.js: `openGamePage()` (the page stays crawlable for a visitor with
 * no session), three mode tabs with one `activeRound` handle that is destroyed on every switch,
 * `?tab=daily|classic|tournament` picks the first tab.
 *
 * Daily: one attempt a day (D10) -- the round's result is saved whether or not the set was solved
 * (an unsolved set gets partial points, D6) → XP + streak for registered players → summary popup with
 * the two share bonuses (BY-11). Shared links carry `?utm_source=share` (marketing plan §5); the share
 * text never names the events.
 *
 * Classic (BY-12): pick a level (Easy / Medium / Hard, each with its best score) or a theme → set →
 * popup → "Next set" / "Choose another"; sets not played yet come first; partial credit as in the Daily.
 *
 * Odyssey (BY-12): list of active Odysseys → five sets on the clock with a progress strip (✓ solved,
 * ✕ not solved, the current one highlighted) → inline result + "Next Set" → final popup + shares.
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
import { playBygoneRound, staticSetHtml } from './bygone-engine.js';
import { getTodayChallenge, recordDailyResult } from './bygone-daily-data.js';
import { showBygoneSummaryModal } from './bygone-summary-modal.js';
import { getClassicSet, recordClassicResult } from './bygone-classic-data.js';
import { classicPoints, odysseyBonusFor, ODYSSEY_SET_PASS_POINTS, ODYSSEY_SET_FAIL_POINTS } from './bygone-scoring.js';
import {
    listActiveBygoneTournaments, getAttempt, getOrStartAttempt, recordSetResult, completeTournamentIfNeeded,
    odysseyIsOver, markSharedToFacebook as markOdysseySharedToFacebook,
    markSharedWithFriends as markOdysseySharedWithFriends,
} from './bygone-tournament-data.js';
import { CATEGORIES } from './bygone-bank.js';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const MODES = ['daily', 'classic', 'tournament'];
/** Links in shared results, tagged so Analytics counts the visitors they bring (marketing plan §5). */
const DAILY_SHARE_URL = `${window.location.origin}/bygone?utm_source=share`;
const CLASSIC_SHARE_URL = `${window.location.origin}/bygone?tab=classic&utm_source=share`;
const ODYSSEY_SHARE_URL = `${window.location.origin}/bygone?tab=tournament&utm_source=share`;
const LEVELS = {
    easy: { label: 'Easy', blurb: 'Well-known events, dates far apart.' },
    medium: { label: 'Medium', blurb: 'A mix, at least ten years apart.' },
    hard: { label: 'Hard', blurb: 'Dates close together.' },
};
const ICON_BONUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
const ICON_CLOCK = `<svg class="bygone-odyssey-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/></svg>`;
const ICON_STACK = `<svg class="bygone-odyssey-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4" rx="1"/><rect x="3" y="10" width="18" height="4" rx="1"/><rect x="3" y="16" width="18" height="4" rx="1"/></svg>`;
const ICON_STAR = `<svg class="bygone-odyssey-meta-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

// Outlined line icons for the points breakdown (same set as the other games).
const ICON_PINS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="3" x2="12" y2="21"/><circle cx="12" cy="6" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="18" r="2"/></svg>`;
const ICON_CHECKS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const ICON_MINUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`;
const ICON_SPARKLE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>`;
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

// The page's shared part (progression/game-page.js), set in wireModeTabs() once there is a player.
let gamePage = null;

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Bygone isn't ready yet &mdash; check back soon.</div>`;
}

/** Already played today: the solved timeline (no spoiler -- they've seen the answer). */
function renderAlreadyPlayedDaily(mount, played) {
    gamePage.setLabel(`#${played.challengeId}`);
    gamePage.renderDailyDone(mount, {
        title: "Today's Bygone is done!",
        moreLabel: 'Play Classic Bygone',
        onMore: () => document.querySelector('.bygone-mode-tab[data-mode="classic"]').click(),
        fold: {
            label: "See today's answers",
            html: getTodayChallenge().then((challenge) => staticSetHtml(challenge.set, { label: "Today's set, solved", className: 'bygone-played-set' })),
        },
    });
}

/** Daily share text: how it went, never the events or their dates (that would spoil the set). */
function shareTextForDaily({ challengeId, won, checksUsed, correct, clues, spotOn, score }) {
    const squares = '🟩'.repeat(correct) + '⬜'.repeat(6 - correct);
    const how = won ? (spotOn ? 'Spot On! ✨' : `solved on check ${checksUsed} of 3`) : `${correct} of 6 on the right date`;
    const clueText = `${clues} Era Clue${clues === 1 ? '' : 's'}`;
    return `🏛️ Daily Mind Challenge\n\nDaily Bygone #${challengeId} — ${how}\n${squares}  ${clueText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you put history in order? 👀\n\nPlay today's challenge:\n${DAILY_SHARE_URL}`;
}

/** `early`: today's puzzle is drawn before the player is known (games/open-game-page.js). */
async function renderDailyMode(mount, uid, profile, setActiveRound, early = null) {
    const [played, challenge] = await Promise.all([early ? null : checkPlayedToday(uid, 'bygone'), getTodayChallenge()]);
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
        <div id="bygone-round-mount"></div>
        <p class="bygone-subtitle game-hint">${HOW_TO}</p>
    `;
    setActiveRound(playBygoneRound({
        container: watchFirstMove(document.getElementById('bygone-round-mount'), 'bygone'),
        set: challenge.set,
        seed: `daily-${challenge.challengeId}`,
        mode: 'daily',
        onComplete: async ({ won, checksUsed, correct, clues, spotOn, timeTakenSeconds }) => {
            if (early) {
                const session = await early.session;
                if (!session) return;
                ({ uid, profile } = session);
            }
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

            await rewardDailyCompletion(uid, { won }); // XP and streak, members and guests

            const breakdown = breakdownFor(result, { won, checksUsed, clues, correct });
            showBygoneSummaryModal({
                title: won ? (spotOn ? 'Spot On!' : 'All six in place!') : 'Out of checks',
                subtitle: `Daily Bygone #${challenge.challengeId} · ${result.timeTaken}`,
                celebrate: won,
                spotOn,
                breakdown,
                totalPoints: result.score,
                shareText: shareTextForDaily({ challengeId: challenge.challengeId, won, checksUsed, correct, clues, spotOn, score: result.score }),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: DAILY_SHARE_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'bygone', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'bygone', result.gameDate),
                onClose: () => document.querySelector('.bygone-mode-tab[data-mode="daily"]').click(), // now shows it is done
            });
            showPictureStep(uid, 'bygone', { won, feat: spotOn ? 'Spot On!' : '' });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

/** Points lines for the popup, solved or partial (shared by Daily and Classic). */
function breakdownFor(result, { won, checksUsed, clues, correct }) {
    return won
        ? [
            { label: 'Solving the set', points: result.completionPoints, icon: ICON_PINS },
            { label: `Solved on check ${checksUsed}`, points: result.checkBonusPoints, icon: ICON_CHECKS },
            { label: `Era Clues (${clues})`, points: result.penaltyPoints, icon: ICON_MINUS },
            { label: 'Spot On', points: result.spotOnPoints, icon: ICON_SPARKLE },
        ]
        // `always`: an unsolved set with none right still says why the score is 0.
        : [{ label: `${correct} of 6 on the right date`, points: result.partialPoints, icon: ICON_PINS, always: true }];
}

// ---------- Classic ----------

function classicLabel({ level, theme }) {
    return theme ? CATEGORIES[theme] : LEVELS[level].label;
}

function shareTextForClassic({ label, won, checksUsed, correct, clues, spotOn, score }) {
    const squares = '🟩'.repeat(correct) + '⬜'.repeat(6 - correct);
    const how = won ? (spotOn ? 'Spot On! ✨' : `solved on check ${checksUsed} of 3`) : `${correct} of 6 on the right date`;
    return `🏛️ Daily Mind Challenge\n\nClassic Bygone — ${label} — ${how}\n${squares}  ${clues} Era Clue${clues === 1 ? '' : 's'}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you put history in order? 👀\n\nPlay here:\n${CLASSIC_SHARE_URL}`;
}

/** Levels (each with its best score) and themes. */
function renderClassicPicker(mount, onPick) {
    gamePage.setLabel('Classic');
    mount.innerHTML = `
        <p class="bygone-subtitle">Pick a level or a theme for a new set. Play as many as you like &mdash; sets you haven't played come first.</p>
        <div class="bygone-picker">
            ${Object.entries(LEVELS).map(([level, l]) => `
                <button class="bygone-level-btn" data-level="${level}" type="button">
                    <span class="bygone-level-text">
                        <span class="bygone-level-name">${l.label}</span>
                        <span class="bygone-level-blurb">${l.blurb}</span>
                    </span>
                    <span class="bygone-level-points">up to ${classicPoints({ won: true, checksUsed: 1, clues: 0, spotOn: true, level }).score} pts</span>
                </button>`).join('')}
        </div>
        <div class="bygone-themes-title">Or pick a theme</div>
        <div class="bygone-themes">
            ${Object.entries(CATEGORIES).map(([id, name]) => `<button class="bygone-theme-btn" data-theme="${id}" type="button">${name}</button>`).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => onPick({ level: b.dataset.level, theme: null })));
    mount.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => onPick({ level: null, theme: b.dataset.theme })));
}

async function playClassicSet(mount, uid, profile, choice, setActiveRound, lastSetId = null) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    const back = () => renderClassicMode(mount, uid, profile, setActiveRound);
    const label = classicLabel(choice);
    const data = await getClassicSet(uid, choice, lastSetId);
    if (!data) {
        mount.innerHTML = `
            <div class="empty-state">No ${escapeHtml(label)} sets are ready yet &mdash; check back soon.</div>
            <div class="bygone-actions"><button class="btn" id="bygone-back-btn" type="button">Choose another</button></div>`;
        document.getElementById('bygone-back-btn').addEventListener('click', back);
        return;
    }
    gamePage.setLabel(`Classic, ${label}`);
    mount.innerHTML = `
        <div id="bygone-round-mount"></div>
        <p class="bygone-subtitle game-hint">${HOW_TO}</p>
    `;
    const roundMount = document.getElementById('bygone-round-mount');
    setActiveRound(playBygoneRound({
        container: watchFirstMove(roundMount, 'bygone-classic'),
        set: data.set,
        seed: data.setId,
        mode: 'classic',
        onComplete: async ({ won, checksUsed, correct, clues, spotOn, timeTakenSeconds }) => {
            const result = await recordClassicResult(uid, profile, { setId: data.setId, level: data.level, theme: data.theme, won, checksUsed, correct, clues, spotOn, timeTakenSeconds });
            if (!result) { showToast("Couldn't save this result -- check the browser console"); return; }
            trackGameCompleted('bygone-classic');
            gamePage.refresh();
            showBygoneSummaryModal({
                title: won ? (spotOn ? 'Spot On!' : 'All six in place!') : 'Out of checks',
                subtitle: `Classic Bygone — ${label} · ${result.timeTaken}`,
                celebrate: won,
                spotOn,
                breakdown: breakdownFor(result, { won, checksUsed, clues, correct }),
                totalPoints: result.score,
                shareText: shareTextForClassic({ label, won, checksUsed, correct, clues, spotOn, score: result.score }),
                communityUrl: FACEBOOK_GROUP_URL,
                shareLink: CLASSIC_SHARE_URL,
                onShareCommunity: () => markSharedToFacebook(uid, 'bygone-classic', result.gameDate),
                onShareFriends: () => markSharedWithFriends(uid, 'bygone-classic', result.gameDate),
                onClose: () => {
                    if (!roundMount.isConnected) return; // the player switched tabs meanwhile
                    setActiveRound(null);
                    mount.innerHTML = `
                        <div class="empty-state">${icon('CHECK')} ${escapeHtml(label)} set ${won ? 'solved' : 'played'} (+${result.score.toLocaleString()} points).</div>
                        <div class="bygone-actions">
                            <button class="btn primary" id="bygone-classic-again-btn" type="button">Next ${escapeHtml(label)} Set</button>
                            <button class="btn" id="bygone-back-btn" type="button">Choose another</button>
                        </div>`;
                    document.getElementById('bygone-classic-again-btn').addEventListener('click', () => playClassicSet(mount, uid, profile, choice, setActiveRound, data.setId));
                    document.getElementById('bygone-back-btn').addEventListener('click', back);
                },
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderClassicMode(mount, uid, profile, setActiveRound) {
    renderClassicPicker(mount, (choice) => playClassicSet(mount, uid, profile, choice, setActiveRound));
}

// ---------- Odyssey (Tournament) ----------

function formatLimit(seconds) {
    if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60} min`;
    return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds} sec`;
}

/** Five steps, one per set: ✓ solved, ✕ not solved, the current one highlighted, each with its level. */
function stripHtml(tournament, attempt, currentIndex = -1) {
    const results = attempt?.puzzleResults || [];
    return `
        <ol class="bygone-strip" aria-label="Odyssey progress">
            ${tournament.sets.map((set, i) => {
                const r = results[i];
                const state = r ? (r.passed ? 'passed' : 'failed') : (i === currentIndex ? 'current' : 'ahead');
                const mark = r ? (r.passed ? '✓' : '✕') : String(i + 1);
                const what = r ? (r.passed ? 'solved' : 'not solved') : (i === currentIndex ? 'now' : 'ahead');
                const level = LEVELS[set.level]?.label || '';
                return `<li class="bygone-strip-step bygone-strip-${state}"><span class="bygone-strip-dot" aria-hidden="true">${mark}</span><span class="bygone-strip-label">${level}</span><span class="visually-hidden">Set ${i + 1}, ${level}: ${what}.</span></li>`;
            }).join('')}
        </ol>`;
}

function shareTextForOdyssey(tournament, attempt, score) {
    const results = attempt.puzzleResults || [];
    const row = tournament.sets.map((_, i) => (results[i] ? (results[i].passed ? '✅' : '❌') : '⬜')).join('');
    const { allSolved } = odysseyBonusFor(tournament, attempt);
    return `🏛️ Bygone Odyssey complete!${allSolved ? ' ✨' : ''}\n\n“${tournament.name}”\nSets: ${row}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you travel through time? 👀\n\nJoin the Odyssey:\n${ODYSSEY_SHARE_URL}`;
}

async function renderTournamentMode(mount, uid, profile, setActiveRound) {
    const [tournaments, settings] = await Promise.all([listActiveBygoneTournaments(), getConfig('bygoneTournamentSettings')]);
    if (tournaments.length === 0) {
        mount.innerHTML = `<h2 class="bygone-title">Odyssey</h2><div class="empty-state">No Odysseys right now. Check back soon!</div>`;
        return;
    }
    const attempts = await Promise.all(tournaments.map((t) => getAttempt(t.id, uid)));
    mount.innerHTML = `
        <h2 class="bygone-title">Odyssey</h2>
        <p class="bygone-subtitle">Five sets in a row, from Easy to Hard, each against the clock. A solved set banks ${ODYSSEY_SET_PASS_POINTS} points and one that isn't banks ${ODYSSEY_SET_FAIL_POINTS} &mdash; either way you carry on. Finish for the bonus, with 25 more if you solve all five.</p>
        <div class="bygone-odyssey-list">
            ${tournaments.map((t, i) => {
                const attempt = attempts[i];
                const n = t.sets.length;
                let status = 'Start';
                if (attempt?.completed) status = 'Completed';
                else if (attempt && odysseyIsOver(t, attempt)) status = 'Finish';
                else if (attempt && attempt.currentPuzzleIndex > 0) status = `Continue (set ${attempt.currentPuzzleIndex + 1}/${n})`;
                return `
                    <div class="bygone-odyssey-card">
                        <div class="bygone-odyssey-info">
                            <div class="bygone-odyssey-name">${escapeHtml(t.name)}</div>
                            <div class="bygone-odyssey-meta-row">
                                <span class="bygone-odyssey-meta-item">${ICON_STACK} ${n} Sets</span>
                                <span class="bygone-odyssey-sep">|</span>
                                <span class="bygone-odyssey-meta-item">${ICON_CLOCK} ${formatLimit(settings.timeLimitSeconds)} each</span>
                                <span class="bygone-odyssey-sep">|</span>
                                <span class="bygone-odyssey-meta-item">${ICON_STAR} +${t.completionBonus} Bonus</span>
                            </div>
                            ${attempt && attempt.currentPuzzleIndex > 0 ? stripHtml(t, attempt) : ''}
                        </div>
                        <button class="btn primary" data-play-bygone-odyssey="${t.id}" ${attempt?.completed ? 'disabled' : ''} type="button">${status}</button>
                    </div>`;
            }).join('')}
        </div>
    `;
    mount.querySelectorAll('[data-play-bygone-odyssey]').forEach((btn) => btn.addEventListener('click', () => {
        const t = tournaments.find((x) => x.id === btn.dataset.playBygoneOdyssey);
        playOdysseySet(mount, uid, profile, t, settings, setActiveRound);
    }));
}

async function finishOdyssey(mount, uid, profile, tournament, settings, setActiveRound) {
    const result = await completeTournamentIfNeeded(uid, profile, tournament).catch((err) => { console.error('finishOdyssey failed', err); return null; });
    const backToList = () => renderTournamentMode(mount, uid, profile, setActiveRound);
    if (!result || !result.bonusAwarded) {
        mount.innerHTML = `
            <div class="empty-state">You finished, but saving your Odyssey failed &mdash; check the browser console for the error, then try again.</div>
            <div class="bygone-actions">
                <button class="btn primary" id="bygone-odyssey-retry-btn" type="button">Try Again</button>
                <button class="btn" id="bygone-odyssey-back-btn" type="button">Back to Odysseys</button>
            </div>`;
        showToast("Couldn't save your Odyssey");
        document.getElementById('bygone-odyssey-retry-btn').addEventListener('click', () => finishOdyssey(mount, uid, profile, tournament, settings, setActiveRound));
        document.getElementById('bygone-odyssey-back-btn').addEventListener('click', backToList);
        return;
    }
    trackGameCompleted('bygone-tournament');
    gamePage.refresh();
    const results = result.puzzleResults || [];
    const bonus = odysseyBonusFor(tournament, result);
    let total = results.reduce((sum, r) => sum + (r.passed ? ODYSSEY_SET_PASS_POINTS : ODYSSEY_SET_FAIL_POINTS), 0) + bonus.score;
    mount.innerHTML = `
        <div class="empty-state">${icon('CHECK')} &ldquo;${escapeHtml(tournament.name)}&rdquo; complete!</div>
        ${stripHtml(tournament, result)}
        <div class="bygone-actions"><button class="btn" id="bygone-odyssey-back-btn" type="button">Back to Odysseys</button></div>`;
    document.getElementById('bygone-odyssey-back-btn').addEventListener('click', backToList);
    showBygoneSummaryModal({
        title: bonus.allSolved ? 'A perfect Odyssey!' : 'Odyssey complete!',
        subtitle: tournament.name,
        celebrate: true,
        breakdown: [
            ...results.map((r, i) => ({
                label: `Set ${i + 1}: ${r.passed ? formatDuration(r.timeTakenSeconds * 1000) : 'not solved'}${r.spotOn ? ' • Spot On' : ''}`,
                points: r.passed ? ODYSSEY_SET_PASS_POINTS : ODYSSEY_SET_FAIL_POINTS,
                icon: r.passed ? ICON_CHECKS : undefined,
            })),
            { label: 'Completion bonus', points: bonus.completionBonus, icon: ICON_BONUS },
            { label: 'All five solved', points: bonus.allSolvedBonus, icon: ICON_SPARKLE },
        ],
        totalPoints: total,
        shareText: shareTextForOdyssey(tournament, result, total),
        communityUrl: FACEBOOK_GROUP_URL,
        shareLink: ODYSSEY_SHARE_URL,
        onShareCommunity: async () => { const r = await markOdysseySharedToFacebook(uid, tournament.id); if (r.applied) total += 20; return { applied: r.applied, newScore: total }; },
        onShareFriends: async () => { const r = await markOdysseySharedWithFriends(uid, tournament.id); if (r.applied) total += 10; return { applied: r.applied, newScore: total }; },
    });
    showToast(`Odyssey complete! +${total} points`);
}

async function playOdysseySet(mount, uid, profile, tournament, settings, setActiveRound) {
    mount.innerHTML = `<div class="loading-text">Loading&hellip;</div>`;
    const attempt = await getOrStartAttempt(tournament.id, uid, profile);
    const n = tournament.sets.length;
    if (attempt.completed) {
        mount.innerHTML = `<div class="empty-state">You already finished &ldquo;${escapeHtml(tournament.name)}&rdquo;.</div>${stripHtml(tournament, attempt)}`;
        return;
    }
    if (odysseyIsOver(tournament, attempt)) {
        mount.innerHTML = `<div class="loading-text">Saving your Odyssey&hellip;</div>`;
        await finishOdyssey(mount, uid, profile, tournament, settings, setActiveRound);
        return;
    }
    const setIndex = attempt.currentPuzzleIndex;
    const set = tournament.sets[setIndex];
    mount.innerHTML = `
        <h2 class="bygone-title">${escapeHtml(tournament.name)}</h2>
        <p class="bygone-subtitle">Set ${setIndex + 1} of ${n} (${LEVELS[set.level]?.label || ''}) &mdash; ${formatLimit(settings.timeLimitSeconds)} on the clock, starting now.</p>
        ${stripHtml(tournament, attempt, setIndex)}
        <div id="bygone-round-mount"></div>`;
    const roundMount = document.getElementById('bygone-round-mount');
    setActiveRound(playBygoneRound({
        container: watchFirstMove(roundMount, 'bygone-tournament'),
        set,
        seed: `${tournament.id}_${setIndex}`,
        mode: 'odyssey',
        timeLimitSeconds: settings.timeLimitSeconds,
        roundLabel: `Set ${setIndex + 1} of ${n}`,
        onComplete: async ({ won, timedOut, checksUsed, correct, clues, spotOn, timeTakenSeconds }) => {
            const updated = await recordSetResult(tournament, uid, profile, { setIndex, passed: won, timeTakenSeconds, correct, clues, checksUsed, spotOn })
                .catch((err) => { console.error('recordSetResult failed', err); return null; });
            if (!roundMount.isConnected) return; // the player switched tabs meanwhile
            setActiveRound(null);
            if (!updated) {
                mount.innerHTML = `<div class="empty-state">Couldn't save this set's result &mdash; check the browser console, then try again.</div>`;
                showToast("Couldn't save this set's result");
                return;
            }
            trackGameCompleted('bygone-tournament');
            gamePage.refresh();
            if (odysseyIsOver(tournament, updated)) {
                await finishOdyssey(mount, uid, profile, tournament, settings, setActiveRound);
                return;
            }
            const points = won ? ODYSSEY_SET_PASS_POINTS : ODYSSEY_SET_FAIL_POINTS;
            const how = won ? `solved${spotOn ? ' &mdash; Spot On \u{2728}' : ''}` : (timedOut ? 'ran out of time' : 'ran out of checks');
            mount.innerHTML = `
                <div class="empty-state">Set ${setIndex + 1} ${how} (+${points} points).</div>
                ${stripHtml(tournament, updated, updated.currentPuzzleIndex)}
                <div class="bygone-actions"><button class="btn primary" id="bygone-odyssey-next-btn" type="button">Next Set</button></div>`;
            document.getElementById('bygone-odyssey-next-btn').addEventListener('click', () => playOdysseySet(mount, uid, profile, tournament, settings, setActiveRound));
        },
    }));
}

function wireModeTabs(player, initialMode, early) {
    const tabs = Array.from(document.querySelectorAll('.bygone-mode-tab'));
    const mount = document.getElementById('game-mount');
    let activeRound = null;
    const order = renderOrder(player, early);

    async function render(mode) {
        if (order.stopped) return;
        const turn = order.next(mode);
        activeRound?.destroy();
        activeRound = null;
        const setActiveRound = (round) => {
            // A slow load must not mount a round after the player switched tabs.
            if (!turn.isCurrent()) round?.destroy();
            else activeRound = round;
        };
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
            if (mode === 'daily') await renderDailyMode(mount, uid, profile, setActiveRound, who.early);
            else if (mode === 'classic') renderClassicMode(mount, uid, profile, setActiveRound);
            else await renderTournamentMode(mount, uid, profile, setActiveRound);
        } catch (err) {
            console.error('Bygone failed to load', err);
            if (turn.isCurrent()) mount.innerHTML = `<div class="empty-state">Something went wrong loading Bygone &mdash; please refresh the page.</div>`;
        }
    }

    gamePage = initGamePage({ player, gameId: 'bygone' });
    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
    return {
        stop() { order.stop(); activeRound?.destroy(); },
        dailyAgain() { if (order.isEarlyPuzzle()) render('daily'); },
    };
}

function renderHowToPlayExample() {
    const holder = document.getElementById('htp-bygone-example');
    if (holder) holder.innerHTML = staticSetHtml(HTP_EXAMPLE, { label: 'A solved Bygone set of six events', className: 'htp-mini-bygone' });
}

function init() {
    renderHowToPlayExample();
    const mount = document.getElementById('game-mount');
    const tab = getQueryParam('tab');
    openGamePage({
        game: 'bygone',
        mode: MODES.includes(tab) ? tab : 'daily',
        wireModeTabs,
        onNoPlayer: () => renderPlayGate(mount, 'Bygone'),
        onAdmin: () => renderAdminBlocked(mount),
    });
}

init();
