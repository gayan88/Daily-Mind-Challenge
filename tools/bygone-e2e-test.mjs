// End-to-end Daily Bygone check (sessions BY-10, BY-11) against the local Firebase emulators, in the
// system Google Chrome and/or WebKit. Guest A: the signed-out page (noindex, How to Play logo + example,
// FAQ, tabs), one-tap Play now, an Era Clue, one check, then solved on the 2nd check (10 + 6 − 3 = 13),
// the summary popup, the gameScores doc, both share bonuses through firestore.rules (+20, +10) with a
// tagged link, the already-played view and the tabs; then, as a hidden game: not in the leaderboard
// picker but listed at /leaderboard?game=bygone, "Bygone" in the profile, no home tile. Guest B: three
// checks without a solve → won: false with 2 points per event on its right date.
// Setup and emulators as in waypoint-e2e-test.mjs; seed first with `node tools/bygone-emulator-seed.mjs`:
//   node tools/bygone-e2e-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';
// The hidden-game checks follow the launch switch, so this test passes before and after launch.
const { GAMES } = await import(new URL('../src/js/progression/game-registry.js', import.meta.url));
const LAUNCHED = GAMES.bygone.launched === true;

const out = process.argv[2] ?? '.';
const which = process.argv[3] ?? 'both';
const site = `http://127.0.0.1:${process.argv[4] || 5002}`;
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
let failures = 0;
let engineName = '';
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} [${engineName}] ${msg}`); };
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
    if (f.nullValue !== undefined) return null;
    if (f.arrayValue) return (f.arrayValue.values || []).map(val);
    if (f.mapValue) return Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, v]) => [k, val(v)]));
    return null;
};
const fieldsOf = (d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, val(v)]));

async function run(browserType, name, launchOptions) {
    engineName = name;
    const browser = await browserType.launch(launchOptions);
    const errors = [];
    const emulatorChannel = /google\.firestore\.v1\.Firestore\/(Write|Listen)\/channel|^TypeError: Load failed$/;
    async function guest(path) {
        const context = await browser.newContext({ viewport: { width: 400, height: 900 }, deviceScaleFactor: 2 });
        const page = await context.newPage();
        page.on('pageerror', (e) => { if (!emulatorChannel.test(e.message)) errors.push(`pageerror: ${e.message}`); });
        page.on('console', (m) => {
            if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|@firebase\/analytics|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(m.text())) errors.push(m.text());
        });
        await page.goto(`${site}${path}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
        await page.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
        return { context, page };
    }
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const setDoc = fieldsOf(await fsGet(`bygoneDailyPuzzles/${todayKey}`));
    const yearByTitle = Object.fromEntries(setDoc.events.map((e) => [e.title, e.year]));
    const slotYears = setDoc.events.map((e) => e.year).sort((a, b) => a - b);
    const titles = (page) => page.$$eval('#bygone-round-mount .bg-card .bg-card-title', (els) => els.map((e) => e.textContent));
    const tap = (page, slot) => page.locator(`#bygone-round-mount .bg-card[data-card-slot="${slot}"]`).click();
    async function fixAll(page) {
        for (let s = 0; s < 6; s++) {
            const t = await titles(page);
            if (yearByTitle[t[s]] === slotYears[s]) continue;
            const j = t.findIndex((title, k) => k > s && yearByTitle[title] === slotYears[s]);
            await tap(page, s);
            await tap(page, j);
        }
    }
    async function scoreDoc(page) {
        const uid = await page.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser?.uid);
        const d = await fsGet(`gameScores/${uid}_bygone_${todayKey}`);
        return d ? fieldsOf(d) : null;
    }

    // ---- Guest A: solve on the 2nd check with one clue ----
    let { context, page } = await guest('/bygone');
    const robots = await page.$eval('meta[name="robots"]', (el) => el.content).catch(() => null);
    check(LAUNCHED ? robots === null : robots === 'noindex', LAUNCHED ? 'page has no noindex (launched)' : 'page has noindex (hidden game)');
    check(await page.$$eval('#htp-bygone-example .bg-card', (els) => els.length) === 6, 'How to Play shows a solved set of six');
    check(!!(await page.$('.htp-banner img[src="/assets/images/tile-bygone.png"]')), 'How to Play banner shows the Bygone logo tile');
    check(await page.$$eval('.faq-item', (els) => els.length) === 20, 'FAQ has 20 questions');
    check(await page.$$eval('.bygone-mode-tab', (els) => els.map((e) => e.textContent.trim()).join('|')) === 'Daily|Classic|Odyssey', 'three mode tabs');
    await page.screenshot({ path: `${out}/${name}-y1-signed-out.png`, fullPage: true });
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    check((await page.textContent('h1')).trim() === 'Bygone #1', 'Daily: title "Bygone #1"');
    const shownYears = await page.$$eval('#bygone-round-mount .bg-year', (els) => els.map((e) => e.textContent));
    check(shownYears.length === 6 && shownYears.every((y, i) => y.replace(/^AD /, '').replace(/ BC$/, '') === String(Math.abs(slotYears[i]))), 'the six dates from today\u2019s set, earliest first');

    await page.click('[data-bg-clue]');
    await tap(page, 0);
    check(await page.textContent('[data-bg-clues]') === '1' && await page.$('#bygone-round-mount .bg-clue'), 'an Era Clue shows a century on the card');
    await page.click('[data-bg-check]');
    await wait(500);
    await fixAll(page);
    await page.click('[data-bg-check]');
    await page.waitForSelector('#bygone-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(500);
    const panel = await page.textContent('#bygone-summary-modal').catch(() => '');
    check(/All six in place!/.test(panel) && /Total Score\s*\+13/.test(panel), `summary popup: solved, total +13 (${panel.replace(/\s+/g, ' ').slice(0, 100)})`);
    check(panel.includes('Era Clues (1)') && panel.includes('\u22123') && !panel.includes('Spot On \u2728'), 'popup: Era Clues line −3, no Spot On badge');
    const a = await scoreDoc(page);
    check(a && a.won === true && a.checksUsed === 2 && a.clues === 1 && a.correct === 6 && a.score === 13 && a.spotOn === false,
        `gameScores doc: won, check 2, 1 clue, score 13 (${a && JSON.stringify({ won: a.won, checksUsed: a.checksUsed, clues: a.clues, score: a.score })})`);
    check(a && a.gameDate === todayKey && a.scoreDate === todayKey && a.challengeId === 1 && a.isGuest === true, 'gameDate and scoreDate are today, challenge #1, guest');
    check(a && a.completionPoints === 10 && a.checkBonusPoints === 6 && a.penaltyPoints === -3 && a.spotOnPoints === 0 && a.partialPoints === 0, 'breakdown 10 + 6 − 3');
    check(a && a.sharedToFacebook === false && a.sharedWithFriends === false, 'both share flags created false');
    await page.screenshot({ path: `${out}/${name}-y2-solved.png` });

    // Both share bonuses through the rules; the share sheet is stubbed so it "succeeds".
    await page.evaluate(() => { navigator.share = async (data) => { window.__shared = data; }; navigator.canShare = () => true; });
    const popupTab = context.waitForEvent('page', { timeout: 10000 }).catch(() => null);
    await page.evaluate(() => { document.querySelectorAll('.summary-fold').forEach((d) => { d.open = true; }); }); // points and sharing start folded
    await page.click('#bygone-share-community-btn');
    (await popupTab)?.close().catch(() => {});
    await page.waitForFunction(() => /Total Score\s*\+33/.test(document.querySelector('#bygone-summary-modal')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
    await page.click('#bygone-share-friends-btn');
    await page.waitForFunction(() => /Total Score\s*\+43/.test(document.querySelector('#bygone-summary-modal')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
    check(/Total Score\s*\+43/.test(await page.textContent('#bygone-summary-modal')), 'shares: +20 then +10, total +43');
    const shared = await page.evaluate(() => window.__shared?.text || '');
    check(shared.includes('/bygone?utm_source=share') && /Daily Bygone #1 — solved on check 2 of 3/.test(shared) && !setDoc.events.some((e) => shared.includes(e.title)),
        'share text: tagged link, how it went, no event names');
    const a2 = await scoreDoc(page);
    check(a2 && a2.score === 43 && a2.sharedToFacebook === true && a2.sharedWithFriends === true, `firestore: both share updates allowed by the rules (score ${a2?.score})`);
    await page.click('#bygone-summary-close');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.bygone-played-set', { state: 'attached', timeout: 60000 }).catch(() => {});
    await page.click('.daily-done-fold summary');
    check((await page.textContent('#game-mount')).includes("Today's Bygone is done!"), 'reload: done screen');
    check(await page.$$eval('.bygone-played-set .bg-card.bg-locked', (els) => els.length) === 6, 'reload: the solved timeline');
    await page.click('.bygone-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.bygone-level-btn', { timeout: 30000 }).catch(() => {});
    check((await page.$$('.bygone-level-btn')).length === 3 && (await page.$$('.bygone-theme-btn')).length === 11, 'Classic tab: the level and theme picker');
    await page.click('.bygone-mode-tab[data-mode="tournament"]');
    await page.waitForSelector('.bygone-title:text("Odyssey")', { timeout: 30000 }).catch(() => {});
    check(await page.$eval('.bygone-mode-tab[data-mode="tournament"]', (el) => el.getAttribute('aria-selected')) === 'true', 'Odyssey tab selected');

    // Hidden game: not in the leaderboard picker, but its own leaderboard lists the guest.
    const guestName = (await page.textContent('.user-name-text').catch(() => '')).trim();
    await page.goto(`${site}/leaderboard`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#lb-game-select option[value="pounce"]', { timeout: 60000 }).catch(() => {});
    check(!!(await page.$('#lb-game-select option[value="bygone"]')) === LAUNCHED, LAUNCHED ? 'leaderboard: Bygone in the picker (launched)' : 'leaderboard: Bygone not in the picker (hidden)');
    await page.goto(`${site}/leaderboard?game=bygone`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction((n) => document.querySelector('.content')?.innerText.includes(n), guestName, { timeout: 60000 }).catch(() => {});
    const lb = await page.textContent('.content');
    check(lb.includes(guestName) && lb.includes('43'), `leaderboard ?game=bygone: ${guestName} listed with 43 points`);
    await page.goto(`${site}/profile`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /Bygone/.test(document.querySelector('.content')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
    await wait(2000);
    const prof = await page.textContent('.content');
    check(/Bygone/.test(prof) && !/bygone-|undefined/.test(prof), 'profile: recent activity shows "Bygone"');
    await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#tile-pounce', { timeout: 60000 }).catch(() => {});
    check(!!(await page.$('#tile-bygone')) === LAUNCHED, LAUNCHED ? 'home: Bygone tile shown (launched)' : 'home: no Bygone tile or link (hidden)');
    await context.close();

    // ---- Guest B: three checks without a solve ----
    ({ context, page } = await guest('/bygone'));
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    for (let i = 0; i < 3; i++) { await page.click('[data-bg-check]'); await wait(500); }
    await page.waitForSelector('#bygone-summary-modal', { timeout: 30000 }).catch(() => {});
    const b = await scoreDoc(page);
    const lockedB = await page.$$eval('#bygone-round-mount .bg-card.bg-locked', (els) => els.length);
    check(b && b.won === false && b.checksUsed === 3 && b.correct === lockedB && b.score === 2 * lockedB && b.partialPoints === 2 * lockedB,
        `unsolved: won false, ${lockedB} right = ${2 * lockedB} points (${b && JSON.stringify({ won: b.won, correct: b.correct, score: b.score })})`);
    const popB = await page.textContent('#bygone-summary-modal').catch(() => '');
    check(/Out of checks/.test(popB) && new RegExp(`${lockedB} of 6 on the right date`).test(popB), 'popup: out of checks, with the partial line');
    await page.click('#bygone-summary-close');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.bygone-played-set', { state: 'attached', timeout: 60000 }).catch(() => {});
    await page.click('.daily-done-fold summary');
    check((await page.textContent('#game-mount')).includes("Today's Bygone is done!"), 'reload: one attempt a day, even unsolved');
    await page.screenshot({ path: `${out}/${name}-y3-unsolved-replay.png`, fullPage: true });
    await context.close();

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
