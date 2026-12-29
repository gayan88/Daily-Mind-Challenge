// The Profile page (docs/home-page-revamp.md, "Profile page"), in system Chrome and WebKit against the local
// emulators, for a new guest and a regular member. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/profile-page-test.mjs <screenshot-dir>"
import { readFileSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { addDaysToDateString, getTodayDateString } from '../src/js/utils/helpers.js';

const PICTURES = JSON.parse(readFileSync(new URL('./daily-pictures.json', import.meta.url)));
const out = process.argv[2] ?? '.';
const site = 'http://127.0.0.1:5002';
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : typeof v === 'boolean' ? { booleanValue: v } : { stringValue: v });
const put = async (path, data, partial = false) => {
    const mask = partial ? `?${Object.keys(data).map((k) => `updateMask.fieldPaths=${k}`).join('&')}` : '';
    const res = await fetch(`${fsBase}/${path}${mask}`, { method: 'PATCH', headers: OWNER, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
};
const read = async (path) => { const r = await fetch(`${fsBase}/${path}`, { headers: OWNER }); return r.ok ? (await r.json()).fields : null; };
const today = getTodayDateString();
const back = (n) => addDaysToDateString(today, -n);
await Promise.all(Array.from({ length: 8 }, (_, i) => put(`dailyPictures/${back(i)}`, { file: PICTURES[i].file, title: `Picture ${i}` })));

async function run(name, launch) {
    const browser = await launch();
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => localStorage.setItem('dmc_cookie_consent', 'rejected'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(e.message); });
    page.on('console', (m) => { if (/^profile:/.test(m.text())) errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() === 404 && /assets/.test(r.url())) errors.push(`missing ${r.url()}`); });
    const text = (sel) => page.$eval(sel, (e) => (e.hidden ? '' : e.innerText.replace(/\s+/g, ' ').trim()));
    const open = async () => {
        await page.goto(`${site}/profile`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#profile-history:not([hidden])', { timeout: 45000 });
    };
    const look = async (id) => {
        for (const width of [1280, 768, 320, 390]) {
            await page.setViewportSize({ width, height: 844 });
            const bad = await page.evaluate(() => {
                const list = [];
                for (const e of document.querySelectorAll('.content *')) {
                    const r = e.getBoundingClientRect();
                    if (!e.checkVisibility() || !r.width) continue;
                    if (!e.closest('svg') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16) list.push(`text ${e.className || e.tagName}`);
                    if (e.matches('button, summary, a') && r.height < 47.5) list.push(`tap ${e.id || e.className} ${r.height}`);
                    if (r.right > innerWidth + 1) list.push(`wide ${e.className || e.tagName}`);
                }
                if (document.documentElement.scrollWidth > innerWidth) list.push('page scrolls sideways');
                if (document.querySelectorAll('h1').length !== 1) list.push('not one h1');
                return [...new Set(list)].join(', ');
            });
            check(!bad, `${name} ${id}: readable at ${width} px ${bad}`);
            if (width === 1280 || width === 390) await page.screenshot({ path: `${out}/pr-${name}-${id}-${width}.png`, fullPage: true });
        }
    };

    // A new guest, after one puzzle.
    await page.goto(`${site}/about`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#site-footer a');
    const uid = await page.evaluate(async () => {
        await (await import('/js/utils/guest-start.js')).startGuestSession();
        return (await (await import('/js/auth/auth.js')).getSessionUser()).uid;
    });
    let serial = 0;
    const score = (gameType, date, points = 50, extra = {}) => put(`gameScores/${uid}_${gameType}_${date}_${serial++}`, { userId: uid, displayName: 'Me', isGuest: true, gameType, gameDate: date, scoreDate: date, score: points, won: true, timeTaken: '5:40', createdAt: new Date(Date.now() - serial * 1000), ...extra });
    await score('sudoku', today, 90);
    await put(`guests/${uid}`, { xp: 10, currentStreak: 1, lastStreakDate: today, myGames: ['sudoku', 'quilt', 'pounce', 'wordsearch'] }, true);
    await open();
    check(/Playing as a guest 490 XP to Novice II Save my progress Keep it for good, on any device. See all ranks$/.test(await text('#profile-hero')), `${name} guest: hero (${await text('#profile-hero')})`);
    check(await text('#profile-pictures') === 'My pictures Today ? ? ? Next piece: Quilt →', `${name} guest: today's piece and the next one (${await text('#profile-pictures')})`);
    check(/^My badges .* Sudoku 1 of 25 /.test(await text('#profile-badges')) && await page.$$eval('.profile-games img.badge-locked', (e) => e.length) === 8, `${name} guest: 8 badges to earn, their game first`);
    check(/Complete 3 Daily Challenges 1 of 3 \+75 XP/.test(await text('#profile-missions')) && !/Facebook/.test(await text('#profile-missions')), `${name} guest: three missions`);
    await page.click('#profile-missions .row-more');
    check(/Facebook/.test(await text('#profile-missions')) && !await page.$('#profile-missions .row-more'), `${name} guest: "See all 5"`);
    check(await text('#profile-special') === 'Special badges' && await text('#profile-cafe') === 'Cat Café' && await text('#profile-history') === 'Points and recent games', `${name} guest: the rest is closed`);
    const height = await page.evaluate(() => document.body.scrollHeight);
    check(height < 3300, `${name} guest: page is ${height} px tall on a phone`);
    await look('guest');

    // The same player as a member, with a history.
    const username = `m${name}${Date.now() % 1e8}`;
    await page.evaluate(async (username) => {
        const { linkGuestToPassword } = await import('/js/auth/auth.js');
        const { convertGuestToMember } = await import('/js/auth/user-profile.js');
        const linked = await linkGuestToPassword(username, 'Passw0rd1', '');
        await convertGuestToMember(linked.user.uid, { usernameLower: username, displayName: '<b>Margaret</b>', email: null, authEmail: linked.authEmail });
    }, username);
    await Promise.all([
        ...Array.from({ length: 30 }, () => score('sudoku-classic', back(3), 20)), score('wordle', today, 40), score('quilt', today, 40), score('pounce', today, 40),
        ...Array.from({ length: 14 }, (_, i) => score('pounce', back(i + 1), 30)), score('wordle', back(1), 10, { won: false }),
        ...Array.from({ length: 6 }, (_, i) => put(`playerPictures/${uid}_${back(i)}`, { uid, date: back(i), games: ['sudoku', 'quilt', 'pounce', 'wordle'], goldFrame: i === 0 })),
        put(`registeredUsers/${uid}`, { xp: 3180, currentStreak: 12, loginPoints: 100 }, true),
    ]);
    await open();
    const hero = await text('#profile-hero');
    // 3,180 + today's login (5), two missions (75 + 30) and two badges (250 each).
    const xp = Number((await read(`registeredUsers/${uid}`)).xp.integerValue);
    check(xp === 3790, `${name} member: missions and badges are given on the visit (${xp} XP)`);
    check(hero.startsWith('<b>Margaret</b> Novice') && /48 puzzles solved 12 day streak 6 pictures See all ranks$/.test(hero), `${name} member: hero (${hero})`);
    check(await page.getAttribute('.profile-edit', 'href') === '/settings', `${name} member: Edit opens Settings`);
    await page.click('.profile-ranks summary');
    check(await page.$$eval('.profile-ranks li', (e) => e.length) === 10 && /Novice You are here Apprentice From 5,000 XP/.test(await text('.profile-ranks')), `${name} member: all ranks (${(await text('.profile-ranks')).slice(0, 150)})`);
    check(await page.$$eval('.album-picture', (e) => e.length) === 4 && await page.$$eval('.album-picture-gold', (e) => e.length) === 1, `${name} member: the 4 newest pictures`);
    await page.click('#profile-pictures .row-more');
    await page.waitForFunction(() => document.querySelectorAll('.album-picture').length === 6, null, { timeout: 10000 }).catch(() => {});
    check(await page.$$eval('.album-picture', (e) => e.length) === 6 && !await page.$('#profile-pictures .row-more'), `${name} member: "See all 6"`);
    await page.click('.album-picture');
    check(await page.isVisible('#picture-modal') && await text('#picture-dialog-title') === 'Picture 0', `${name} member: a picture opens large`);
    await page.keyboard.press('Escape');
    check(!await page.isVisible('#picture-modal'), `${name} member: and closes`);
    const badges = await text('#profile-badges');
    check(/Sudoku 31 of 100 Pounce 15 of 25/.test(badges) && await page.$eval('.profile-games img', (e) => /sudoku-expert/.test(e.src) && !e.className), `${name} member: Sudoku Expert, on the way to Master (${badges})`);
    check(/Complete 3 Daily Challenges Done/.test(await text('#profile-missions')), `${name} member: a finished mission`);
    for (const id of ['special', 'cafe', 'history']) await page.click(`#profile-${id} summary`);
    const special = await text('#profile-special');
    check(/^Special badges 1 earned 7 Day Streak Next to earn /.test(special) && /30 Day Streak Play for 30 consecutive days. 12 of 30/.test(special) && !/100 Day|Sudoku/.test(special), `${name} member: special badges (${special.slice(0, 260)})`);
    check(/^Cat Café 15 cats/.test(await text('#profile-cafe')) && await page.$$eval('.cafe-grid li:not([hidden])', (e) => e.length) === 12, `${name} member: 15 cats, 12 shown`);
    await page.click('#profile-cafe .row-more');
    check(await page.$$eval('.cafe-grid li:not([hidden])', (e) => e.length) === 15, `${name} member: "Show all cats"`);
    const history = await text('#profile-history');
    check(/1,350 points 3,790 XP 49 games played Points by game Sudoku Level 1 690/.test(history) && /Recent games .*Today, 5:40/.test(history) && !/undefined|NaN|-classic/.test(history), `${name} member: points and recent games (${history.slice(0, 200)})`);
    await look('member');
    check(await page.$$eval('.content img', (e) => Promise.all(e.map(async (i) => { i.loading = 'eager'; await i.decode().catch(() => {}); return i.naturalWidth > 0; })).then((r) => r.every(Boolean))), `${name} member: every image loads`);
    await open();
    check(Number((await read(`registeredUsers/${uid}`)).xp.integerValue) === xp, `${name} member: nothing is given twice`);
    check(errors.length === 0, `${name}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await browser.close();
}
await Promise.all([run('chrome', () => chromium.launch({ channel: 'chrome' })), run('webkit', () => webkit.launch())]);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
