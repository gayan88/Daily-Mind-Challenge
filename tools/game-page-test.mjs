// The new game page look (docs/home-page-revamp.md, "Game pages") in system Chrome or WebKit against the
// local emulators. Sudoku is really solved on the page here. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/game-page-test.mjs <screenshot-dir> [chrome|webkit]"
import { readFileSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { useFirebaseFiles } from './firebase-files.mjs';

const PICTURES = JSON.parse(readFileSync(new URL('./daily-pictures.json', import.meta.url)));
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
await put(`dailyPictures/${today}`, { file: PICTURES[0].file, title: 'Snowy village' });

async function run(name, launch) {
    const browser = await launch();
    const errors = [];
    const newPage = async (viewport, slots) => {
        const context = await browser.newContext({ viewport });
        await useFirebaseFiles(context);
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
    const guestDoc = async (page) => {
        const uid = await page.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser.uid);
        const docOf = async (col) => {
            const res = await fetch(`http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents/${col}/${uid}`, { headers: { Authorization: 'Bearer owner' } });
            return res.ok ? Object.fromEntries(Object.entries((await res.json()).fields).map(([k, v]) => [k, Object.values(v)[0]])) : null;
        };
        return await docOf('registeredUsers') ?? { ...await docOf('guests'), isGuest: true };
    };
    const open = async (page) => {
        await page.goto(`${site}/sudoku`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#game-mount .sudoku-grid', { timeout: 45000 });
        await page.waitForSelector('#badge-bar i', { state: 'attached', timeout: 45000 }); // the player's own bar, not the static one
    };
    const solve = async (page) => {
        await page.click('#game-mount .sudoku-cell >> nth=78');
        await page.waitForTimeout(2200); // so there is a time to record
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
        const page = await newPage({ width: 390, height: 844 }, ['sudoku', 'quilt', 'pounce', 'wordsearch']);
        await page.evaluate(() => localStorage.setItem('dmc_new_auto_guest', '1')); // as if the page had created the guest
        await open(page);
        check(await text(page, '#badge-bar') === 'Your first badge 25 to Expert' && await page.$('#badge-bar .badge-now.badge-locked'), `${name}: new player: the first badge, faded, and how far it is`);
        check(/^This week M T W T F S S Solve your first Sudoku to start your week$/.test(await text(page, '#journey-card')), `${name}: new player: an empty week and an invitation, no zeros`);
        check(await text(page, 'h1') === 'Sudoku #1', `${name}: title and puzzle number`);
        check(await text(page, '#guest-login-line') === 'Already have an account? Log in' && await page.evaluate(() => document.getElementById('guest-login-line').getBoundingClientRect().top >= document.getElementById('game-mount').getBoundingClientRect().bottom), `${name}: the "Log in" line is under the puzzle`);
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
        check(await text(page, 'h1') === 'Sudoku Classic' && await page.isVisible('#badge-bar'), `${name}: Classic opens`);
        await page.click('[data-mode="tournament"]');
        await page.waitForSelector('#game-mount .empty-state, #game-mount .sudoku-tournament-list');
        check(await text(page, 'h1') === 'Sudoku', `${name}: Tournament opens`);
        await page.click('[data-mode="daily"]');
        await page.waitForSelector('#game-mount .sudoku-grid');
        await solve(page);
        check(/^You revealed a piece! Your first Sudoku! Next piece: Quilt → See your picture$/.test(await text(page, '.picture-step')), `${name}: popup: ${await text(page, '.picture-step')}`);
        check(await page.$$eval('.picture-step .picture-piece-new', (e, file) => e.length === 1 && e[0].style.backgroundImage.includes(file), PICTURES[0].file), `${name}: popup shows the new piece of the picture`);
        check(/^Daily Sudoku #1 \+\d+ points$/.test(await text(page, '.summary-fold-points summary')) && !await page.isVisible('.sudoku-summary-breakdown') && !await page.isVisible('.sudoku-share-options'), `${name}: points and sharing are folded`);
        const guest = await guestDoc(page);
        check(guest.xp === '10' && guest.currentStreak === '1', `${name}: a guest's Daily gives XP and starts their streak (xp ${guest.xp}, streak ${guest.currentStreak})`);
        check(!await page.$('#save-popup'), `${name}: the save popup doesn't cover the finish popup`);
        check(!await page.$('#guest-login-line'), `${name}: the "Log in" line is gone after the Daily`);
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
        await page.waitForSelector('.daily-done .picture-next');
        check(await text(page, '#badge-bar') === 'Your first badge 24 to Expert' && /My Sudoku 1 puzzle solved 1 without mistakes \d:\d\d fastest Daily$/.test(await text(page, '#journey-card')), `${name}: bar and card count the puzzle just solved: ${await text(page, '#journey-card')}`);
        check(/^Today's Sudoku is done! Next piece: Quilt → See your picture Play Classic Sudoku New Sudoku in (\d+h )?\d+m$/.test(await text(page, '.daily-done')), `${name}: closing the popup shows the done screen`);
        await page.waitForSelector('#save-popup', { timeout: 5000 }).then(() => true, () => false).then((ok) => check(ok, `${name}: the save popup comes after closing it`));
        bad = await readable(page, '#save-popup');
        check(!bad, `${name}: save popup is readable ${bad}`);
        check(await page.$eval('.save-popup', (e) => e.scrollHeight <= e.clientHeight), `${name}: the whole save popup fits a 390x844 phone`);
        await page.screenshot({ path: `${out}/game-${name}-save.png` });
        await page.setViewportSize({ width: 320, height: 568 });
        bad = await readable(page, '#save-popup');
        await page.click('.save-popup-login a', { trial: true });
        check(!bad, `${name}: save popup on a 320 px phone ${bad}`);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.click('.save-popup-later');
        check(!await page.$('#save-popup') && await page.evaluate(() => localStorage.getItem('dmc_save_popup_closed')) === '1', `${name}: Not now closes it`);

        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.game-week-head b:not(:empty)', { timeout: 45000 });
        await page.waitForFunction(() => /Next piece/.test(document.querySelector('.daily-done')?.innerText ?? ''), null, { timeout: 45000 });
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
        check(await page.isVisible('.sudoku-difficulty-picker'), `${name}: Play Classic opens`);
        await page.click('[data-mode="daily"]');
        await page.waitForSelector('.daily-done .picture-next');
        await page.click('.picture-next');
        await page.waitForURL(/\/quilt$/);
        check(true, `${name}: the main button opens the next game`);
    };
    const lastPiece = async () => {
        const page = await newPage({ width: 1280, height: 900 }, ['wordsearch', 'quilt', 'pounce', 'sudoku']);
        for (const g of ['wordsearch', 'quilt', 'pounce']) await score(page, g);
        await open(page);
        const beside = await page.evaluate(() => { const c = document.getElementById('journey-card').getBoundingClientRect(); const g = document.querySelector('#game-mount .sudoku-grid').getBoundingClientRect(); return c.left > g.right && c.top < g.bottom && c.right <= innerWidth; });
        check(beside, `${name}: on a computer the card is beside the puzzle`);
        for (const width of [1120, 1119, 768]) {
            await page.setViewportSize({ width, height: 900 });
            const bad = await readable(page, '.game-section');
            check(!bad, `${name}: fits a ${width} px window ${bad}`);
        }
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.screenshot({ path: `${out}/game-${name}-desktop.png` });
        await solve(page);
        check(await text(page, '.picture-step') === "You revealed the whole picture! Snowy village Your first Sudoku! See today's picture", `${name}: 4th piece: ${await text(page, '.picture-step')}`);
        await page.screenshot({ path: `${out}/game-${name}-complete.png` });
    };
    const notStarred = async () => {
        const page = await newPage({ width: 390, height: 844 }, ['waypoint', 'quilt', 'pounce', 'wordle']);
        await score(page, 'quilt');
        await score(page, 'sudoku-classic'); // so today's Daily is the 2nd Sudoku
        await open(page);
        check(await text(page, '#badge-bar') === 'Your first badge 24 to Expert', `${name}: a Classic puzzle counts for the badge`);
        await solve(page);
        check(/^Solved! .*Enjoyed Sudoku\?.*instead of: Waypoint Pounce Splotch Not now.*Next piece: Waypoint →/.test(await text(page, '.picture-step')), `${name}: not starred: offered in the popup`);
        await page.screenshot({ path: `${out}/game-${name}-offer.png` });
        await page.click('.picture-step [data-out="waypoint"]');
        await page.waitForFunction(() => /^Saved\. You revealed a piece!/.test(document.querySelector('.picture-step').innerText.trim()), null, { timeout: 30000 });
        check(/No mistakes! Next piece: Pounce →/.test(await text(page, '.picture-step')), `${name}: starring it reveals its piece at once`);
    };
    // A regular player with 24 puzzles: today's Daily, their fastest, earns the first badge.
    const regular = async () => {
        const page = await newPage({ width: 390, height: 844 }, ['sudoku', 'quilt', 'pounce', 'wordsearch']);
        const uid = await page.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser.uid);
        const add = (id, data) => put(`gameScores/${uid}_${id}`, { userId: uid, displayName: 'x', score: 60, errors: 1, timeTaken: '9:30', scoreDate: '2026-01-05', ...data });
        await Promise.all([
            ...Array.from({ length: 22 }, (_, i) => add(`sudoku-classic_t${i}`, { gameType: 'sudoku-classic', gameDate: `t${i}`, timeTaken: '0:01' })),
            add('sudoku_2026-01-05', { gameType: 'sudoku', gameDate: '2026-01-05' }),
            add('sudoku_2026-01-06', { gameType: 'sudoku', gameDate: '2026-01-06', timeTaken: '10:05', errors: 0 }),
        ]);
        await open(page);
        check(await text(page, '#badge-bar') === 'Your first badge 1 to Expert' && /24 puzzles solved 1 without mistakes 9:30 fastest Daily$/.test(await text(page, '#journey-card')), `${name}: past puzzles count: ${await text(page, '#journey-card')}`);
        await solve(page);
        check(/You're now a Sudoku Expert!/.test(await text(page, '.picture-step')), `${name}: the 25th puzzle: "You're now a Sudoku Expert!"`);
        check(await text(page, '#badge-bar') === 'Sudoku Expert 75 to Master' && !await page.$('.badge-now.badge-locked') && await page.isVisible('.badge-next.badge-locked'), `${name}: the badge is in colour, Master is next`);
        await page.click('.modal-close');
        await page.waitForSelector('.daily-done .picture-next');
        await page.click('.save-popup-later');
        for (const width of [320, 360, 390]) {
            await page.setViewportSize({ width, height: 844 });
            const bad = await readable(page, '.game-section');
            check(!bad, `${name}: badge bar and card on a ${width} px phone ${bad}`);
        }
        await page.screenshot({ path: `${out}/game-${name}-expert.png`, fullPage: false });
        await page.goto(`${site}/profile`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#profile-special:not([hidden])', { timeout: 45000 });
        const res = await fetch(`http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents/playerAchievements/${uid}_sudoku-expert`, { headers: { Authorization: 'Bearer owner' } });
        check(res.ok, `${name}: the profile page gives the same badge`);
    };
    // The save popup: went on without closing the finish popup -> the home page; its limits; signing up in it.
    const savePopup = async () => {
        const page = await newPage({ width: 390, height: 844 }, ['sudoku', 'quilt', 'pounce', 'wordsearch']);
        const home = async (query = '') => {
            await page.goto(`${site}/${query}`, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('#user-menu-loggedin:not([hidden])', { timeout: 45000 });
        };
        const appears = (ms) => page.waitForSelector('#save-popup', { timeout: ms }).then(() => true, () => false);
        await home();
        check(!await appears(2500), `${name}: no save popup before a Daily`);
        await open(page);
        await solve(page);
        await home('?save=1');
        check(!await appears(2500), `${name}: not on top of the sign-up box`);
        await home();
        check(await appears(10000), `${name}: went straight on: the save popup waits on the home page`);
        await page.screenshot({ path: `${out}/game-${name}-save-home.png` });
        await page.keyboard.press('Escape');
        check(!await page.$('#save-popup'), `${name}: Escape closes it`);
        await home();
        check(!await appears(2500), `${name}: not again on the next visit`);
        const due = (days, closed) => page.evaluate(([days, closed]) => {
            localStorage.setItem('dmc_save_popup_due', '1');
            localStorage.setItem('dmc_save_popup_shown', String(Date.now() - days * 864e5));
            localStorage.setItem('dmc_save_popup_closed', String(closed));
        }, [days, closed]);
        await due(2.9, 1); await home();
        check(!await appears(2500), `${name}: not within 3 days`);
        await due(30, 3); await home();
        check(!await appears(2500), `${name}: never again after closing it 3 times`);
        await due(3.1, 2); await home();
        check(await appears(10000), `${name}: again after 3 days`);

        const before = await guestDoc(page);
        const username = `saver${name}${Date.now() % 1e6}`;
        const send = async (error) => {
            await page.click('.save-popup [type="submit"]');
            await page.waitForFunction(() => document.querySelector('.save-popup-error').textContent, null, { timeout: 60000 });
            const said = await text(page, '.save-popup-error');
            check(error.test(said), `${name}: refused: ${said}`);
        };
        check((await page.inputValue('#save-username')).length > 5, `${name}: a username is suggested`);
        await page.fill('#save-username', username);
        await page.fill('#save-displayname', 'Clever Fox 999');
        await page.fill('#save-password', 'short');
        await send(/^Password needs/);
        await page.fill('#save-password', 'Passw0rd1');
        await send(/guest name/);
        await page.fill('#save-displayname', 'Puzzle Pro');
        await page.click('.save-popup [type="submit"]');
        await page.waitForSelector('.save-popup-done', { timeout: 60000 });
        check(/^Saved! Welcome, Puzzle Pro\./.test(await text(page, '.save-popup')), `${name}: ${await text(page, '.save-popup')}`);
        await page.screenshot({ path: `${out}/game-${name}-saved.png` });
        await Promise.all([page.waitForEvent('load'), page.click('.save-popup-done')]);
        await page.waitForFunction(() => /Puzzle Pro/.test(document.getElementById('home-greeting')?.textContent), null, { timeout: 45000 });
        const after = await guestDoc(page);
        check(!after.isGuest && after.xp >= before.xp && after.currentStreak === '1' && after.username === username, `${name}: now a member with the same XP and streak (${after.xp}, ${after.currentStreak})`);
        await page.evaluate(() => { localStorage.setItem('dmc_save_popup_due', '1'); localStorage.removeItem('dmc_save_popup_shown'); localStorage.removeItem('dmc_save_popup_closed'); });
        await home();
        check(!await appears(2500), `${name}: a member never sees the popup`);
    };
    // A crawler (no automatic guest) still gets a real page.
    const bot = async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await useFirebaseFiles(context);
        const page = await context.newPage();
        await page.goto(`${site}/sudoku`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#game-mount :text("Play now")', { timeout: 45000 });
        check(await text(page, '#badge-bar') === 'Your Sudoku badge' && await page.isHidden('#journey-card') && /Rules/.test(await text(page, '#how-to-play')), `${name}: without a session: Play now, badge and How to play are there`);
    };
    // What search engines read: the page as served, before any script runs.
    const search = async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
        await useFirebaseFiles(context);
        const page = await context.newPage();
        await page.goto(`${site}/sudoku`, { waitUntil: 'load' });
        const { LAUNCHED_GAMES, gamePath } = await import('../src/js/progression/game-registry.js');
        const links = await page.$$eval('.more-game', (e) => e.map((a) => a.getAttribute('href').slice(1)));
        check(links.sort().join() === Object.keys(LAUNCHED_GAMES).filter((id) => id !== 'sudoku').map((id) => gamePath(id).slice(1)).sort().join(), `${name}: More daily puzzles links to every other launched game`);
        const levels = await page.$$eval('.content h1, .content h2, .content h3', (e) => e.map((h) => +h.tagName[1]));
        check(levels.filter((l) => l === 1).length === 1 && levels.every((l, i) => i === 0 ? l === 1 : l <= levels[i - 1] + 1) && await page.$$eval('.faq-question h3', (e) => e.length) === 20, `${name}: one main heading, the rest in order (${levels.length})`);
        const data = JSON.parse(await page.textContent('script[type="application/ld+json"]'))['@graph'];
        const url = await page.getAttribute('link[rel=canonical]', 'href');
        check(data[0].url === url && data[1].itemListElement[1].item === url && data[0].description === await page.getAttribute('meta[name=description]', 'content'), `${name}: game information matches the page`);
        for (const width of [320, 390, 1280]) {
            await page.setViewportSize({ width, height: 844 });
            const wrong = await readable(page, '.more-games');
            check(!wrong, `${name}: More daily puzzles on a ${width} px screen ${wrong}`);
            await page.locator('.more-games').screenshot({ path: `${out}/game-${name}-more-${width}.png` });
        }
        await page.locator('.faq-card').screenshot({ path: `${out}/game-${name}-faq.png` });
    };
    await Promise.all([search, starred, lastPiece, notStarred, regular, savePopup, bot].map((f) => f().catch((e) => check(false, `${name} ${f.name}: ${e.message.split('\n').slice(0, 2).join(' ')}`))));
    check(!errors.length, `${name}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await browser.close();
}
await Promise.all([
    only !== 'webkit' && run('chrome', () => chromium.launch({ channel: 'chrome' })),
    only !== 'chrome' && run('webkit', () => webkit.launch()),
].filter(Boolean));
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
