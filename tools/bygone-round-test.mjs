// Bygone round browser checks (T-203 – T-205; session BY-09): drives tools/bygone-preview.html (the
// whole round: stats, Era Clue, timer, motion, one result) in the system Google Chrome and in WebKit.
// Setup and server as for bygone-browser-test.mjs:
//   node tools/bygone-round-test.mjs <screenshot-dir> [chrome|webkit|both=both]
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const which = process.argv[3] ?? 'both';
const base = 'http://127.0.0.1:8123/tools/bygone-preview.html';
const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { centuryLabel } = await import(`${repo}/src/js/games/bygone/bygone-bank.js`);
let failures = 0;
let engineName = '';
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} [${engineName}] ${msg}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(browserType, name, launchOptions) {
    engineName = name;
    const browser = await browserType.launch(launchOptions);
    async function open(params, { reducedMotion = 'no-preference', viewport = { width: 1000, height: 1000 } } = {}) {
        const context = await browser.newContext({ viewport, reducedMotion });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        await page.goto(`${base}?${params}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('.bg-card');
        return { page, errors, close: () => context.close() };
    }
    const order = (page) => page.evaluate(() => window.__board.getOrder());
    const info = (page) => page.evaluate(() => ({
        yr: Object.fromEntries(window.__set.events.map((e) => [e.id, e.year])),
        want: window.__set.events.map((e) => e.year).sort((a, b) => a - b),
    }));
    const tap = (page, slot) => page.locator(`.bg-card[data-card-slot="${slot}"]`).click();
    async function fixAll(page) {
        const { yr, want } = await info(page);
        for (let s = 0; s < 6; s++) {
            const o = await order(page);
            if (yr[o[s]] === want[s]) continue;
            const j = o.findIndex((id, k) => k > s && yr[id] === want[s]);
            await tap(page, s);
            await tap(page, j);
        }
    }
    const text = (page, sel) => page.textContent(sel);

    // 1. Stopwatch starts with the first move, not on load.
    let { page, errors, close } = await open('seed=r1');
    await wait(1300);
    check(await text(page, '[data-bg-time]') === '0:00', 'the clock waits for the first move');
    await tap(page, 0); await tap(page, 0);
    await wait(1400);
    check(await text(page, '[data-bg-time]') !== '0:00', `the clock runs after the first tap (${await text(page, '[data-bg-time]')})`);
    check(await text(page, '[data-bg-checks]') === '3' && await text(page, '[data-bg-clues]') === '0', 'stats: 3 checks, 0 clues');

    // 2. Era Clue.
    const before = await order(page);
    const { yr } = await info(page);
    await page.click('[data-bg-clue]');
    check(await page.$('.bg-board.bg-asking') !== null && /Tap the card/.test(await text(page, '[data-bg-message]')), 'Era Clue asks for a card');
    await tap(page, 2);
    const chip = await page.textContent('.bg-card[data-card-slot="2"] .bg-clue');
    check(chip === centuryLabel(yr[before[2]]), `the card shows its century (${chip})`);
    check(await text(page, '[data-bg-clues]') === '1' && JSON.stringify(await order(page)) === JSON.stringify(before) && !(await page.$('.bg-card.bg-selected')),
        'the clue is counted; the card isn\u2019t moved or picked up');
    check(new RegExp(`happened in the ${chip}`).test(await text(page, '[data-bg-message]')), 'the clue is said in words too');
    await tap(page, 2); await tap(page, 4);
    check(await page.textContent('.bg-card[data-card-slot="4"] .bg-clue') === chip && !(await page.$('.bg-card[data-card-slot="2"] .bg-clue')), 'the clue moves with its card');
    await page.click('[data-bg-clue]'); await tap(page, 4);
    check(await text(page, '[data-bg-clues]') === '1' && /already shows/.test(await text(page, '[data-bg-message]')), 'the same card isn\u2019t charged twice');
    await page.click('[data-bg-clue]');
    await page.focus('.bg-card[data-card-slot="1"]');
    await page.keyboard.press('Escape');
    check(!(await page.$('.bg-board.bg-asking')) && await text(page, '[data-bg-clues]') === '1', 'Escape cancels a clue without charging');

    // 3. A check, then a locked card refused for a clue, then solve.
    await page.click('[data-bg-check]');
    await wait(450);
    check(await text(page, '[data-bg-checks]') === '2' && /on the right date \u2014 2 checks left/.test(await text(page, '[data-bg-message]')), 'after a check: 2 checks left, and how many are right');
    const locked = await page.$$eval('.bg-card.bg-locked', (els) => els.map((e) => Number(e.dataset.cardSlot)));
    if (locked.length) {
        await page.click('[data-bg-clue]');
        await tap(page, locked[0]);
        check(await page.$('.bg-board.bg-asking') !== null && await text(page, '[data-bg-clues]') === '1', 'a locked card can\u2019t take a clue (still waiting)');
        await page.click('[data-bg-clue]');
        check(!(await page.$('.bg-board.bg-asking')), 'pressing Era Clue again cancels the wait');
    } else check(true, '(no card locked on the first check -- locked-card clue skipped)');
    await fixAll(page);
    await page.click('[data-bg-check]');
    await wait(200);
    check(await page.$('.bg-board.bg-celebrate') !== null && /All six/.test(await text(page, '[data-bg-message]')), 'a solve: "All six on the right dates!" and the reveal');
    check(await page.$eval('.bg-slot:nth-child(3) .bg-pin', (el) => getComputedStyle(el).animationName) === 'bg-pin-light', 'the pins light up in turn');
    check(await page.$eval('[data-bg-clue]', (el) => el.disabled), 'Era Clue is off once the set is over');
    await page.waitForFunction(() => window.__result, null, { timeout: 5000 }).catch(() => {});
    const r1 = await page.evaluate(() => window.__result);
    check(r1?.won === true && r1.checksUsed === 2 && r1.clues === 1 && r1.correct === 6 && r1.spotOn === false && r1.timedOut === false && r1.timeTakenSeconds >= 1,
        `one result after the reveal (${JSON.stringify(r1)})`);
    await page.screenshot({ path: `${out}/${name}-r1-solved.png`, fullPage: true });
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await close();

    // 4. Spot On: solved on the first check with no clues.
    ({ page, errors, close } = await open('seed=r2'));
    await fixAll(page);
    await page.click('[data-bg-check]');
    await page.waitForFunction(() => window.__result, null, { timeout: 5000 }).catch(() => {});
    const r2 = await page.evaluate(() => window.__result);
    check(r2?.spotOn === true && r2.checksUsed === 1 && /Spot On!/.test(await text(page, '[data-bg-message]')), `Spot On on a first-check solve (${JSON.stringify(r2)})`);
    await close();

    // 5. Out of checks: partial result.
    ({ page, errors, close } = await open('seed=r3'));
    for (let i = 0; i < 3; i++) { await page.click('[data-bg-check]'); await wait(450); }
    await page.waitForFunction(() => window.__result, null, { timeout: 5000 }).catch(() => {});
    const r3 = await page.evaluate(() => window.__result);
    const lockedAtEnd = await page.$$eval('.bg-card.bg-locked', (els) => els.length);
    check(r3?.won === false && r3.checksUsed === 3 && r3.correct === lockedAtEnd && r3.timedOut === false && /Out of checks/.test(await text(page, '[data-bg-message]')),
        `out of checks: not won, ${r3?.correct} right (for partial credit)`);
    await close();

    // 6. Odyssey: the countdown runs from the start and time up ends the set.
    ({ page, errors, close } = await open('seed=r4&mode=odyssey&time=3'));
    check(/Set 1 of 5/.test(await text(page, '.bg-stats')) && /0:0[23]/.test(await text(page, '[data-bg-time]')), 'Odyssey: round label and a countdown from 0:03');
    await page.waitForFunction(() => window.__result, null, { timeout: 8000 }).catch(() => {});
    const r4 = await page.evaluate(() => window.__result);
    check(r4?.timedOut === true && r4.won === false && r4.timeTakenSeconds === 3, `time up ends the set (${JSON.stringify(r4)})`);
    check(await text(page, '[data-bg-time]') === '0:00' && /Time\u2019s up/.test(await text(page, '[data-bg-message]')) && (await page.$$('.bg-card-detail')).length === 6, 'time up shows 0:00, says so and reveals the answer');
    const o4 = await order(page); await tap(page, 0); await tap(page, 1);
    check(JSON.stringify(await order(page)) === JSON.stringify(o4), 'no moves after time up');
    await page.screenshot({ path: `${out}/${name}-r2-odyssey-timeout.png`, fullPage: true });
    check(errors.length === 0, `no console errors (Odyssey)${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await close();

    // 7. Reduced motion: no reveal animation.
    ({ page, errors, close } = await open('seed=r5', { reducedMotion: 'reduce' }));
    await fixAll(page);
    await page.click('[data-bg-check]');
    await wait(200);
    check(await page.$eval('.bg-slot:nth-child(3) .bg-pin', (el) => getComputedStyle(el).animationName) === 'none', 'reduced motion: no pin animation');
    await close();

    // 8. destroy() before the result: nothing is sent.
    ({ page, errors, close } = await open('seed=r6'));
    await fixAll(page);
    await page.click('[data-bg-check]');
    await page.evaluate(() => window.__round.destroy());
    await wait(2300);
    check(await page.evaluate(() => window.__result === undefined) && (await page.$$('.bg-card')).length === 0, 'a destroyed round sends no result and clears its box');
    await close();

    // 9. Phone screenshot of a round in progress, with a clue.
    ({ page, errors, close } = await open('seed=r7', { viewport: { width: 360, height: 780 } }));
    await page.click('[data-bg-clue]'); await tap(page, 3);
    await page.click('[data-bg-check]'); await wait(500);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(overflow <= 0, `no sideways scroll at 360 px (${overflow})`);
    await page.screenshot({ path: `${out}/${name}-r3-phone.png`, fullPage: true });
    await close();

    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
