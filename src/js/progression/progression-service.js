// Launched games only: a hidden game (launched: false) shows no Level card on the profile yet.
import { LAUNCHED_GAMES as GAMES } from './game-registry.js';

// Spec: "Every 5,000 lifetime Points = +1 Game Level." Points never reset at level-up -- Level is
// always derived from lifetime Points, never stored, so the two can never drift out of sync.
const POINTS_PER_LEVEL = 5000;

/** Every game's 3 badges by puzzles solved (owner, 2026-12-27), in any mode, past ones included. */
export const PUZZLE_BADGES = [
    { suffix: 'expert', label: 'Expert', puzzles: 25 },
    { suffix: 'master', label: 'Master', puzzles: 100 },
    { suffix: 'grandmaster', label: 'Grand Master', puzzles: 300 },
];

/** A gameScores doc that stands for a puzzle: not a run's bonus, nor the points for a friend trying
 * your Wordle challenge. */
export const isPuzzle = ({ gameType }) => !gameType.endsWith('-bonus') && !gameType.endsWith('-creator');

/** ... and that the player solved. Used for the badges and every "puzzles solved" number. */
export function isSolvedPuzzle(s) {
    if (!isPuzzle(s) || s.won === false || s.passed === false) return false;
    // Wordle challenge records don't say whether it was won, but a win is worth 30 or more before
    // the share bonuses, and a loss less.
    if (s.gameType === 'wordle-challenge') return s.score - (s.sharedToFacebook ? 20 : 0) - (s.sharedWithFriends ? 10 : 0) >= 30;
    return true;
}

export function calculateGameLevel(lifetimePoints) {
    return Math.floor((lifetimePoints || 0) / POINTS_PER_LEVEL);
}

/** Everything the UI needs to show progress toward the next level, derived from lifetime Points alone. */
export function calculateGameProgress(lifetimePoints) {
    const points = lifetimePoints || 0;
    const level = calculateGameLevel(points);
    const nextLevel = level + 1;
    const nextLevelThreshold = nextLevel * POINTS_PER_LEVEL;
    const pointsToNextLevel = nextLevelThreshold - points;
    const progressPercent = Math.round(((points - level * POINTS_PER_LEVEL) / POINTS_PER_LEVEL) * 100);

    return { lifetimePoints: points, level, nextLevel, nextLevelThreshold, pointsToNextLevel, progressPercent };
}

/**
 * Buckets a { [gameType]: { score, count } } map (from points.js#getUserScoreByGameType) into
 * per-game lifetime Points + Level/progress + "modes played" counts, using the Game Registry --
 * the one place that knows which gameTypes belong to which game. This is the generic engine
 * described by the progression spec: it has no Wordle/Sudoku/Word Search-specific logic of its
 * own, only what GAMES tells it. A gameType present in `byGameType` but not claimed by any
 * registered game (stale data, or a game removed from the registry) is silently excluded from
 * every game's total rather than thrown on, so this never breaks profile rendering.
 */
export function getGameProgressByGame(byGameType) {
    const progress = {};
    for (const [gameId, game] of Object.entries(GAMES)) {
        const lifetimePoints = game.scoreTypes.reduce((sum, type) => sum + (byGameType[type]?.score || 0), 0);

        const modes = {};
        for (const [modeKey, types] of Object.entries(game.modes || {})) {
            modes[modeKey] = types.reduce((sum, type) => sum + (byGameType[type]?.count || 0), 0);
        }

        const solved = game.scoreTypes.reduce((sum, type) => sum + (byGameType[type]?.solved || 0), 0);

        progress[gameId] = {
            gameId,
            label: game.label,
            logo: game.logo,
            modes,
            solved,
            ...calculateGameProgress(lifetimePoints),
        };
    }
    return progress;
}

/**
 * How many Daily Challenges make a "full day" (owner decision D10, 2026-12-06): Daily Mind Champion,
 * Perfect Day, Triple Threat and the perfect-day XP bonus need **any 5** Dailies in one day, not
 * every one -- otherwise each new game (7, 8, 9...) would make them harder. If fewer games than this
 * are launched, every Daily is needed instead.
 */
export const DAILIES_FOR_FULL_DAY = 5;

/**
 * Turns utils/points.js#checkPlayedTodayAll()'s { [gameId]: doc-or-null } (one key per launched
 * game) into today's counts: `fullDay` once DAILIES_FOR_FULL_DAY Dailies are completed (any
 * outcome), `flawlessDay` once that many are *won* (`won: true`). Pure, so it is unit-tested in
 * tools/daily-day-test.mjs.
 */
export function summarizeDailyDay(playedToday) {
    const docs = Object.values(playedToday);
    const needed = Math.min(DAILIES_FOR_FULL_DAY, docs.length);
    const completed = docs.filter(Boolean).length;
    const won = docs.filter((d) => d?.won === true).length;
    return {
        completed,
        won,
        needed,
        fullDay: needed > 0 && completed >= needed,
        flawlessDay: needed > 0 && won >= needed,
    };
}
