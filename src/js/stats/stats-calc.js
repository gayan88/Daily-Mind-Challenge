/**
 * Pure calculations behind the admin Stats page (stats-page.js) -- no Firestore, no DOM, so they
 * can be tested in Node against real data (tools/stats-calc-test.mjs).
 *
 * A "score" here is one `gameScores` doc, flattened by stats-data.js to
 * { uid, name, isGuest, gameType, date, ms }: `date` is the doc's `scoreDate` (the player's own
 * calendar day, the same day the games and the old Admin "Daily Activity Summary" use), `ms` its
 * createdAt time (null on a few very old docs).
 *
 * Words used throughout:
 *  - player:   someone with at least one score that day/period
 *  - game:     a *finished game*, counted from PLAY_TYPES only -- a Tournament/Run writes one doc
 *              per puzzle plus a one-shot completion doc, and only the completion doc counts (as
 *              the old activity-summary-data.js did); Challenge a Friend's creator reward doc
 *              ('wordle-challenge-creator') is not a play at all
 *  - new:      the player's first-ever score is on that day
 *  - regular:  played on 3+ different days of the 7 days ending on the anchor day
 */

export const ACTIVITY_ROWS = [
    { game: 'Splotch', label: 'Daily Challenge', gameType: 'wordle' },
    { game: 'Splotch', label: 'Tournament', gameType: 'wordle-tournament' },
    { game: 'Splotch', label: 'Challenge a Friend', gameType: 'wordle-challenge' },
    { game: 'Sudoku', label: 'Daily Challenge', gameType: 'sudoku' },
    { game: 'Sudoku', label: 'Classic', gameType: 'sudoku-classic' },
    { game: 'Sudoku', label: 'Tournament', gameType: 'sudoku-tournament-bonus' },
    { game: 'Word Search', label: 'Daily Challenge', gameType: 'wordsearch' },
    { game: 'Word Search', label: 'Classic', gameType: 'wordsearch-classic' },
    { game: 'Word Search', label: 'Tournament', gameType: 'wordsearch-tournament-bonus' },
    { game: 'Skyglow', label: 'Daily Challenge', gameType: 'connections' },
    { game: 'Skyglow', label: 'Classic', gameType: 'connections-classic' },
    { game: 'Skyglow', label: 'Tournament', gameType: 'connections-tournament' },
    { game: 'Quilt', label: 'Daily Challenge', gameType: 'quilt' },
    { game: 'Quilt', label: 'Classic', gameType: 'quilt-classic' },
    { game: 'Quilt', label: 'Patchwork Run', gameType: 'quilt-tournament-bonus' },
    { game: 'Pounce', label: 'Daily Challenge', gameType: 'pounce' },
    { game: 'Pounce', label: 'Classic', gameType: 'pounce-classic' },
    { game: 'Pounce', label: 'Nine Lives Run', gameType: 'pounce-tournament-bonus' },
    // The next three games (hidden until launch; only test plays until then).
    { game: 'Waypoint', label: 'Daily Challenge', gameType: 'waypoint' },
    { game: 'Waypoint', label: 'Classic', gameType: 'waypoint-classic' },
    { game: 'Waypoint', label: 'Expedition', gameType: 'waypoint-tournament-bonus' },
    { game: 'Tally', label: 'Daily Challenge', gameType: 'tally' },
    { game: 'Tally', label: 'Classic', gameType: 'tally-classic' },
    { game: 'Tally', label: 'Number Run', gameType: 'tally-tournament-bonus' },
    { game: 'Bygone', label: 'Daily Challenge', gameType: 'bygone' },
    { game: 'Bygone', label: 'Classic', gameType: 'bygone-classic' },
    { game: 'Bygone', label: 'Odyssey', gameType: 'bygone-tournament-bonus' },
];

const PLAY_TYPES = new Map(ACTIVITY_ROWS.map((r) => [r.gameType, r]));
export const REGULAR_DAYS = 3;

export const isPlay = (s) => PLAY_TYPES.has(s.gameType);
export const gameOf = (s) => PLAY_TYPES.get(s.gameType)?.game || null;

export function addDays(date, n) {
    const [y, m, d] = date.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d) + n * 86400000);
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

/** Every date from `start` to `end`, inclusive. */
export function dateRange(start, end) {
    const out = [];
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
    return out;
}

function mostCommon(counter) {
    let best = null;
    let bestN = 0;
    counter.forEach((n, k) => { if (n > bestN) { best = k; bestN = n; } });
    return best;
}

/** One player's whole history from all their scores: first/last day, days played, finished
 * games and favourite game. */
export function buildHistory(scores) {
    const days = new Set();
    const games = new Map();
    let plays = 0;
    let name = '';
    let isGuest = true;
    scores.forEach((s) => {
        days.add(s.date);
        name = s.name || name;
        isGuest = s.isGuest !== false;
        if (isPlay(s)) {
            plays += 1;
            games.set(gameOf(s), (games.get(gameOf(s)) || 0) + 1);
        }
    });
    const sorted = [...days].sort();
    return { name, isGuest, days, first: sorted[0] || null, last: sorted[sorted.length - 1] || null, plays, favourite: mostCommon(games) };
}

/** Days played in the 7 days ending on `anchor`. */
export function daysInLast7(history, anchor) {
    if (!history) return 0;
    const from = addDays(anchor, -6);
    let n = 0;
    history.days.forEach((d) => { if (d >= from && d <= anchor) n += 1; });
    return n;
}

export function isRegular(history, anchor) {
    return daysInLast7(history, anchor) >= REGULAR_DAYS;
}

/** Players who are regulars on `anchor`, out of the given histories (Map uid -> history). */
export function countRegulars(histories, anchor) {
    let n = 0;
    histories.forEach((h) => { if (isRegular(h, anchor)) n += 1; });
    return n;
}

/** Per-game breakdown of a set of scores: games with at least one finished game, most played
 * first, each with its modes (only modes that were played). Guest/registered counts per row. */
export function gameBreakdown(scores) {
    const games = new Map();
    ACTIVITY_ROWS.forEach((row) => {
        const matching = scores.filter((s) => s.gameType === row.gameType);
        if (!matching.length) return;
        const guest = matching.filter((s) => s.isGuest !== false).length;
        const g = games.get(row.game) || { game: row.game, guest: 0, registered: 0, total: 0, rows: [] };
        g.rows.push({ label: row.label, guest, registered: matching.length - guest, total: matching.length });
        g.guest += guest;
        g.registered += matching.length - guest;
        g.total += matching.length;
        games.set(row.game, g);
    });
    return [...games.values()].sort((a, b) => b.total - a.total);
}

/**
 * Summary of one day's scores: players, new / returning, finished games, guest vs registered
 * players, the last finish time, finished games per hour (local time of the viewer) and one row
 * per player. `histories` (Map uid -> buildHistory) decides who is new. `cutoffMs`, if given,
 * ignores scores created after it -- used for "yesterday by this time".
 */
export function daySummary(scores, date, histories, cutoffMs = null) {
    const day = scores.filter((s) => s.date === date && (cutoffMs == null || s.ms == null || s.ms <= cutoffMs));
    const byUser = new Map();
    day.forEach((s) => {
        const u = byUser.get(s.uid) || { uid: s.uid, name: s.name, isGuest: s.isGuest !== false, games: [], lastMs: 0 };
        if (isPlay(s)) u.games.push(gameOf(s));
        if (s.ms) u.lastMs = Math.max(u.lastMs, s.ms);
        byUser.set(s.uid, u);
    });
    const plays = day.filter(isPlay);
    const hours = new Array(24).fill(0);
    plays.forEach((s) => { if (s.ms) hours[new Date(s.ms).getHours()] += 1; });
    const players = [...byUser.values()].map((u) => ({
        ...u,
        isNew: histories.get(u.uid)?.first === date,
        regular: isRegular(histories.get(u.uid), date),
        daysLast7: daysInLast7(histories.get(u.uid), date),
    })).sort((a, b) => b.games.length - a.games.length || b.lastMs - a.lastMs);
    const newCount = players.filter((p) => p.isNew).length;
    const guests = players.filter((p) => p.isGuest).length;
    return {
        date,
        players: players.length,
        newPlayers: newCount,
        returning: players.length - newCount,
        games: plays.length,
        guests,
        registered: players.length - guests,
        lastMs: Math.max(0, ...plays.map((s) => s.ms || 0)) || null,
        hours,
        playerRows: players,
        breakdown: gameBreakdown(day),
    };
}

/** Day-by-day rows for a date range: players, new, games and the two most played games. */
export function dailyRows(scores, dates, histories) {
    return dates.map((date) => {
        const day = scores.filter((s) => s.date === date);
        const uids = new Set(day.map((s) => s.uid));
        const games = new Map();
        day.filter(isPlay).forEach((s) => games.set(gameOf(s), (games.get(gameOf(s)) || 0) + 1));
        const top = [...games.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
        const newPlayers = [...uids].filter((u) => histories.get(u)?.first === date).length;
        return { date, players: uids.size, newPlayers, returning: uids.size - newPlayers, games: day.filter(isPlay).length, top };
    });
}

/** Totals for a period [start, end]: distinct players, new players, finished games. */
export function periodTotals(scores, start, end, histories) {
    const inRange = scores.filter((s) => s.date >= start && s.date <= end);
    const uids = new Set(inRange.map((s) => s.uid));
    const newUids = [...uids].filter((u) => {
        const first = histories.get(u)?.first;
        return first && first >= start && first <= end;
    });
    return { uids, players: uids.size, newUids, newPlayers: newUids.length, games: inRange.filter(isPlay).length };
}

/** Completed "Today's pictures" of the days [start, end]: how many, how many of them with the gold
 * frame, and Map uid -> picture (a single day has at most one per player). `pictures` =
 * [{ uid, date, gold, ms }]; `cutoffMs` leaves out later ones ("yesterday by this time"). */
export function pictureCounts(pictures, start, end = start, cutoffMs = null) {
    const list = pictures.filter((p) => p.date >= start && p.date <= end && (cutoffMs == null || p.ms == null || p.ms <= cutoffMs));
    return { total: list.length, gold: list.filter((p) => p.gold).length, byUid: new Map(list.map((p) => [p.uid, p])) };
}

/** True when a saved source belongs to the player's first visit: it was captured no later than
 * the day after their first game (a source saved for an older player, on their first visit after
 * tracking started, describes a later visit and is not shown). */
export function sourceIsFirstVisit(source, history) {
    if (!source?.at || !history?.first) return false;
    return source.at.slice(0, 10) <= addDays(history.first, 1);
}

/** "Where new players came from": one row per source for the given new players, with how many
 * came back on a later day. `labelOf(source)` gives the row label; a player with no usable
 * source is counted as "Not recorded". Sorted by new players, then label. */
export function sourceRows(newUids, sources, histories, labelOf) {
    const rows = new Map();
    newUids.forEach((uid) => {
        const h = histories.get(uid);
        const src = sources.get(uid);
        const label = sourceIsFirstVisit(src, h) ? labelOf(src) : 'Not recorded';
        const r = rows.get(label) || { label, newPlayers: 0, cameBack: 0 };
        r.newPlayers += 1;
        if (h && h.days.size > 1) r.cameBack += 1;
        rows.set(label, r);
    });
    return [...rows.values()].sort((a, b) =>
        (a.label === 'Not recorded') - (b.label === 'Not recorded') || b.newPlayers - a.newPlayers || a.label.localeCompare(b.label));
}
