// End-to-end Daily Tally check (sessions TA-07, TA-08) against the local Firebase emulators, in the
// system Google Chrome and/or WebKit: the signed-out page (noindex, How to Play logo + example, FAQ),
// one-tap guest Play now, the Daily with one Nudge then solved by mouse, the summary popup, the
// gameScores doc, both share bonuses through firestore.rules (+20, +10), the already-played view and
// the tabs; then, as a hidden game (launched: false): not in the leaderboard picker but listed at
// /leaderboard?game=tally, "Tally" in the profile's recent activity, and no home tile.
// Setup: tools/node_modules as for tally-browser-test.mjs (playwright), and Java for the Firestore
// emulator (Homebrew's openjdk works: PATH="/opt/homebrew/opt/openjdk/bin:$PATH"). From the repo root:
//   firebase emulators:start --only firestore,auth,hosting --project playdailymindchallenge
//   node tools/tally-emulator-seed.mjs
//   node tools/tally-e2e-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
// Each engine plays as a new guest (a new browser context), so both can run on one seed.
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';
// The hidden-game checks follow the launch switch, so this test passes before and after launch.
const { GAMES } = await import(new URL('../src/js/progression/game-registry.js', import.meta.url));
const LAUNCHED = GAMES.tally.launched === true;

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
    const robots = await page.$eval('meta[name="robots"]', (el) => el.content).catch(() => null);
    check(LAUNCHED ? robots === null : robots === 'noindex', LAUNCHED ? 'page has no noindex (launched)' : 'page has noindex (hidden game)');
    check(await page.$eval('.htp-logo', (img) => img.complete && img.naturalWidth === 400).catch(() => false), 'How to Play logo (tile-tally.png) loads');
    check(await page.$$eval('#htp-tally-example .ta-static', (els) => els.length) === 2, 'How to Play example: before and after boards');
    check((await page.textContent('#htp-tally-example .ta-tile.ta-hit').catch(() => '')).trim() === '81', 'How to Play example: 81 made');
    check(await page.$$eval('.faq-item', (els) => els.length) === 21, 'FAQ has 21 questions');
    check(await page.$$eval('.tally-mode-tab', (els) => els.map((e) => e.textContent.trim()).join('|')) === 'Daily|Classic|Number Run', 'three mode tabs');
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
    check((await page.textContent('h1')).trim() === 'Tally #1', 'daily: title "Tally #1"');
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

    // 4. Saved: the summary popup and the gameScores doc.
    await page.waitForSelector('#tally-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(600);
    const modal = await page.textContent('#tally-summary-modal').catch(() => '');
    check(modal.includes(`${pdoc.target}! Target made`), 'summary: title');
    check(modal.includes('\u22123') && modal.includes('Nudges (1)'), 'summary: Nudges line shows −3');
    check(!modal.includes('Bullseye \u{1F3AF}'), 'summary: no Bullseye badge (a Nudge was used)');
    await page.screenshot({ path: `${out}/tally-${name}-e3-summary.png` });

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
    check(new RegExp(`Total Score\\s*\\+${expected}`).test(modal), `summary: total +${expected}`);

    // 5. Both share bonuses, through firestore.rules. Community copies the text (clipboard may be
    //    refused headless -- the bonus still applies) and opens the group in a new tab; Friends uses
    //    the share sheet, stubbed here so it "succeeds" and records the text and link.
    await page.evaluate(() => {
        navigator.share = async (data) => { window.__shared = data; };
        navigator.canShare = () => true;
    });
    const popup = context.waitForEvent('page', { timeout: 10000 }).catch(() => null);
    await page.evaluate(() => { document.querySelectorAll('.summary-fold').forEach((d) => { d.open = true; }); }); // points and sharing start folded
    await page.click('#tally-share-community-btn');
    (await popup)?.close().catch(() => {});
    await page.waitForFunction((t) => new RegExp(`Total Score\\s*\\+${t}`).test(document.querySelector('#tally-summary-modal')?.innerText || ''), expected + 20, { timeout: 30000 }).catch(() => {});
    check(new RegExp(`Total Score\\s*\\+${expected + 20}`).test(await page.textContent('#tally-summary-modal')), `share: community bonus applied, total +${expected + 20}`);
    await page.click('#tally-share-friends-btn');
    await page.waitForFunction((t) => new RegExp(`Total Score\\s*\\+${t}`).test(document.querySelector('#tally-summary-modal')?.innerText || ''), expected + 30, { timeout: 30000 }).catch(() => {});
    check(new RegExp(`Total Score\\s*\\+${expected + 30}`).test(await page.textContent('#tally-summary-modal')), `share: friends bonus applied, total +${expected + 30}`);
    const shared = await page.evaluate(() => window.__shared || null);
    const sharedText = `${shared?.text || ''} ${shared?.url || ''}`;
    check(sharedText.includes('/tally?utm_source=share'), 'share: link tagged ?utm_source=share');
    const workingShown = solution.some((j) => sharedText.includes(` ${j.op} `));
    check(/Daily Tally #1/.test(sharedText) && sharedText.includes(`Made ${pdoc.target}`) && !workingShown, 'share: text names the Daily and the target, no working');
    const after = fieldsOf(await fsGet(`gameScores/${s.id}`));
    check(after.score === expected + 30 && after.sharedToFacebook === true && after.sharedWithFriends === true,
        `firestore: both share updates allowed by the rules (score ${after.score})`);
    await page.click('#tally-summary-close');

    // 5. Already played: the solved board, then the other tabs.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.tally-played-board', { state: 'attached', timeout: 60000 }).catch(() => {});
    await page.click('.daily-done-fold summary');
    check((await page.textContent('#game-mount')).includes("Today's Tally is done!"), 'reload: done screen');
    check((await page.textContent('.tally-played-board .ta-tile.ta-hit').catch(() => '')).trim() === String(pdoc.target), 'reload: solved board with the target made');
    await page.screenshot({ path: `${out}/tally-${name}-e4-already-played.png`, fullPage: true });

    await page.click('.tally-mode-tab[data-mode="classic"]');
    await page.waitForSelector('h1:has-text("Tally Classic")');
    check(true, 'Classic tab: placeholder');
    await page.click('.tally-mode-tab[data-mode="tournament"]');
    await page.waitForSelector('.tally-title:text("Number Run")');
    check(await page.$eval('.tally-mode-tab[data-mode="tournament"]', (el) => el.getAttribute('aria-selected')) === 'true', 'Number Run tab selected');
    await page.goto(`${site}/tally?tab=classic`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1:has-text("Tally Classic")', { timeout: 60000 }).catch(() => {});
    check(await page.$eval('.tally-mode-tab.active', (el) => el.dataset.mode).catch(() => '') === 'classic', '?tab=classic opens Classic');

    // 7. Hidden game: not in the leaderboard picker, but its own leaderboard lists the guest.
    await page.goto(`${site}/leaderboard`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#lb-game-select option[value="pounce"]', { timeout: 60000 }).catch(() => {});
    check(!!(await page.$('#lb-game-select option[value="tally"]')) === LAUNCHED, LAUNCHED ? 'leaderboard: Tally in the picker (launched)' : 'leaderboard: Tally not in the picker (hidden)');
    await page.goto(`${site}/leaderboard?game=tally`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction((n) => document.querySelector('.content')?.innerText.includes(n), guestName, { timeout: 60000 }).catch(() => {});
    const lbText = await page.textContent('.content');
    check(lbText.includes(guestName) && lbText.includes(String(expected + 30)), `leaderboard ?game=tally: guest listed with ${expected + 30} points`);
    await page.screenshot({ path: `${out}/tally-${name}-e5-leaderboard.png`, fullPage: true });

    // 8. Profile: the recent activity row reads "Tally" (no raw gameType / undefined).
    await page.goto(`${site}/profile`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /Tally/.test(document.querySelector('.content')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
    await wait(2000);
    const profText = await page.textContent('.content');
    check(/Tally/.test(profText) && !/tally-|undefined/.test(profText), 'profile: recent activity shows "Tally"');
    await page.screenshot({ path: `${out}/tally-${name}-e6-profile.png`, fullPage: true });

    // 9. Home: no Tally tile while hidden.
    await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tile-pounce', { timeout: 60000 }).catch(() => {});
    check(!!(await page.$('#tile-tally')) === LAUNCHED, LAUNCHED ? 'home: Tally tile shown (launched)' : 'home: no Tally tile or link (hidden)');

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
