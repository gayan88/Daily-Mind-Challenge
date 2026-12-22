// Waypoint Classic + Expedition data, end to end against the local Firebase emulators (session WP-09),
// in the system Google Chrome and/or WebKit.
//   Classic: the level picker (3 levels, best scores), an Easy board drawn without tips (True North),
//     the popup, the gameScores doc (unique gameDate token, real scoreDate, ×0.8 scoring), the +10
//     share through the rules, "Next Easy Board" serving a board not solved yet, "Choose another level".
//   Expedition data (waypoint-tournament-data.js; its screens come in WP-10): driven from inside the
//     signed-in page, so the real rules apply -- start, five boards banked 30 / 10 in transactions, a
//     retried board not scored twice, a skip refused by the rules, the one-shot bonus (100, or 125
//     for a clean expedition) and both share bonuses on it.
//   Expedition screens (WP-10), as a second guest: the list, Expedition A played through the map
//     route -- boards 1, 3, 4, 5 drawn, board 2 left to run out of time (the seed sets 20 s) --
//     the final popup (4 × 30 + 10 + 100 bonus = 230), the +20 share, and the list afterwards.
// Setup and emulators as in waypoint-e2e-test.mjs; seed with `node tools/waypoint-emulator-seed.mjs`
// (Expeditions and the 20 s settings come from there). Run from the repo root:
//   node tools/waypoint-e2e-modes-test.mjs <screenshot-dir> [chrome|webkit|both=both] [hostingPort=5002]
// Each engine plays as a new guest. Prints PASS/FAIL per check; exits non-zero on any FAIL.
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
    if (f.nullValue !== undefined) return null;
    if (f.arrayValue) return (f.arrayValue.values || []).map(val);
    if (f.mapValue) return Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, v]) => [k, val(v)]));
    return null;
};
const fieldsOf = (d) => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, val(v)]));
async function scoresOf(uid) {
    const all = await fsGet('gameScores?pageSize=500');
    return (all?.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fieldsOf(d) })).filter((d) => d.userId === uid);
}

async function run(browserType, name, launchOptions) {
    engineName = name;
    const browser = await browserType.launch(launchOptions);
    const context = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors = [];
    // WebKit reports the emulator's long-poll channels being cut off by navigation; not the game.
    const emulatorChannel = /google\.firestore\.v1\.Firestore\/(Write|Listen)\/channel|^TypeError: Load failed$/;
    page.on('pageerror', (e) => { if (!emulatorChannel.test(e.message)) errors.push(`pageerror: ${e.message}`); });
    page.on('console', (m) => {
        if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource|PERMISSION_DENIED|permission-denied|Missing or insufficient permissions/.test(m.text())) errors.push(m.text());
    });

    // A guest, straight onto the Classic tab.
    await page.goto(`${site}/waypoint?tab=classic`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
    await page.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
    await page.click('#game-mount [data-play-gate-start]');
    await page.waitForSelector('.waypoint-difficulty-btn', { timeout: 60000 });
    const uid = await page.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser?.uid);
    check(!!uid, 'guest signed in');

    // ---------- Classic ----------
    const levels = await page.$$eval('.waypoint-difficulty-btn', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    check(levels.length === 3, 'picker: three levels');
    check(/Easy · 5×5.*up to 20 pts/.test(levels[0]) && /Medium · 6×6.*up to 25 pts/.test(levels[1]) && /Hard · 8×8.*up to 33 pts/.test(levels[2]),
        `picker: Easy 5×5 20 / Medium 6×6 25 / Hard 8×8 33 (${levels.join(' | ')})`);
    await page.screenshot({ path: `${out}/${name}-m1-picker.png`, fullPage: true });

    const drawSolution = async (solution) => {
        const center = async (idx) => {
            const box = await page.locator(`#waypoint-round-mount .wp-cell[data-idx="${idx}"]`).boundingBox();
            return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        };
        let p = await center(solution[0]);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        for (const idx of solution.slice(1)) {
            p = await center(idx);
            await page.mouse.move(p.x, p.y, { steps: 3 });
        }
        await page.mouse.up();
    };
    const boardOnScreen = async () => {
        // Every Easy board in the pool (the seed's easy-1..3, plus any an Admin test left behind).
        const pins = await page.$$eval('#waypoint-round-mount .wp-pin', (els) => els.map((g) => Number(g.dataset.idx)));
        const pool = ((await fsGet('waypointClassicPuzzles?pageSize=500'))?.documents || [])
            .map((d) => ({ id: d.name.split('/').pop(), ...fieldsOf(d) }))
            .filter((d) => d.difficulty === 'easy');
        const key = (list) => JSON.stringify([...list].sort((a, b) => a - b));
        return pool.find((doc) => key(doc.checkpoints.map((c) => c.y * doc.size + c.x)) === key(pins)) || null;
    };

    await page.click('.waypoint-difficulty-btn[data-difficulty="easy"]');
    await page.waitForSelector('#waypoint-round-mount .wp-cell', { timeout: 60000 });
    check((await page.textContent('.waypoint-title')).includes('Classic Waypoint — Easy'), 'classic: Easy round title');
    const first = await boardOnScreen();
    check(!!first && first.size === 5, `classic: a seeded Easy 5×5 board (${first?.id})`);
    await wait(500);
    await drawSolution(first.solution);
    await page.waitForSelector('#waypoint-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(500);
    const modal = await page.textContent('#waypoint-summary-modal').catch(() => '');
    check(/Classic Waypoint — Easy/.test(modal) && modal.includes('True North \u{1F9ED}'), 'classic: popup with the True North badge');
    await page.screenshot({ path: `${out}/${name}-m2-classic-summary.png` });

    const classic = (await scoresOf(uid)).filter((d) => d.gameType === 'waypoint-classic');
    check(classic.length === 1, 'classic: one waypoint-classic doc');
    const c = classic[0] || {};
    const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    check(c.id === `${uid}_waypoint-classic_${c.gameDate}` && c.gameDate !== today && c.scoreDate === today, 'classic: doc id uses a unique gameDate token; scoreDate is today');
    check(c.puzzleId === first.id && c.difficulty === 'easy' && c.tips === 0 && c.trueNorth === true, 'classic: puzzleId, Easy, no tips, True North');
    check(c.score === 20 && c.completionPoints === 8 && c.timeBonusPoints === 8 && c.trueNorthPoints === 4, `classic: score 20 = 8 + 8 speed + 4 True North (Easy ×0.8; got ${c.score})`);
    check(/Total Score\s*\+20/.test(modal), 'classic: popup total +20');

    await page.evaluate(() => { navigator.share = async (data) => { window.__shared = data; }; });
    await page.click('#waypoint-share-friends-btn');
    await page.waitForFunction(() => /Total Score\s*\+30/.test(document.querySelector('#waypoint-summary-modal')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
    const afterShare = fieldsOf(await fsGet(`gameScores/${c.id}`));
    check(afterShare.score === 30 && afterShare.sharedWithFriends === true, 'classic: +10 friends share allowed by the rules (30)');
    check((await page.evaluate(() => window.__shared?.text || '')).includes('/waypoint?tab=classic&utm_source=share'), 'classic: shared link tagged ?tab=classic&utm_source=share');
    await page.click('#waypoint-summary-close');
    await page.waitForSelector('#waypoint-classic-again-btn', { timeout: 10000 }).catch(() => {});
    check((await page.textContent('#game-mount')).includes('Easy board solved (+20 points)'), 'classic: after the popup, "Easy board solved" + next / back buttons');

    await page.click('#waypoint-classic-again-btn');
    await page.waitForSelector('#waypoint-round-mount .wp-cell', { timeout: 60000 });
    const second = await boardOnScreen();
    check(!!second && second.id !== first.id, `classic: next board is one not solved yet (${second?.id} after ${first.id})`);
    await page.click('.waypoint-mode-tab[data-mode="classic"]');
    await page.waitForSelector('.waypoint-difficulty-btn', { timeout: 30000 });
    check(true, 'classic: switching tabs mid-round goes back to the picker');

    // ---------- Expedition data layer (in the page, so the rules apply) ----------
    const exp = await page.evaluate(async () => {
        const m = await import('/js/games/waypoint/waypoint-tournament-data.js');
        const { auth } = await import('/js/api/firebase-init.js');
        const uid = auth.currentUser.uid;
        const profile = { displayName: document.querySelector('.user-name-text')?.textContent.trim() || 'guest', kind: 'guest' };
        const list = await m.listActiveWaypointTournaments();
        const a = list.find((t) => t.name === 'Expedition A');
        const b = list.find((t) => t.name === 'Expedition B');
        const r = { listed: list.map((t) => t.name).sort().join(','), boards: a.boards.map((x) => x.size).join(',') };
        r.before = await m.getAttempt(a.id, uid);
        const started = await m.getOrStartAttempt(a.id, uid, profile);
        r.startIndex = started.currentPuzzleIndex;
        r.resumed = (await m.getOrStartAttempt(a.id, uid, profile)).currentPuzzleIndex;
        // Boards 1-3 solved, 4 timed out, 5 solved; board 2 is "retried" once.
        await m.recordBoardResult(a, uid, profile, { boardIndex: 0, passed: true, timeTakenSeconds: 12, tips: 0, trueNorth: true });
        await m.recordBoardResult(a, uid, profile, { boardIndex: 1, passed: true, timeTakenSeconds: 15, tips: 1 });
        const retry = await m.recordBoardResult(a, uid, profile, { boardIndex: 1, passed: true, timeTakenSeconds: 15, tips: 1 });
        r.retryIndex = retry.currentPuzzleIndex;
        r.earlyFinish = (await m.completeTournamentIfNeeded(uid, profile, a)).bonusAwarded;
        // A skip straight to board 5 must be refused by the rules.
        const fs = await import('https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js');
        const { db } = await import('/js/api/firebase-init.js');
        try {
            await fs.updateDoc(fs.doc(db, 'waypointTournamentAttempts', `${a.id}_${uid}`), { currentPuzzleIndex: 4 });
            r.skip = 'allowed';
        } catch (e) { r.skip = e.code; }
        await m.recordBoardResult(a, uid, profile, { boardIndex: 2, passed: true, timeTakenSeconds: 18, tips: 0, trueNorth: true });
        await m.recordBoardResult(a, uid, profile, { boardIndex: 3, passed: false, timeTakenSeconds: 20, tips: 2 });
        const last = await m.recordBoardResult(a, uid, profile, { boardIndex: 4, passed: true, timeTakenSeconds: 19, tips: 0 });
        r.over = m.expeditionIsOver(a, last);
        r.results = last.puzzleResults.map((x) => (x.passed ? 'P' : 'F')).join('');
        const done = await m.completeTournamentIfNeeded(uid, profile, a);
        r.bonusAwarded = done.bonusAwarded && done.completed;
        r.again = (await m.completeTournamentIfNeeded(uid, profile, a)).bonusAwarded;
        r.fb = await m.markSharedToFacebook(uid, a.id);
        r.fbAgain = await m.markSharedToFacebook(uid, a.id);
        r.friends = await m.markSharedWithFriends(uid, a.id);
        // Expedition B: all five solved = clean.
        await m.getOrStartAttempt(b.id, uid, profile);
        for (let i = 0; i < 5; i++) await m.recordBoardResult(b, uid, profile, { boardIndex: i, passed: true, timeTakenSeconds: 10 + i, tips: 0, trueNorth: true });
        r.cleanDone = (await m.completeTournamentIfNeeded(uid, profile, b)).bonusAwarded;
        r.aId = a.id;
        r.bId = b.id;
        return r;
    }).catch((e) => ({ error: e.message }));
    check(!exp.error, `expedition: data layer ran${exp.error ? `: ${exp.error}` : ''}`);
    check(exp.listed === 'Expedition A,Expedition B' && exp.boards === '5,6,7,8,8', `expedition: two active Expeditions, boards 5→8 (${exp.boards})`);
    check(exp.before === null && exp.startIndex === 0 && exp.resumed === 0, 'expedition: no attempt before; starts at board 1; a second start resumes');
    check(exp.retryIndex === 2, 'expedition: a retried board is returned as-is (still on board 3)');
    check(exp.earlyFinish !== true, 'expedition: no bonus before every board is played');
    check(exp.skip === 'permission-denied', `expedition: skipping boards refused by the rules (${exp.skip})`);
    check(exp.over === true && exp.results === 'PPPFP', `expedition: five boards recorded (${exp.results})`);
    check(exp.bonusAwarded === true && exp.again === true, 'expedition: bonus awarded once, the finish is retry-safe');
    check(exp.fb?.applied === true && exp.fb?.newScore === 120 && exp.fbAgain?.applied === false && exp.friends?.applied === true && exp.friends?.newScore === 130,
        `expedition: +20 then +10 shares on the bonus doc (100 → 120 → 130), a second +20 refused`);
    check(exp.cleanDone === true, 'expedition B: finished');

    const mine = await scoresOf(uid);
    const boardsA = mine.filter((d) => d.gameType === 'waypoint-tournament' && d.tournamentId === exp.aId).sort((x, y) => x.puzzleIndex - y.puzzleIndex);
    check(boardsA.length === 5 && boardsA.map((d) => d.score).join() === '30,30,30,10,30', `firestore: 5 board docs banked 30,30,30,10,30 (${boardsA.map((d) => d.score).join()})`);
    check(boardsA.every((d) => d.id === `${uid}_waypoint-tournament_${exp.aId}_${d.puzzleIndex}` && d.gameDate === `${exp.aId}_${d.puzzleIndex}` && d.scoreDate === today), 'firestore: board doc ids / gameDate keys / scoreDate');
    const bonusA = mine.find((d) => d.gameType === 'waypoint-tournament-bonus' && d.tournamentId === exp.aId) || {};
    check(bonusA.score === 130 && bonusA.completionBonus === 100 && bonusA.cleanExpedition === false && bonusA.cleanBonus === 0, `firestore: A bonus doc 100 (+30 shares) = 130, not clean (${bonusA.score})`);
    const bonusB = mine.find((d) => d.gameType === 'waypoint-tournament-bonus' && d.tournamentId === exp.bId) || {};
    check(bonusB.score === 125 && bonusB.cleanExpedition === true && bonusB.cleanBonus === 25, `firestore: B bonus doc 100 + 25 clean = 125 (${bonusB.score})`);
    const attemptA = fieldsOf(await fsGet(`waypointTournamentAttempts/${exp.aId}_${uid}`));
    check(attemptA.completed === true && attemptA.puzzlesPassed === 4 && attemptA.puzzlesFailed === 1 && attemptA.currentPuzzleIndex === 5, 'firestore: attempt A completed, 4 solved, 1 timed out');

    // ---------- Expedition screens, as a new guest ----------
    const context2 = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 });
    const p2 = await context2.newPage();
    p2.on('pageerror', (e) => { if (!emulatorChannel.test(e.message)) errors.push(`pageerror: ${e.message}`); });
    p2.on('console', (m) => {
        if (m.type() === 'error' && !emulatorChannel.test(m.text()) && !/Could not reach Cloud Firestore backend|favicon|fb-share|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(m.text())) errors.push(m.text());
    });
    await p2.goto(`${site}/waypoint?tab=tournament`, { waitUntil: 'domcontentloaded' });
    await p2.waitForSelector('#game-mount .play-gate', { timeout: 60000 });
    await p2.locator('#cookie-banner-decline').click({ timeout: 10000 }).catch(() => {});
    await p2.click('#game-mount [data-play-gate-start]');
    await p2.waitForSelector('.waypoint-expedition-card', { timeout: 60000 });
    const cards = await p2.$$eval('.waypoint-expedition-card', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
    check(cards.length === 2 && cards.every((t) => /5 Boards.*20 sec each.*\+100 Bonus.*Start/.test(t)), `list: two Expeditions, 5 boards, 20 sec each, +100, Start (${cards[0]})`);
    await p2.screenshot({ path: `${out}/${name}-x1-list.png`, fullPage: true });

    const expA = fieldsOf(await fsGet('waypointTournaments/expedition-a'));
    const drawOn = async (pg, solution) => {
        const center = async (idx) => {
            const box = await pg.locator(`#waypoint-round-mount .wp-cell[data-idx="${idx}"]`).boundingBox();
            return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        };
        let pt = await center(solution[0]);
        await pg.mouse.move(pt.x, pt.y);
        await pg.mouse.down();
        for (const idx of solution.slice(1)) {
            pt = await center(idx);
            await pg.mouse.move(pt.x, pt.y, { steps: 3 });
        }
        await pg.mouse.up();
    };
    const routeStates = (pg) => pg.$$eval('#game-mount .waypoint-route-stop', (els) => els.map((e) => (e.className.match(/waypoint-route-(passed|failed|current|ahead|flag)/) || [])[1]).join(','));

    await p2.click('[data-play-waypoint-expedition="expedition-a"]');
    for (let i = 0; i < 5; i++) {
        await p2.waitForSelector('#waypoint-round-mount .wp-cell', { timeout: 60000 });
        if (i === 0) {
            check((await p2.textContent('.waypoint-subtitle')).includes('Board 1 of 5') && await routeStates(p2) === 'current,ahead,ahead,ahead,ahead,flag', 'expedition: board 1, route shows pin 1 current and a flag');
            check(await p2.$eval('[data-wp-time]', (el) => /^0:(19|20)$/.test(el.textContent)), 'expedition: countdown starts from 0:20');
            await p2.screenshot({ path: `${out}/${name}-x2-board1.png`, fullPage: true });
        }
        if (i === 1) {
            await p2.waitForSelector('#waypoint-expedition-next-btn', { timeout: 40000 }); // board 2 runs out of time
        } else {
            await wait(400);
            await drawOn(p2, expA.boards[i].solution);
            if (i < 4) await p2.waitForSelector('#waypoint-expedition-next-btn', { timeout: 30000 });
        }
        if (i === 1) {
            check((await p2.textContent('#game-mount')).includes('Board 2 ran out of time (+10 points)') && await routeStates(p2) === 'passed,failed,current,ahead,ahead,flag',
                `expedition: board 2 timed out, +10, route ✓ ✕ then pin 3 current (${await routeStates(p2)})`);
            await p2.screenshot({ path: `${out}/${name}-x3-timed-out.png`, fullPage: true });
        }
        if (i < 4) await p2.click('#waypoint-expedition-next-btn');
    }
    await p2.waitForSelector('#waypoint-summary-modal', { timeout: 30000 }).catch(() => {});
    await wait(500);
    const finalModal = await p2.textContent('#waypoint-summary-modal').catch(() => '');
    check(/Expedition complete!/.test(finalModal) && /Total Score\s*\+230/.test(finalModal), `expedition: final popup, total +230 (4 × 30 + 10 + 100)`);
    check(finalModal.includes('Board 2: out of time') && finalModal.includes('Completion bonus') && !finalModal.includes('All five solved'), 'expedition: breakdown lists each board and the bonus, no clean bonus');
    await p2.screenshot({ path: `${out}/${name}-x4-summary.png` });
    const popupPage = context2.waitForEvent('page', { timeout: 10000 }).catch(() => null);
    await p2.click('#waypoint-share-community-btn');
    (await popupPage)?.close().catch(() => {});
    await p2.waitForFunction(() => /Total Score\s*\+250/.test(document.querySelector('#waypoint-summary-modal')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
    check(/Total Score\s*\+250/.test(await p2.textContent('#waypoint-summary-modal')), 'expedition: +20 community share, total +250');
    await p2.click('#waypoint-summary-close');
    check(await routeStates(p2) === 'passed,failed,passed,passed,passed,flag' && await p2.$('.waypoint-route-finished'), 'expedition: finished route ✓ ✕ ✓ ✓ ✓ with the flag reached');
    await p2.click('#waypoint-expedition-back-btn');
    await p2.waitForSelector('.waypoint-expedition-card', { timeout: 30000 });
    const doneBtn = await p2.$eval('[data-play-waypoint-expedition="expedition-a"]', (el) => ({ text: el.textContent.trim(), disabled: el.disabled }));
    check(doneBtn.text === 'Completed' && doneBtn.disabled, 'list: Expedition A shows Completed (disabled)');
    check(await p2.$$eval('.waypoint-expedition-card .waypoint-route', (els) => els.length) === 1, 'list: the played Expedition shows its route');
    const uid2 = await p2.evaluate(async () => (await import('/js/api/firebase-init.js')).auth.currentUser?.uid);
    const bonus2 = (await scoresOf(uid2)).find((d) => d.gameType === 'waypoint-tournament-bonus');
    check(bonus2?.score === 120 && bonus2?.cleanExpedition === false, `firestore: bonus doc 100 + 20 share = 120 (${bonus2?.score})`);
    await p2.screenshot({ path: `${out}/${name}-x5-list-after.png`, fullPage: true });

    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
