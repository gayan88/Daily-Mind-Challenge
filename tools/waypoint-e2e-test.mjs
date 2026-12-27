// End-to-end Daily Waypoint check (sessions WP-07, WP-08) against the local Firebase emulators, in the
// system Google Chrome and/or WebKit: the signed-out page (noindex, How to Play logo + example, FAQ),
// one-tap guest Play now, the Daily with one Route Tip then drawn by mouse to the end, the summary
// popup, the gameScores doc, both share bonuses through firestore.rules (+20, +10), the
// already-played view and the tabs; then, as a hidden game (launched: false): not in the leaderboard
// picker but listed at /leaderboard?game=waypoint, "Waypoint" in the profile's recent activity, and
// no home tile.
// Setup: tools/node_modules as for waypoint-browser-test.mjs (playwright), and Java for the Firestore
// emulator (Homebrew's openjdk works: PATH="/opt/homebrew/opt/openjdk/bin:$PATH"). From the repo root:
//   firebase emulators:start --only firestore,auth,hosting --project playdailymindchallenge
//   node tools/waypoint-emulator-seed.mjs
//   node tools/waypoint-e2e-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
// Each engine plays as a new guest (a new browser context), so both can run on one seed.
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';
// The hidden-game checks follow the launch switch, so this test passes before and after launch.
const { GAMES } = await import(new URL('../src/js/progression/game-registry.js', import.meta.url));
const LAUNCHED = GAMES.waypoint.launched === true;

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
        if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|@firebase\/analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(m.text())) errors.push(m.text());
    });
    page.on('dialog', (d) => d.dismiss());

    // 1. Signed out: the crawlable page, hidden from search until launch.
    await page.goto(`${site}/waypoint`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
    check((await page.textContent('#game-mount')).includes('Play now'), 'signed out: one-tap Play now shown');
    await page.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
    const robots = await page.$eval('meta[name="robots"]', (el) => el.content).catch(() => null);
    check(LAUNCHED ? robots === null : robots === 'noindex', LAUNCHED ? 'page has no noindex (launched)' : 'page has noindex (hidden game)');
    check(await page.$$eval('#htp-waypoint-example .wp-pin', (els) => els.length) === 8, 'How to Play example shows 8 pins');
    check(await page.$$eval('#htp-waypoint-example .wp-cell.wp-on', (els) => els.length) === 25, 'How to Play example route covers all 25 cells');
    check(await page.$$eval('.faq-item', (els) => els.length) === 20, 'FAQ has 20 questions');
    check(await page.$$eval('.waypoint-mode-tab', (els) => els.map((e) => e.textContent.trim()).join('|')) === 'Daily|Classic|Expedition', 'three mode tabs');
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
    check((await page.textContent('h1')).trim() === 'Waypoint #1', 'daily: title "Waypoint #1"');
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

    // 4. Saved: the summary popup and the gameScores doc.
    await page.waitForSelector('#waypoint-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(600);
    const modal = await page.textContent('#waypoint-summary-modal').catch(() => '');
    check(/Route complete!/.test(modal), 'summary: title');
    check(modal.includes('\u22123') && modal.includes('Route Tips (1)'), 'summary: Route Tips line shows −3');
    check(!modal.includes('True North \u{1F9ED}'), 'summary: no True North badge (a tip was used)');
    await page.screenshot({ path: `${out}/${name}-e3-summary.png` });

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
    check(new RegExp(`Total Score\\s*\\+${expected}`).test(modal), `summary: total +${expected}`);

    // 5. Both share bonuses, through firestore.rules. Community copies the text (clipboard may be
    //    refused headless -- the bonus still applies) and opens the group in a new tab; Friends
    //    uses the share sheet, stubbed here so it "succeeds" and records the text and link.
    await page.evaluate(() => {
        navigator.share = async (data) => { window.__shared = data; };
        navigator.canShare = () => true;
    });
    const popup = context.waitForEvent('page', { timeout: 10000 }).catch(() => null);
    await page.evaluate(() => { document.querySelectorAll('.summary-fold').forEach((d) => { d.open = true; }); }); // points and sharing start folded
    await page.click('#waypoint-share-community-btn');
    (await popup)?.close().catch(() => {});
    await page.waitForFunction((t) => new RegExp(`Total Score\\s*\\+${t}`).test(document.querySelector('#waypoint-summary-modal')?.innerText || ''), expected + 20, { timeout: 30000 }).catch(() => {});
    check(new RegExp(`Total Score\\s*\\+${expected + 20}`).test(await page.textContent('#waypoint-summary-modal')), `share: community bonus applied, total +${expected + 20}`);
    await page.click('#waypoint-share-friends-btn');
    await page.waitForFunction((t) => new RegExp(`Total Score\\s*\\+${t}`).test(document.querySelector('#waypoint-summary-modal')?.innerText || ''), expected + 30, { timeout: 30000 }).catch(() => {});
    check(new RegExp(`Total Score\\s*\\+${expected + 30}`).test(await page.textContent('#waypoint-summary-modal')), `share: friends bonus applied, total +${expected + 30}`);
    const shared = await page.evaluate(() => window.__shared || null);
    const sharedText = `${shared?.text || ''} ${shared?.url || ''}`;
    check(sharedText.includes('/waypoint?utm_source=share'), 'share: link tagged ?utm_source=share');
    check(/Daily Waypoint #1/.test(sharedText) && !/\[\d/.test(sharedText), 'share: text names the Daily, no route');
    const after = fieldsOf(await fsGet(`gameScores/${s.id}`));
    check(after.score === expected + 30 && after.sharedToFacebook === true && after.sharedWithFriends === true,
        `firestore: both share updates allowed by the rules (score ${after.score})`);
    await page.click('#waypoint-summary-close');

    // 6. Already played: the finished route, then the other tabs.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.waypoint-played-board', { state: 'attached', timeout: 60000 }).catch(() => {});
    await page.click('.daily-done-fold summary');
    check((await page.textContent('#game-mount')).includes("Today's Waypoint is done!"), 'reload: done screen');
    check(await page.$$eval('.waypoint-played-board .wp-cell.wp-on', (els) => els.length) === 49, 'reload: solved board drawn');
    await page.screenshot({ path: `${out}/${name}-e4-already-played.png`, fullPage: true });

    await page.click('.waypoint-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.waypoint-difficulty-btn', { timeout: 30000 }).catch(() => {});
    check((await page.$$('.waypoint-difficulty-btn')).length === 3, 'Classic tab: level picker');
    await page.click('.waypoint-mode-tab[data-mode="tournament"]');
    await page.waitForSelector('.waypoint-title:text("Expedition")');
    check(await page.$eval('.waypoint-mode-tab[data-mode="tournament"]', (el) => el.getAttribute('aria-selected')) === 'true', 'Expedition tab selected');
    await page.goto(`${site}/waypoint?tab=classic`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1:has-text("Waypoint Classic")', { timeout: 60000 }).catch(() => {});
    check(await page.$eval('.waypoint-mode-tab.active', (el) => el.dataset.mode).catch(() => '') === 'classic', '?tab=classic opens Classic');

    // 7. Hidden game: not in the leaderboard picker, but its own leaderboard lists the guest.
    await page.goto(`${site}/leaderboard`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#lb-game-select option[value="pounce"]', { timeout: 60000 }).catch(() => {});
    check(!!(await page.$('#lb-game-select option[value="waypoint"]')) === LAUNCHED, LAUNCHED ? 'leaderboard: Waypoint in the picker (launched)' : 'leaderboard: Waypoint not in the picker (hidden)');
    await page.goto(`${site}/leaderboard?game=waypoint`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction((n) => document.querySelector('.content')?.innerText.includes(n), guestName, { timeout: 60000 }).catch(() => {});
    const lbText = await page.textContent('.content');
    check(lbText.includes(guestName) && lbText.includes(String(expected + 30)), `leaderboard ?game=waypoint: guest listed with ${expected + 30} points`);
    await page.screenshot({ path: `${out}/${name}-e5-leaderboard.png`, fullPage: true });

    // 8. Profile: the recent activity row reads "Waypoint" (no raw gameType / undefined).
    await page.goto(`${site}/profile`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /Waypoint/.test(document.querySelector('.content')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
    await wait(2000);
    const profText = await page.textContent('.content');
    check(/Waypoint/.test(profText) && !/waypoint-|undefined/.test(profText), 'profile: recent activity shows "Waypoint"');
    await page.screenshot({ path: `${out}/${name}-e6-profile.png`, fullPage: true });

    // 9. Home: no Waypoint tile while hidden.
    await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tile-pounce', { timeout: 60000 }).catch(() => {});
    check(!!(await page.$('#tile-waypoint')) === LAUNCHED, LAUNCHED ? 'home: Waypoint tile shown (launched)' : 'home: no Waypoint tile or link (hidden)');

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
