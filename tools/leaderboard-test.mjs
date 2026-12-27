// Unit tests for the Leaderboard page's calculations: src/js/leaderboard/community.js. No emulators.
//   node tools/leaderboard-test.mjs
import { goodNews, myWeek, starsOfTheWeek, together, weeklyGoal, weeksOf } from '../src/js/leaderboard/community.js';
import { dayName } from '../src/js/utils/helpers.js';
import { ACHIEVEMENTS } from '../src/js/progression/achievement-registry.js';

let failures = 0;
const same = (a, b, msg) => {
    const ok = JSON.stringify(a) === JSON.stringify(b);
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}${ok ? '' : `: got ${JSON.stringify(a)}`}`);
};
const TODAY = '2027-01-20'; // a Wednesday
const s = (userId, gameType, scoreDate = TODAY, extra = {}) => ({ userId, displayName: userId, gameType, scoreDate, gameDate: scoreDate, won: true, score: 50, timeTaken: '5:00', ...extra });
const many = (n, ...args) => Array.from({ length: n }, () => s(...args));

same(weeksOf(TODAY), { thisWeek: ['2027-01-18', '2027-01-24'], lastWeek: ['2027-01-11', '2027-01-17'] }, 'weeks run Monday to Sunday');
same(weeksOf('2027-01-24').thisWeek[0], '2027-01-18', 'Sunday belongs to the week before Monday');
same([0, 9, 19, 20, 84, 199, 200, 1040].map(weeklyGoal), [20, 20, 20, 30, 90, 200, 250, 1100], 'the goal is a round number just above last week');

const lost = s('ann', 'wordle', TODAY, { won: false });
const week = [...many(2, 'ann', 'sudoku-classic'), lost, s('bob', 'quilt'), s('bob', 'sudoku-tournament-bonus'), ...many(24, 'bob', 'quilt', '2027-01-12')];
same(together(week, 'ann', TODAY), { solved: 3, goal: 30, mine: 2 }, 'together: solved puzzles only (no losses, no bonuses), last week sets the goal');
same(together([], null, TODAY), { solved: 0, goal: 20, mine: 0 }, 'together: nobody played');

same(myWeek([...many(3, 'ann', 'pounce', '2027-01-12'), s('ann', 'sudoku', '2027-01-18', { timeTaken: '6:10' }), s('ann', 'sudoku', TODAY, { timeTaken: '5:40' })], 'ann', TODAY),
    { solved: 2, days: 2, best: { label: 'Sudoku', time: '5:40', count: 2 }, more: 0 }, 'my week: days, fastest Daily; a slower week is not mentioned');
same(myWeek([s('ann', 'pounce', '2027-01-12'), ...many(3, 'ann', 'quilt-classic')], 'ann', TODAY), { solved: 3, days: 1, best: null, more: 2 }, 'my week: 2 more than last week, no Daily time');
same(myWeek(many(3, 'ann', 'quilt-classic'), 'ann', TODAY).more, 0, 'my week: no comparison with a week without puzzles');

const D = ['2027-01-18', '2027-01-19', TODAY];
const ann = [...D.map((d) => s('ann', 'sudoku', d, { timeTaken: '4:12' })), s('ann', 'quilt'), s('ann', 'pounce'), ...many(9, 'ann', 'sudoku-classic')];
const two = [...ann, s('bob', 'sudoku', TODAY, { timeTaken: '7:00' }), s('bob', 'quilt')];
let r = starsOfTheWeek(two, TODAY);
same([r.lastWeek, r.shared, r.rows.map((x) => `${x.id} ${x.uid} ${x.text}`)], [false, false, ['days ann 3 days', 'games ann 3 games', 'sudoku ann 4:12', 'solved ann 14']], 'stars: with few players everyone gets what is really theirs');
const four = [...two, ...['cat', 'dan'].flatMap((p) => [s(p, 'quilt', D[0]), s(p, 'tally', D[1])])];
r = starsOfTheWeek(four, TODAY);
same([r.shared, new Set(r.rows.map((x) => x.uid)).size, r.rows.find((x) => x.id === 'sudoku').uid], [true, 4, 'bob'], 'stars: with enough players one star each, and the page says so');
const natural = [...D.flatMap((d) => s('ann', 'quilt', d)), ...['quilt', 'tally', 'pounce', 'wordle'].map((g) => s('bob', g)), s('cat', 'sudoku', TODAY, { timeTaken: '3:00' }), ...many(9, 'dan', 'quilt-classic')];
r = starsOfTheWeek(natural, TODAY);
same([r.shared, r.rows.map((x) => x.uid)], [false, ['ann', 'bob', 'cat', 'dan']], 'stars: four real winners, nobody gave way');
r = starsOfTheWeek([s('ann', 'quilt', '2027-01-18'), ...four.map((x) => ({ ...x, scoreDate: '2027-01-14', gameDate: '2027-01-14' }))], '2027-01-18');
same([r.lastWeek, r.rows.length], [true, 3], 'stars: on Monday last week is shown');
same(starsOfTheWeek([s('ann', 'quilt')], TODAY), { lastWeek: false, shared: false, rows: [] }, 'stars: one puzzle is not "most"');

const known = new Set(['ann', 'bob', 'cat']);
const badge = (uid, achievementId, date = TODAY) => ({ uid, achievementId, date });
const news = goodNews({
    badges: [badge('ann', 'quilt-expert'), badge('ann', 'sudoku-master'), badge('ann', 'puzzle-addict'), badge('ann', 'streak-7'), badge('bob', 'quilt-expert', '2027-01-15'), badge('nobody', 'quilt-expert'), badge('bob', 'gone-badge')],
    streaks: [{ uid: 'cat', days: 7, date: '2027-01-19' }, { uid: 'bob', days: 2, date: TODAY }, { uid: 'ann', days: 9, date: '2027-01-17' }],
    known, achievements: ACHIEVEMENTS, today: TODAY,
});
same(news.map((n) => [n.uid, n.date, n.kind, n.badge?.id ?? n.days, n.others ?? 0]), [['ann', TODAY, 'badge', 'sudoku-master', 2], ['cat', '2027-01-19', 'streak', 7, 0], ['bob', '2027-01-15', 'badge', 'quilt-expert', 0]],
    'news: one line per player and day, best badge first; no short or ended streaks, no unknown players');
same(goodNews({ badges: Array.from({ length: 30 }, (_, i) => badge('ann', 'quilt-expert', `2026-12-${i + 1}`)), streaks: [], known, achievements: ACHIEVEMENTS, today: TODAY }).length, 10, 'news: ten at most');
same(['2027-01-20', '2027-01-19', '2027-01-15', '2027-01-13'].map((d) => dayName(d, TODAY)), ['Today', 'Yesterday', 'Friday', '13 Jan'], 'day names');

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
