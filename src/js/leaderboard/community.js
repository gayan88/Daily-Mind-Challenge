// What the players did together (docs/home-page-revamp.md, "Leaderboard page"): the shared weekly goal,
// the player's own week, the stars of the week and the good news. Only true, good things, and never a
// position. No Firestore or DOM; tested by tools/leaderboard-test.mjs.
// `scores` = launched games' gameScores of this week and last week (leaderboard-data.js#getRecentScores).
import { LAUNCHED_GAMES } from '../progression/game-registry.js';
import { dailyTimes } from '../progression/game-journey.js';
import { isPuzzle, isSolvedPuzzle } from '../progression/progression-service.js';
import { addDaysToDateString, getISOWeekMonday } from '../utils/helpers.js';

const gameOf = new Map(Object.entries(LAUNCHED_GAMES).flatMap(([id, game]) => game.scoreTypes.map((type) => [type, id])));

const between = (scores, from, to) => scores.filter((s) => s.scoreDate >= from && s.scoreDate <= to);
const solvedIn = (scores) => scores.filter(isSolvedPuzzle).length;
const daysIn = (scores) => new Set(scores.filter(isPuzzle).map((s) => s.scoreDate)).size;
const gamesIn = (scores) => new Set(scores.filter(isPuzzle).map((s) => gameOf.get(s.gameType))).size;

/** Monday to Sunday, this week and the one before. */
export function weeksOf(today) {
    const monday = getISOWeekMonday(today);
    return {
        thisWeek: [monday, addDaysToDateString(monday, 6)],
        lastWeek: [addDaysToDateString(monday, -7), addDaysToDateString(monday, -1)],
    };
}

/** A round number just above what the players solved last week, so it can always be reached. */
export function weeklyGoal(solvedLastWeek) {
    const step = solvedLastWeek < 200 ? 10 : solvedLastWeek < 1000 ? 50 : 100;
    return Math.max(20, (Math.floor(solvedLastWeek / step) + 1) * step);
}

export function together(scores, uid, today) {
    const { thisWeek, lastWeek } = weeksOf(today);
    const week = between(scores, ...thisWeek);
    return {
        solved: solvedIn(week),
        goal: weeklyGoal(solvedIn(between(scores, ...lastWeek))),
        mine: solvedIn(week.filter((s) => s.userId === uid)),
    };
}

/** The player's own week. `best` = the fastest Daily in the game they solved most (null without a
 * time); `more` = puzzles more than all of last week, 0 when it isn't more. */
export function myWeek(scores, uid, today) {
    const { thisWeek, lastWeek } = weeksOf(today);
    const mine = scores.filter((s) => s.userId === uid);
    const week = between(mine, ...thisWeek);
    const before = solvedIn(between(mine, ...lastWeek));
    const solved = solvedIn(week);
    const best = Object.keys(LAUNCHED_GAMES)
        .map((id) => ({
            label: LAUNCHED_GAMES[id].label,
            time: dailyTimes(week, id)[0]?.text,
            count: solvedIn(week.filter((s) => gameOf.get(s.gameType) === id)),
        }))
        .filter((g) => g.time)
        .sort((a, b) => b.count - a.count)[0] ?? null;
    return { solved, days: daysIn(week), best, more: before > 0 ? Math.max(0, solved - before) : 0 };
}

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

// Each star: what it is for, a player's result (null = doesn't count; one day or one game is not "most"
// yet), and the words shown. A higher `value` is better.
const atLeastTwo = (n) => (n >= 2 ? n : null);
const STARS = [
    { id: 'days', icon: 'CALENDAR', label: 'Most days played', value: (s) => atLeastTwo(daysIn(s)), text: (n) => plural(n, 'day') },
    { id: 'games', icon: 'COMPASS', label: 'Most games tried', value: (s) => atLeastTwo(gamesIn(s)), text: (n) => plural(n, 'game') },
    { id: 'sudoku', icon: 'BOLT', label: 'Fastest Sudoku', value: (s) => (dailyTimes(s, 'sudoku')[0] ? -dailyTimes(s, 'sudoku')[0].seconds : null), text: (n) => `${Math.floor(-n / 60)}:${String(-n % 60).padStart(2, '0')}` },
    { id: 'solved', icon: 'PUZZLE', label: 'Most puzzles solved', value: (s) => atLeastTwo(solvedIn(s)), text: (n) => n.toLocaleString() },
];

const permutations = (list) => (list.length < 2 ? [list] : list.flatMap((x, i) => permutations(list.filter((_, j) => j !== i)).map((rest) => [x, ...rest])));

function starsIn(scores) {
    const byPlayer = new Map();
    scores.forEach((s) => byPlayer.set(s.userId, [...(byPlayer.get(s.userId) ?? []), s]));
    // Every star's players, best first; a tie goes to whoever solved more, then always the same player.
    const lists = STARS.map((star) => [...byPlayer]
        .map(([uid, own]) => ({ uid, value: star.value(own), solved: solvedIn(own) }))
        .filter((p) => p.value !== null)
        .sort((a, b) => b.value - a.value || b.solved - a.solved || (a.uid < b.uid ? -1 : 1)));
    const filled = STARS.map((_, i) => i).filter((i) => lists[i].length);
    // Enough players: one star each, so more people are mentioned. Of all the ways to hand them out, the
    // one closest to the real best in each. The page says so, because a star may then go to the second best.
    const onePerPlayer = new Set(filled.flatMap((i) => lists[i].map((p) => p.uid))).size >= filled.length;
    let best = null;
    for (const order of onePerPlayer ? permutations(filled) : []) {
        const taken = new Set();
        let cost = 0;
        const given = order.map((i) => {
            const place = lists[i].findIndex((p) => !taken.has(p.uid));
            if (place < 0) { cost += Infinity; return null; }
            taken.add(lists[i][place].uid);
            cost += place;
            return [i, lists[i][place]];
        });
        if (cost < (best?.cost ?? Infinity)) best = { cost, given };
    }
    const given = best ? best.given.sort((a, b) => a[0] - b[0]) : filled.map((i) => [i, lists[i][0]]);
    return {
        shared: Boolean(best?.cost),
        rows: given.map(([i, p]) => ({ id: STARS[i].id, icon: STARS[i].icon, label: STARS[i].label, uid: p.uid, text: STARS[i].text(p.value) })),
    };
}

/** { lastWeek, shared, rows: [{ id, icon, label, uid, text }] }. Early in the week, before every star has
 * someone, last week's are shown. `shared` = someone gave way because of the one-star rule. */
export function starsOfTheWeek(scores, today) {
    const { thisWeek, lastWeek } = weeksOf(today);
    const now = starsIn(between(scores, ...thisWeek));
    if (now.rows.length === STARS.length) return { lastWeek: false, ...now };
    const before = starsIn(between(scores, ...lastWeek));
    return before.rows.length > now.rows.length ? { lastWeek: true, ...before } : { lastWeek: false, ...now };
}

const NEWS_LIMIT = 10;
const STREAK_NEWS = 4;
const STREAK_FROM = 3;

/**
 * Newest first: [{ uid, date, kind: 'badge', badge, others } | { uid, date, kind: 'streak', days }].
 * `badges` = [{ uid, achievementId, date }], `streaks` = [{ uid, days, date }] (date = last day played).
 * One line per player and day: their best badge, and how many `others`. A running streak has its own
 * line, so the streak badges are left out. `known` = players we have a name for.
 */
export function goodNews({ badges, streaks, known, achievements, today }) {
    const order = new Map(achievements.map((a) => [a.id, a]));
    // A game's Expert / Master / Grand Master first, the higher the better; then the all-games ones.
    const weight = (a) => (a.category === 'game' ? 1000 + a.target : a.category === 'global' ? 500 : 0);
    const groups = new Map();
    for (const { uid, achievementId, date } of badges) {
        const badge = order.get(achievementId);
        if (!badge || badge.category === 'streak' || !known.has(uid)) continue;
        const key = `${uid} ${date}`;
        groups.set(key, [...(groups.get(key) ?? []), { uid, date, badge }]);
    }
    const badgeNews = [...groups.values()].map((list) => {
        const [first, ...others] = list.sort((a, b) => weight(b.badge) - weight(a.badge));
        return { ...first, kind: 'badge', others: others.length };
    });
    const yesterday = addDaysToDateString(today, -1);
    const streakNews = streaks
        .filter((s) => s.days >= STREAK_FROM && s.date >= yesterday && known.has(s.uid))
        .sort((a, b) => b.days - a.days)
        .slice(0, STREAK_NEWS)
        .map((s) => ({ ...s, kind: 'streak' }));
    return [...badgeNews, ...streakNews].sort((a, b) => b.date.localeCompare(a.date)).slice(0, NEWS_LIMIT);
}

/** "Today", "Yesterday", "Friday", then "18 Dec". */
export function dayName(date, today) {
    if (date >= today) return 'Today';
    if (date === addDaysToDateString(today, -1)) return 'Yesterday';
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', date > addDaysToDateString(today, -7) ? { weekday: 'long' } : { day: 'numeric', month: 'short' });
}
