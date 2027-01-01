import { shouldAutoStartGuest, isLikelyBot } from './guest-start.js';
import { getTodayDateString } from './helpers.js';

// Whether a game page may show today's puzzle before it knows who is playing (docs/puzzle-first.md). Decided
// from two notes in this browser; they only choose the order of loading, never what counts:
//   dmc_signed_in   a player (not an admin) was signed in on the last page
//   dmc_look_first  { date, games }: today, look at the account before showing these games' puzzles,
//                   because the player has finished them or must wait an hour for the next try
const SIGNED_IN_KEY = 'dmc_signed_in';
const LOOK_FIRST_KEY = 'dmc_look_first';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* storage unavailable */ } };

export const noteSignedIn = (signedIn) => write(SIGNED_IN_KEY, signedIn ? '1' : null);

function lookFirstGames() {
    try {
        const { date, games } = JSON.parse(read(LOOK_FIRST_KEY));
        return date === getTodayDateString() && Array.isArray(games) ? games : [];
    } catch { return []; }
}

/** `game` = the Daily's gameType ('sudoku', 'connections', ...). */
export function noteLookFirst(game) {
    const games = lookFirstGames();
    if (!games.includes(game)) write(LOOK_FIRST_KEY, JSON.stringify({ date: getTodayDateString(), games: [...games, game] }));
}

/** `newPlayersOnly`: a player who was here before is looked up first (Splotch: their painting is part of the puzzle). */
export function canStartEarly(game, { newPlayersOnly = false } = {}) {
    const wasHere = read(SIGNED_IN_KEY) === '1';
    return !isLikelyBot() && !lookFirstGames().includes(game) && (wasHere ? !newPlayersOnly : shouldAutoStartGuest());
}
