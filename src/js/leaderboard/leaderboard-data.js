import {
    collection,
    doc,
    query,
    where,
    documentId,
    orderBy,
    limit,
    getDoc,
    getDocs,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import { db } from '../api/firebase-init.js';
import { addDaysToDateString, getTodayDateString, getDateDaysAgo, getISOWeekMonday } from '../utils/helpers.js';
import { GAMES, UNLAUNCHED_SCORE_TYPES } from '../progression/game-registry.js';

// Rolling windows (last N days including today), not calendar-aligned weeks/months/years --
// simpler than computing calendar boundaries and avoids timezone edge cases.
const PERIOD_WINDOW_DAYS = { week: 6, month: 29, year: 364 };

/** The first `scoreDate` of a period ('today' | 'week' | 'month' | 'year'), null for 'all'. On `scoreDate`,
 * not `gameDate`: that is also a document key and isn't always a date (Classic, runs, challenges). */
function firstDate(period) {
    if (period === 'all') return null;
    return PERIOD_WINDOW_DAYS[period] ? getDateDaysAgo(PERIOD_WINDOW_DAYS[period]) : getTodayDateString();
}

/** Every gameType a given game can score under -- each game writes multiple gameTypes depending
 * on mode (Daily/Classic/Tournament, plus Wordle's Challenge a Friend), not just one matching its
 * own name. getGameLeaderboard() needs the full list, not just e.g. 'wordsearch', or Classic/
 * Tournament scores silently vanish from that game's own leaderboard tab even though they still
 * count correctly on "Overall" (which has no gameType filter at all). `wordle-challenge-creator`
 * (the reward a Challenge creator earns per solver) is included here for the same reason --
 * leaving it out would make a player's Wordle-tab total not match the Wordle portion of their
 * Overall-tab total, which would look like a second bug. */
const GAME_TYPES = Object.fromEntries(
    Object.entries(GAMES).map(([gameId, game]) => [gameId, game.scoreTypes])
);

// Cached for the page's lifetime -- banned status rarely changes mid-session, and without this,
// switching leaderboard tabs (or the home page + a later leaderboard.html visit) re-fetches the
// same list from scratch every time.
let bannedUidsCache = null;

async function getBannedUids() {
    if (bannedUidsCache) return bannedUidsCache;
    const q = query(collection(db, 'registeredUsers'), where('isBanned', '==', true));
    const snap = await getDocs(q);
    bannedUidsCache = new Set(snap.docs.map((d) => d.id));
    return bannedUidsCache;
}

function rank(rows) {
    rows.forEach((row, i) => { row.rank = i + 1; });
    return rows;
}

// This week's and last week's scores of everyone, read once per page: the community cards need them all,
// and "Today" and "Last 7 days" are inside them.
let recentPromise = null;

function loadRecent() {
    recentPromise ??= getDocs(query(
        collection(db, 'gameScores'),
        where('scoreDate', '>=', addDaysToDateString(getISOWeekMonday(getTodayDateString()), -7))
    )).then((snap) => snap.docs.map((d) => d.data())).catch((err) => { recentPromise = null; throw err; });
    return recentPromise;
}

/** The scores for the community cards (community.js): launched games only, nobody banned. */
export async function getRecentScores() {
    const [scores, bannedUids] = await Promise.all([loadRecent(), getBannedUids()]);
    return scores.filter((s) => !bannedUids.has(s.userId) && !UNLAUNCHED_SCORE_TYPES.has(s.gameType));
}

async function scoresFor(period, gameTypes = null) {
    const from = firstDate(period);
    if (period === 'today' || period === 'week') {
        return (await loadRecent()).filter((s) => s.scoreDate >= from && (!gameTypes || gameTypes.includes(s.gameType)));
    }
    const snap = await getDocs(query(
        collection(db, 'gameScores'),
        ...(gameTypes ? [where('gameType', 'in', gameTypes)] : []),
        ...(from ? [where('scoreDate', '>=', from)] : [])
    ));
    return snap.docs.map((d) => d.data());
}

/** Shared aggregation: sums gameScores records per user (excluding banned users), sorted
 * highest-first. Used by every function below -- the two named-period leaderboards and Phase 6's
 * explicit-date-range version (progression/championship-service.js). */
function aggregateScores(scores, bannedUids, { skipUnlaunched = false } = {}) {
    const totals = new Map();
    scores.forEach((data) => {
        if (bannedUids.has(data.userId)) return;
        if (skipUnlaunched && UNLAUNCHED_SCORE_TYPES.has(data.gameType)) return;
        const entry = totals.get(data.userId) || {
            uid: data.userId,
            displayName: data.displayName,
            isGuest: data.isGuest,
            points: 0,
        };
        // A guest who became a member has older guest-labelled scores and newer member ones (the
        // conversion relabels old ones too, but best-effort) -- the member identity always wins.
        if (entry.isGuest && data.isGuest === false) {
            entry.isGuest = false;
            entry.displayName = data.displayName;
        }
        entry.points += data.score;
        totals.set(data.userId, entry);
    });
    return Array.from(totals.values()).sort((a, b) => b.points - a.points);
}

/** Overall leaderboard for a period: sum of that period's gameScores per user, across all game types. */
export async function getOverallLeaderboard(period = 'today', limitCount = 50) {
    const [scores, bannedUids] = await Promise.all([scoresFor(period), getBannedUids()]);
    // Test plays of a hidden game (launched: false) don't count on Overall.
    return rank(aggregateScores(scores, bannedUids, { skipUnlaunched: true }).slice(0, limitCount));
}

/** Leaderboard for a single game (wordle | sudoku | wordsearch) over a period -- sums across every
 * mode's gameType for that game (see GAME_TYPES), not just its Daily Challenge one. Unlike the
 * overall leaderboard, a player can have multiple scores in non-"today" periods (one per day
 * played, or one per Tournament/Classic run), so rows are summed per user here too, not one row
 * per gameScores doc. */
export async function getGameLeaderboard(game, period = 'today', limitCount = 50) {
    const gameTypes = GAME_TYPES[game] || [game];
    const [scores, bannedUids] = await Promise.all([scoresFor(period, gameTypes), getBannedUids()]);
    return rank(aggregateScores(scores, bannedUids).slice(0, limitCount));
}

/** Same aggregation as getGameLeaderboard(), but for an explicit [startDate, endDate] range
 * (inclusive `scoreDate` bounds) instead of a named rolling period -- used by
 * progression/championship-service.js (Phase 6) to determine a closed calendar week/month's
 * winner. Not ranked/limited (no `rank` field, no slice) -- a caller that just wants the winner
 * takes the first entry. Same `(gameType, scoreDate)` composite index as the named-period queries
 * above already covers this query shape, so no new index was needed. */
export async function getGameScoresForDateRange(game, startDate, endDate) {
    const gameTypes = GAME_TYPES[game] || [game];
    const q = query(
        collection(db, 'gameScores'),
        where('gameType', 'in', gameTypes),
        where('scoreDate', '>=', startDate),
        where('scoreDate', '<=', endDate)
    );
    const [snap, bannedUids] = await Promise.all([getDocs(q), getBannedUids()]);
    return aggregateScores(snap.docs.map((d) => d.data()), bannedUids);
}

/** Same aggregation as getGameScoresForDateRange(), but across every game (no `gameType` filter at
 * all) -- the "Overall" equivalent, for the admin panel's marketing Top 10 viewer (Daily/Weekly/
 * Monthly x Game-or-Overall x a specific past period). Unranked/unlimited, same as its per-game
 * counterpart -- callers slice/rank as needed. */
export async function getOverallScoresForDateRange(startDate, endDate) {
    const q = query(
        collection(db, 'gameScores'),
        where('scoreDate', '>=', startDate),
        where('scoreDate', '<=', endDate)
    );
    const [snap, bannedUids] = await Promise.all([getDocs(q), getBannedUids()]);
    return aggregateScores(snap.docs.map((d) => d.data()), bannedUids, { skipUnlaunched: true });
}

export function findUserInLeaderboard(rows, uid) {
    return rows.find((row) => row.uid === uid) || null;
}

/** Badges earned since `since` ("YYYY-MM-DD"), newest first, for the good news: [{ uid, achievementId, date }]. */
export async function getRecentBadges(since) {
    const [y, m, d] = since.split('-').map(Number);
    const snap = await getDocs(query(
        collection(db, 'playerAchievements'),
        where('earnedAt', '>=', new Date(y, m - 1, d)),
        orderBy('earnedAt', 'desc'),
        limit(100)
    ));
    return snap.docs.map((badge) => {
        const { uid, achievementId, earnedAt } = badge.data();
        const at = earnedAt.toDate();
        return { uid, achievementId, date: `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}` };
    });
}

/** These players' XP and streak: [{ uid, xp, days, date }] (`date` = the last day of the streak). A player is in
 * `registeredUsers` or `guests`; Firestore allows 10 values in an `in` query. */
export async function getPlayers(uids) {
    const chunks = Array.from({ length: Math.ceil(uids.length / 10) }, (_, i) => uids.slice(i * 10, i * 10 + 10));
    const snaps = await Promise.all(chunks.flatMap((chunk) => ['registeredUsers', 'guests']
        .map((name) => getDocs(query(collection(db, name), where(documentId(), 'in', chunk))))));
    return snaps.flatMap((snap) => snap.docs)
        .map((d) => ({ uid: d.id, xp: d.data().xp || 0, days: d.data().currentStreak || 0, date: d.data().lastStreakDate || '' }));
}

/** Single player's summary (xp, currentStreak, loginPoints) -- used by player-profile-modal.js,
 * which only ever needs one clicked player's data at a time. Members first, then guests (who earn
 * XP and streaks since 2026-11-14, but no login points). A uid with neither doc (e.g. a seeded test
 * user) resolves to all zeros rather than throwing. */
export async function getRegisteredUserSummary(uid) {
    let snap = await getDoc(doc(db, 'registeredUsers', uid));
    if (!snap.exists()) snap = await getDoc(doc(db, 'guests', uid));
    if (!snap.exists()) return { xp: 0, currentStreak: 0, loginPoints: 0 };
    const data = snap.data();
    return { xp: data.xp || 0, currentStreak: data.currentStreak || 0, loginPoints: data.loginPoints || 0 };
}
