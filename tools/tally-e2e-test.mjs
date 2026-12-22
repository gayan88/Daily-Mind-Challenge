// End-to-end Daily Tally check (session TA-07) against the local Firebase emulators, in the system
// Google Chrome and/or WebKit: the signed-out page (noindex, How to Play example, FAQ), one-tap guest
// Play now, the Daily with one Nudge then solved by mouse, the result panel, the gameScores doc, the
// already-played view and the three tabs.
// TA-08 adds the summary popup, shares, leaderboard, profile and home tile checks.
// Setup: tools/node_modules as for tally-browser-test.mjs (playwright), and Java for the Firestore
// emulator (Homebrew's openjdk works: PATH="/opt/homebrew/opt/openjdk/bin:$PATH"). From the repo root:
//   firebase emulators:start --only firestore,auth,hosting --project playdailymindchallenge
//   node tools/tally-emulator-seed.mjs
//   node tools/tally-e2e-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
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
    await page.goto(`${site}/tally`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
    check((await page.textContent('#game-mount')).includes('Play now'), 'signed out: one-tap Play now shown');
    await page.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
    check(await page.$eval('meta[name="robots"]', (el) => el.content) === 'noindex', 'page has noindex (hidden game)');
    check(await page.$$eval('#htp-tally-example .ta-static', (els) => els.length) === 2, 'How to Play example: before and after boards');
    check((await page.textContent('#htp-tally-example .ta-tile.ta-hit').catch(() => '')).trim() === '81', 'How to Play example: 81 made');
    check(await page.$$eval('.faq-item', (els) => els.length) === 21, 'FAQ has 21 questions');
    check(await page.$$eval('.tally-mode-tab', (els) => els.map((e) => e.textContent.trim()).join('|')) === 'Daily Challenge|Classic|Number Run', 'three mode tabs');
    await page.screenshot({ path: `${out}/tally-${name}-e1-signed-out.png`, fullPage: true });

    // 2. Play now: an instant guest, straight into the Daily.
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('#tally-round-mount .ta-tile', { timeout: 60000 }).catch(async () => {
        console.log('DAILY DID NOT LOAD. game-mount says:', await page.textContent('#game-mount'));
        console.log('errors so far:', errors.join(' | '));
        await page.screenshot({ path: `${out}/tally-${name}-e-fail.png`, fullPage: true });
        process.exit(1);
    });
    const guestName = (await page.textContent('.user-name-text').catch(() => '')).trim();
    check(new URL(page.url()).pathname === '/tally', 'Play now stays on /tally');
    check((await page.textContent('.tally-title')).trim() === 'Daily Tally #1', 'daily: title "Daily Tally #1"');
    check(await page.$$eval('#tally-round-mount .ta-tile', (els) => els.length) === 9, 'daily: 3×3 board');

    const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    const pdoc = fieldsOf(await fsGet(`tallyDailyPuzzles/${today}`));
    check((await page.textContent('[data-ta-target]')).trim() === String(pdoc.target), `daily: target ${pdoc.target} shown`);
    const solution = pdoc.solution;

    // 3. One Nudge (it marks the stored solution's first join), then the rest by mouse.
    await wait(800);
    await page.click('[data-ta-nudge]');
    await wait(300);
    check((await page.textContent('[data-ta-nudges]')).trim() === '1', 'daily: the Nudge is counted');
    check(!(await page.$eval('.ta-nudge', (el) => el.hidden)), 'daily: the Nudge sentence is shown');
    check(await page.getAttribute('.ta-hint-from', 'data-idx') === String(solution[0].from), 'daily: the Nudge marks the first tile');
    await page.screenshot({ path: `${out}/tally-${name}-e2-daily-nudge.png`, fullPage: true });
    for (const j of solution) {
        await page.click(`#tally-round-mount .ta-tile[data-idx="${j.from}"]`);
        await page.click(`#tally-round-mount .ta-op[data-op="${j.op}"]`);
        await page.click(`#tally-round-mount .ta-tile[data-idx="${j.to}"]`);
    }

    // 4. Saved: the result panel and the gameScores doc.
    await page.waitForSelector('[data-tally-result]', { timeout: 30000 }).catch(() => {});
    const panel = await page.textContent('[data-tally-result]').catch(() => '');
    check(/Target made!/.test(panel), 'daily: result panel shown');
    await page.screenshot({ path: `${out}/tally-${name}-e3-daily-result.png`, fullPage: true });

    const scores = await fsGet('gameScores?pageSize=300');
    const mine = (scores?.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fieldsOf(d) }))
        .filter((d) => d.gameType === 'tally' && d.displayName === guestName);
    check(mine.length === 1, `daily: one gameScores doc for ${guestName}`);
    const s = mine[0] || {};
    check(s.id === `${s.userId}_tally_${today}`, 'doc id = {uid}_tally_{date}');
    check(s.gameDate === today && s.scoreDate === today, 'gameDate and scoreDate are today');
    check(s.won === true && s.nudges === 1 && s.bullseye === false && s.isGuest === true && s.joins === solution.length, `won, 1 Nudge, ${solution.length} joins, no Bullseye, guest`);
    const expected = 10 + s.timeBonusPoints - 3;
    check(s.score === expected && s.penaltyPoints === -3 && s.bullseyePoints === 0, `score ${s.score} = 10 + ${s.timeBonusPoints} speed − 3 Nudge`);
    check(s.sharedToFacebook === false && s.sharedWithFriends === false, 'both share flags created false');
    check(panel.includes(`${s.score} points`), 'result panel shows the saved total');

    // 5. Already played: the solved board, then the other tabs.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tally-played-board .ta-static', { timeout: 60000 }).catch(() => {});
    check((await page.textContent('#game-mount')).includes('You already solved today'), 'reload: already-played message');
    check((await page.textContent('#tally-played-board .ta-tile.ta-hit').catch(() => '')).trim() === String(pdoc.target), 'reload: solved board with the target made');
    await page.screenshot({ path: `${out}/tally-${name}-e4-already-played.png`, fullPage: true });

    await page.click('.tally-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.tally-title:text("Classic Tally")');
    check(true, 'Classic tab: placeholder');
    await page.click('.tally-mode-tab[data-mode="tournament"]');
    await page.waitForSelector('.tally-title:text("Number Run")');
    check(await page.$eval('.tally-mode-tab[data-mode="tournament"]', (el) => el.getAttribute('aria-selected')) === 'true', 'Number Run tab selected');
    await page.goto(`${site}/tally?tab=classic`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.tally-title:text("Classic Tally")', { timeout: 60000 }).catch(() => {});
    check(await page.$eval('.tally-mode-tab.active', (el) => el.dataset.mode).catch(() => '') === 'classic', '?tab=classic opens Classic');

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
