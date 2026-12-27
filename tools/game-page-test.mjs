// The new game page look (docs/home-page-revamp.md, "Game pages") in system Chrome or WebKit against the
// local emulators. Sudoku is really solved on the page here. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/game-page-test.mjs <screenshot-dir> [chrome|webkit]"
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const only = process.argv[3];
const site = 'http://127.0.0.1:5002';
const today = new Date().toLocaleDateString('en-CA');
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };

const SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const PUZZLE = `${SOLUTION.slice(0, 78)}000`; // three cells left
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v });
async function put(path, data) {
    const res = await fetch(`http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });
    if (!res.ok) throw new Error(`${path}: ${await res.text()}`);
}
await put('sudokuDailyPuzzles/_meta', { totalCount: 1, firstDate: today, lastDate: today });
await put(`sudokuDailyPuzzles/${today}`, { challengeNumber: 1, puzzle: PUZZLE, solution: SOLUTION });
await put(`dailyPictures/${today}`, { file: 'placeholder-1.webp', title: 'Snowy village' });

async function run(name, launch) {
    const browser = await launch();
    const errors = [];
    const newPage = async (viewport, slots) => {
        const context = await browser.newContext({ viewport });
        await context.addInitScript(() => { localStorage.setItem('dmc_cookie_consent', 'rejected'); });
        const page = await context.newPage();
        page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(e.message); });
        await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });
        await page.evaluate(async (slots) => {
            await (await import('/js/utils/guest-start.js')).startGuestSession();
            const { auth } = await import('/js/api/firebase-init.js');
            // Like app.js: a new connection can say "client is offline" for a moment.
            const { loadSessionProfile } = await import('/js/auth/user-profile.js');
            for (let left = 3; ; left--) {
                try { await loadSessionProfile(auth.currentUser); break; } catch (err) { if (!left || err.code !== 'unavailable') throw err; }
                await new Promise((r) => setTimeout(r, 800));
            }
            await (await import('/js/progression/picture-data.js')).saveSlots(auth.currentUser.uid, slots);
        }, slots);
        return page;
    };
    const score = (page, game) => page.evaluate(async (game) => {
        const { auth } = await import('/js/api/firebase-init.js');
        const profile = await (await import('/js/auth/user-profile.js')).loadSessionProfile(auth.currentUser);
        await (await import('/js/utils/points.js')).recordGameScore(auth.currentUser.uid, profile, game, 10, '4:00');
    }, game);
    const open = async (page) => {
        await page.goto(`${site}/sudoku`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#game-mount .sudoku-grid', { timeout: 45000 });
        await page.waitForFunction(() => document.querySelector('.picture-strip-count').textContent, null, { timeout: 45000 });
    };
    const solve = async (page) => {
        for (const [cell, digit] of [[78, 1], [79, 7], [80, 9]]) {
            await page.click(`#game-mount .sudoku-cell >> nth=${cell}`);
            await page.click(`#game-mount .sudoku-key >> nth=${digit - 1}`);
        }
        await page.waitForSelector('.summary-with-picture', { timeout: 45000 });
        await page.waitForFunction(() => /Next piece|today's picture/.test(document.querySelector('.picture-step .picture-next').innerText), null, { timeout: 45000 });
        await page.waitForTimeout(1300); // the piece fading in
    };
    const text = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim());
    // Reading rules: visible text >= 16px (the "Advertisement" label aside), tap targets >= 48px, no sideways scroll.
    const readable = (page, root) => page.evaluate((root) => {
        const bad = [];
        const shown = (e) => e.checkVisibility() && e.getBoundingClientRect().width > 0;
        for (const e of document.querySelectorAll(`${root} *`)) {
            if (!shown(e)) continue;
            const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
            if (own && parseFloat(getComputedStyle(e).fontSize) < 16) bad.push(`text ${e.className || e.tagName}`);
            if (e.matches('a, button:not(.sudoku-cell), summary') && e.getBoundingClientRect().height < 47.5) bad.push(`tap ${e.className || e.tagName} ${e.getBoundingClientRect().height}`);
            if (e.getBoundingClientRect().right > innerWidth + 1) bad.push(`wide ${e.className}`);
        }
        if (document.documentElement.scrollWidth > innerWidth) bad.push('page scrolls sideways');
        return [...new Set(bad)].join(', ');
    }, root);

    const starred = async () => {
        const page = await newPage({ width: 390, height: 844 }, ['sudoku', 'quilt', 'pounce', 'wordle']);
        await open(page);
        check(/^Solve this to reveal a piece.*0 of 4$/.test(await text(page, '#picture-strip')), `${name}: the strip says what this puzzle does`);
        check(await page.$$eval('.picture-strip-mini > span', (e) => e.map((s) => +s.classList.contains('picture-strip-next')).join('')) === '1000', `${name}: this game's square is marked`);
        check(await text(page, 'h1') === 'Sudoku #1', `${name}: title and puzzle number`);
        const fits = await page.$eval('.sudoku-clear-btn', (e) => Math.round(e.getBoundingClientRect().bottom));
        const grid = await page.$eval('#game-mount .sudoku-grid', (e) => Math.round(e.getBoundingClientRect().top));
        check(fits <= 844, `${name}: puzzle, number keys and Clear fit a 390x844 screen (grid from ${grid}, ends ${fits})`);
        let bad = await readable(page, '.game-section');
        check(!bad, `${name}: puzzle screen is readable ${bad}`);
        check(await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return y('#game-mount') < y('[data-ad-slot="sudoku-top"]') && y('[data-ad-slot="sudoku-top"]') < y('#how-to-play') && y('#how-to-play') < y('[data-ad-slot="sudoku-bottom"]'); }), `${name}: both ads are under the puzzle, How to play between them`);
        await page.screenshot({ path: `${out}/game-${name}-play.png` });
        await page.setViewportSize({ width: 320, height: 640 });
        bad = await readable(page, '.game-section');
        check(!bad, `${name}: also on a 320 px phone ${bad}`);
        await page.setViewportSize({ width: 390, height: 844 });

        await page.click('[data-mode="classic"]');
        check(/Solve the Daily to reveal a piece/.test(await text(page, '#picture-strip')) && await text(page, 'h1') === 'Sudoku Classic', `${name}: Classic says that only the Daily counts`);
        await page.click('[data-mode="tournament"]');
        await page.waitForSelector('#game-mount .empty-state, #game-mount .sudoku-tournament-list');
        check(await text(page, 'h1') === 'Sudoku', `${name}: Tournament opens`);
        await page.click('[data-mode="daily"]');
        await page.waitForSelector('#game-mount .sudoku-grid');
        // Leaving a started puzzle asks first.
        await page.click('#game-mount .sudoku-cell >> nth=78');
        let asked = false;
        page.once('dialog', (d) => { asked = true; d.dismiss(); });
        await page.click('#picture-strip');
        check(asked && page.url().endsWith('/sudoku'), `${name}: leaving a started puzzle through the strip asks first`);

        await solve(page);
        check(/^You revealed a piece! Your first Sudoku! Next piece: Quilt → See your picture$/.test(await text(page, '.picture-step')), `${name}: popup: ${await text(page, '.picture-step')}`);
        check(await page.$$eval('.picture-step .picture-piece-new', (e) => e.length === 1 && /placeholder-1/.test(e[0].style.backgroundImage)), `${name}: popup shows the new piece of the picture`);
        check(/^Daily Sudoku #1 \+\d+ points$/.test(await text(page, '.summary-fold-points summary')) && !await page.isVisible('.sudoku-summary-breakdown') && !await page.isVisible('.sudoku-share-options'), `${name}: points and sharing are folded`);
        // Sent by the test: the game pages themselves don't send it for guests yet (docs, "Game pages").
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('dmc:guest-daily-complete')));
        await page.waitForTimeout(1900);
        check(!await page.$('#save-progress-nudge'), `${name}: the "save your progress" card doesn't cover the popup`);
        bad = await readable(page, '.summary-with-picture');
        check(!bad, `${name}: popup is readable ${bad}`);
        await page.screenshot({ path: `${out}/game-${name}-popup.png` });
        const before = parseInt((await text(page, '.summary-fold-total')).slice(1), 10);
        await page.click('.summary-fold-points summary');
        check(await page.isVisible('.sudoku-summary-breakdown'), `${name}: tapping the points opens the details`);
        await page.evaluate(() => { window.open = () => null; navigator.share = async () => {}; });
        await page.click('.summary-fold-share summary');
        await page.click('#sudoku-share-community-btn');
        await page.waitForFunction((n) => parseInt(document.querySelector('.summary-fold-total').innerText.slice(1), 10) === n, before + 20, { timeout: 30000 }).then(() => true, () => false)
            .then((ok) => check(ok, `${name}: a share bonus still works and updates the points`));
        await page.screenshot({ path: `${out}/game-${name}-popup-open.png` });
        check(await page.$$eval('.sudoku-summary-line, .sudoku-share-option-desc', (e) => e.every((x) => parseFloat(getComputedStyle(x).fontSize) >= 16)), `${name}: the opened details are readable`);
        await page.click('.modal-close');
        await page.waitForSelector('.game-week-head b:not(:empty)');
        check(/^Today's Sudoku is done! Next piece: Quilt → See your picture This week 1 day (✓ )?M .*Play Classic Sudoku New Sudoku in (\d+h )?\d+m$/.test(await text(page, '.daily-done')) && await page.isHidden('#picture-strip'), `${name}: closing the popup shows the done screen`);
        await page.waitForSelector('#save-progress-nudge', { timeout: 5000 }).then(() => true, () => false).then((ok) => check(ok, `${name}: the "save your progress" card comes after closing it`));
        await page.click('.save-nudge-later').catch(() => {});

        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.daily-done .game-week', { timeout: 45000 });
        const first = await page.$eval('.daily-done', (e) => e.offsetHeight);
        await page.waitForSelector('.game-week-head b:not(:empty)', { timeout: 45000 });
        check(Math.abs(await page.$eval('.daily-done', (e) => e.offsetHeight) - first) <= 60, `${name}: the done screen barely moves while it loads`);
        bad = await readable(page, '.game-section');
        check(!bad, `${name}: done screen after a reload, readable ${bad}`);
        const week = await page.$$eval('.game-week li', (e) => e.map((li) => `${+li.classList.contains('played')}${+li.classList.contains('today')}`));
        check(week.length === 7 && week.filter((d) => d === '11').length === 1 && week.filter((d) => d === '00').length === 6, `${name}: the week marks today as played`);
        await page.screenshot({ path: `${out}/game-${name}-done.png`, fullPage: true });
        await page.setViewportSize({ width: 320, height: 640 });
        bad = await readable(page, '.game-section');
        check(!bad, `${name}: done screen on a 320 px phone ${bad}`);
        await page.setViewportSize({ width: 390, height: 844 });
        // Left open past midnight (the page's clock is moved on; it checks every 15 s).
        await page.evaluate(() => { const D = Date; const day = 864e5; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + day); } }; window.realDate = D; });
        const ready = await page.waitForSelector('.game-countdown button', { timeout: 20000 }).then((b) => b.innerText(), () => '');
        check(ready === 'Play the new Sudoku →', `${name}: past midnight it offers the new puzzle`);
        await page.evaluate(() => { window.Date = window.realDate; });
        await page.click('.picture-second');
        check(await page.isVisible('.sudoku-difficulty-picker') && /Good start! 3 pieces to go.*1 of 4/.test(await text(page, '#picture-strip')), `${name}: Play Classic opens, with progress in the strip`);
        await page.click('[data-mode="daily"]');
        await page.waitForSelector('.daily-done .picture-next');
        await page.click('.picture-next');
        await page.waitForURL(/\/quilt$/);
        check(true, `${name}: the main button opens the next game`);
    };
    const lastPiece = async () => {
        const page = await newPage({ width: 1280, height: 900 }, ['wordle', 'quilt', 'pounce', 'sudoku']);
        for (const g of ['wordle', 'quilt', 'pounce']) await score(page, g);
        await open(page);
        check(/3 of 4/.test(await text(page, '#picture-strip')) && await page.$$eval('.picture-strip-mini .picture-piece', (e) => e.length) === 3, `${name}: strip shows the 3 revealed pieces`);
        await page.screenshot({ path: `${out}/game-${name}-desktop.png` });
        await solve(page);
        check(await text(page, '.picture-step') === "You revealed the whole picture! Snowy village Your first Sudoku! See today's picture", `${name}: 4th piece: ${await text(page, '.picture-step')}`);
        await page.screenshot({ path: `${out}/game-${name}-complete.png` });
    };
    const notStarred = async () => {
        const page = await newPage({ width: 390, height: 844 }, ['tally', 'quilt', 'pounce', 'wordle']);
        await score(page, 'quilt');
        await score(page, 'sudoku-classic'); // so today's Daily is the 2nd Sudoku
        await open(page);
        check(/^Good start! 3 pieces to go.*1 of 4$/.test(await text(page, '#picture-strip')), `${name}: not starred: the strip only shows progress`);
        await solve(page);
        check(/^Solved! .*Enjoyed Sudoku\?.*instead of: Tally Pounce Wordle Not now.*Next piece: Tally →/.test(await text(page, '.picture-step')), `${name}: not starred: offered in the popup`);
        await page.screenshot({ path: `${out}/game-${name}-offer.png` });
        await page.click('.picture-step [data-out="tally"]');
        await page.waitForFunction(() => /^Saved\. You revealed a piece!/.test(document.querySelector('.picture-step').innerText.trim()), null, { timeout: 30000 });
        check(/No mistakes! Next piece: Pounce →/.test(await text(page, '.picture-step')), `${name}: starring it reveals its piece at once`);
    };
    // A crawler (no automatic guest) still gets a real page.
    const bot = async () => {
        const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
        await page.goto(`${site}/sudoku`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#game-mount :text("Play now")', { timeout: 45000 });
        check(await text(page, '#picture-strip') === "Today's picture See your picture" && /Rules/.test(await text(page, '#how-to-play')), `${name}: without a session: Play now, strip and How to play are there`);
    };
    await Promise.all([starred, lastPiece, notStarred, bot].map((f) => f().catch((e) => check(false, `${name} ${f.name}: ${e.message.split('\n').slice(0, 2).join(' ')}`))));
    check(!errors.length, `${name}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await browser.close();
}
await Promise.all([
    only !== 'webkit' && run('chrome', () => chromium.launch({ channel: 'chrome' })),
    only !== 'chrome' && run('webkit', () => webkit.launch()),
].filter(Boolean));
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
