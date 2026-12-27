// The player's own progress in one game, for the new game pages (docs/home-page-revamp.md, "Game pages"):
// the badge and its progress, the praise after a win, this week's circles, the player's own numbers and
// the time to the next Daily. Only ever good news, and no positions against others (owner). No Firestore or DOM; tested by tools/my-games-test.mjs.
// `scores` = the player's gameScores docs (picture-data.js#getUserScores).
import { GAMES } from './game-registry.js';
import { PUZZLE_BADGES, isPuzzle, isSolvedPuzzle } from './progression-service.js';
import { addDaysToDateString, getISOWeekMonday } from '../utils/helpers.js';

const roundsOf = (scores, gameId) => scores.filter((s) => GAMES[gameId].scoreTypes.includes(s.gameType) && isPuzzle(s));

const solvedOf = (scores, gameId) => roundsOf(scores, gameId).filter(isSolvedPuzzle);

/** Puzzles solved in this game, in every mode. */
export const solvedCount = (scores, gameId) => solvedOf(scores, gameId).length;

/** Where `solved` puzzles stand: the badge held (null before the first), the next one (null after the
 * last), puzzles left to it, and how full the bar is. */
export function badgeProgress(solved) {
    const current = PUZZLE_BADGES.filter((b) => solved >= b.puzzles).at(-1) ?? null;
    const next = PUZZLE_BADGES.find((b) => solved < b.puzzles) ?? null;
    return { current, next, left: next ? next.puzzles - solved : 0, percent: next ? Math.floor((solved / next.puzzles) * 100) : 100 };
}

/** "6:42" or "1:02:03" (gameScores.timeTaken) -> seconds; null for anything else. */
function parseDuration(text) {
    if (typeof text !== 'string' || !/^(\d+:)?\d{1,2}:\d{2}$/.test(text)) return null;
    return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/** The solved Dailies' times, fastest first: [{ date, seconds, text }]. Dailies only: an Easy Classic
 * puzzle would nearly always win. */
export function dailyTimes(scores, gameId) {
    return solvedOf(scores, gameId)
        .filter((s) => s.gameType === GAMES[gameId].modes.daily[0])
        .map((s) => ({ date: s.gameDate, seconds: parseDuration(s.timeTaken), text: s.timeTaken }))
        .filter((t) => t.seconds > 0)
        .sort((a, b) => a.seconds - b.seconds);
}

/** Whether today's Daily beat every earlier one. */
export function isFastestDaily(scores, gameId, today) {
    const [best, second] = dailyTimes(scores, gameId);
    return Boolean(second) && best.date === today && best.seconds < second.seconds;
}

// Each game's own good result, counted over its solved puzzles: [words under the number, 1 (or how
// many) for this score record].
const HIGHLIGHTS = {
    wordle: ['in 3 tries or less', (s) => s.attempts <= 3],
    sudoku: ['without mistakes', (s) => s.errors === 0],
    wordsearch: ['words found', (s) => s.wordsFound],
    connections: ['without mistakes', (s) => s.mistakes === 0],
    quilt: ['Perfect Stitch', (s) => s.perfect],
    pounce: ['Purrfect', (s) => s.perfect],
    waypoint: ['True North', (s) => s.trueNorth],
    tally: ['Bullseye', (s) => s.bullseye],
    bygone: ['Spot On', (s) => s.spotOn],
};

/** The player's own numbers: { solved, highlight, highlightLabel, fastest }; `fastest` "6:42" or null. */
export function gameNumbers(scores, gameId) {
    const [highlightLabel, count] = HIGHLIGHTS[gameId];
    return {
        solved: solvedCount(scores, gameId),
        highlight: solvedOf(scores, gameId).reduce((sum, s) => sum + (Number(count(s)) || 0), 0),
        highlightLabel,
        fastest: dailyTimes(scores, gameId)[0]?.text ?? null,
    };
}

function ordinal(n) {
    const teen = n % 100 >= 11 && n % 100 <= 13;
    return `${n.toLocaleString()}${teen ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

const isMilestone = (n) => n === 10 || (n > 0 && n % 50 === 0);

/** One line after a win, always true and always good: a new badge or a round number of puzzles first,
 * then their fastest Daily, then `feat` (what the page knows about this round, e.g. "No mistakes!"),
 * else how many they have solved. */
export function praiseFor(label, count, feat = '', fastest = false) {
    if (count === 1) return `Your first ${label}!`;
    const badge = PUZZLE_BADGES.find((b) => b.puzzles === count);
    if (badge) return `You're now a ${label} ${badge.label}!`;
    if (isMilestone(count)) return `Your ${ordinal(count)} ${label}. Well done!`;
    if (fastest) return 'Your fastest Daily yet!';
    if (feat) return feat;
    return count > 1 ? `That's your ${ordinal(count)} ${label}!` : '';
}

/** Monday to Sunday of this week: [{ date, played, today, future }]. Any mode counts. */
export function weekOf(scores, gameId, today) {
    // Only Dailies have a calendar date in gameDate; scoreDate is newer than the oldest scores.
    const played = new Set(roundsOf(scores, gameId).map((s) => s.scoreDate ?? s.gameDate));
    const monday = getISOWeekMonday(today);
    return Array.from({ length: 7 }, (_, i) => {
        const date = addDaysToDateString(monday, i);
        return { date, played: played.has(date), today: date === today, future: date > today };
    });
}

/** "5h 20m" until the player's own midnight, when the next Daily unlocks. */
export function timeToNextDaily(now = new Date()) {
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const minutes = Math.max(1, Math.ceil((midnight - now) / 60000));
    return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}
