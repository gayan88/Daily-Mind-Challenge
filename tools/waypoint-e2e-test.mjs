// End-to-end Daily Waypoint check (session WP-07) against the local Firebase emulators, in the system
// Google Chrome and/or WebKit: the signed-out page (noindex, How to Play example, FAQ), one-tap guest
// Play now, the Daily with one Route Tip then drawn by mouse to the end, the result panel, the
// gameScores doc, the already-played view and the three tabs.
// WP-08 adds the summary popup, shares, leaderboard, profile and home tile checks.
// Setup: tools/node_modules as for waypoint-browser-test.mjs (playwright), and Java for the Firestore
// emulator (Homebrew's openjdk works: PATH="/opt/homebrew/opt/openjdk/bin:$PATH"). From the repo root:
//   firebase emulators:start --only firestore,auth,hosting --project playdailymindchallenge
//   node tools/waypoint-emulator-seed.mjs
//   node tools/waypoint-e2e-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
// Each engine plays as a new guest (a new browser context), so both can run on one seed.
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const which = process.argv[3] ?? 'both';
const site = `http://127.0.0.1:${process.argv[4] || 5002}`;
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
let failures = 0;
let engineName = '';
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} [${engineName}] ${msg}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function fsGet(path) {
    const res = await fetch(`${fsBase}/${path}`, { headers: { Authorization: 'Bearer owner' } });
    return res.ok ? res.json() : null;
}
const val = (f) => {
    if (!f) return undefined;
    if (f.integerValue !== undefined) return Number(f.integerValue);
    if (f.doubleValue !== undefined) return f.doubleValue;
    if (f.booleanValue !== undefined) return f.booleanValue;
    if (f.stringValue !== undefined) return f.stringValue;
    if (f.arrayValue) return (f.arrayValue.values || []).map(val);
    if (f.mapValue) return Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, v]) => [k, val(v)]));
    return null;
};
const fieldsOf = (d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, val(v)]));

async function run(browserType, name, launchOptions) {
    engineName = name;
    const browser = await browserType.launch(launchOptions);
    const context = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors = [];
    // WebKit reports the Firestore emulator's long-poll channels (127.0.0.1 page -> localhost:8080)
    // being cut off by a reload/navigation as "access control checks" / "Load failed": not the game.
    const emulatorChannel = /google\.firestore\.v1\.Firestore\/(Write|Listen)\/channel|^TypeError: Load failed$/;
    page.on('pageerror', (e) => { if (!emulatorChannel.test(e.message)) errors.push(`pageerror: ${e.message}`); });
    page.on('console', (m) => {
        if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(m.text())) errors.push(m.text());
    });
    page.on('dialog', (d) => d.dismiss());

    // 1. Signed out: the crawlable page, hidden from search until launch.
    await page.goto(`${site}/waypoint`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
    check((await page.textContent('#game-mount')).includes('Play now'), 'signed out: one-tap Play now shown');
    await page.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
    check(await page.$eval('meta[name="robots"]', (el) => el.content) === 'noindex', 'page has noindex (hidden game)');
    check(await page.$$eval('#htp-waypoint-example .wp-pin', (els) => els.length) === 8, 'How to Play example shows 8 pins');
    check(await page.$$eval('#htp-waypoint-example .wp-cell.wp-on', (els) => els.length) === 25, 'How to Play example route covers all 25 cells');
    check(await page.$$eval('.faq-item', (els) => els.length) === 20, 'FAQ has 20 questions');
    check(await page.$$eval('.waypoint-mode-tab', (els) => els.map((e) => e.textContent.trim()).join('|')) === 'Daily Challenge|Classic|Expedition', 'three mode tabs');
    await page.screenshot({ path: `${out}/${name}-e1-signed-out.png`, fullPage: true });

    // 2. Play now: an instant guest, straight into the Daily.
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('#waypoint-round-mount .wp-cell', { timeout: 60000 }).catch(async () => {
        console.log('DAILY DID NOT LOAD. game-mount says:', await page.textContent('#game-mount'));
        console.log('errors so far:', errors.join(' | '));
        await page.screenshot({ path: `${out}/${name}-e-fail.png`, fullPage: true });
        process.exit(1);
    });
    const guestName = (await page.textContent('.user-name-text').catch(() => '')).trim();
    check(new URL(page.url()).pathname === '/waypoint', 'Play now stays on /waypoint');
    check((await page.textContent('.waypoint-title')).trim() === 'Daily Waypoint #1', 'daily: title "Daily Waypoint #1"');
    check(await page.$$eval('#waypoint-round-mount .wp-cell', (els) => els.length) === 49, 'daily: 7x7 board');

    const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    const pdoc = fieldsOf(await fsGet(`waypointDailyPuzzles/${today}`));
    const solution = pdoc.solution;

    // 3. One Route Tip, then draw the rest of the route with the mouse.
    await wait(800);
    await page.click('[data-wp-tip]');
    await wait(300);
    check(await page.textContent('[data-wp-tips]') === '1', 'daily: the Route Tip is counted');
    check(!(await page.$eval('.wp-tip', (el) => el.hidden)), 'daily: the tip sentence is shown');
    const drawn = await page.$$eval('#waypoint-round-mount .wp-cell.wp-on', (els) => els.length);
    check(drawn > 1 && drawn < 49, `daily: the tip drew the first stretch (${drawn} cells)`);
    await page.screenshot({ path: `${out}/${name}-e2-daily-tip.png`, fullPage: true });

    const center = async (idx) => {
        const box = await page.locator(`#waypoint-round-mount .wp-cell[data-idx="${idx}"]`).boundingBox();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    let p = await center(solution[drawn - 1]);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    for (const idx of solution.slice(drawn)) {
        p = await center(idx);
        await page.mouse.move(p.x, p.y, { steps: 3 });
    }
    await page.mouse.up();

    // 4. Saved: the result panel and the gameScores doc.
    await page.waitForSelector('[data-waypoint-result]', { timeout: 30000 }).catch(() => {});
    const panel = await page.textContent('[data-waypoint-result]').catch(() => '');
    check(/Route complete!/.test(panel), 'daily: result panel shown');
    await page.screenshot({ path: `${out}/${name}-e3-daily-result.png`, fullPage: true });

    const scores = await fsGet('gameScores?pageSize=300');
    const mine = (scores?.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fieldsOf(d) }))
        .filter((d) => d.gameType === 'waypoint' && d.displayName === guestName);
    check(mine.length === 1, `daily: one gameScores doc for ${guestName}`);
    const s = mine[0] || {};
    check(s.id === `${s.userId}_waypoint_${today}`, 'doc id = {uid}_waypoint_{date}');
    check(s.gameDate === today && s.scoreDate === today, 'gameDate and scoreDate are today');
    check(s.won === true && s.tips === 1 && s.trueNorth === false && s.isGuest === true, 'won, 1 tip, no True North, guest');
    const expected = 10 + s.timeBonusPoints - 3;
    check(s.score === expected && s.penaltyPoints === -3 && s.trueNorthPoints === 0, `score ${s.score} = 10 + ${s.timeBonusPoints} speed − 3 tip`);
    check(s.sharedToFacebook === false && s.sharedWithFriends === false, 'both share flags created false');
    check(panel.includes(`${s.score} points`), 'result panel shows the saved total');

    // 5. Already played: the finished route, then the other tabs.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#waypoint-played-board .wp-static', { timeout: 60000 }).catch(() => {});
    check((await page.textContent('#game-mount')).includes('You already solved today'), 'reload: already-played message');
    check(await page.$$eval('#waypoint-played-board .wp-cell.wp-on', (els) => els.length) === 49, 'reload: solved board drawn');
    await page.screenshot({ path: `${out}/${name}-e4-already-played.png`, fullPage: true });

    await page.click('.waypoint-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.waypoint-title:text("Classic Waypoint")');
    check(true, 'Classic tab: placeholder');
    await page.click('.waypoint-mode-tab[data-mode="tournament"]');
    await page.waitForSelector('.waypoint-title:text("Expedition")');
    check(await page.$eval('.waypoint-mode-tab[data-mode="tournament"]', (el) => el.getAttribute('aria-selected')) === 'true', 'Expedition tab selected');
    await page.goto(`${site}/waypoint?tab=classic`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.waypoint-title:text("Classic Waypoint")', { timeout: 60000 }).catch(() => {});
    check(await page.$eval('.waypoint-mode-tab.active', (el) => el.dataset.mode).catch(() => '') === 'classic', '?tab=classic opens Classic');

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
