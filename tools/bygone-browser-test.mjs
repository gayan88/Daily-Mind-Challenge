// Bygone board browser checks (T-201, T-202; session BY-08): drives tools/bygone-preview.html in the
// system Google Chrome and in WebKit (Safari's engine) and saves screenshots.
// Setup as for waypoint-browser-test.mjs (tools/node_modules with playwright + WebKit). Run from the
// repo root with `python3 -m http.server 8123 --bind 127.0.0.1` serving the repo:
//   node tools/bygone-browser-test.mjs <screenshot-dir> [chrome|webkit|both=both]
// Touch drags are sent as touch-type pointer events (Playwright can't send touch moves to WebKit);
// a real phone is the owner's play-test. Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const which = process.argv[3] ?? 'both';
const base = 'http://127.0.0.1:8123/tools/bygone-preview.html';
const boardOnly = 'board=1&';
let failures = 0;
let engineName = '';
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} [${engineName}] ${msg}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(browserType, name, launchOptions) {
    engineName = name;
    const browser = await browserType.launch(launchOptions);

    async function open(seed, { viewport = { width: 1100, height: 900 }, mobile = false } = {}) {
        const context = await browser.newContext({ viewport, ...(mobile ? { hasTouch: true, isMobile: name === 'chrome', deviceScaleFactor: 2 } : {}) });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        await page.goto(`${base}?${boardOnly}seed=${seed}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('.bg-card');
        return { page, errors, close: () => context.close() };
    }
    const order = (page) => page.evaluate(() => window.__board.getOrder());
    const years = (page) => page.$$eval('.bg-year', (els) => els.map((e) => e.textContent));
    const yearOf = (page) => page.evaluate(() => Object.fromEntries(window.__set.events.map((e) => [e.id, e.year])));
    const slotYears = (page) => page.evaluate(() => window.__set.events.map((e) => e.year).sort((a, b) => a - b));
    const center = async (page, slot) => {
        const b = await page.locator(`.bg-card[data-card-slot="${slot}"]`).boundingBox();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const tap = (page, slot) => page.locator(`.bg-card[data-card-slot="${slot}"]`).click();
    /** Swaps cards until every slot listed in `slots` holds its right event (by year). */
    async function fix(page, slots) {
        const yr = await yearOf(page);
        const want = await slotYears(page);
        for (const s of slots) {
            const o = await order(page);
            if (yr[o[s]] === want[s]) continue;
            const j = o.findIndex((id, k) => k !== s && yr[id] === want[s] && !(slots.includes(k) && yr[o[k]] === want[k]));
            await tap(page, s);
            await tap(page, j);
        }
    }

    // 1. Render.
    let { page, errors, close } = await open('t1');
    const ys = await years(page);
    const want = await slotYears(page);
    check(ys.length === 6 && (await page.$$('.bg-card')).length === 6, 'six date pins and six cards');
    check(JSON.stringify(want) === JSON.stringify([...want].sort((a, b) => a - b)), 'dates run earliest to latest');
    const yr = await yearOf(page);
    const o0 = await order(page);
    check(o0.filter((id, i) => yr[id] === want[i]).length <= 1, 'at most one card starts on its right date');
    check(await page.textContent('[data-bg-left]') === '3 checks left', '"3 checks left" shown');

    // 2. Tap one card, then another: they swap.
    await tap(page, 0);
    check(await page.$eval('.bg-card[data-card-slot="0"]', (el) => el.classList.contains('bg-selected')), 'tap picks a card up');
    await tap(page, 1);
    let o1 = await order(page);
    check(o1[0] === o0[1] && o1[1] === o0[0], 'tapping a second card swaps them');
    await tap(page, 2); await tap(page, 2);
    check(!(await page.$('.bg-card.bg-selected')) && JSON.stringify(await order(page)) === JSON.stringify(o1), 'tapping the same card twice puts it down');

    // 3. Mouse drag onto another card swaps.
    const a = await center(page, 2);
    const b = await center(page, 4);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(a.x, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    check(await page.$eval('.bg-card[data-card-slot="4"]', (el) => el.classList.contains('bg-drop-target')), 'dragging over a card marks it as the drop target');
    await page.mouse.up();
    let o2 = await order(page);
    check(o2[2] === o1[4] && o2[4] === o1[2], 'mouse drag swaps the two cards');
    const short = await center(page, 3);
    await page.mouse.move(short.x, short.y); await page.mouse.down(); await page.mouse.move(short.x + 3, short.y + 2); await page.mouse.up();
    check(await page.$eval('.bg-card[data-card-slot="3"]', (el) => el.classList.contains('bg-selected')), 'a tiny drag counts as a tap');
    await tap(page, 3);

    // 4. Keyboard: Enter picks up, ArrowDown moves, Enter puts down.
    const before = await order(page);
    await page.focus('.bg-card[data-card-slot="1"]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    const announced = await page.textContent('[data-bg-live]');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    const after = await order(page);
    check(after[3] === before[1] && after[1] === before[2] && after[2] === before[3], 'keyboard moves a card two places down');
    check(await page.evaluate(() => document.activeElement?.dataset.cardSlot) === '3', 'focus follows the moved card');
    check(/Moved/.test(announced), 'moves are announced');

    // 5. Check: exactly the first two right → they lock; locked cards can't move.
    await fix(page, [0, 1]);
    const o5 = await order(page);
    const rightNow = o5.map((id, i) => yr[id] === want[i]);
    await page.click('[data-bg-check]');
    await wait(500);
    const lockedSlots = await page.$$eval('.bg-card.bg-locked', (els) => els.map((e) => Number(e.dataset.cardSlot)));
    check(JSON.stringify(lockedSlots) === JSON.stringify(rightNow.map((r, i) => (r ? i : -1)).filter((i) => i >= 0)) && lockedSlots.includes(0) && lockedSlots.includes(1),
        `a check locks exactly the cards on their right dates (${lockedSlots.join(',')})`);
    check(await page.textContent('[data-bg-left]') === '2 checks left', '"2 checks left" after one check');
    await tap(page, 0); await tap(page, 5);
    check((await order(page))[0] === o5[0], 'a locked card can\u2019t be swapped');
    await tap(page, 5); // put card 5 back down (the tap on the locked card was refused, so 5 was picked up)
    check(!(await page.$('.bg-card.bg-selected')), 'nothing left picked up');
    await page.screenshot({ path: `${out}/${name}-b1-checked.png`, fullPage: true });

    // 6. Solve.
    await fix(page, [0, 1, 2, 3, 4, 5]);
    await page.click('[data-bg-check]');
    await wait(300);
    const fin = await page.evaluate(() => window.__finished);
    check(fin?.won === true && fin.correct === 6 && fin.checksUsed === 2, `solved on the 2nd check (${JSON.stringify(fin)})`);
    check((await page.$$('.bg-card.bg-locked')).length === 6 && (await page.$$('.bg-card-detail')).length === 6, 'all six locked, each shows its detail line');
    check(await page.$eval('[data-bg-check]', (el) => el.disabled), 'Check is off once solved');
    await page.screenshot({ path: `${out}/${name}-b2-solved.png`, fullPage: true });
    check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await close();

    // 7. Out of checks: the answer is shown and the wrong ones marked.
    ({ page, errors, close } = await open('t2'));
    for (let i = 0; i < 3; i++) { await page.click('[data-bg-check]'); await wait(450); }
    const lost = await page.evaluate(() => window.__finished);
    check(lost?.won === false && lost.checksUsed === 3, `three checks without a solve ends the set (${JSON.stringify(lost)})`);
    const yr2 = await yearOf(page);
    const want2 = await slotYears(page);
    const shown = await order(page);
    check(shown.every((id, i) => yr2[id] === want2[i]), 'the right answer is shown');
    check((await page.$$('.bg-card.bg-missed')).length === 6 - lost.correct, 'the cards that were wrong are marked');
    await page.screenshot({ path: `${out}/${name}-b3-out-of-checks.png`, fullPage: true });
    check(errors.length === 0, `no console errors (out of checks)${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await close();

    // 8. Phone, 360 px: layout and a touch drag.
    ({ page, errors, close } = await open('t3', { viewport: { width: 360, height: 740 }, mobile: true }));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(overflow <= 0, `no sideways scroll at 360 px (${overflow})`);
    const boardBox = await page.locator('.bg-board').boundingBox();
    check(boardBox.height < 700, `board fits a phone screen (${Math.round(boardBox.height)} px tall)`);
    const t0 = await order(page);
    const p1 = await center(page, 0);
    const p2 = await center(page, 3);
    await page.evaluate(({ p1, p2 }) => {
        const el = document.querySelector('.bg-card[data-card-slot="0"]');
        const ev = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
        ev('pointerdown', p1.x, p1.y);
        for (let k = 1; k <= 6; k++) ev('pointermove', p1.x, p1.y + ((p2.y - p1.y) * k) / 6);
        ev('pointerup', p2.x, p2.y);
    }, { p1, p2 });
    const t1 = await order(page);
    check(t1[0] === t0[3] && t1[3] === t0[0], 'a touch drag swaps cards on a phone');
    const pinX = await page.$$eval('.bg-pin', (els) => els.map((e) => Math.round(e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2)));
    const railX = await page.$eval('.bg-slots', (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el, '::before'); return Math.round(r.left + parseFloat(s.left) + parseFloat(s.width) / 2); });
    check(pinX.every((x) => Math.abs(x - railX) <= 2), `the golden rail runs through every pin (rail ${railX}, pins ${[...new Set(pinX)].join(',')})`);
    await page.screenshot({ path: `${out}/${name}-b4-phone.png`, fullPage: true });
    check(errors.length === 0, `no console errors (phone)${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await close();

    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
