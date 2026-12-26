// "Today's picture" rules (home page revamp, docs/home-page-revamp.md), with no Firestore or DOM:
// which 4 games reveal the player's picture, what the stars may change, what is revealed today,
// and the two personal bests. Tested by tools/my-games-test.mjs. Reads and writes: picture-data.js.
//
// `slots` everywhere below = the picture's 4 squares in order (top-left, top-right, bottom-left,
// bottom-right), each a gameId or EMPTY. A square keeps its place when a game is unstarred, so
// pieces already revealed never move. This is exactly what is saved as `myGames`.
import { LAUNCHED_GAMES } from './game-registry.js';
import { addDaysToDateString, daysSinceEpoch } from '../utils/helpers.js';

export const PICTURE_SQUARES = 4;
export const EMPTY = '';

/** The most popular games, for the squares a player's own history can't fill. */
export const POPULAR_GAMES = ['sudoku', 'quilt', 'pounce', 'wordle'];

const HISTORY_DAYS = 30;

// Array.prototype.with() is too new for some older phones.
function withSlot(slots, index, gameId) {
    const next = [...slots];
    next[index] = gameId;
    return next;
}

const dailyTypeOf = (game) => game.modes.daily[0];

/** Saved `myGames` -> 4 valid slots, or null if nothing usable was ever saved. Unknown, unlaunched
 * and repeated games become empty squares. */
export function cleanSlots(saved, games = LAUNCHED_GAMES) {
    if (!Array.isArray(saved)) return null;
    const seen = new Set();
    return Array.from({ length: PICTURE_SQUARES }, (_, i) => {
        const id = saved[i];
        if (typeof id !== 'string' || !Object.keys(games).includes(id) || seen.has(id)) return EMPTY;
        seen.add(id);
        return id;
    });
}

/** The starting 4: the player's most played Dailies of the last 30 days, then the popular games,
 * then any other launched game. `scores` = the player's gameScores docs. */
export function startingSlots(scores, today, games = LAUNCHED_GAMES) {
    const from = addDaysToDateString(today, -(HISTORY_DAYS - 1));
    const ids = Object.keys(games);
    const preference = [...new Set([...POPULAR_GAMES.filter((id) => ids.includes(id)), ...ids])];
    const plays = new Map(ids.map((id) => {
        const type = dailyTypeOf(games[id]);
        return [id, scores.filter((s) => s.gameType === type && s.gameDate >= from && s.gameDate <= today).length];
    }));
    // The sort is stable, so ties (and games never played) stay in the preference order.
    const chosen = preference.sort((a, b) => plays.get(b) - plays.get(a)).slice(0, PICTURE_SQUARES);
    return Array.from({ length: PICTURE_SQUARES }, (_, i) => chosen[i] ?? EMPTY);
}

/**
 * The games whose Daily the player finished on `date`, as a Set of gameIds. *Finished*, not only
 * won: Bygone allows one try a day, so an unsolved one must still reveal its square or the picture
 * could become impossible to complete. (Every other Daily is only saved once it is solved.)
 */
export function finishedDailies(scores, date, games = LAUNCHED_GAMES) {
    const types = new Set(scores.filter((s) => s.gameDate === date).map((s) => s.gameType));
    return new Set(Object.keys(games).filter((id) => types.has(dailyTypeOf(games[id]))));
}

/** What the picture shows: each square's game and whether it's revealed, the next game to play,
 * and whether the day is complete. Gold frame = complete plus at least one more Daily. */
export function pictureState(slots, finished) {
    const squares = slots.map((gameId) => ({ gameId, revealed: gameId !== EMPTY && finished.has(gameId) }));
    const revealedCount = squares.filter((s) => s.revealed).length;
    const complete = revealedCount === PICTURE_SQUARES;
    return {
        squares,
        revealedCount,
        complete,
        nextGameId: squares.find((s) => s.gameId !== EMPTY && !s.revealed)?.gameId ?? null,
        goldFrame: complete && [...finished].some((id) => !slots.includes(id)),
    };
}

/** Starred games the player may still swap out today (revealed ones stay until tomorrow). */
export function replaceableGames(slots, finished) {
    return slots.filter((id) => id !== EMPTY && !finished.has(id));
}

/**
 * Tapping an empty star. Returns `{ status, slots, options }`:
 *   'saved'  -- there was an empty square; `slots` is the new list to save
 *   'choose' -- 4 are starred; ask which of `options` to replace, then call replaceGame()
 *   'locked' -- 4 are starred and all are revealed today, so nothing can change until tomorrow
 *   'same'   -- already starred
 */
export function starGame(slots, gameId, finished) {
    if (slots.includes(gameId)) return { status: 'same', slots, options: [] };
    const gap = slots.indexOf(EMPTY);
    if (gap !== -1) return { status: 'saved', slots: withSlot(slots, gap, gameId), options: [] };
    const options = replaceableGames(slots, finished);
    return { status: options.length ? 'choose' : 'locked', slots, options };
}

/** Tapping a filled star: 'saved' (its square is now empty), 'locked' (revealed today) or 'same'. */
export function unstarGame(slots, gameId, finished) {
    if (!slots.includes(gameId)) return { status: 'same', slots };
    if (finished.has(gameId)) return { status: 'locked', slots };
    return { status: 'saved', slots: withSlot(slots, slots.indexOf(gameId), EMPTY) };
}

/** Puts `inId` in `outId`'s square. Same statuses as unstarGame(). */
export function replaceGame(slots, outId, inId, finished) {
    if (!slots.includes(outId) || slots.includes(inId)) return { status: 'same', slots };
    if (finished.has(outId)) return { status: 'locked', slots };
    return { status: 'saved', slots: withSlot(slots, slots.indexOf(outId), inId) };
}

/** "6:42" or "1:02:03" (gameScores.timeTaken) -> seconds; null for anything else. */
export function parseDuration(text) {
    if (typeof text !== 'string' || !/^(\d+:)?\d{1,2}:\d{2}$/.test(text)) return null;
    return text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/**
 * "Your fastest Sudoku: 6:42": the fastest solved Daily in one of the player's 4 games, a different
 * game each day. Games without a time yet are skipped; null when there are none.
 */
export function fastestTimeOfTheDay(scores, slots, today, games = LAUNCHED_GAMES) {
    const bests = slots.filter((id) => id !== EMPTY).flatMap((gameId) => {
        const type = dailyTypeOf(games[gameId]);
        const times = scores
            .filter((s) => s.gameType === type && s.won !== false)
            .map((s) => ({ gameId, label: games[gameId].label, seconds: parseDuration(s.timeTaken), timeTaken: s.timeTaken }))
            .filter((t) => t.seconds > 0)
            .sort((a, b) => a.seconds - b.seconds);
        return times.slice(0, 1);
    });
    return bests.length ? bests[daysSinceEpoch(today) % bests.length] : null;
}

/** "14 pictures collected · 5 this month". `pictures` = the player's playerPictures docs. */
export function collectionCounts(pictures, today) {
    const month = today.slice(0, 7);
    return { total: pictures.length, thisMonth: pictures.filter((p) => p.date.startsWith(month)).length };
}

/**
 * Which slots to use, and whether they must be saved, when a player with an account opens the page.
 * Order: what the profile holds; else what this browser showed them before they had an account
 * (`local`, see picture-data.js) -- always if they changed a star, otherwise only if they had not
 * played before that visit (a member who was simply logged out gets their own history); else the
 * starting 4. The result is saved once, so the stars never change by themselves afterwards.
 */
export function resolveSlots({ saved, local, scores, today }, games = LAUNCHED_GAMES) {
    const own = cleanSlots(saved, games);
    if (own) return { slots: own, save: false };
    const shown = cleanSlots(local?.slots, games);
    if (shown) {
        const dailyTypes = new Set(Object.values(games).map(dailyTypeOf));
        const playedBefore = scores.some((s) => dailyTypes.has(s.gameType) && s.gameDate < local.since);
        if (local.chosen || !playedBefore) return { slots: shown, save: true };
    }
    return { slots: startingSlots(scores, today, games), save: true };
}
