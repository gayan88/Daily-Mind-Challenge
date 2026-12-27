// The player's own progress in one game, for the new game pages (docs/home-page-revamp.md, "Game pages"):
// the praise after a win, this week's circles and the time to the next Daily. Only ever good news, and
// no positions or fastest times (owner). No Firestore or DOM; tested by tools/my-games-test.mjs.
// `scores` = the player's gameScores docs (picture-data.js#getUserScores).
import { GAMES } from './game-registry.js';
import { addDaysToDateString, getISOWeekMonday } from '../utils/helpers.js';

const roundsOf = (scores, gameId) => {
    const types = GAMES[gameId].scoreTypes.filter((type) => !type.endsWith('-bonus')); // a bonus is not a puzzle
    return scores.filter((s) => types.includes(s.gameType));
};

/** Puzzles solved in this game, in every mode. */
export const solvedCount = (scores, gameId) => roundsOf(scores, gameId).filter((s) => s.won !== false && s.passed !== false).length;

function ordinal(n) {
    const teen = n % 100 >= 11 && n % 100 <= 13;
    return `${n.toLocaleString()}${teen ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

const isMilestone = (n) => n === 10 || n === 25 || (n > 0 && n % 50 === 0);

/** One line after a win, always true and always good: a round number of puzzles first, then `feat`
 * (what the page knows about this round, e.g. "No mistakes!"), else how many they have solved. */
export function praiseFor(label, count, feat = '') {
    if (count === 1) return `Your first ${label}!`;
    if (isMilestone(count)) return `Your ${ordinal(count)} ${label}. Well done!`;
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
