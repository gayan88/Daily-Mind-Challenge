// Splotch end to end (docs/wordle-connections-plan.md), in system Chrome and WebKit against the local emulators: the
// old address, a Wordle player keeps everything, today's word, the glow, sharing, earlier days, a lost Daily, a finished
// painting in My pictures, a tournament with a painting, and Challenge a Friend. "Today" is a Thursday for the page.
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/splotch-e2e-test.mjs <screenshot-dir> [chrome|webkit]"
import { readFileSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { useFirebaseFiles } from './firebase-files.mjs';
import { datesOfWeek, mondayOf } from '../src/js/games/splotch/splotch-painting.js';

const out = process.argv[2] ?? '.';
const only = process.argv[3];
const site = 'http://127.0.0.1:5002';
const base = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const plus = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const realToday = new Date().toLocaleDateString('en-CA');
const thisMonday = mondayOf(realToday);
const today = plus(thisMonday, realToday >= plus(thisMonday, 3) ? 3 : -4); // the last Thursday
const shift = Date.parse(`${realToday}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
const WEEK = datesOfWeek(mondayOf(today));
const LAST = datesOfWeek(plus(WEEK[0], -7));
const OLD = datesOfWeek(plus(WEEK[0], -14));

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
        : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { doubleValue: v } : { stringValue: v });
const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
async function put(path, data) {
    const res = await fetch(`${base}/${path}`, { method: 'PATCH', headers, body: JSON.stringify({ fields: enc(data).mapValue.fields }) });
    if (!res.ok) throw new Error(`${path}: ${await res.text()}`);
}
async function get(path) {
    const res = await fetch(`${base}/${path}`, { headers });
    if (!res.ok) return null;
    return Object.fromEntries(Object.entries((await res.json()).fields).map(([k, v]) => [k, v.integerValue !== undefined ? Number(v.integerValue) : Object.values(v)[0]]));
}

// The orchard of content/splotch/sit-only, in three weeks.
const [head, ...rows] = readFileSync(new URL('../content/splotch/sit-only/weeks-2026-12.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|').map((c) => c.trim()));
const [, file, title] = head;
const PARTS = rows.map(([word, shape, at, line]) => ({ word, shape, at: at.split(',').map(Number), line }));
await put('wordleDailyWords/_meta', { totalCount: 100, firstDate: plus(today, -50), lastDate: plus(today, 50) });
for (const [w, week] of [OLD, LAST, WEEK].entries()) {
    for (const [i, date] of week.entries()) await put(`wordleDailyWords/${date}`, { challengeNumber: 40 + w * 7 + i, word: 'OLDIE', splotch: { ...PARTS[i], file, title: `${title} ${w + 1}` } });
}
await put('wordleTournaments/t1', { name: 'One spring day', active: true, words: PARTS.slice(0, 2).map((p) => p.word), timePerWordSeconds: 300, bonusPoints: 50, picture: { file, title }, parts: PARTS.slice(0, 2) });
await put('wordleTournaments/t2', { name: 'Words only', active: true, words: ['STONE', 'CLOUD'], timePerWordSeconds: 300, bonusPoints: 0 });
await put('wordleChallenges/c1', { creatorUid: 'friend', creatorDisplayName: 'Friend', word: 'LEMON', visibility: 'public', challengeNumber: 7 });

async function run(name, launch) {
    const browser = await launch();
    const T = (msg) => `${name}: ${msg}`;
    async function player() {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
        await useFirebaseFiles(context);
        await context.addInitScript(() => { localStorage.setItem('dmc_cookie_consent', 'rejected'); localStorage.setItem('dmc_save_popup_closed', '3'); window.open = () => null; });
        // The dictionary: everything is a word, except ZZZZZ.
        await context.route('https://api.dictionaryapi.dev/**', (route) => route.fulfill({ status: /zzzzz/i.test(route.request().url()) ? 404 : 200, headers: { 'Access-Control-Allow-Origin': '*' }, json: [] }));
        const page = await context.newPage();
        page.errors = [];
        page.on('pageerror', (e) => { if (!/access control checks|Load failed/.test(e.message)) page.errors.push(e.message); });
        await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });
        page.uid = await page.evaluate(async () => {
            await (await import('/js/utils/guest-start.js')).startGuestSession();
            const { auth } = await import('/js/api/firebase-init.js');
            const { loadSessionProfile } = await import('/js/auth/user-profile.js');
            for (let left = 5; ; left--) {
                try { await loadSessionProfile(auth.currentUser); break; } catch (err) { if (!left) throw err; }
                await new Promise((r) => setTimeout(r, 800));
            }
            return auth.currentUser.uid;
        });
        await context.addInitScript((ms) => { // from here on it is Thursday
            const Real = Date;
            window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() - ms])); } static now() { return Real.now() - ms; } };
        }, shift);
        page.say = () => page.innerText('.sp-message');
        page.type = async (word) => { for (const letter of word) await page.click(`.sp-key[data-key="${letter}"]`); await page.click('.sp-key[data-key="ENTER"]'); await page.waitForTimeout(350); };
        page.ready = () => page.waitForSelector('.sp-key', { timeout: 45000 });
        page.open = async (path) => { await page.goto(`${site}${path}`, { waitUntil: 'domcontentloaded' }); };
        page.colours = () => page.locator('.sp-painting').first().locator('[data-part].sp-on').count();
        return page;
    }
    const solved = (uid, dates) => Promise.all(dates.map((date) => put(`wordleDailyAttempts/${uid}_${date}`, { uid, date, attemptsCount: 1, won: true })));
    const shot = (page, id) => page.screenshot({ path: `${out}/sp-${name}-${id}.png` });
    const TODAY = PARTS[3].word;

    // 1. A Wordle player comes back through the old address.
    const daily = async () => {
        const page = await player();
        for (const d of [1, 2, 3]) {
            const date = plus(today, -d - 10);
            await put(`gameScores/${page.uid}_wordle_${date}`, { userId: page.uid, displayName: 'Old friend', isGuest: true, gameType: 'wordle', score: 26, gameDate: date, scoreDate: date, won: true, attempts: 3, timeTaken: '1m 5s' });
        }
        await solved(page.uid, [WEEK[0]]);
        await page.open('/wordle?tab=daily');
        await page.ready();
        check(new URL(page.url()).pathname === '/splotch', T(`/wordle forwards to ${page.url()}`));
        await page.waitForFunction(() => /22 to Expert/.test(document.getElementById('badge-bar').innerText), null, { timeout: 30000 }).then(() => true, () => false).then((ok) => check(ok, T('solved Wordles count for the Splotch badge')));
        check(/3 puzzles solved/.test((await page.innerText('#journey-card')).replace(/\s+/g, ' ')), T('My Splotch shows the old results'));
        check(await page.innerText('#game-label') === '#57', T('the number of the day goes on'));
        check(await page.colours() === 1 && await page.locator('.sp-week button').count() === 7 && await page.locator('.sp-week button:disabled').count() === 3, T('Monday is painted, Friday to Sunday are still closed'));
        await page.locator('.wordle-stats').evaluate((e) => e.scrollIntoView());
        const sizes = await page.evaluate(() => ({ bottom: document.querySelector('.sp-keyboard').getBoundingClientRect().bottom, key: document.querySelector('.sp-key').getBoundingClientRect().height, letter: parseFloat(getComputedStyle(document.querySelector('.sp-guess span')).fontSize), wide: document.documentElement.scrollWidth }));
        check(sizes.bottom <= 844 && sizes.key >= 48 && sizes.letter >= 16 && sizes.wide <= 390, T(`painting and keyboard on one phone screen: ${JSON.stringify(sizes)}`));
        await page.click('.sp-key[data-key="A"]');
        await page.click('.sp-key[data-key="ENTER"]');
        check(/five letters/.test(await page.say()), T('too short is refused'));
        await page.keyboard.press('Backspace');
        await page.keyboard.type('zzzzz');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
        check(/Not a word/.test(await page.say()) && await page.innerText('[data-count]') === '0/6', T('a word that is none costs nothing'));
        for (let i = 0; i < 5; i++) await page.click('.sp-key[data-key="BACK"]');
        for (const word of ['STONE', 'SUGAR', 'CLOUD']) await page.type(word);
        check(await page.locator('.sp-glow.sp-on').count() === 0, T('no glow after three guesses'));
        await page.type('DRINK');
        check(await page.locator('.sp-glow.sp-on').getAttribute('data-glow') === '3' && /glows/.test(await page.say()), T('the painting glows after the fourth guess, at the right part'));
        const marks = await page.locator('.sp-guess').nth(2).locator('span').evaluateAll((e) => e.map((x) => x.dataset.state[0]).join(''));
        check(marks === 'paapp', T(`CLOUD for DUCKS: ${marks}`));
        await shot(page, 'playing');
        await page.type(TODAY);
        await page.waitForTimeout(1500);
        const score = await get(`gameScores/${page.uid}_wordle_${today}`);
        check(score?.score === 10 + 6 + score?.timePoints && score.attempts === 5 && score.challengeId === 57, T(`saved during the animation, with Wordle's points: ${score?.score}`));
        await shot(page, 'colour');
        await page.waitForSelector('.summary-with-picture', { timeout: 45000 });
        check(!await page.$('.wordle-summary-grid'), T('no grid of squares in the popup'));
        await page.waitForTimeout(1500);
        await shot(page, 'popup');
        await page.click('.summary-fold-share summary');
        await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } }, configurable: true }); });
        await page.click('#wordle-share-community-btn');
        await page.waitForSelector('.wordle-share-option-claimed', { timeout: 20000 });
        const copied = await page.evaluate(() => window.copied);
        check(/Daily Splotch #57/.test(copied) && /2 of 7 parts/.test(copied) && /\/splotch$/.test(copied) && !/ordle|DUCKS|🟩|🟨/i.test(copied), T(`share text:\n${copied}`));
        await page.click('.modal-close');
        await page.waitForSelector('.daily-done', { timeout: 30000 });
        await page.waitForSelector('[data-week] .sp-painting');
        check(await page.colours() === 2 && /2 of 7/.test(await page.innerText('.sp-week-text')), T('done: the painting with two parts in colour'));
        const gap = await page.evaluate(() => document.querySelector('.sp-board').clientWidth - document.querySelector('.sp-painting').getBoundingClientRect().width);
        check(Math.abs(gap) < 2, T(`the painting fills its frame (${gap})`));
        await page.screenshot({ path: `${out}/sp-${name}-done.png`, fullPage: true });

        // Tuesday, played later.
        await page.click(`.sp-week [data-date="${WEEK[1]}"]`);
        await page.ready();
        check(/earlier day/.test(await page.innerText('.game-hint')), T('an earlier day says what it is for'));
        await page.type(PARTS[1].word);
        await page.waitForFunction(() => /3 of 7/.test(document.querySelector('.sp-week-text')?.innerText), null, { timeout: 15000 });
        check((await get(`wordleDailyAttempts/${page.uid}_${WEEK[1]}`))?.won === true && !await get(`gameScores/${page.uid}_wordle_${WEEK[1]}`), T('Tuesday is painted, without a score'));
        // Wednesday: six wrong guesses, then "Show me".
        await page.click(`.sp-week [data-date="${WEEK[2]}"]`);
        await page.waitForFunction(() => document.querySelector('[data-count]')?.textContent === '0/6', null, { timeout: 15000 });
        for (let i = 0; i < 6; i++) await page.type('STONE');
        await page.waitForSelector('[data-show]', { timeout: 10000 });
        check(!/FENCE/.test(await page.innerText('#game-mount')), T('an earlier day not solved keeps its word'));
        await page.click('[data-show]');
        await page.waitForFunction(() => /4 of 7/.test(document.querySelector('.sp-week-text')?.innerText) && /FENCE/.test(document.getElementById('game-mount').innerText), null, { timeout: 15000 });
        check(true, T('"Show me" paints it and names it'));
        check(!page.errors.length, T(`no page errors ${page.errors.join(' | ')}`));
        await page.context().close();
    };

    // 2. A lost Daily; last week finished; the painting in My pictures.
    const lost = async () => {
        const page = await player();
        await solved(page.uid, [...LAST.slice(0, 6), ...OLD]);
        await page.open('/splotch');
        await page.ready();
        for (let i = 0; i < 6; i++) await page.type('STONE');
        await page.waitForSelector('[data-retry]', { timeout: 20000 });
        check(!/DUCKS/.test(await page.innerText('#game-mount')) && !await get(`gameScores/${page.uid}_wordle_${today}`), T('a lost Daily keeps the word and saves no score'));
        await shot(page, 'lost');
        await page.click('text=Finish last week\'s painting');
        await page.ready();
        check(await page.colours() === 6, T('last week: six parts in colour'));
        await page.keyboard.type('horse');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1800);
        check(/whole painting/.test(await page.say()) && await page.locator('[data-all].sp-on').count() === 1, T(`the seventh word finishes it: "${await page.say()}"`));
        await page.waitForTimeout(1500);
        await shot(page, 'finished');
        await page.open('/profile');
        await page.waitForFunction(() => document.querySelectorAll('#profile-pictures .album-picture').length >= 2, null, { timeout: 30000 });
        const album = (await page.innerText('#profile-pictures')).replace(/\s+/g, ' ');
        check((album.match(/Splotch/g) ?? []).length === 2, T(`two paintings in My pictures: ${album}`));
        await page.click('#profile-pictures button.album-picture');
        await page.waitForTimeout(500);
        check(/Spring in the orchard 2/.test(await page.innerText('#picture-modal')) && await page.locator('#picture-dialog-img').evaluate((e) => e.naturalWidth) === 1024, T('and it opens large'));
        await shot(page, 'profile');
        check(!page.errors.length, T(`no page errors ${page.errors.join(' | ')}`));
        await page.context().close();
    };

    // 3. Tournaments with and without a painting, and a friend's word.
    const others = async () => {
        const page = await player();
        await page.open('/splotch?tab=tournaments');
        await page.waitForSelector('[data-play-tournament="t1"]', { timeout: 45000 });
        check(await page.locator('.sp-tournament-picture').count() === 1, T('the themed tournament shows its painting'));
        await page.click('[data-play-tournament="t1"]');
        await page.ready();
        await page.type('TULIP');
        await page.waitForFunction(() => /Word 2 of 2/.test(document.querySelector('.wordle-stats')?.innerText), null, { timeout: 20000 });
        for (let i = 0; i < 6; i++) await page.type('STONE');
        await page.waitForSelector('#tournament-retry-btn', { timeout: 15000 });
        check(/stays in colour/.test(await page.innerText('#game-mount')) && (await get(`wordleTournamentAttempts/t1_${page.uid}`)).currentWordIndex === 1, T('a missed word keeps the colours'));
        await page.click('#tournament-retry-btn');
        await page.ready();
        check(await page.colours() === 1, T('the solved part is still painted'));
        await page.type('BIRDS');
        await page.waitForSelector('.wordle-summary-title', { timeout: 30000 });
        check((await get(`gameScores/${page.uid}_wordle-tournament_t1`))?.score === 30 + 30 + 50, T('tournament points as before'));
        await page.click('.modal-close');
        await page.click('[data-play-tournament="t2"]', { timeout: 20000 });
        await page.ready();
        await page.type('STONE');
        await page.waitForFunction(() => /Word 2 of 2/.test(document.querySelector('.wordle-stats')?.innerText), null, { timeout: 20000 });
        for (let i = 0; i < 6; i++) await page.type('TULIP');
        await page.waitForSelector('#tournament-retry-btn', { timeout: 15000 });
        check((await get(`wordleTournamentAttempts/t2_${page.uid}`)).currentWordIndex === 0, T('without a painting it starts again, as before'));
        await page.open('/splotch?challenge=c1');
        await page.ready();
        await page.locator('.wordle-stats').evaluate((e) => e.scrollIntoView());
        const height = () => page.locator('.sp-board').evaluate((e) => e.offsetHeight);
        const before = await height();
        await page.type('MELON');
        check(await height() === before && await page.locator('.sp-guess-later').count() === 4, T('the board keeps its height; four more tries are dots'));
        await shot(page, 'challenge');
        await page.type('LEMON');
        await page.waitForSelector('.wordle-summary-title', { timeout: 20000 });
        check(/Challenge solved/.test(await page.innerText('.wordle-summary-title')) && (await get(`gameScores/${page.uid}_wordle-challenge_c1`))?.score === 30, T('a friend\'s word: solved, 30 points'));
        check(!page.errors.length, T(`no page errors ${page.errors.join(' | ')}`));
        await page.context().close();
    };
    // 4. Admin: weeks ready, and a painting day can't be edited on its own.
    const admin = async () => {
        const page = await player();
        const username = `a${name}${Date.now() % 1e8}`;
        await page.evaluate(async (username) => {
            const linked = await (await import('/js/auth/auth.js')).linkGuestToPassword(username, 'Passw0rd1', '');
            await (await import('/js/auth/user-profile.js')).convertGuestToMember(linked.user.uid, { usernameLower: username, displayName: 'Admin', email: null, authEmail: linked.authEmail });
        }, username);
        const res = await fetch(`${base}/registeredUsers/${page.uid}?updateMask.fieldPaths=isAdmin`, { method: 'PATCH', headers, body: JSON.stringify({ fields: { isAdmin: { booleanValue: true } } }) });
        if (!res.ok) throw new Error(await res.text());
        await page.open('/admin');
        await page.waitForSelector('#daily-words-table .admin-subsection', { state: 'attached', timeout: 45000 });
        const stock = await page.$eval('#daily-words-table > p', (e) => e.textContent);
        check(/New paintings needed.*Paintings ready: 0 more weeks/.test(stock), T(`Admin: ${stock}`));
        const edit = await page.evaluate(async (date) => (await import('/js/admin/wordle-admin.js')).updateDailyWord(date, { word: 'OTHER', date }).then(() => 'saved', (e) => e.message), WEEK[6]);
        check(/part of the painting/.test(edit) && (await get(`wordleDailyWords/${WEEK[6]}`)).word === 'OLDIE', T(`Admin: editing a painting day is refused: ${edit}`));
        await page.context().close();
    };
    const safely = (part, fn) => fn().catch((e) => check(false, T(`${part}: ${e.message.split('\n').slice(0, 3).join(' ')}`)));
    await Promise.all([safely('daily', daily), safely('lost', lost), safely('others', others), safely('admin', admin)]);
    await browser.close();
}
if (only !== 'webkit') await run('chrome', () => chromium.launch({ channel: 'chrome' }));
if (only !== 'chrome') await run('webkit', () => webkit.launch());
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
