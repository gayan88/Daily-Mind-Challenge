// Home page (revamp, docs/home-page-revamp.md) against the local emulators, in system Chrome and
// WebKit, phone (390 px) and desktop (1440 px): a new visitor, a guest part-way through the picture
// and a member who finished it, plus the readability rules (16 px text, 48 px targets, 4.5:1 contrast,
// no sideways scrolling). Needs playwright in tools/ (see tally-e2e-test.mjs). From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/home-page-test.mjs <screenshot-dir>"
//   Arguments: <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
import { chromium, webkit } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = process.argv[2] ?? '.';
const which = process.argv[3] || 'both';
const site = `http://127.0.0.1:${process.argv[4] || 5002}`;
const NOISE = /Could not reach Cloud Firestore backend|favicon|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource|due to access control checks|^(TypeError: )?Load failed$/i; // the last two: WebKit's words for a request cut off by a reload
// A placeholder picture that is never part of the site: served by the test in place of the real file.
const PICTURE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'test-pictures/snowy-village.webp'));
const FS_BASE = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
async function seed(path, fields) {
    const enc = (v) => (typeof v === 'boolean' ? { booleanValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { stringValue: v });
    const res = await fetch(`${FS_BASE}/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, enc(v)])) }) });
    if (!res.ok) throw new Error(`seed ${path}: ${await res.text()}`);
}
const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };

// Runs in the page: every break of the readability rules, as text. Shared header is not part of the
// home page; ad placeholders are replaced by real ads.
function readabilityProblems() {
    const problems = [];
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const areas = [...document.querySelectorAll('main, #site-footer')];
    const parse = (c) => { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return { r, g, b, a }; };
    const lum = ({ r, g, b }) => [r, g, b].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
    const backOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0.9) return c; } return { r: 255, g: 255, b: 255 }; };
    for (const area of areas) {
        const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const text = walker.currentNode.textContent.trim();
            const el = walker.currentNode.parentElement;
            if (!text || !shown(el) || el.closest('.ad-space')) continue;
            const style = getComputedStyle(el);
            const min = el.matches('.ad-label, .game-card-new') ? 13 : 16;
            if (parseFloat(style.fontSize) < min) problems.push(`"${text.slice(0, 30)}" is ${style.fontSize}`);
            const [a, b] = [lum(parse(style.color)), lum(backOf(el))].sort((x, y) => y - x);
            const ratio = (a + 0.05) / (b + 0.05);
            if (ratio < 4.5) problems.push(`"${text.slice(0, 30)}" contrast ${ratio.toFixed(2)}`);
        }
        area.querySelectorAll('a, button').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (shown(el) && !el.closest('.ad-space') && r.height < 47.5) problems.push(`"${el.textContent.trim().slice(0, 30)}" is ${Math.round(r.height)}px tall`);
        });
    }
    if (document.documentElement.scrollWidth > window.innerWidth) problems.push(`page is ${document.documentElement.scrollWidth}px wide`);
    return problems;
}

async function run(name, launch) {
    const browser = await launch();
    const errors = [];
    const newContext = async () => {
        const context = await browser.newContext({ viewport: SIZES.phone, deviceScaleFactor: 1 });
        await context.addInitScript(() => { try { localStorage.setItem('dmc_cookie_consent', 'rejected'); } catch { /* */ } });
        await context.route('**/assets/pictures/*', (route) => route.fulfill({ contentType: 'image/webp', body: PICTURE }));
        // Analytics events are recorded in the page instead of being sent to Google.
        await context.addInitScript(() => { window.dmcFakeAnalytics = true; });
        await context.route('**/firebase-analytics.js', (route) => route.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: `
            export const getAnalytics = () => ({}); export const initializeAnalytics = getAnalytics; export const isSupported = async () => true;
            export const logEvent = (a, name, params) => { (window.gaEvents ??= []).push({ name, params }); };
            export const setConsent = () => {}; export const setUserProperties = () => {}; export const setUserId = () => {}; export const setAnalyticsCollectionEnabled = () => {};` }));
        const page = await context.newPage();
        // Only the home page counts: leaving the setup page cuts off its database connections, which
        // WebKit reports as errors.
        const note = (message) => { if (new URL(page.url()).pathname === '/' && !NOISE.test(message)) errors.push(message); };
        page.on('pageerror', (e) => note(e.message));
        page.on('console', (m) => { if (m.type() === 'error') note(m.text()); });
        return page;
    };
    const look = async (page, who) => {
        for (const [size, viewport] of Object.entries(SIZES)) {
            await page.setViewportSize(viewport);
            await page.evaluate(async () => {
                document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
                await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
            });
            const problems = await page.evaluate(readabilityProblems);
            check(problems.length === 0, `${name} ${who} ${size}: readable, tappable, fits${problems.length ? `: ${problems.join(' | ')}` : ''}`);
            const broken = await page.evaluate(() => [...document.images].filter((i) => i.getBoundingClientRect().width > 0 && !i.naturalWidth).map((i) => i.src));
            check(broken.length === 0, `${name} ${who} ${size}: every image loads${broken.length ? `: ${broken}` : ''}`);
            await page.screenshot({ path: `${out}/home-${name}-${who}-${size}.png`, fullPage: true });
        }
    };
    const ready = async (page) => {
        await page.waitForSelector('#collection-card:not([hidden])', { timeout: 90000 }); // drawn last
    };
    // The card popup: what is on the card (its size, clear and blurred squares) and what gets shared.
    const shareCard = async (page, who, hidden) => {
        await page.setViewportSize(SIZES.phone);
        // Chrome on this Mac has a share sheet and WebKit's test browser has none: test both ways in both.
        await page.evaluate(() => {
            window.shared = [];
            navigator.canShare = () => true;
            navigator.share = async (data) => { window.shared.push({ text: data.text, type: data.files[0].type, size: data.files[0].size }); };
        });
        await page.click('#picture-share');
        await page.waitForSelector('#share-ready:not([hidden])', { timeout: 20000 });
        const card = await page.evaluate(async () => {
            const img = document.getElementById('share-preview');
            await img.decode();
            const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
            const ctx = c.getContext('2d');
            ctx.drawImage(img, 0, 0);
            // Detail = average step between neighbouring pixels, away from the "?" and the edges.
            const detail = [0, 1, 2, 3].map((i) => {
                const { data } = ctx.getImageData(140 + (i % 2) * 430, 230 + (i >> 1) * 420, 360, 90);
                let sum = 0;
                for (let p = 0; p < data.length - 4; p += 4) if ((p / 4) % 360 !== 359) sum += Math.abs(data[p] - data[p + 4]);
                return sum / (data.length / 4);
            });
            const blob = await (await fetch(img.src)).blob();
            return { w: c.width, h: c.height, detail, kb: Math.round(blob.size / 1024), jpg: await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); }) };
        });
        writeFileSync(`${out}/card-${name}-${who}.jpg`, Buffer.from(card.jpg, 'base64'));
        check(card.w === 1080 && card.h === 1350 && card.kb < 1000, `${name} ${who}: card is 1080x1350 (${card.kb} KB)`);
        check(card.detail.every((d, i) => (hidden.includes(i) ? d < 1 : d > 1)), `${name} ${who}: only hidden squares are blurred (detail ${card.detail.map((d) => d.toFixed(2))})`);
        const problems = await page.evaluate(readabilityProblems);
        const fits = await page.$eval('#share-modal .modal-dialog', (d) => d.scrollHeight <= d.clientHeight + 1);
        check(problems.length === 0 && fits, `${name} ${who}: share popup is readable and needs no scrolling${problems.length ? `: ${problems}` : ''}`);
        await page.screenshot({ path: `${out}/share-${name}-${who}.png` });
        await page.click('#share-send');
        await page.waitForFunction(() => window.shared.length === 1);
        const kind = hidden.length ? 'picture_teaser' : 'picture_full';
        const sent = await page.evaluate(() => window.shared[0]);
        check(sent.type === 'image/jpeg' && sent.size > 50000 && sent.text.includes(`/?utm_source=share&utm_campaign=${kind}`), `${name} ${who}: one tap shares the card with a tagged link`);
        await page.keyboard.press('Escape');
        check(!(await page.isVisible('#share-modal')), `${name} ${who}: Escape closes the share popup`);
        // Without a share sheet (computers, Facebook's own browser): links.
        await page.evaluate(() => { navigator.canShare = undefined; });
        await page.click('#picture-share');
        await page.waitForSelector('#share-whatsapp:not([hidden])', { timeout: 20000 });
        const links = await page.$$eval('#share-whatsapp, #share-facebook', (e) => e.map((a) => decodeURIComponent(a.href)));
        check(!(await page.isVisible('#share-send')) && links[0].startsWith('https://wa.me/?text=') && links[1].includes('facebook.com/sharer') && links.every((l) => l.includes('utm_source=share')), `${name} ${who}: without a share sheet, WhatsApp and Facebook links`);
        check((await page.evaluate(readabilityProblems)).length === 0, `${name} ${who}: those buttons are readable too`);
        await page.screenshot({ path: `${out}/share-${name}-${who}-links.png` });
        await page.keyboard.press('Escape');
        const events = await page.evaluate(() => window.gaEvents ?? []);
        check(events.some((e) => e.name === 'share' && e.params.method === 'sheet' && e.params.item_id === kind), `${name} ${who}: share event sent`);
    };
    const uidOf = (page) => page.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser.uid);
    const squares = (page) => page.$$eval('#picture-squares a', (els) => els.map((a) => a.getAttribute('href')).join());
    const next = (page) => page.$$eval('.picture-square-next', (e) => e.map((a) => a.getAttribute('href')).join());
    const album = (page) => page.$$eval('#album > *', (e) => e.map((a) => a.innerText.trim()).join());
    const star = (page, game) => page.click(`#tile-${game} .game-card-star`);
    const box = (page) => page.$eval('#star-box', (el) => (el.hidden ? '' : el.innerText.trim()));
    const text = (page, sel) => page.$eval(sel, (el) => el.innerText.trim());
    // Accounts are made on a light page, then the home page is opened once.
    const withAccount = async (page, member, games) => {
        await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });
        await page.evaluate(async ({ member, games }) => {
            const { auth } = await import('/js/api/firebase-init.js');
            const { loadSessionProfile, createRegisteredProfile } = await import('/js/auth/user-profile.js');
            const { recordGameScore } = await import('/js/utils/points.js');
            if (member) {
                const { signUpWithUsername } = await import('/js/auth/auth.js');
                const { user, authEmail } = await signUpWithUsername(member, 'Passw0rd1', '');
                await createRegisteredProfile(user.uid, { usernameLower: member, displayName: 'Margaret', email: null, authEmail });
            } else {
                const { startGuestSession } = await import('/js/utils/guest-start.js');
                await startGuestSession();
            }
            // The emulator can answer "client is offline" for a moment; app.js retries the same way.
            const load = () => loadSessionProfile(auth.currentUser);
            const again = () => new Promise((r) => { setTimeout(r, 1000); }).then(load);
            const profile = await load().catch(again).catch(again);
            for (const g of games) await recordGameScore(auth.currentUser.uid, profile, g, 10, '6:42');
        }, { member, games });
        await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
        await ready(page);
    };

    const visitor = async () => {
        const page = await newContext();
        await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#signup-card:not([hidden])', { timeout: 90000 });
        check(await text(page, 'h1') === "Reveal today's picture", `${name} visitor: greeting`);
        check(await page.$$eval('#picture-squares a', (els) => els.map((a) => a.getAttribute('href')).join()) === '/sudoku,/quilt,/pounce,/wordsearch', `${name} visitor: the popular 4 in the picture`);
        check(await text(page, '#picture-count') === '0 of 4' && await text(page, '#picture-cta') === 'Play Sudoku to reveal your first piece \u2192' && await page.$$eval('#picture-steps li', (e) => e.map((s) => s.textContent).join('')) === '1234' && await page.$eval('#picture-cta', (a) => a.getAttribute('href')) === '/sudoku', `${name} visitor: 0 of 4, first game next`);
        check(await page.$$eval('#game-grid .game-card a', (els) => els.length) === 8, `${name} visitor: all 8 games are linked`);
        check(/^In \d+ (day|hour|minute)/.test(await text(page, '#soon-countdown')) || await page.$eval('#soon-card', (e) => e.hidden), `${name} visitor: Splotch's countdown (${await text(page, '#soon-countdown')})`);
        check(await page.$('#soon-card .game-card-star') === null, `${name} visitor: no star on the game that isn't here yet`);
        check(await page.$eval('#home-rank', (el) => el.hidden) && await page.evaluate(() => !document.querySelector('.hlb-card, #leaderboard-preview')), `${name} visitor: no rank line, no leaderboard`);
        await page.waitForSelector('.picture-piece-hidden', { state: 'attached', timeout: 30000 });
        check(await page.$$eval('.picture-piece-hidden', (els) => els.length === 4 && els.every((e) => /blur/.test(getComputedStyle(e).filter))), `${name} visitor: 4 blurred hints`);
        check(await next(page) === '/sudoku', `${name} visitor: the next game's square is outlined`);
        check(!(await page.isVisible('#picture-share')), `${name} visitor: nothing to share yet`);
        check(await page.$$eval('#site-footer a', (e) => ['/leaderboard', 'https://www.facebook.com/groups/playdailymindchallenge', 'https://www.instagram.com/playdailymindchallenge'].every((h) => e.some((a) => a.getAttribute('href') === h))), `${name} visitor: Leaderboard, Facebook Group and Instagram are in the footer`);
        // "New here?": closed at first, every answer opens, readable when open.
        check(await page.$$eval('.help-card', (e) => e.length) === 6 && await page.$$eval('details.help-card[open]', (e) => e.length) === 0, `${name} visitor: six help cards, all closed`);
        for (const s of await page.$$('.help-card summary')) await s.click();
        check(await page.$$eval('details.help-card', (e) => e.every((d) => d.open && d.lastElementChild.getBoundingClientRect().height > 40)), `${name} visitor: every help card opens`);
        const helpProblems = await page.evaluate(readabilityProblems);
        check(helpProblems.length === 0, `${name} visitor: help answers are readable ${helpProblems.join('; ')}`);
        for (const s of await page.$$('.help-card summary')) await s.click();
        // Side by side: the cards keep one size, and only the tapped one shows its answer, in the box below.
        for (const width of [768, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            const state = () => page.evaluate(() => {
                const cards = [...document.querySelectorAll('.help-card')];
                const box = document.getElementById('help-answer');
                return [new Set(cards.map((c) => Math.round(c.getBoundingClientRect().height))).size, cards.filter((c) => c.open).length,
                    cards.flatMap((c, i) => (c.matches('.help-card-on') ? [i + 1] : [])).join('+'), box.hidden ? 'hidden' : box.querySelector('h3').textContent].join('|');
            });
            const seen = [await state()];
            for (const n of [2, 4, 4]) { await page.click(`.help-card:nth-child(${n}) summary`); seen.push(await state()); }
            check(seen.join(' / ') === '1|0||hidden / 1|0|2|How does the daily picture work? / 1|0|4|Do I need an account? / 1|0||hidden', `${name} visitor: help cards keep one size, one answer at a time, at ${width} px ${seen.join(' / ')}`);
            await page.click('.help-card:nth-child(5) summary');
            const boxProblems = await page.evaluate(readabilityProblems);
            check(boxProblems.length === 0 && await page.isVisible('#help-answer a[href="/guides"]'), `${name} visitor: the answer box is readable at ${width} px ${boxProblems.join('; ')}`);
            await page.click('.help-card:nth-child(5) summary');
        }
        await page.setViewportSize(SIZES.phone);
        await look(page, 'visitor');
        await star(page, 'waypoint');
        await page.click('.star-box-choice[data-out="quilt"]');
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.game-card-star', { timeout: 90000 });
        check(await squares(page) === '/sudoku,/waypoint,/pounce,/wordsearch', `${name} visitor: a star change is remembered after a reload`);
        await page.click('#signup-card-btn');
        check(await page.isVisible('#auth-modal #panel-signup'), `${name} visitor: Create free account opens Sign Up`);
    };
    const guest = async () => {
        const page = await newContext();
        await withAccount(page, null, ['sudoku', 'quilt', 'waypoint']);
        // Most played first: the 3 games just played (a tie, so in the usual order), then popular.
        check(await page.$$eval('#picture-squares a', (els) => els.map((a) => a.getAttribute('href')).join()) === '/sudoku,/quilt,/waypoint,/pounce', `${name} guest: played games first, then popular`);
        check(await text(page, '#picture-count') === '3 of 4' && await page.$$eval('#picture-steps li', (e) => e.map((s) => s.textContent).join('')) === '\u2713\u2713\u27134' && await text(page, '#picture-cta') === 'Play Pounce to reveal the next piece \u2192', `${name} guest: 3 of 4, Pounce next`);
        check(await next(page) === '/pounce', `${name} guest: the next game's square is outlined`);
        check(await text(page, 'h1') === 'Just 1 piece to go!' && /^Solve 1 more puzzle to /.test(await text(page, '#home-lead')), `${name} guest: greeting (${await text(page, 'h1')}) and progress line`);
        check(/Finished today/.test(await text(page, '#tile-quilt .game-card-tag')) && await text(page, '#tile-pounce .game-card-tag') === 'In your picture' && /About/.test(await text(page, '#tile-wordsearch .game-card-tag')), `${name} guest: card labels`);
        // Missions finished by these games may have just earned XP: hidden, or real XP, but never 0.
        check(!/(^|\s)0 \/ /.test(await text(page, '#home-rank')) && await text(page, '#signup-card h2') === 'Keep your collection safe', `${name} guest: never an empty rank bar; sign-up box`);
        check(await album(page) === 'Today,?,?,?' && await page.$$eval('.album-today .picture-piece-hidden', (e) => e.length) === 1, `${name} guest: collection starts with today's picture (3 of 4 clear) and 3 places to fill`);
        check(/Reveal all 4/.test(await text(page, '#collection-card')) && !/6:42|fastest/.test(await text(page, '#collection-card')), `${name} guest: empty collection explained, no game times in it`);
        check(await page.$$eval('#picture-squares .picture-piece:not(.picture-piece-hidden)', (e) => e.length) === 3, `${name} guest: 3 clear pieces`);
        check(/Your stars choose/.test(await text(page, '#picture-note')), `${name} guest: one-time star hint after the first piece`);
        await look(page, 'guest');
        // The two boxes are equally tall: nothing in the sign-up box may be far from the next thing.
        const gap = await page.evaluate(() => { const [a, b] = ['signup-card-text', 'signup-card-btn'].map((id) => document.getElementById(id).getBoundingClientRect()); return b.top - a.bottom; });
        check(gap < 30, `${name} guest: no empty gap in the sign-up box (${Math.round(gap)}px)`);
        const ad = await page.evaluateHandle(() => { const e = document.getElementById('home-ad-3'); e.hidden = true; return e; });
        await (await page.$('.home-bottom')).screenshot({ path: `${out}/col-${name}-guest.png` });
        await ad.evaluate((e) => { e.hidden = false; });
        await shareCard(page, 'guest', [3]);
        // Stars: locked, choose, cancel, replace, unstar, fill, and the reload.
        await star(page, 'sudoku');
        check(/already revealed today, so it stays/.test(await box(page)), `${name} guest: a revealed game can't be unstarred`);
        await page.setViewportSize(SIZES.phone);
        await star(page, 'wordsearch');
        check(/Put Word Search in your picture instead of:/.test(await box(page)) && await page.$$eval('.star-box-choice', (e) => e.map((b) => b.dataset.out).join()) === 'pounce' && /Sudoku, Quilt and Waypoint are/.test(await box(page)), `${name} guest: asks which to replace, only the hidden one offered`);
        const asked = await page.evaluate(readabilityProblems);
        check(asked.length === 0, `${name} guest: the question is readable and tappable${asked.length ? `: ${asked}` : ''}`);
        check(await page.$eval('#star-box', (el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), `${name} guest: the question is on screen next to the tapped card`);
        await page.screenshot({ path: `${out}/home-${name}-ask.png` });
        await page.click('.star-box-cancel');
        check(await box(page) === '' && await squares(page) === '/sudoku,/quilt,/waypoint,/pounce', `${name} guest: Cancel changes nothing`);
        await star(page, 'pounce');
        check(/^Saved\. Star another/.test(await box(page)) && await squares(page) === '/sudoku,/quilt,/waypoint,#all-games', `${name} guest: unstar leaves an empty square`);
        await star(page, 'wordsearch');
        check(/^Saved\. Word Search is now/.test(await box(page)) && await squares(page) === '/sudoku,/quilt,/waypoint,/wordsearch', `${name} guest: the next star fills it`);
        await page.waitForFunction(async () => {
            const { auth, db } = await import('/js/api/firebase-init.js');
            const { doc, getDoc } = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
            return (await getDoc(doc(db, 'guests', auth.currentUser.uid))).data().myGames.join() === 'sudoku,quilt,waypoint,wordsearch';
        }, null, { timeout: 30000, polling: 500 });
        check((await page.evaluate(() => window.gaEvents.filter((e) => e.name === 'star_changed').map((e) => `${e.params.game}:${e.params.action}`).join())) === 'pounce:remove,wordsearch:add', `${name} guest: star events sent`);
        await page.goto(`${site}/#all-games`, { waitUntil: 'domcontentloaded' });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await ready(page);
        check(await squares(page) === '/sudoku,/quilt,/waypoint,/wordsearch', `${name} guest: stars survive a reload`);
        check(!/Your stars choose/.test(await text(page, '#picture-note')), `${name} guest: the hint shows only once`);
        await page.waitForTimeout(300);
        check(await page.$eval('#all-games', (e) => Math.abs(e.getBoundingClientRect().top) < 200), `${name} guest: /#all-games opens at the games`);
        await page.click('#signup-card-btn');
        check(await page.isVisible('#auth-save-intro'), `${name} guest: Create free account opens "Save your progress"`);
    };
    // Has an account but has never played (as after "Play as Guest"): no empty bars.
    const newGuest = async () => {
        const page = await newContext();
        await withAccount(page, null, []);
        check(await text(page, '#home-lead') === 'A new picture is hidden here every day.' && !(await page.isVisible('#home-rank')) && await page.$$eval('.home-bar', (e) => e.length) === 0, `${name} new guest: short greeting line, no rank line, no bars`);
        check(await album(page) === 'Today,?,?,?' && await page.$$eval('.album-today .picture-piece-hidden', (e) => e.length) === 4, `${name} new guest: collection shows today's hidden picture and 3 places to fill`);
        check(!(await page.isVisible('#signup-card')), `${name} new guest: no sign-up box before the first puzzle`);
        await look(page, 'newguest');
        await page.evaluate(() => { document.getElementById('home-ad-3').hidden = true; });
        await (await page.$('.home-bottom')).screenshot({ path: `${out}/col-${name}-newguest.png` });
        // The headline follows the picture, on one line on a phone.
        await page.setViewportSize(SIZES.phone);
        const headlines = [await text(page, 'h1')];
        let lines = await page.$eval('h1', (e) => e.offsetHeight);
        for (const game of ['sudoku', 'quilt', 'pounce', 'wordsearch']) {
            await page.evaluate(async (g) => {
                const { auth } = await import('/js/api/firebase-init.js');
                const { loadSessionProfile } = await import('/js/auth/user-profile.js');
                const { recordGameScore } = await import('/js/utils/points.js');
                await recordGameScore(auth.currentUser.uid, await loadSessionProfile(auth.currentUser), g, 10, '6:42');
            }, game);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await ready(page);
            headlines.push(await text(page, 'h1'));
            lines = Math.max(lines, await page.$eval('h1', (e) => e.offsetHeight));
        }
        check(headlines.join('|') === "Reveal today's picture|Good start! 3 pieces to go|Halfway there!|Just 1 piece to go!|You did it!" && lines < 45, `${name} new guest: headline after each puzzle, one line (${headlines.join(' | ')}; ${lines}px)`);
    };
    const member = async () => {
        const page = await newContext();
        await withAccount(page, `m${name}${Date.now() % 1e7}`, ['sudoku', 'quilt', 'pounce', 'wordsearch', 'waypoint']);
        check(await text(page, '#picture-count') === '4 of 4' && await page.$$eval('#picture-steps li', (e) => e.map((s) => s.textContent).join('')) === '\u2713\u2713\u2713\u2713' && await page.$eval('.picture-card', (e) => e.matches('.picture-complete.picture-gold')), `${name} member: picture complete, gold frame`);
        check(/Novice/.test(await text(page, '#home-rank')) && /[1-9]\d* \/ 500 XP/.test(await text(page, '#home-rank')), `${name} member: rank line shows real XP`);
        check(await next(page) === '', `${name} member: no outline once complete`);
        check(await text(page, '#picture-title') === 'Snowy village at dusk', `${name} member: title shown once complete`);
        check(/^Good (morning|afternoon|evening), Margaret!$/.test(await text(page, 'h1')) && !(await page.isVisible('#signup-card')), `${name} member: greeting, no sign-up box`);
        const collected = await page.waitForFunction(async () => {
            const { auth } = await import('/js/api/firebase-init.js');
            const { getCollection } = await import('/js/progression/picture-data.js');
            const list = await getCollection(auth.currentUser.uid);
            return list.length ? list : null;
        }, null, { timeout: 60000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => []);
        check(collected.length === 1 && collected[0].goldFrame === true, `${name} member: the picture is collected with a gold frame`);
        check(await page.evaluate(() => window.gaEvents.filter((e) => e.name === 'picture_completed').length) === 1, `${name} member: picture completed event sent once`);
        check(await page.$$eval('#picture-share, #picture-cta', (e) => e.map((b) => b.id).join()) === 'picture-share,picture-cta' && /^Share/.test(await text(page, '#picture-share')), `${name} member: Share is the main button`);
        await shareCard(page, 'member', []);
        check(await album(page) === `${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })},?,?,?`, `${name} member: first collected picture, then 3 places to fill (${await album(page)})`);
        await page.setViewportSize(SIZES.desktop);
        await (await page.$('#collection-card')).screenshot({ path: `${out}/col-${name}-first.png` });
        // Give them a past, then look again: 7 pictures, one of them on a day with no picture of its own.
        const uid = await uidOf(page);
        await Promise.all([1, 2, 3, 4, 5, 6].map((n) => seed(`playerPictures/${uid}_${day(n)}`, { uid, date: day(n), games: ['sudoku', 'quilt', 'pounce', 'wordle'], goldFrame: n === 2 })));
        await page.reload({ waitUntil: 'domcontentloaded' });
        await ready(page);
        const month = [0, 1, 2, 3, 4, 5, 6].filter((n) => day(n).slice(0, 7) === day(0).slice(0, 7)).length;
        check(new RegExp(`7\\s*pictures collected · ${month} this month`).test(await text(page, '.collection-count')), `${name} member: counts (${(await text(page, '.collection-count')).replace(/\s+/g, ' ')})`);
        check(await page.$$eval('.album-picture', (e) => e.length) === 4, `${name} member: 4 newest shown`);
        await look(page, 'member');
        await page.click('.album-more');
        await page.waitForFunction(() => document.querySelectorAll('.album-picture').length === 7, null, { timeout: 30000 });
        check(await page.$$eval('.album-image', (e) => e.every((i) => i.style.backgroundImage)) && await page.$$eval('.album-picture-gold', (e) => e.length) === 2, `${name} member: See all shows 7, a picture for each, 2 gold`);
        await page.click('.album-picture');
        check(await page.isVisible('#picture-dialog-img') && await text(page, '#picture-dialog-title') === 'Snowy village at dusk', `${name} member: a picture opens large`);
        await page.keyboard.press('Escape');
        check(!(await page.isVisible('#picture-modal')), `${name} member: Escape closes it`);
    };
    await Promise.all([visitor, newGuest, guest, member].map((f) => f().catch((e) => check(false, `${name} ${f.name}: ${e.message.split('\n')[0]}`))));
    check(errors.length === 0, `${name}: no page errors${errors.length ? `: ${[...new Set(errors)].slice(0, 5).join(' | ')}` : ''}`);
    await browser.close();
}

// Before any picture exists: the page must still work with plain squares.
{
    const browser = await chromium.launch({ channel: 'chrome' });
    const page = await browser.newPage({ viewport: SIZES.phone });
    await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.game-card-star', { timeout: 60000 });
    await page.waitForTimeout(1500);
    check(await page.$$eval('.picture-piece', (e) => e.length) === 0 && await page.isVisible('.picture-square-play'), 'no picture at all: plain squares, games still playable');
    await browser.close();
}
await Promise.all([0, 1, 2, 3, 5, 6].map((n) => seed(`dailyPictures/${day(n)}`, { file: `test-${n}.webp`, title: 'Snowy village at dusk' })));

const jobs = [];
if (which !== 'webkit') jobs.push(run('chrome', () => chromium.launch({ channel: 'chrome' })));
if (which !== 'chrome') jobs.push(run('webkit', () => webkit.launch()));
await Promise.all(jobs);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
