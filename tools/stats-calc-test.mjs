// Tests for the admin Stats page's pure modules (no Firestore, no browser):
//   src/js/stats/stats-calc.js      -- players / new / games / regulars / sources figures
//   src/js/utils/traffic-source.js  -- where a visit came from (link tags, referrer)
// Run: node tools/stats-calc-test.mjs [gameScores-export.json]
// With an export (the Firebase MCP `firestore_query_collection` output for gameScores, e.g.
// scoreDate >= a few weeks back), it also prints the real figures for the last 14 days so they
// can be compared with the page.
import { readFileSync } from 'node:fs';
import {
    addDays, dateRange, buildHistory, daysInLast7, isRegular, countRegulars, gameBreakdown,
    daySummary, dailyRows, periodTotals, sourceIsFirstVisit, sourceRows, pictureCounts,
} from '../src/js/stats/stats-calc.js';
import { deriveSource, sourceLabel } from '../src/js/utils/traffic-source.js';

let failed = 0;
function check(cond, msg) {
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
    if (!cond) failed += 1;
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- dates ----------
check(addDays('2026-12-31', 1) === '2027-01-01', 'addDays crosses the year');
check(addDays('2026-03-01', -1) === '2026-02-28', 'addDays goes back over February');
check(eq(dateRange('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']), 'dateRange is inclusive');

// ---------- a small made-up history ----------
const T = (date, hh) => new Date(`${date}T${hh}:00:00`).getTime();
const s = (uid, date, gameType, hh = '10', isGuest = true) => ({ uid, name: uid.toUpperCase(), isGuest, gameType, date, ms: T(date, hh) });
const scores = [
    // a: regular, plays 4 of the last 7 days
    s('a', '2026-12-15', 'sudoku'), s('a', '2026-12-17', 'quilt'), s('a', '2026-12-19', 'pounce'), s('a', '2026-12-21', 'pounce', '09'), s('a', '2026-12-21', 'quilt', '21'),
    // b: new on the 21st, a Patchwork Run: 3 tile docs + 1 completion doc = 1 finished game
    s('b', '2026-12-21', 'quilt-tournament', '20'), s('b', '2026-12-21', 'quilt-tournament', '20'), s('b', '2026-12-21', 'quilt-tournament', '20'), s('b', '2026-12-21', 'quilt-tournament-bonus', '20'),
    // c: registered, played on the 20th only; also a Challenge a Friend creator reward (not a play)
    s('c', '2026-12-20', 'wordle', '08', false), s('c', '2026-12-20', 'wordle-challenge-creator', '08', false),
    // d: first played 2 Dec, back on the 21st
    s('d', '2026-12-02', 'sudoku'), s('d', '2026-12-21', 'sudoku', '22'),
];
const byUid = new Map();
scores.forEach((x) => byUid.set(x.uid, [...(byUid.get(x.uid) || []), x]));
const histories = new Map([...byUid].map(([u, list]) => [u, buildHistory(list)]));

check(histories.get('b').plays === 1, 'a Patchwork Run counts as one finished game');
check(histories.get('c').plays === 1, "Challenge a Friend's creator reward is not a finished game");
check(histories.get('a').favourite === 'Pounce' || histories.get('a').favourite === 'Quilt', 'favourite is the most played game');
check(histories.get('d').first === '2026-12-02' && histories.get('d').last === '2026-12-21', 'first and last day');
check(daysInLast7(histories.get('a'), '2026-12-21') === 4, 'days in the last 7');
check(isRegular(histories.get('a'), '2026-12-21') && !isRegular(histories.get('d'), '2026-12-21'), 'regular = 3+ of the last 7 days');
check(countRegulars(histories, '2026-12-21') === 1, 'one regular');

const day = daySummary(scores, '2026-12-21', histories);
check(day.players === 3, 'players on the 21st: a, b, d');
check(day.newPlayers === 1 && day.returning === 2, 'one new (b), two returning');
check(day.games === 4, 'games on the 21st: 2 (a) + 1 run (b) + 1 (d)');
check(day.guests === 3 && day.registered === 0, 'guest / registered players');
check(day.hours[9] === 1 && day.hours[20] === 1 && day.hours[21] === 1 && day.hours[22] === 1, 'finishes per hour, local time');
check(day.lastMs === T('2026-12-21', '22'), 'last finish time');
check(eq(day.breakdown.map((g) => [g.game, g.total]), [['Quilt', 2], ['Sudoku', 1], ['Pounce', 1]]), 'per-game breakdown, most played first (ties in the usual game order)');
check(day.breakdown[0].rows.length === 2, 'only modes that were played are listed');
const early = daySummary(scores, '2026-12-21', histories, T('2026-12-21', '20'));
check(early.players === 2 && early.games === 2, '"by this time" cut-off leaves out later games');
const empty = daySummary(scores, '2026-12-22', histories);
check(empty.players === 0 && empty.lastMs === null && empty.breakdown.length === 0, 'a day with no games');

const rows = dailyRows(scores, dateRange('2026-12-19', '2026-12-21'), histories);
check(eq(rows.map((r) => [r.players, r.newPlayers, r.games]), [[1, 0, 1], [1, 1, 1], [3, 1, 4]]), 'day-by-day rows (c new on the 20th, b on the 21st)');
const week = periodTotals(scores, '2026-12-15', '2026-12-21', histories);
check(week.players === 4 && week.newPlayers === 3 && week.games === 8, 'period totals: 4 players, a, b and c new (d played before), 8 games');
check(gameBreakdown([]).length === 0, 'empty breakdown');

// ---------- completed pictures ----------
const pics = [
    { uid: 'a', date: '2026-12-20', gold: false, ms: T('2026-12-20', '09') },
    { uid: 'a', date: '2026-12-21', gold: true, ms: T('2026-12-21', '09') },
    { uid: 'b', date: '2026-12-21', gold: false, ms: T('2026-12-21', '20') },
];
const onDay = pictureCounts(pics, '2026-12-21');
check(onDay.total === 2 && onDay.gold === 1 && onDay.byUid.get('a').gold && !onDay.byUid.has('d'), 'pictures of one day: 2, one with a gold frame');
check(pictureCounts(pics, '2026-12-15', '2026-12-21').total === 3, 'pictures of a week');
check(pictureCounts(pics, '2026-12-21', '2026-12-21', T('2026-12-21', '10')).total === 1, 'pictures "by this time"');
check(pictureCounts(pics, '2026-12-19').total === 0, 'a day without completed pictures');

// ---------- sources ----------
const sources = new Map([
    ['b', { source: 'wordleverse', medium: 'directory', at: '2026-12-21T20:01:00Z' }],
    ['c', { source: 'google', medium: 'organic', at: '2026-12-25T10:00:00Z' }], // saved long after c's first game
]);
check(sourceIsFirstVisit(sources.get('b'), histories.get('b')), 'a source saved on the first day is shown');
check(!sourceIsFirstVisit(sources.get('c'), histories.get('c')), 'a source saved days after the first game is not');
const src = sourceRows(['b', 'c'], sources, histories, sourceLabel);
check(eq(src.map((r) => [r.label, r.newPlayers, r.cameBack]), [['wordleverse · directory', 1, 0], ['Not recorded', 1, 0]]), 'source rows, "Not recorded" last');

// ---------- traffic-source.js ----------
const site = 'https://dailymindchallenge.com';
const cases = [
    [`${site}/quilt?utm_source=wordleverse&utm_medium=directory&utm_campaign=listing`, '', ['wordleverse', 'directory', 'listing', '', '/quilt']],
    [`${site}/?utm_source=Pinterest&utm_medium=Organic&utm_campaign=pins 1`, 'https://www.pinterest.com/', ['pinterest', 'organic', 'pins-1', 'pinterest.com', '/']],
    [`${site}/sudoku?fbclid=abc`, '', ['facebook', 'social', '', '', '/sudoku']],
    [`${site}/wordle`, 'https://www.google.com/', ['google', 'organic', '', 'google.com', '/wordle']],
    [`${site}/wordle`, 'https://www.google.co.uk/search?q=x', ['google', 'organic', '', 'google.co.uk', '/wordle']],
    [`${site}/`, 'https://www.bing.com/search?q=daily+wordle', ['bing', 'organic', '', 'bing.com', '/']],
    [`${site}/`, 'https://l.facebook.com/l.php?u=x', ['facebook', 'social', '', 'l.facebook.com', '/']],
    [`${site}/`, 'https://chatgpt.com/', ['chatgpt', 'ai', '', 'chatgpt.com', '/']],
    [`${site}/pounce`, 'https://dles.gg/game/pounce', ['dles.gg', 'referral', '', 'dles.gg', '/pounce']],
    [`${site}/profile`, `${site}/`, ['direct', 'none', '', '', '/profile']],
    [`${site}/`, '', ['direct', 'none', '', '', '/']],
];
cases.forEach(([href, ref, want]) => {
    const got = deriveSource(href, ref);
    check(eq([got.source, got.medium, got.campaign, got.ref, got.landing], want), `source of ${href.replace(site, '')} from "${ref || 'no referrer'}" -> ${want.slice(0, 2).join('/')}`);
});
check(deriveSource(`${site}/?utm_source=${'x'.repeat(99)}`, '').source.length === 40, 'long tags are cut to fit the database rules');
check(deriveSource(`${site}/?utm_source=<script>`, '').source === 'script', 'odd characters are dropped');
check(sourceLabel(null) === 'Not recorded' && sourceLabel({ source: 'direct', medium: 'none' }) === 'Direct', 'source labels');

// ---------- optional: real export ----------
if (process.argv[2]) {
    const { documents } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
    const OWN = new Set(['Gayan', 'Gayan Wickramasinghe']);
    const real = documents.filter((d) => d.scoreDate && !OWN.has(d.displayName)).map((d) => ({
        uid: d.userId, name: d.displayName, isGuest: d.isGuest !== false, gameType: d.gameType, date: d.scoreDate,
        ms: d.createdAt?.value ? Date.parse(d.createdAt.value) : null,
    }));
    const per = new Map();
    real.forEach((x) => per.set(x.uid, [...(per.get(x.uid) || []), x]));
    const hist = new Map([...per].map(([u, l]) => [u, buildHistory(l)]));
    const last = real.map((x) => x.date).sort().pop();
    console.log(`\nReal data, 14 days to ${last}:`);
    dailyRows(real, dateRange(addDays(last, -13), last), hist).forEach((r) => console.log(`  ${r.date}  players ${r.players}  new ${r.newPlayers}  games ${r.games}`));
    const wk = periodTotals(real, addDays(last, -6), last, hist);
    const pw = periodTotals(real, addDays(last, -13), addDays(last, -7), hist);
    console.log(`  last 7 days: ${wk.players} players, ${wk.newPlayers} new, ${wk.games} games; the 7 before: ${pw.players}, ${pw.newPlayers}, ${pw.games}`);
    console.log(`  regulars on ${last}: ${countRegulars(hist, last)}`);
}

console.log(failed ? `\n${failed} FAILED` : '\nAll passed');
process.exit(failed ? 1 : 0);
