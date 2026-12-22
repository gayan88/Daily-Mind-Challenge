// End-to-end Daily Bygone check (session BY-10) against the local Firebase emulators, in the system
// Google Chrome and/or WebKit. Guest A: the signed-out page (noindex, How to Play example, FAQ, tabs),
// one-tap Play now, an Era Clue, one check, then solved on the 2nd check (10 + 6 − 3 = 13), the result
// panel, the gameScores doc, the already-played view and the tabs. Guest B: three checks without a
// solve → won: false with 2 points per event on its right date.
// Setup and emulators as in waypoint-e2e-test.mjs; seed first with `node tools/bygone-emulator-seed.mjs`:
//   node tools/bygone-e2e-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';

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
            if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(m.text())) errors.push(m.text());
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
    check(await page.$eval('meta[name="robots"]', (el) => el.content) === 'noindex', 'page has noindex (hidden game)');
    check(await page.$$eval('#htp-bygone-example .bg-card', (els) => els.length) === 6, 'How to Play shows a solved set of six');
    check(await page.$$eval('.faq-item', (els) => els.length) === 20, 'FAQ has 20 questions');
    check(await page.$$eval('.bygone-mode-tab', (els) => els.map((e) => e.textContent.trim()).join('|')) === 'Daily Challenge|Classic|Odyssey', 'three mode tabs');
    await page.screenshot({ path: `${out}/${name}-y1-signed-out.png`, fullPage: true });
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    check((await page.textContent('.bygone-title')).trim() === 'Daily Bygone #1', 'Daily: title "Daily Bygone #1"');
    const shownYears = await page.$$eval('#bygone-round-mount .bg-year', (els) => els.map((e) => e.textContent));
    check(shownYears.length === 6 && shownYears.every((y, i) => y.replace(/^AD /, '').replace(/ BC$/, '') === String(Math.abs(slotYears[i]))), 'the six dates from today\u2019s set, earliest first');

    await page.click('[data-bg-clue]');
    await tap(page, 0);
    check(await page.textContent('[data-bg-clues]') === '1' && await page.$('#bygone-round-mount .bg-clue'), 'an Era Clue shows a century on the card');
    await page.click('[data-bg-check]');
    await wait(500);
    await fixAll(page);
    await page.click('[data-bg-check]');
    await page.waitForSelector('[data-bygone-result]', { timeout: 30000 }).catch(() => {});
    const panel = await page.textContent('[data-bygone-result]').catch(() => '');
    check(/All six in place!/.test(panel) && /13 points/.test(panel), `result panel: solved, 13 points (${panel.replace(/\s+/g, ' ').slice(0, 120)})`);
    const a = await scoreDoc(page);
    check(a && a.won === true && a.checksUsed === 2 && a.clues === 1 && a.correct === 6 && a.score === 13 && a.spotOn === false,
        `gameScores doc: won, check 2, 1 clue, score 13 (${a && JSON.stringify({ won: a.won, checksUsed: a.checksUsed, clues: a.clues, score: a.score })})`);
    check(a && a.gameDate === todayKey && a.scoreDate === todayKey && a.challengeId === 1 && a.isGuest === true, 'gameDate and scoreDate are today, challenge #1, guest');
    check(a && a.completionPoints === 10 && a.checkBonusPoints === 6 && a.penaltyPoints === -3 && a.spotOnPoints === 0 && a.partialPoints === 0, 'breakdown 10 + 6 − 3');
    check(a && a.sharedToFacebook === false && a.sharedWithFriends === false, 'both share flags created false');
    await page.screenshot({ path: `${out}/${name}-y2-solved.png`, fullPage: true });

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#bygone-played-set .bg-card', { timeout: 60000 }).catch(() => {});
    check(/You solved today\u2019s Daily Bygone #1|You solved today's Daily Bygone #1/.test(await page.textContent('#game-mount')), 'reload: already-solved message');
    check(await page.$$eval('#bygone-played-set .bg-card.bg-locked', (els) => els.length) === 6, 'reload: the solved timeline');
    await page.click('.bygone-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.bygone-title:text("Classic Bygone")', { timeout: 30000 }).catch(() => {});
    check(/coming soon/.test(await page.textContent('#game-mount')), 'Classic tab: coming soon (BY-12)');
    await page.click('.bygone-mode-tab[data-mode="tournament"]');
    await page.waitForSelector('.bygone-title:text("Odyssey")', { timeout: 30000 }).catch(() => {});
    check(await page.$eval('.bygone-mode-tab[data-mode="tournament"]', (el) => el.getAttribute('aria-selected')) === 'true', 'Odyssey tab selected');
    await context.close();

    // ---- Guest B: three checks without a solve ----
    ({ context, page } = await guest('/bygone'));
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    for (let i = 0; i < 3; i++) { await page.click('[data-bg-check]'); await wait(500); }
    await page.waitForSelector('[data-bygone-result]', { timeout: 30000 }).catch(() => {});
    const b = await scoreDoc(page);
    const lockedB = await page.$$eval('#bygone-round-mount .bg-card.bg-locked', (els) => els.length);
    check(b && b.won === false && b.checksUsed === 3 && b.correct === lockedB && b.score === 2 * lockedB && b.partialPoints === 2 * lockedB,
        `unsolved: won false, ${lockedB} right = ${2 * lockedB} points (${b && JSON.stringify({ won: b.won, correct: b.correct, score: b.score })})`);
    check(/Out of checks/.test(await page.textContent('[data-bygone-result]').catch(() => '')), 'result panel: out of checks');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#bygone-played-set .bg-card', { timeout: 60000 }).catch(() => {});
    check(/You played today/.test(await page.textContent('#game-mount')), 'reload: one attempt a day, even unsolved');
    await page.screenshot({ path: `${out}/${name}-y3-unsolved-replay.png`, fullPage: true });
    await context.close();

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
