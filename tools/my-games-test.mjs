// Unit tests for the "Today's picture" rules (home page revamp, HR-02): src/js/progression/my-games.js.
// No emulators needed.   node tools/my-games-test.mjs
import * as rules from '../src/js/progression/my-games.js';
import {
    pictureState, starGame, unstarGame, replaceGame,
    collectionCounts,
} from '../src/js/progression/my-games.js';
import { badgeProgress, gameNumbers, isFastestDaily, praiseFor, solvedCount, timeToNextDaily, weekOf } from '../src/js/progression/game-journey.js';
import { ACHIEVEMENTS } from '../src/js/progression/achievement-registry.js';
import { getGameProgressByGame } from '../src/js/progression/progression-service.js';
import { GAMES, LAUNCHED_GAMES } from '../src/js/progression/game-registry.js';

// The rules with every game on, so a hidden game doesn't change these tests.
const cleanSlots = (saved, games = GAMES) => rules.cleanSlots(saved, games);
const startingSlots = (scores, today, games = GAMES) => rules.startingSlots(scores, today, games);
const finishedDailies = (scores, date, games = GAMES) => rules.finishedDailies(scores, date, games);
const resolveSlots = (saved, games = GAMES) => rules.resolveSlots(saved, games);

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? '' : `: got ${JSON.stringify(a)}`}`);

const TODAY = '2027-01-20';
const POPULAR = ['sudoku', 'quilt', 'pounce', 'wordle'];
const s = (gameType, gameDate = TODAY, extra = {}) => ({ gameType, gameDate, won: true, timeTaken: '5:00', ...extra });
const times = (n, gameType, gameDate) => Array.from({ length: n }, () => s(gameType, gameDate));

console.log('-- starting 4');
same(startingSlots([], TODAY), POPULAR, 'a new visitor gets the popular 4 in order');
same(startingSlots([...times(2, 'tally', '2027-01-10'), ...times(5, 'bygone', '2027-01-12')], TODAY), ['bygone', 'tally', 'sudoku', 'quilt'], 'fewer than 4 played: own games first (most played first), then popular');
same(startingSlots([...times(1, 'wordle'), ...times(2, 'tally'), ...times(3, 'bygone'), ...times(4, 'waypoint'), ...times(5, 'connections')], TODAY), ['connections', 'waypoint', 'bygone', 'tally'], 'more than 4 played: the 4 most played');
same(startingSlots(times(9, 'tally', '2026-12-21'), TODAY), POPULAR, '31 days ago is too old');
same(startingSlots(times(1, 'tally', '2026-12-22'), TODAY)[0], 'tally', '30 days including today counts');
same(startingSlots(times(9, 'tally-classic', TODAY), TODAY), POPULAR, 'Classic plays are not Dailies');
const hidden = Object.fromEntries(Object.entries(GAMES).filter(([id]) => !['quilt', 'tally'].includes(id)));
same(startingSlots(times(9, 'tally'), TODAY, hidden), ['sudoku', 'pounce', 'wordle', 'wordsearch'], 'unlaunched games are never chosen; the next launched game fills in');

console.log('-- saved lists');
same(cleanSlots(undefined), null, 'never saved');
same(cleanSlots(['sudoku', '', 'pounce', 'wordle']), ['sudoku', '', 'pounce', 'wordle'], 'an empty square keeps its place');
same(cleanSlots(['sudoku', 'sudoku', 'nope', 7, 'wordle']), ['sudoku', '', '', ''], 'repeats, unknown games and extras are dropped');
same(cleanSlots(['toString', 'constructor']), ['', '', '', ''], 'odd names are not games');
same(cleanSlots(['sudoku', 'quilt'], hidden), ['sudoku', '', '', ''], 'an unlaunched game leaves an empty square');

console.log("-- today's reveals");
const scores = [s('sudoku'), s('bygone', TODAY, { won: false }), s('quilt', '2027-01-19'), s('pounce-classic')];
const done = finishedDailies(scores, TODAY);
same([...done], ['sudoku', 'bygone'], "today's Dailies only; an unsolved Bygone (one try a day) still counts");
let st = pictureState(POPULAR, new Set());
check(st.revealedCount === 0 && st.nextGameId === 'sudoku' && !st.complete, 'nothing played yet');
st = pictureState(POPULAR, new Set(['sudoku', 'pounce']));
check(st.revealedCount === 2 && st.nextGameId === 'quilt' && st.squares[2].revealed && !st.squares[3].revealed, '2 of 4, next is the first hidden one');
st = pictureState(POPULAR, new Set([...POPULAR]));
check(st.complete && !st.goldFrame && st.nextGameId === null, 'all 4: complete, plain frame');
check(pictureState(POPULAR, new Set([...POPULAR, 'tally'])).goldFrame, 'a 5th Daily: gold frame');
check(!pictureState(POPULAR, new Set(['sudoku', 'tally'])).goldFrame, 'no gold frame before it is complete');
st = pictureState(['sudoku', '', 'pounce', 'wordle'], new Set(['sudoku', 'pounce', 'wordle']));
check(!st.complete && st.nextGameId === null, 'an empty square: not complete, nothing to play next');

console.log('-- stars');
const two = new Set(['sudoku', 'pounce']);
let r = starGame(POPULAR, 'tally', two);
check(r.status === 'choose' && r.options.join() === 'quilt,wordle', '4 starred: choose between the two not revealed');
same(replaceGame(POPULAR, 'quilt', 'tally', two), { status: 'saved', slots: ['sudoku', 'tally', 'pounce', 'wordle'] }, 'the new game takes the same square');
check(replaceGame(POPULAR, 'sudoku', 'tally', two).status === 'locked', 'a revealed game cannot be replaced');
check(replaceGame(POPULAR, 'quilt', 'wordle', two).status === 'same', 'cannot star a game twice by replacing');
check(starGame(POPULAR, 'tally', new Set(POPULAR)).status === 'locked', 'all 4 revealed: nothing to replace today');
check(starGame(POPULAR, 'quilt', two).status === 'same', 'already starred');
same(unstarGame(POPULAR, 'quilt', two), { status: 'saved', slots: ['sudoku', '', 'pounce', 'wordle'] }, 'unstar leaves an empty square, the others stay put');
check(unstarGame(POPULAR, 'sudoku', two).status === 'locked', 'a revealed game cannot be unstarred');
r = starGame(['sudoku', '', 'pounce', 'wordle'], 'tally', two);
same([r.status, r.slots], ['saved', ['sudoku', 'tally', 'pounce', 'wordle']], 'starring fills the empty square');
same(POPULAR, ['sudoku', 'quilt', 'pounce', 'wordle'], 'the original list is never changed in place');

console.log('-- whose list wins');
const pick = (o) => resolveSlots({ saved: undefined, local: null, scores: [], today: TODAY, ...o });
const LOCAL = ['tally', 'quilt', 'pounce', 'wordle'];
same(pick({ saved: LOCAL, local: { slots: POPULAR, since: TODAY, chosen: true } }), { slots: LOCAL, save: false }, 'the saved list wins and is not saved again');
same(pick({ saved: ['', '', '', ''] }), { slots: ['', '', '', ''], save: false }, 'an emptied list is respected');
same(pick({ local: { slots: POPULAR, since: TODAY, chosen: false }, scores: [s('tally')] }), { slots: POPULAR, save: true }, 'a new visitor keeps the 4 they were shown after their first game');
same(pick({ local: { slots: POPULAR, since: TODAY, chosen: false }, scores: [s('tally', '2027-01-15')] }).slots[0], 'tally', 'a returning player who was logged out gets their own games');
same(pick({ local: { slots: LOCAL, since: TODAY, chosen: true }, scores: [s('bygone', '2027-01-15')] }).slots, LOCAL, 'stars changed before logging in are kept');
same(pick({ scores: [s('bygone')] }), { slots: ['bygone', 'sudoku', 'quilt', 'pounce'], save: true }, 'otherwise the starting 4, saved once');

console.log('-- collection counts');
same(collectionCounts([{ date: '2027-01-20' }, { date: '2027-01-02' }, { date: '2026-12-31' }], TODAY), { total: 3, thisMonth: 2 }, 'collected in all and this month');

console.log('-- game pages: praise, week, next puzzle');
same([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 25, 50, 101, 111, 150].map((n) => praiseFor('Sudoku', n)), [
    'Your first Sudoku!', "That's your 2nd Sudoku!", "That's your 3rd Sudoku!", "That's your 4th Sudoku!", 'Your 10th Sudoku. Well done!',
    "That's your 11th Sudoku!", "That's your 12th Sudoku!", "That's your 13th Sudoku!", "That's your 21st Sudoku!", "That's your 22nd Sudoku!",
    "You're now a Sudoku Expert!", 'Your 50th Sudoku. Well done!', "That's your 101st Sudoku!", "That's your 111th Sudoku!", 'Your 150th Sudoku. Well done!',
], 'numbers read correctly');
same([praiseFor('Sudoku', 7, 'No mistakes!'), praiseFor('Sudoku', 10, 'No mistakes!'), praiseFor('Sudoku', 0, 'No mistakes!'), praiseFor('Sudoku', 0)], ['No mistakes!', 'Your 10th Sudoku. Well done!', 'No mistakes!', ''], 'a round number first, then what was good, nothing if unknown');
const own = [s('sudoku'), s('sudoku-classic', 'token1', { scoreDate: '2027-01-18' }), s('sudoku-tournament', 't_0', { scoreDate: '2027-01-17', passed: true }), s('sudoku-tournament', 't_1', { scoreDate: '2027-01-17', passed: false }), s('sudoku-tournament-bonus', 't', { scoreDate: '2027-01-19' }), s('quilt', '2027-01-19')];
same(solvedCount(own, 'sudoku'), 3, 'solved in every mode; failed tournament puzzles, bonuses and other games are left out');
const week = weekOf(own, 'sudoku', TODAY); // 20 Jan 2027 is a Wednesday
same([week[0].date, week.map((d) => +d.played).join(''), week.map((d) => +d.today).join(''), week.map((d) => +d.future).join('')], ['2027-01-18', '1010000', '0010000', '0001111'], 'the week runs Monday to Sunday');
same([[18, 40, 0], [23, 30, 30], [23, 59, 59], [0, 0, 0]].map((t) => timeToNextDaily(new Date(2027, 0, 20, ...t))), ['5h 20m', '30m', '1m', '24h 0m'], 'time to midnight');

same([praiseFor('Sudoku', 7, 'No mistakes!', true), praiseFor('Sudoku', 100, '', true), praiseFor('Sudoku', 300)], ['Your fastest Daily yet!', "You're now a Sudoku Master!", "You're now a Sudoku Grand Master!"], 'a new badge, then the fastest Daily, come before "No mistakes!"');

console.log('-- game pages: badges and numbers');
const at = (n) => { const b = badgeProgress(n); return [b.current?.label ?? null, b.next?.label ?? null, b.left, b.percent]; };
same([0, 24, 25, 99, 100, 299, 300, 512].map(at), [[null, 'Expert', 25, 0], [null, 'Expert', 1, 96], ['Expert', 'Master', 75, 25], ['Expert', 'Master', 1, 99], ['Master', 'Grand Master', 200, 33], ['Master', 'Grand Master', 1, 99], ['Grand Master', null, 0, 100], ['Grand Master', null, 0, 100]], 'badge held, next badge, puzzles left, bar');
const timed = [s('sudoku', TODAY, { timeTaken: '6:15', errors: 0 }), s('sudoku', '2027-01-19', { timeTaken: '6:42', errors: 2 }), s('sudoku', '2027-01-18', { timeTaken: '1:02:03' }), s('sudoku-classic', 'x', { scoreDate: TODAY, timeTaken: '1:10', errors: 0 }), s('quilt', TODAY, { timeTaken: '0:20', errors: 0 })];
same(gameNumbers(timed, 'sudoku'), { solved: 4, highlight: 2, highlightLabel: 'without mistakes', fastest: '6:15' }, 'numbers: every mode, but the fastest is a Daily');
same(gameNumbers([], 'sudoku'), { solved: 0, highlight: 0, highlightLabel: 'without mistakes', fastest: null }, 'numbers for a new player');
same([isFastestDaily(timed, 'sudoku', TODAY), isFastestDaily(timed, 'sudoku', '2027-01-19'), isFastestDaily(timed.slice(0, 1), 'sudoku', TODAY), isFastestDaily([timed[1], s('sudoku', TODAY, { timeTaken: '6:42' })], 'sudoku', TODAY)], [true, false, false, false], 'a new fastest Daily: beats earlier ones; not the first one, not a tie');
const earned = (solved) => ACHIEVEMENTS.filter((a) => a.family === 'sudoku-level' && a.evaluate({ gameProgress: { sudoku: { solved, level: 0 } } })).map((a) => a.id);
same([24, 25, 100, 300].map((n) => earned(n).length), [0, 1, 2, 3], 'the profile page gives the same badges at the same numbers');
same(ACHIEVEMENTS.find((a) => a.id === 'sudoku-expert').description, 'Solve 25 Sudoku puzzles.', 'its description');
same([...Object.keys(LAUNCHED_GAMES)].map((g) => ACHIEVEMENTS.filter((a) => a.family === `${g}-level`).map((a) => a.target).join()), Object.keys(LAUNCHED_GAMES).map(() => '25,100,300'), 'every game has the same three badges');
const challenge = (score, extra) => s('wordle-challenge', `c${score}`, { score, ...extra });
const wordle = [s('wordle', TODAY, { attempts: 3, won: true }), s('wordle', '2027-01-19', { attempts: 5, won: true }), challenge(30), challenge(10), challenge(60, { sharedToFacebook: true, sharedWithFriends: true }), challenge(40, { sharedToFacebook: true, sharedWithFriends: true }), s('wordle-challenge-creator', 'x', { score: 10 })];
same([solvedCount(wordle, 'wordle'), gameNumbers(wordle, 'wordle').highlight], [4, 1], 'Wordle: a lost challenge and points for a friend\'s try are not puzzles solved; 3 tries or less are counted');
same([solvedCount([s('bygone', TODAY, { won: false, spotOn: false }), s('bygone', '2027-01-19', { won: true, spotOn: true })], 'bygone'), gameNumbers([s('wordsearch', TODAY, { wordsFound: 9 }), s('wordsearch-classic', 'y', { wordsFound: 6 })], 'wordsearch').highlight], [1, 15], 'an unsolved Bygone is left out; Word Search adds up the words found');
same(getGameProgressByGame({ sudoku: { score: 100, count: 2, solved: 2 }, 'sudoku-tournament': { score: 40, count: 2, solved: 1 }, 'sudoku-tournament-bonus': { score: 50, count: 1, solved: 0 } }).sudoku.solved, 3, 'and counts solved puzzles the same way');

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
