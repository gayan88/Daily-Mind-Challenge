// The Leaderboard page (docs/home-page-revamp.md, "Leaderboard page"), in system Chrome and WebKit against
// the local emulators, for a visitor, a new guest and a regular player. Needs an empty emulator (it adds
// its own players). From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/leaderboard-page-test.mjs <screenshot-dir>"
import { chromium, webkit } from 'playwright';
import { addDaysToDateString, getISOWeekMonday, getTodayDateString } from '../src/js/utils/helpers.js';

const out = process.argv[2] ?? '.';
const site = 'http://127.0.0.1:5002';
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const enc = (v) => (v === null ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v });
const put = async (path, data, mask = '') => {
    const res = await fetch(`${fsBase}/${path}${mask}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
};
const today = getTodayDateString();
const back = (n) => addDaysToDateString(today, -n);
const lastMonday = addDaysToDateString(getISOWeekMonday(today), -7);
let serial = 0;
const score = (uid, name, gameType, date, points, extra = {}) => put(`gameScores/${uid}_${gameType}_${date}_${serial++}`, { userId: uid, displayName: name, isGuest: true, gameType, gameDate: date, scoreDate: date, score: points, won: true, timeTaken: '7:30', createdAt: new Date(), ...extra });

// 12 players today (Player 1 the most points), one banned, 25 puzzles last week, badges, a streak, champions.
await Promise.all([
    ...Array.from({ length: 12 }, (_, i) => score(`p${i + 1}`, i === 2 ? 'Christopherson-Montgomery the Third' : `Player ${i + 1}`, i % 2 ? 'quilt' : 'sudoku', today, 2000 - i * 100)),
    score('p1', 'Player 1', 'pounce', today, 1000), score('p1', 'Player 1', 'wordsearch', today, 1000),
    score('bad', 'Banned Person', 'sudoku', today, 99999, { timeTaken: '0:05' }),
    put('registeredUsers/bad', { isBanned: true, username: 'bad', displayName: 'Banned Person' }),
    ...Array.from({ length: 25 }, (_, i) => score(`p${(i % 12) + 1}`, `Player ${(i % 12) + 1}`, 'quilt-classic', lastMonday, 10)),
    ...[['p1', 'sudoku-master', 0], ['p1', 'quilt-expert', 0], ['p2', 'quilt-expert', 1], ['p4', 'pounce-expert', 2], ['p5', 'puzzle-addict', 3]].map(([uid, achievementId, days]) => put(`playerAchievements/${uid}_${achievementId}`, { uid, achievementId, category: 'game', count: 1, earnedAt: new Date(Date.now() - days * 864e5) })),
    put('guests/p6', { displayName: 'Player 6', currentStreak: 12, lastStreakDate: today, xp: 700 }),
    put('guests/p1', { displayName: 'Player 1', currentStreak: 1, lastStreakDate: today, xp: 5000 }),
    put(`periodResults/sudoku_day_${back(2)}`, { gameId: 'sudoku', periodType: 'day', periodKey: back(2), winnerUid: 'p1', winnerDisplayName: 'Player 1', winnerPoints: 50, startDate: back(2), endDate: back(2), claimed: false }),
    put(`periodResults/sudoku_day_${back(1)}`, { gameId: 'sudoku', periodType: 'day', periodKey: back(1), winnerUid: null, winnerDisplayName: null, winnerPoints: 0, startDate: back(1), endDate: back(1), claimed: true }),
]);

async function run(name, launch) {
    const browser = await launch();
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => localStorage.setItem('dmc_cookie_consent', 'rejected'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(e.message); });
    page.on('console', (m) => { if (/^leaderboard:/.test(m.text())) errors.push(m.text()); });
    const open = async (query = '') => {
        await page.goto(`${site}/leaderboard${query}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#lb-community:not([hidden])', { timeout: 40000 });
        await page.waitForSelector('#lb-points > :not(.loading-text)', { timeout: 40000 });
    };
    const text = (sel) => page.$eval(sel, (e) => (e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim()));
    const look = async (id) => {
        for (const width of [1280, 768, 320, 390]) {
            await page.setViewportSize({ width, height: 844 });
            const bad = await page.evaluate(() => {
                const list = [];
                for (const e of document.querySelectorAll('.content *, .modal-overlay:not([hidden]) *')) {
                    const r = e.getBoundingClientRect();
                    if (!e.checkVisibility() || !r.width) continue;
                    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16) list.push(`text ${e.className || e.tagName}`);
                    if (e.matches('button:not(.modal-close), select, summary, a.picture-next') && r.height < 47.5) list.push(`tap ${e.id || e.className} ${r.height}`);
                    if (r.right > innerWidth + 1) list.push(`wide ${e.className || e.tagName}`);
                }
                if (document.documentElement.scrollWidth > innerWidth) list.push('page scrolls sideways');
                if (document.querySelectorAll('h1').length !== 1) list.push('not one h1');
                return [...new Set(list)].join(', ');
            });
            check(!bad, `${name} ${id}: readable at ${width} px ${bad}`);
            if (width === 1280 || width === 390) await page.screenshot({ path: `${out}/lb-${name}-${id}-${width}.png`, fullPage: id !== 'popup' });
        }
    };

    // A visitor without an account.
    await open();
    check(/^Solved together this week 1[4-9] of 30 puzzles Every puzzle counts/.test(await text('#lb-together')) || /reached/.test(await text('#lb-together')), `${name} visitor: the shared goal (${await text('#lb-together')})`);
    check(await text('#lb-my-week') === '', `${name} visitor: no "My week"`);
    const stars = await page.$$eval('#lb-stars li b', (e) => e.map((b) => b.textContent));
    check(stars.length > 0 && !stars.includes('Banned Person'), `${name} visitor: stars ${stars.join(', ')}`);
    const news = await text('#lb-news');
    check(/Player 1 earned Sudoku Master and 1 more badge Today/.test(news) && /Player 6 is on a 12-day streak/.test(news) && !/Pounce Expert/.test(news), `${name} visitor: the three newest good news (${news})`);
    await page.click('#lb-news .row-more');
    check(/Player 4 earned Pounce Expert/.test(await text('#lb-news')) && !(await page.$('#lb-news .row-more')), `${name} visitor: "See more" shows the rest`);
    check((await page.$$eval('#lb-points li:not([hidden]) b', (e) => e.map((b) => b.textContent))).join() === 'Player 1,Player 2,Christopherson-Montgomery the Third,Player 4,Player 5', `${name} visitor: the top 5`);
    await page.click('#lb-points .row-more');
    check(await page.$$eval('#lb-points li:not([hidden])', (e) => e.length) === 10 && !(await page.$('.lb-mine')), `${name} visitor: "Show all 10"`);
    await page.click('#lb-champions summary');
    check(/Champions Day Day: .* Sudoku Player 1/.test(await text('#lb-champions')), `${name} visitor: the newest day with a champion (${await text('#lb-champions')})`);
    await look('visitor');
    await page.selectOption('#lb-game-select', 'quilt');
    await page.selectOption('#lb-period-select', 'today');
    await page.waitForFunction(() => document.querySelectorAll('#lb-points li').length === 6, null, { timeout: 15000 }).catch(() => {});
    check(await page.$$eval('#lb-points li b', (e) => e[0]?.textContent) === 'Player 2' && await page.$$eval('#lb-points li', (e) => e.length) === 6, `${name}: Quilt, today`);
    for (const period of ['month', 'year', 'all']) {
        await page.selectOption('#lb-period-select', period);
        await page.waitForSelector('#lb-points .lb-row, #lb-points .lb-center', { timeout: 15000 }).catch(() => {});
        check(await page.$$eval('#lb-points li', (e) => e.length) === 10, `${name}: Quilt, ${period}`);
    }
    await page.selectOption('#lb-game-select', 'connections');
    await page.waitForSelector('#lb-points .lb-center', { timeout: 15000 }).catch(() => {});
    check(/No points yet/.test(await text('#lb-points')), `${name}: a friendly line when there is nothing`);
    await open('?game=tally');
    check(await page.inputValue('#lb-game-select') === 'tally', `${name}: ?game=tally opens the hidden game`);

    // A new guest: nothing played, one puzzle, then a regular player.
    const uid = await page.evaluate(async () => {
        await (await import('/js/utils/guest-start.js')).startGuestSession();
        return (await (await import('/js/auth/auth.js')).getSessionUser()).uid;
    });
    await open();
    check(/Your first puzzle is waiting/.test(await text('#lb-my-week')) && await page.$('#lb-my-week a.picture-next'), `${name} new guest: the way to a first puzzle`);
    await score(uid, 'Me', 'sudoku', today, 90, { timeTaken: '5:40' });
    await open();
    check(/You solved 1 of them. Great start!/.test(await text('#lb-together')), `${name} guest: their one puzzle counts`);
    check(/Your first puzzle is solved.*Next puzzle: Quilt/.test(await text('#lb-my-week')), `${name} guest: first puzzle, next one offered (${await text('#lb-my-week')})`);
    check(await text('.lb-mine') === 'You 90 points' && !(await page.$('#lb-points .is-you')), `${name} guest: own points, no position outside the top 10`);
    await look('guest');
    await Promise.all([score(uid, 'Me', 'wordle', today, 5000), ...['quilt-classic', 'pounce-classic', 'wordsearch-classic', 'waypoint-classic', 'connections-classic', 'sudoku-classic'].map((t) => score(uid, 'Me', t, today, 50)),
        score(uid, 'Me', 'quilt', lastMonday, 50), put(`playerAchievements/${uid}_wordsearch-expert`, { uid, achievementId: 'wordsearch-expert', category: 'game', count: 1, earnedAt: new Date() })]);
    await open();
    check(/^My week 8 puzzles solved 1 day played 5:40 best Sudoku 7 more puzzles than last week!$/.test(await text('#lb-my-week')), `${name} player: my week (${await text('#lb-my-week')})`);
    check(/You/.test(await text('#lb-stars')), `${name} player: a star of their own (${await text('#lb-stars')})`);
    await page.click('#lb-news .row-more');
    check(/You earned Word Search Expert/.test(await text('#lb-news')), `${name} player: "You earned ..."`);
    check(await text('#lb-points .is-you') === '1 You 5,390', `${name} player: own row in the top 10`);
    await look('player');
    check(await page.$$eval('#lb-stars img', (e) => e.length >= 3 && e.every((i) => i.complete && i.naturalWidth)), `${name}: the star icons load`);
    const faces = await page.$$eval('#lb-points .lb-row', (rows) => Promise.all(rows.map(async (r) => {
        const src = getComputedStyle(r.querySelector('.rank-face')).backgroundImage.slice(5, -2);
        return `${r.querySelector('b').textContent}=${(await fetch(src)).headers.get('content-type')} ${src.split('/').pop()}`;
    })));
    check(faces.length === 10 && faces.every((f) => f.includes('image/')) && faces[0].includes('novice-1.') && faces.some((f) => f.startsWith('Player 1=') && !f.includes('novice-1.')), `${name}: every row has its rank picture (${faces.slice(0, 2).join(', ')})`);
    await page.focus('#lb-points .lb-row');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.player-profile-stats', { timeout: 15000 });
    check(!/#\d|Global Rank/.test(await text('.modal-overlay')), `${name}: the player popup has no position`);
    await look('popup');
    check(errors.length === 0, `${name}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    // The next browser starts from the same players.
    await fetch(`${fsBase}/registeredUsers/${uid}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { isBanned: { booleanValue: true } } }) });
    await browser.close();
}
await run('chrome', () => chromium.launch({ channel: 'chrome' }));
await run('webkit', () => webkit.launch());
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
