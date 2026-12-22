// Bygone Classic + Odyssey, end to end against the local Firebase emulators (session BY-12), in the
// system Google Chrome and/or WebKit.
//   Guest A, Classic: the picker (3 levels with best scores, the themes), an Easy set solved on the first
//     check without clues (Spot On: 8 + 8 + 4 = 20), the gameScores doc, the +10 share through the
//     rules with a tagged link, "Next Easy Set" serving a set not played yet, a theme set (every event
//     in that category), and a Hard set left unsolved (partial credit × 1.3).
//   Guest B, Odyssey: the list, Odyssey A played through the screens -- sets 1, 3, 4, 5 solved, set 2
//     left to run out of time (the seed sets 20 s) -- the final popup (4 × 30 + 10 + 100 = 230), the
//     +20 share, the list afterwards, and a skip refused by the rules.
// Setup and emulators as in waypoint-e2e-test.mjs; seed with `node tools/bygone-emulator-seed.mjs`:
//   node tools/bygone-e2e-modes-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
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
async function scoresOf(uid) {
    const all = await fsGet('gameScores?pageSize=1000');
    return (all?.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fieldsOf(d) })).filter((d) => d.userId === uid);
}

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
            if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|@firebase\/analytics|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource|PERMISSION_DENIED|permission-denied|Missing or insufficient permissions/.test(m.text())) errors.push(m.text());
        });
        await page.goto(`${site}${path}`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
        await page.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
        await page.click('#game-mount [data-play-gate-start]');
        return { context, page };
    }
    const uidOf = (page) => page.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser?.uid);
    const titles = (page) => page.$$eval('#bygone-round-mount .bg-card .bg-card-title', (els) => els.map((e) => e.textContent));
    const tap = (page, slot) => page.locator(`#bygone-round-mount .bg-card[data-card-slot="${slot}"]`).click();
    /** Solves the set on screen, using its events' years from `set`. */
    async function fixAll(page, set) {
        const yearByTitle = Object.fromEntries(set.events.map((e) => [e.title, e.year]));
        const want = set.events.map((e) => e.year).sort((a, b) => a - b);
        for (let s = 0; s < 6; s++) {
            const t = await titles(page);
            if (yearByTitle[t[s]] === want[s]) continue;
            const j = t.findIndex((title, k) => k > s && yearByTitle[title] === want[s]);
            await tap(page, s);
            await tap(page, j);
        }
    }
    /** Which seeded Classic set is on screen (matched by its event titles). */
    async function setOnScreen(page, prefix) {
        const t = new Set(await titles(page));
        const list = ((await fsGet('bygoneClassicSets?pageSize=500'))?.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fieldsOf(d) }));
        return list.find((d) => d.id.startsWith(prefix) && d.events.every((e) => t.has(e.title))) || null;
    }

    // ---------- Guest A: Classic ----------
    let { context, page } = await guest('/bygone?tab=classic');
    await page.waitForSelector('.bygone-level-btn', { timeout: 60000 });
    const uid = await uidOf(page);
    const levels = await page.$$eval('.bygone-level-btn', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    check(levels.length === 3 && /Easy.*up to 20 pts/.test(levels[0]) && /Medium.*up to 25 pts/.test(levels[1]) && /Hard.*up to 33 pts/.test(levels[2]), `picker: Easy 20 / Medium 25 / Hard 33 (${levels.join(' | ')})`);
    check(await page.$$eval('.bygone-theme-btn', (els) => els.length) === 11, 'picker: 11 themes');
    await page.screenshot({ path: `${out}/${name}-c1-picker.png`, fullPage: true });

    await page.click('.bygone-level-btn[data-level="easy"]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    const first = await setOnScreen(page, 'easy-');
    check(!!first, `classic: a seeded Easy set (${first?.id})`);
    await fixAll(page, first);
    await page.click('[data-bg-check]');
    await page.waitForSelector('#bygone-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(500);
    const modal = await page.textContent('#bygone-summary-modal').catch(() => '');
    check(/Spot On!/.test(modal) && /Classic Bygone — Easy/.test(modal) && /Total Score\s*\+20/.test(modal), 'classic: Spot On popup, total +20 (× 0.8)');
    const c1 = (await scoresOf(uid)).filter((d) => d.gameType === 'bygone-classic');
    const c = c1[0] || {};
    check(c1.length === 1 && c.setId === first.id && c.level === 'easy' && c.won === true && c.spotOn === true && c.score === 20 && c.gameDate !== c.scoreDate,
        `classic doc: set ${c.setId}, Easy, Spot On, 20, unique gameDate token`);
    await page.evaluate(() => { navigator.share = async (data) => { window.__shared = data; }; navigator.canShare = () => true; });
    await page.click('#bygone-share-friends-btn');
    await page.waitForFunction(() => /Total Score\s*\+30/.test(document.querySelector('#bygone-summary-modal')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
    const afterShare = fieldsOf(await fsGet(`gameScores/${c.id}`));
    check(afterShare.score === 30 && (await page.evaluate(() => window.__shared?.text || '')).includes('/bygone?tab=classic&utm_source=share'), 'classic: +10 share allowed by the rules (30), link tagged');
    await page.click('#bygone-summary-close');
    await page.waitForSelector('#bygone-classic-again-btn', { timeout: 10000 }).catch(() => {});
    await page.click('#bygone-classic-again-btn');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    const second = await setOnScreen(page, 'easy-');
    check(!!second && second.id !== first.id, `classic: the next Easy set is one not played yet (${second?.id} after ${first.id})`);

    // A theme set.
    await page.click('.bygone-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.bygone-theme-btn[data-theme="science"]', { timeout: 30000 });
    await page.click('.bygone-theme-btn[data-theme="science"]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    const sci = await setOnScreen(page, 'science-');
    check(!!sci && sci.events.every((e) => e.category === 'science') && /Classic Bygone — Science/.test(await page.textContent('.bygone-title')), `classic: a Science theme set, every event science (${sci?.id})`);

    // A Hard set left unsolved.
    await page.click('.bygone-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.bygone-level-btn[data-level="hard"]', { timeout: 30000 });
    await page.click('.bygone-level-btn[data-level="hard"]');
    await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
    for (let i = 0; i < 3; i++) { await page.click('[data-bg-check]'); await wait(500); }
    await page.waitForSelector('#bygone-summary-modal', { timeout: 30000 }).catch(() => {});
    const lockedH = await page.$$eval('#bygone-round-mount .bg-card.bg-locked', (els) => els.length);
    const hard = (await scoresOf(uid)).filter((d) => d.gameType === 'bygone-classic' && d.level === 'hard');
    check(hard.length === 1 && hard[0].won === false && hard[0].score === Math.round(2 * lockedH * 1.3), `classic Hard unsolved: ${lockedH} right → ${Math.round(2 * lockedH * 1.3)} points (× 1.3)`);
    await context.close();

    // ---------- Guest B: Odyssey ----------
    ({ context, page } = await guest('/bygone?tab=tournament'));
    await page.waitForSelector('.bygone-odyssey-card', { timeout: 60000 });
    const cards = await page.$$eval('.bygone-odyssey-card', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
    check(cards.length === 2 && cards.every((t) => /5 Sets.*20 sec each.*\+100 Bonus.*Start/.test(t)), `list: two Odysseys, 5 sets, 20 sec each, +100 (${cards[0]})`);
    const odA = fieldsOf(await fsGet('bygoneTournaments/odyssey-a'));
    await page.click('[data-play-bygone-odyssey="odyssey-a"]');
    const states = () => page.$$eval('#game-mount .bygone-strip-step', (els) => els.map((e) => (e.className.match(/bygone-strip-(passed|failed|current|ahead)/) || [])[1]).join(','));
    for (let i = 0; i < 5; i++) {
        await page.waitForSelector('#bygone-round-mount .bg-card', { timeout: 60000 });
        if (i === 0) {
            check(await states() === 'current,ahead,ahead,ahead,ahead' && /Set 1 of 5/.test(await page.textContent('.bg-stats')), 'odyssey: set 1 current on the strip, "Set 1 of 5"');
            await page.screenshot({ path: `${out}/${name}-o1-set1.png`, fullPage: true });
        }
        if (i === 1) {
            await page.waitForSelector('#bygone-odyssey-next-btn', { timeout: 40000 });
            check(/Set 2 ran out of time \(\+10 points\)/.test(await page.textContent('#game-mount')) && await states() === 'passed,failed,current,ahead,ahead', 'odyssey: set 2 timed out, +10, strip ✓ ✕');
        } else {
            await wait(300);
            await fixAll(page, odA.sets[i]);
            await page.click('[data-bg-check]');
            if (i < 4) await page.waitForSelector('#bygone-odyssey-next-btn', { timeout: 30000 });
        }
        if (i < 4) await page.click('#bygone-odyssey-next-btn');
    }
    await page.waitForSelector('#bygone-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(500);
    const fin = await page.textContent('#bygone-summary-modal').catch(() => '');
    check(/Odyssey complete!/.test(fin) && /Total Score\s*\+230/.test(fin) && fin.includes('Set 2: not solved') && !fin.includes('All five solved'), 'odyssey: final popup 4 × 30 + 10 + 100 = 230');
    const popup = context.waitForEvent('page', { timeout: 10000 }).catch(() => null);
    await page.click('#bygone-share-community-btn');
    (await popup)?.close().catch(() => {});
    await page.waitForFunction(() => /Total Score\s*\+250/.test(document.querySelector('#bygone-summary-modal')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
    check(/Total Score\s*\+250/.test(await page.textContent('#bygone-summary-modal')), 'odyssey: +20 share, total +250');
    await page.click('#bygone-summary-close');
    await page.click('#bygone-odyssey-back-btn');
    await page.waitForSelector('.bygone-odyssey-card', { timeout: 30000 });
    const done = await page.$eval('[data-play-bygone-odyssey="odyssey-a"]', (el) => ({ t: el.textContent.trim(), d: el.disabled }));
    check(done.t === 'Completed' && done.d, 'list: Odyssey A Completed');
    const uidB = await uidOf(page);
    const mine = await scoresOf(uidB);
    const sets = mine.filter((d) => d.gameType === 'bygone-tournament').sort((x, y) => x.puzzleIndex - y.puzzleIndex);
    const bonus = mine.find((d) => d.gameType === 'bygone-tournament-bonus');
    check(sets.map((d) => d.score).join() === '30,10,30,30,30' && bonus?.score === 120 && bonus.allSolved === false, `firestore: sets 30,10,30,30,30; bonus 100 + 20 share = 120 (${bonus?.score})`);
    // A skip on Odyssey B must be refused by the rules.
    const skip = await page.evaluate(async () => {
        const m = await import('/js/games/bygone/bygone-tournament-data.js');
        const fs = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
        const { db, auth } = await import('/js/api/firebase-init.js');
        await m.getOrStartAttempt('odyssey-b', auth.currentUser.uid, { displayName: 'x', kind: 'guest' });
        try { await fs.updateDoc(fs.doc(db, 'bygoneTournamentAttempts', `odyssey-b_${auth.currentUser.uid}`), { currentPuzzleIndex: 3 }); return 'allowed'; } catch (e) { return e.code; }
    });
    check(skip === 'permission-denied', `odyssey: skipping sets refused by the rules (${skip})`);
    await context.close();

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
