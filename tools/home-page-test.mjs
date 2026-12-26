// Home page (revamp, docs/home-page-revamp.md) against the local emulators, in system Chrome and
// WebKit, phone (390 px) and desktop (1440 px): a new visitor, a guest part-way through the picture
// and a member who finished it, plus the readability rules (16 px text, 48 px targets, 4.5:1 contrast,
// no sideways scrolling). Needs playwright in tools/ (see tally-e2e-test.mjs). From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/home-page-test.mjs <screenshot-dir>"
//   Arguments: <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const which = process.argv[3] || 'both';
const site = `http://127.0.0.1:${process.argv[4] || 5002}`;
const NOISE = /Could not reach Cloud Firestore backend|favicon|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource|due to access control checks/i;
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
            const profile = await loadSessionProfile(auth.currentUser);
            for (const g of games) await recordGameScore(auth.currentUser.uid, profile, g, 10, '6:42');
        }, { member, games });
        await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => /^Good /.test(document.getElementById('home-greeting').textContent), null, { timeout: 90000 });
    };

    const visitor = async () => {
        const page = await newContext();
        await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#signup-card:not([hidden])', { timeout: 90000 });
        check(await text(page, 'h1') === "Reveal today's picture", `${name} visitor: greeting`);
        check(await page.$$eval('#picture-squares a', (els) => els.map((a) => a.getAttribute('href')).join()) === '/sudoku,/quilt,/pounce,/wordle', `${name} visitor: the popular 4 in the picture`);
        check(await text(page, '#picture-count') === '0 of 4 pieces' && await page.$eval('#picture-cta', (a) => a.getAttribute('href')) === '/sudoku', `${name} visitor: 0 of 4, first game next`);
        check(await page.$$eval('#game-grid .game-card a', (els) => els.length) === 9, `${name} visitor: all 9 games are linked`);
        check(await page.$eval('#home-rank', (el) => el.hidden) && await page.evaluate(() => !document.querySelector('.hlb-card, #leaderboard-preview')), `${name} visitor: no rank line, no leaderboard`);
        await look(page, 'visitor');
        await page.click('#signup-card-btn');
        check(await page.isVisible('#auth-modal #panel-signup'), `${name} visitor: Create free account opens Sign Up`);
    };
    const guest = async () => {
        const page = await newContext();
        await withAccount(page, null, ['sudoku', 'quilt', 'tally']);
        // Most played first: the 3 games just played (a tie, so in the usual order), then popular.
        check(await page.$$eval('#picture-squares a', (els) => els.map((a) => a.getAttribute('href')).join()) === '/sudoku,/quilt,/tally,/pounce', `${name} guest: played games first, then popular`);
        check(await text(page, '#picture-count') === '3 of 4 pieces' && /Pounce/.test(await text(page, '#picture-cta')), `${name} guest: 3 of 4, Pounce next`);
        check(!/\d/.test(await text(page, 'h1')) && /3 pieces revealed\. 1 more puzzle /.test(await text(page, '#home-lead')), `${name} guest: greeting (${await text(page, 'h1')}) and progress line`);
        check(/Finished today/.test(await text(page, '#tile-quilt .game-card-tag')) && await text(page, '#tile-pounce .game-card-tag') === 'In your picture' && /About/.test(await text(page, '#tile-wordle .game-card-tag')), `${name} guest: card labels`);
        check(/Novice/.test(await text(page, '#home-rank')) && await text(page, '#signup-card h2') === 'Keep your collection safe', `${name} guest: rank line and sign-up box`);
        await look(page, 'guest');
        await page.click('#signup-card-btn');
        check(await page.isVisible('#auth-save-intro'), `${name} guest: Create free account opens "Save your progress"`);
    };
    const member = async () => {
        const page = await newContext();
        await withAccount(page, `m${name}${Date.now() % 1e7}`, ['sudoku', 'quilt', 'pounce', 'wordle', 'bygone']);
        check(await text(page, '#picture-count') === '4 of 4 pieces' && /complete/i.test(await text(page, '#picture-cta')), `${name} member: picture complete`);
        check(/^Good (morning|afternoon|evening), Margaret$/.test(await text(page, 'h1')) && !(await page.isVisible('#signup-card')), `${name} member: greeting, no sign-up box`);
        const collected = await page.waitForFunction(async () => {
            const { auth } = await import('/js/api/firebase-init.js');
            const { getCollection } = await import('/js/progression/picture-data.js');
            const list = await getCollection(auth.currentUser.uid);
            return list.length ? list : null;
        }, null, { timeout: 60000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => []);
        check(collected.length === 1 && collected[0].goldFrame === true, `${name} member: the picture is collected with a gold frame`);
        await look(page, 'member');
    };
    await Promise.all([visitor, guest, member].map((f) => f().catch((e) => check(false, `${name} ${f.name}: ${e.message.split('\n')[0]}`))));
    check(errors.length === 0, `${name}: no page errors${errors.length ? `: ${[...new Set(errors)].slice(0, 5).join(' | ')}` : ''}`);
    await browser.close();
}

const jobs = [];
if (which !== 'webkit') jobs.push(run('chrome', () => chromium.launch({ channel: 'chrome' })));
if (which !== 'chrome') jobs.push(run('webkit', () => webkit.launch()));
await Promise.all(jobs);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
