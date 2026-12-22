/**
 * Tally page glue (T-301 page + routing, T-302 Daily; session TA-07).
 *
 * Same shape as waypoint-page.js: `trySessionOrGuest()` (the page stays crawlable for a visitor with
 * no session), three mode tabs with one `activeRound` handle that is destroyed on every switch,
 * `?tab=daily|classic|tournament` picks the first tab.
 *
 * Daily (TA-08): save → XP + streak for registered players → summary popup with the two share
 * bonuses. Shared links carry `?utm_source=share` (docs/marketing-plan.md section 5). Share text
 * never shows the working.
 *
 * Still to come: Classic and the Number Run (TA-09 / TA-10; their tabs say "coming soon").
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
import { playTallyRound, staticBoardHtml } from './tally-engine.js';
import { replay } from './tally-solver.js';
import { getTodayChallenge, recordDailyResult } from './tally-daily-data.js';
import { showTallySummaryModal } from './tally-summary-modal.js';

const FACEBOOK_GROUP_URL = 'https://www.facebook.com/groups/playdailymindchallenge';
const MODES = ['daily', 'classic', 'tournament'];
/** Links in shared results, tagged so Analytics counts the visitors they bring (marketing plan §5). */
const DAILY_SHARE_URL = `${window.location.origin}/tally?utm_source=share`;

// Outlined line icons for the points breakdown (same set as waypoint-page.js).
const ICON_TARGET = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>`;
const ICON_STOPWATCH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="9" y1="2.5" x2="15" y2="2.5"/></svg>`;
const ICON_MINUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`;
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

function renderAdminBlocked(mount) {
    mount.innerHTML = `<div class="empty-state">Admin accounts don't play games.</div>`;
}

function renderNoPuzzlesSeeded(mount) {
    mount.innerHTML = `<div class="empty-state">Today's Tally isn't ready yet &mdash; check back soon.</div>`;
}

/** Already solved today: the board as one shortest solution leaves it (no spoiler -- they've solved it). */
async function renderAlreadyPlayedDaily(mount, played) {
    mount.innerHTML = `
        <div class="empty-state">
            ${icon('CHECK')} You already solved today's Daily Tally #${played.challengeId} (+${played.score.toLocaleString()} points)${played.bullseye ? ' &mdash; Bullseye!' : ''}. Come back tomorrow for a new board!
        </div>
        <div id="tally-played-board"></div>
    `;
    const challenge = await getTodayChallenge().catch(() => null);
    const holder = mount.querySelector('#tally-played-board');
    if (!challenge || !holder) return;
    const { tiles, hit } = solvedTiles(challenge.puzzle);
    holder.innerHTML = staticBoardHtml(challenge.puzzle, { tiles, hit, label: "Today's solved board", className: 'tally-played-board' });
}

/** Daily share text: stats only, never the working -- it would spoil the puzzle for friends. */
function shareTextForDaily({ challengeId, target, timeTaken, joins, nudges, bullseye, score }) {
    const nudgeText = `${nudges} Nudge${nudges === 1 ? '' : 's'}`;
    return `🎯 Daily Mind Challenge\n\nDaily Tally #${challengeId}${bullseye ? ' — Bullseye! 🎯' : ''}\n🔢 Made ${target} in ${joins} join${joins === 1 ? '' : 's'} · ${timeTaken} · ${nudgeText}\n⭐ Score: ${score.toLocaleString()} points\n\nCan you make it? 👀\n\nPlay today's challenge:\n${DAILY_SHARE_URL}`;
}

async function renderDailyMode(mount, uid, profile, setActiveRound) {
    const played = await checkPlayedToday(uid, 'tally');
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
        <h2 class="tally-title">Daily Tally #${challenge.challengeId}</h2>
        <p class="tally-subtitle">${HOW_TO}</p>
        <div id="tally-round-mount"></div>
    `;

    setActiveRound(playTallyRound({
        container: watchFirstMove(document.getElementById('tally-round-mount'), 'tally'),
        puzzle: challenge.puzzle,
        mode: 'daily',
        onComplete: async ({ timeTakenSeconds, joins, nudges, restarts, bullseye }) => {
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

            // Progression XP + streak for registered players, checked after the write so it
            // includes this completion (same as waypoint-page.js). While Tally is hidden,
            // checkPlayedTodayAll() leaves it out of the "any 5 Dailies" count.
            if (profile.kind === 'registered') {
                const playedToday = await checkPlayedTodayAll(uid);
                const { fullDay, flawlessDay } = summarizeDailyDay(playedToday);
                await awardDailyCompletionXp(uid, fullDay, flawlessDay);
                await advanceStreakForDailyCompletion(uid);
            }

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
            });
            showToast(`+${result.score.toLocaleString()} points!`);
        },
    }));
}

function renderComingSoon(mount, title, text) {
    mount.innerHTML = `
        <h2 class="tally-title">${title}</h2>
        <div class="empty-state">${text}</div>
    `;
}

function wireModeTabs(uid, profile, initialMode) {
    const tabs = Array.from(document.querySelectorAll('.tally-mode-tab'));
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
            else if (mode === 'classic') renderComingSoon(mount, 'Classic Tally', 'Easy and Medium 3&times;3 boards and Hard 4&times;4, as many as you like &mdash; coming soon.');
            else renderComingSoon(mount, 'Number Run', 'Five timed boards from 3&times;3 to 4&times;4 &mdash; coming soon.');
        } catch (err) {
            console.error('Tally failed to load', err);
            if (id === renderId) mount.innerHTML = `<div class="empty-state">Something went wrong loading Tally &mdash; please refresh the page.</div>`;
        }
    }

    tabs.forEach((tab) => tab.addEventListener('click', () => render(tab.dataset.mode)));
    render(initialMode);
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

async function init() {
    renderHowToPlayExample();
    const session = await trySessionOrGuest();
    const mount = document.getElementById('game-mount');
    if (!session) {
        showLoggedOutHeader();
        renderPlayGate(mount, 'Tally');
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
