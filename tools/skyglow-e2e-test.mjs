// Skyglow end to end (docs/wordle-connections-plan.md), in system Chrome and WebKit against the local
// emulators: the old address, a player with Connections history keeps it, the Daily by drawing, tapping and
// keyboard, Star Tip, mistakes, sharing, one score a day, a lost Daily, Classic and a timed Tournament.
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/skyglow-e2e-test.mjs <screenshot-dir> [chrome|webkit]"
import { chromium, webkit } from 'playwright';
import { makeSky } from '../src/js/games/skyglow/skyglow-sky.js';

const out = process.argv[2] ?? '.';
const only = process.argv[3];
const site = 'http://127.0.0.1:5002';
const base = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const dateOf = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-CA'); };
const today = dateOf(0);
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
        : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v });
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
const G = (list) => list.map(([name, words, figure]) => ({ name, words: words.split(' '), ...(figure ? { figure } : {}) }));
const LOADED = G([['Old one', 'AAA BBB CCC DDD'], ['Old two', 'EEE FFF GGG HHH'], ['Old three', 'III JJJ KKK LLL'], ['Old four', 'MMM NNN OOO PPP']]);
const SKY = G([['Fruit', 'PEAR PLUM FIG DATE', 'apple'], ['Shades of green', 'LIME OLIVE MINT JADE', 'brush'], ['Herbs', 'SAGE BASIL THYME DILL', 'leaf'], ['Units of time', 'DAY WEEK MONTH YEAR', 'clock']]);
const LONG = G([['Weather', 'THUNDERSTORM DRIZZLE BLIZZARD FOG'], ['Dinosaurs & <friends>', 'BRONTOSAURUS RAPTOR STEGOSAURUS REX'], ['Birds', 'CRANE EAGLE ROBIN FINCH'], ['Words that can follow "side"', 'WALK KICK SHOW TRACK']]);
await put('connectionsDailyPuzzles/_meta', { totalCount: 100, firstDate: dateOf(-50), lastDate: dateOf(50) });
await put(`connectionsDailyPuzzles/${today}`, { challengeNumber: 51, groups: LOADED, sky: SKY });
for (const difficulty of ['easy', 'medium', 'hard']) await put(`connectionsClassicPuzzles/${difficulty}`, { difficulty, groups: LONG });
await put('connectionsTournaments/t1', { name: 'Winter skies', active: true, puzzles: [{ groups: SKY }, { groups: LONG }], timePerPuzzleSeconds: 25, bonusPoints: 50 });

async function run(name, launch) {
    const browser = await launch();
    const T = (msg) => `${name}: ${msg}`;
    async function player() {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
        await context.addInitScript(() => { localStorage.setItem('dmc_cookie_consent', 'rejected'); localStorage.setItem('dmc_save_popup_closed', '3'); window.open = () => null; });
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
        page.say = () => page.innerText('.cx-message');
        page.starAt = async (word) => {
            const box = await page.locator(`.sg-star[aria-label="${word}"] [data-shape]`).boundingBox();
            return [box.x + box.width / 2, box.y + box.height / 2];
        };
        page.tapWords = async (words) => { for (const w of words) await page.mouse.click(...await page.starAt(w)); };
        page.drawWords = async (words) => {
            await page.mouse.move(...await page.starAt(words[0]));
            await page.mouse.down();
            for (const w of words.slice(1)) await page.mouse.move(...await page.starAt(w), { steps: 6 });
            await page.mouse.up();
        };
        page.ready = () => page.waitForSelector('.sg-star', { timeout: 45000 }).then(() => page.locator('.cx-stats').evaluate((e) => e.scrollIntoView()));
        return page;
    }
    const lineWords = (groups, g) => { const { stars, lines } = makeSky(groups); return lines[g].map((c) => stars[c].word); };
    /** Four neighbours that are not one group. */
    const wrongLine = (groups) => { const { stars } = makeSky(groups); for (let r = 0; r < 4; r++) { const row = [0, 1, 2, 3].map((c) => stars[r * 4 + c]); if (new Set(row.map((s) => s.group)).size > 1) return row.map((s) => s.word); } return null; };
    const shot = (page, id) => page.screenshot({ path: `${out}/sg-${name}-${id}.png` });

    // 1. A player with Connections history, through the old address.
    const daily = async () => {
        const page = await player();
        for (const d of [-1, -2, -3]) {
            await put(`gameScores/${page.uid}_connections_${dateOf(d)}`, { userId: page.uid, displayName: 'Old friend', isGuest: true, gameType: 'connections', score: 26, gameDate: dateOf(d), scoreDate: dateOf(d), challengeId: 51 + d, won: true, mistakes: 0, timeTaken: '2:10' });
        }
        await page.goto(`${site}/connections?tab=daily`, { waitUntil: 'domcontentloaded' });
        await page.ready();
        check(new URL(page.url()).pathname === '/skyglow', T(`/connections forwards to ${page.url()}`));
        await page.waitForFunction(() => /22 to Expert/.test(document.getElementById('badge-bar').innerText), null, { timeout: 30000 }).then(() => true, () => false).then((ok) => check(ok, T('3 solved Connections count for the badge: 22 to go')));
        check(/3 puzzles solved 3 without mistakes/.test((await page.innerText('#journey-card')).replace(/\s+/g, ' ')), T('My Skyglow shows the old results'));
        check(await page.locator('.sg-star').count() === 16 && await page.locator('.sg-star[aria-label="PEAR"]').count() === 1, T('the sky written for Skyglow is shown, not the loaded one'));
        check(await page.isDisabled('[data-clear]') && await page.isEnabled('[data-tip]'), T('Deselect is off and Star Tip on at the start'));
        await shot(page, 'start');
        const wrong = wrongLine(SKY);
        await page.tapWords(wrong);
        check(/belong together|So close/.test(await page.say()) && await page.innerText('[data-mistakes]') === '1/4', T(`a wrong line costs a mistake: "${await page.say()}"`));
        await page.waitForTimeout(1200);
        await page.tapWords(wrong);
        check(/already tried/.test(await page.say()) && await page.innerText('[data-mistakes]') === '1/4', T('the same wrong line again is free'));
        await page.drawWords(lineWords(SKY, 0));
        await page.waitForTimeout(1100);
        await shot(page, 'flash');
        await page.waitForTimeout(1300);
        check(await page.innerText('[data-found]') === '1/4' && /Fruit/.test(await page.innerText('[data-list]')), T('drawing a line finds a group'));
        await page.click('[data-tip]');
        check(/belong together/.test(await page.say()) && await page.innerText('[data-mistakes]') === '2/4', T(`Star Tip: "${await page.say()}"`));
        await page.click('[data-clear]');
        check(await page.locator('.sg-star[aria-pressed="true"]').count() === 4, T('Deselect clears the line, the found group stays'));
        for (const w of lineWords(SKY, 1)) { await page.focus(`.sg-star[aria-label="${w}"]`); await page.keyboard.press('Enter'); }
        await page.waitForTimeout(2400);
        await shot(page, 'half');
        check(await page.innerText('[data-found]') === '2/4', T('the keyboard works too'));
        await page.tapWords(lineWords(SKY, 2).reverse());
        await page.waitForTimeout(2400);
        await page.drawWords(lineWords(SKY, 3));
        await page.waitForTimeout(4600);
        await shot(page, 'finished');
        await page.waitForSelector('.summary-with-picture', { timeout: 45000 });
        const score = await get(`gameScores/${page.uid}_connections_${today}`);
        check(score?.mistakes === 2 && score.mistakesPoints === 6 && score.score === 10 + 6 + score.timePoints && score.challengeId === 51, T(`saved with the points of Connections: ${score?.score}`));
        await page.waitForTimeout(1500);
        await shot(page, 'popup');
        await page.click('.summary-fold-share summary');
        await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } }, configurable: true }); });
        await page.click('#cx-share-community-btn');
        await page.waitForSelector('#cx-share-community-btn.cx-share-option-claimed', { timeout: 20000 });
        const copied = await page.evaluate(() => window.copied);
        check(/Daily Skyglow #51/.test(copied) && copied.includes('\u2601\uFE0F\u2B50\u2601\uFE0F\u2B50\u2B50\u2B50') && /\/skyglow$/.test(copied) && !/PEAR|Fruit|onnections/.test(copied), T(`share text:\n${copied}`));
        check((await get(`gameScores/${page.uid}_connections_${today}`)).score === score.score + 20, T('+20 for sharing'));
        await page.click('.modal-close');
        await page.waitForSelector('.daily-done-fold', { timeout: 30000 });
        await page.click('.daily-done-fold summary');
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${out}/sg-${name}-done.png`, fullPage: false });
        check(await page.locator('.daily-done .sg-board-still text').count() === 4, T("today's sky can be looked at again"));
        await page.goto(`${site}/profile`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => /Skyglow/.test(document.getElementById('profile-badges')?.innerText ?? ''), null, { timeout: 30000 });
        check(await page.locator('#profile-badges a[href="/skyglow"]').count() === 1 && !/Connections|Tally|Bygone/.test(await page.innerText('.content')), T('profile: Skyglow with its link, no hidden games'));
        check(!page.errors.length, T(`no page errors ${page.errors.join(' | ')}`));
        await page.context().close();
    };

    // 2. A lost Daily keeps its secret; then Classic, won and lost.
    const classic = async () => {
        const page = await player();
        await page.goto(`${site}/skyglow`, { waitUntil: 'domcontentloaded' });
        await page.ready();
        const { stars } = makeSky(SKY);
        const wrongs = [0, 1, 2, 3].flatMap((r) => [[0, 1, 2, 3].map((c) => r * 4 + c), [0, 1, 2, 3].map((k) => k * 4 + r)]).filter((l) => new Set(l.map((c) => stars[c].group)).size > 1).slice(0, 4);
        for (const [i, l] of wrongs.entries()) {
            await page.tapWords(l.map((c) => stars[c].word));
            if (i === 2) { await page.waitForTimeout(1200); check(await page.isDisabled('[data-tip]'), T('no Star Tip when it would end the round')); } else await page.waitForTimeout(1200);
        }
        await page.waitForSelector('#cx-retry-countdown', { timeout: 20000 });
        check(!/Fruit|Herbs/.test(await page.innerText('#game-mount')) && !await get(`gameScores/${page.uid}_connections_${today}`), T('a lost Daily shows no answers and saves no score'));
        await page.click('.cx-mode-tab[data-mode="classic"]');
        await page.click('[data-difficulty="hard"]');
        await page.ready();
        const words = await page.$$eval('.sg-star text', (els) => els.map((e) => [e.textContent, Math.round(e.getComputedTextLength()), parseFloat(getComputedStyle(e).fontSize)]));
        check(words.every(([, w, size]) => w <= 97 && size >= 12), T(`long words fit: ${words.filter(([w]) => w.length > 9).map(([w, l, s]) => `${w} ${l} at ${s}`).join(', ')}`));
        await shot(page, 'long');
        for (const g of [0, 1, 2, 3]) { await (g % 2 ? page.tapWords(lineWords(LONG, g)) : page.drawWords(lineWords(LONG, g))); await page.waitForTimeout(g === 1 ? 1100 : 2400); if (g === 1) { await shot(page, 'special-letters'); await page.waitForTimeout(1300); } }
        await page.waitForSelector('#cx-summary-modal', { timeout: 30000 });
        check(/Hard puzzle\s*\+25/.test(await page.evaluate(() => document.getElementById('cx-summary-modal').textContent.replace(/\s+/g, ' '))), T('Classic: hard points as before'));
        await page.click('.modal-close');
        await page.click('[data-difficulty="easy"]');
        await page.ready();
        const s2 = makeSky(LONG).stars;
        const w2 = [0, 1, 2, 3].flatMap((r) => [[0, 1, 2, 3].map((c) => r * 4 + c), [0, 1, 2, 3].map((k) => k * 4 + r)]).filter((l) => new Set(l.map((c) => s2[c].group)).size > 1).slice(0, 4);
        for (const l of w2) { await page.tapWords(l.map((c) => s2[c].word)); await page.waitForTimeout(1200); }
        await page.waitForTimeout(2600);
        check(/whole sky/.test(await page.say()) && await page.locator('[data-figures] text').count() === 4, T('Classic lost: the whole sky is shown'));
        await shot(page, 'lost');
        await page.waitForSelector('#cx-next-btn', { timeout: 20000 });
        check(!page.errors.length, T(`no page errors ${page.errors.join(' | ')}`));
        await page.context().close();
    };

    // 3. Tournament: one sky solved, the second runs out of time.
    const tournament = async () => {
        const page = await player();
        await page.goto(`${site}/skyglow?tab=tournaments`, { waitUntil: 'domcontentloaded' });
        await page.click('[data-play-tournament]', { timeout: 45000 });
        await page.ready();
        for (const g of [0, 1, 2, 3]) { await page.tapWords(lineWords(SKY, g)); await page.waitForTimeout(2350); }
        await page.waitForSelector('.sg-star[aria-label="THUNDERSTORM"]', { timeout: 20000 });
        check(/Puzzle 2 of 2/.test(await page.innerText('.cx-stats')), T('tournament: on to the second sky'));
        await page.locator('.cx-stats').evaluate((e) => e.scrollIntoView());
        await page.waitForTimeout(22500);
        await page.tapWords(lineWords(LONG, 0)); // the time ends while the group is being shown
        await page.waitForFunction(() => /Time's up/.test(document.querySelector('.cx-message')?.textContent ?? ''), null, { timeout: 15000 });
        await page.waitForSelector('#cx-retry-btn', { timeout: 15000 });
        check(/Puzzle 2 failed/.test(await page.innerText('#game-mount')), T('tournament: out of time during the animation ends it once'));
        await page.click('.cx-mode-tab[data-mode="daily"]');
        await page.ready();
        await page.waitForTimeout(800);
        check(!page.errors.length, T(`no page errors ${page.errors.join(' | ')}`));
        await page.context().close();
    };
    const safely = (part, fn) => fn().catch((e) => check(false, T(`${part}: ${e.message.split('\n').slice(0, 3).join(' ')}`)));
    await Promise.all([safely('daily', daily), safely('classic', classic), safely('tournament', tournament)]);
    await browser.close();
}
await Promise.all([
    only !== 'webkit' && run('chrome', () => chromium.launch({ channel: 'chrome' })),
    only !== 'chrome' && run('webkit', () => webkit.launch()),
]);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
