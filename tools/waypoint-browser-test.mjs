// Waypoint engine browser checks (T-201 – T-206, sessions WP-05 / WP-06): drives
// tools/waypoint-preview.html with real mouse, touch and keyboard input in the system Google Chrome
// AND in WebKit (Safari's engine), and saves screenshots.
// One-time setup (tools/node_modules is git-ignored; install both together, since a --no-save install
// removes packages it wasn't told about):
//   cd tools && npm i --no-save puppeteer-core@23.11.1 playwright@1.65.2 && npx playwright install webkit
// Run (from the repo root, with `python3 -m http.server 8123 --bind 127.0.0.1` serving the repo):
//   node tools/waypoint-browser-test.mjs <screenshot-dir> [chrome|webkit|both=both]
// Touch: Chrome gets real touch events (DevTools protocol); Playwright can't send touch drags to
// WebKit, so there the test sends touch-type pointer events -- a real phone is the owner's O-07.
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';

const out = process.argv[2] ?? '.';
const which = process.argv[3] ?? 'both';
const base = 'http://127.0.0.1:8123/tools/waypoint-preview.html';
let failures = 0;
let engineName = '';
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} [${engineName}] ${msg}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function run(browserType, name, launchOptions) {
    engineName = name;
    const browser = await browserType.launch(launchOptions);

    async function open(params, { viewport = { width: 1200, height: 900 }, mobile = false, reducedMotion = 'no-preference' } = {}) {
        const context = await browser.newContext({
            viewport,
            ...(mobile ? { isMobile: name === 'chrome', hasTouch: true, deviceScaleFactor: 2 } : {}),
            reducedMotion,
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        await page.goto(`${base}?${params}`, { waitUntil: 'networkidle' });
        await page.waitForSelector('.wp-cell');
        const puzzle = await page.evaluate(() => window.__puzzle);
        return { page, errors, puzzle, close: () => context.close() };
    }

    const center = async (page, idx) => {
        const box = await page.locator(`.wp-cell[data-idx="${idx}"]`).boundingBox();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const line = (page) => page.evaluate(() => window.__view.getLine());
    const nudge = async (page) => {
        const m = await page.$eval('[data-wp-message]', (el) => el.textContent.trim());
        await page.$eval('[data-wp-message]', (el) => { el.textContent = ''; });
        return m;
    };
    const setLine = (page, l) => page.evaluate((x) => window.__view.setLine(x), l);
    const reset = async (page) => { await page.evaluate(() => window.__view.clear()); await nudge(page); };
    const tap = async (page, idx) => { const p = await center(page, idx); await page.mouse.click(p.x, p.y); };
    async function mouseDraw(page, cells, { steps = 3 } = {}) {
        let p = await center(page, cells[0]);
        await page.mouse.move(p.x, p.y);
        await page.mouse.down();
        for (const c of cells.slice(1)) {
            p = await center(page, c);
            await page.mouse.move(p.x, p.y, { steps });
        }
        await page.mouse.up();
    }
    const keyFor = (size, from, to) => (to === from - size ? 'ArrowUp' : to === from + size ? 'ArrowDown' : to === from - 1 ? 'ArrowLeft' : 'ArrowRight');
    const result = (page) => page.evaluate(() => window.__result ?? null);
    const timeText = (page) => page.$eval('[data-wp-time]', (el) => el.textContent.trim());

    // ---------- Desktop, Daily 7x7: mouse, undo/clear, rules, solve animation ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=daily&seed=browser');
        const n = puzzle.size * puzzle.size;
        const sol = puzzle.solution;
        check(await page.locator('.wp-cell').count() === n && await page.locator('.wp-pin').count() === puzzle.checkpoints.length, `daily: ${n} tiles and ${puzzle.checkpoints.length} map pins drawn`);
        const widths = await page.$$eval('.wp-cell', (els) => els.map((e) => Math.round(e.getBoundingClientRect().width * 10)));
        const box = await page.locator('.wp-board').boundingBox();
        check(new Set(widths).size === 1 && Math.abs(box.width - box.height) < 1 && box.width > 500, `daily: board square (${Math.round(box.width)}×${Math.round(box.height)}), all tiles the same width`);
        await wait(1300);
        check(await timeText(page) === '0:00', 'stopwatch waits for the first touch');

        await tap(page, sol[5]);
        check(await nudge(page) === 'Start the line on 1.' && (await line(page)).length === 0, 'starting away from 1 is refused: "Start the line on 1."');
        await mouseDraw(page, sol.slice(0, 10));
        check(same(await line(page), sol.slice(0, 10)), 'mouse drag from 1 draws the line through 10 cells');
        check(await page.$eval('[data-wp-cells]', (el) => el.textContent) === `10/${n}`, 'cells counter follows the line');
        const reached = await page.$$eval('.wp-pin.wp-reached', (els) => els.map((e) => Number(e.dataset.pin)));
        const expectReached = puzzle.checkpoints.filter((c) => sol.slice(0, 10).includes(c.y * puzzle.size + c.x)).map((c) => c.n).sort((a, b) => a - b);
        check(same(reached.sort((a, b) => a - b), expectReached), `pins on the line are marked reached (${reached.join(', ')})`);
        await mouseDraw(page, [sol[9], sol[8], sol[7]]);
        check(same(await line(page), sol.slice(0, 8)), 'dragging back along the line takes cells off');
        await tap(page, sol[3]);
        check(same(await line(page), sol.slice(0, 4)), 'tapping a cell on the line cuts it back to there');
        await page.click('[data-wp-undo]');
        check((await line(page)).length === 8, 'Undo restores the line before the cut');
        await page.click('[data-wp-clear]');
        check((await line(page)).length === 0 && await page.locator('[data-wp-clear]').isDisabled(), '"Clear line" empties the line (and is then disabled)');
        await page.click('[data-wp-undo]');
        check((await line(page)).length === 8, 'Undo after Clear brings the line back');
        await wait(1100);
        check(await timeText(page) !== '0:00', `stopwatch runs after the first touch (${await timeText(page)})`);

        // A later pin out of order, if one sits beside the route before pin 2.
        await reset(page);
        const size = puzzle.size;
        const nb = (c) => [c - size, c + size, c % size ? c - 1 : -1, c % size < size - 1 ? c + 1 : -1].filter((v) => v >= 0 && v < n);
        const pin2Pos = sol.indexOf(puzzle.checkpoints.find((p) => p.n === 2).y * size + puzzle.checkpoints.find((p) => p.n === 2).x);
        let tested = false;
        for (let k = 0; k < pin2Pos && !tested; k++) {
            const later = nb(sol[k]).find((v) => puzzle.checkpoints.some((c) => c.y * size + c.x === v && c.n > 2));
            if (later === undefined) continue;
            await setLine(page, sol.slice(0, k + 1));
            await tap(page, later);
            const m = await nudge(page);
            check(/^Reach 2 before \d+\.$/.test(m) && (await line(page)).length === k + 1, `entering a later pin first is refused: "${m}"`);
            tested = true;
        }
        if (!tested) check(true, 'no later pin beside the route before 2 on this board (order rule covered by the solver tests)');

        // Fast drag along a straight run.
        await reset(page);
        let runStart = -1;
        for (let k = 1; k + 3 < n && runStart < 0; k++) {
            const d = sol[k + 1] - sol[k];
            if (sol[k + 2] - sol[k + 1] === d && sol[k + 3] - sol[k + 2] === d) runStart = k;
        }
        if (runStart > 0) {
            await setLine(page, sol.slice(0, runStart + 1));
            const a = await center(page, sol[runStart]);
            const b = await center(page, sol[runStart + 3]);
            await page.mouse.move(a.x, a.y);
            await page.mouse.down();
            await page.mouse.move(b.x, b.y, { steps: 1 });
            await page.mouse.up();
            check(same(await line(page), sol.slice(0, runStart + 4)), 'a fast drag along a straight run fills the cells it skipped');
        }

        // Solve with one long drag (this round used Clear, so no True North).
        await reset(page);
        await mouseDraw(page, sol, { steps: 2 });
        check(await page.evaluate(() => window.__view.isSolved()), `one drag through the whole route solves the board (${n} cells)`);
        const anim = await page.$eval('.wp-line', (el) => getComputedStyle(el).animationName);
        check(await page.$eval('.wp-board', (el) => el.classList.contains('wp-celebrate')) && anim === 'wp-draw-route', `solve animation runs (route draws itself: ${anim})`);
        check(await result(page) === null, 'onComplete waits for the animation');
        await wait(600);
        await page.screenshot({ path: `${out}/waypoint-${name}-daily-solving.png` });
        await wait(1700);
        const r = await result(page);
        check(r?.won === true && r.timedOut === false && r.clears >= 1 && r.trueNorth === false && r.tips === 0 && r.timeTakenSeconds >= 1, `onComplete once: ${JSON.stringify(r)}`);
        check(await page.locator('[data-wp-tip]').isDisabled() && await page.locator('[data-wp-undo]').isDisabled(), 'controls disabled after the solve');
        await tap(page, sol[0]);
        check((await line(page)).length === n, 'taps after solving change nothing');
        await page.screenshot({ path: `${out}/waypoint-${name}-daily-solved.png` });
        check(errors.length === 0, `daily: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
        await close();
    }

    // ---------- True North: a clean solve ----------
    {
        const { page, puzzle, close } = await open('difficulty=easy&seed=north');
        await mouseDraw(page, puzzle.solution, { steps: 2 });
        await wait(2300);
        const r = await result(page);
        check(r?.won && r.trueNorth === true && r.tips === 0 && r.clears === 0, 'a solve with no tips and no Clear is True North');
        check(/True North/.test(await page.$eval('[data-wp-message]', (el) => el.textContent)), 'True North is announced on the board');
        await close();
    }

    // ---------- Desktop, Hard 8x8: walls, keyboard, Route Tips ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=hard&seed=browser');
        const { size, solution: sol, walls } = puzzle;
        const n = size * size;
        check(await page.locator('.wp-wall').count() === walls.length, `hard: ${walls.length} walls drawn`);
        let crossed = false;
        for (const w of walls) {
            const a = w.y * size + w.x;
            const b = w.side === 'right' ? a + 1 : a + size;
            const [from, to] = sol.indexOf(a) < sol.indexOf(b) ? [a, b] : [b, a];
            const k = sol.indexOf(from);
            if (k <= 0) continue;
            await setLine(page, sol.slice(0, k + 1));
            await tap(page, to);
            const m = await nudge(page);
            check(m === 'A wall blocks that way.' && (await line(page)).length === k + 1, `crossing a wall is refused: "${m}"`);
            crossed = true;
            break;
        }
        if (!crossed) check(false, 'hard: found a wall to test');
        await reset(page);

        await page.focus('.wp-board');
        await page.keyboard.press('Enter');
        for (let k = 1; k < 6; k++) await page.keyboard.press(keyFor(size, sol[k - 1], sol[k]));
        check(same(await line(page), sol.slice(0, 6)), 'keyboard: Enter starts on 1, arrows extend the line');
        await page.keyboard.press(keyFor(size, sol[5], sol[4]));
        check((await line(page)).length === 5, 'keyboard: an arrow back along the line takes the last cell off');
        await page.keyboard.press('Backspace');
        check((await line(page)).length === 4, 'keyboard: Backspace takes a cell off');
        await page.keyboard.press('ControlOrMeta+z');
        check((await line(page)).length === 5, 'keyboard: Ctrl/⌘+Z undoes');
        const live = await page.$eval('[data-wp-live]', (el) => el.textContent);
        check(/Line ends at row \d+, column \d+\. \d+ of 64 cells\./.test(live), `keyboard moves are announced: "${live}"`);

        // Route Tip from a line that has left the route.
        const k = 5;
        const off = (await page.evaluate(() => window.__view.getLine()));
        const wrongNext = [off[k - 1] - size, off[k - 1] + size, off[k - 1] - 1, off[k - 1] + 1].find((v) => v >= 0 && v < n && v !== sol[k] && !off.includes(v) && Math.abs((v % size) - (off[k - 1] % size)) <= 1);
        let wentOff = false;
        if (wrongNext !== undefined) {
            await page.evaluate((v) => { try { window.__view.setLine([...window.__view.getLine(), v]); return true; } catch { return false; } }, wrongNext);
            wentOff = (await line(page)).length === k + 1;
        }
        await page.click('[data-wp-tip]');
        const tipLine = await line(page);
        const tipText = await page.$eval('[data-wp-tip-text]', (el) => el.textContent);
        check(tipLine.every((c, i) => c === sol[i]) && tipLine.length > k, `a Route Tip draws the next stretch (${tipLine.length} cells, all on the route)`);
        if (wentOff) check(/^The line left the route after row \d+, column \d+, so it has been cut back to there\./.test(tipText), `an off-route line is cut back and the tip says so: "${tipText.slice(0, 70)}…"`);
        check(await page.locator('.wp-tip').isVisible() && tipText.length > 20, `the tip panel shows the reason: "${tipText}"`);
        check(await page.locator('.wp-hint').count() >= 1 && await page.$eval('[data-wp-tips]', (el) => el.textContent) === '1', 'tip cells highlighted, tips counter 1');
        await page.screenshot({ path: `${out}/waypoint-${name}-hard-tip.png` });
        await page.focus('.wp-board');
        const fromHere = (await line(page)).length;
        await page.keyboard.press(keyFor(size, sol[fromHere - 1], sol[fromHere]));
        check(!(await page.locator('.wp-tip').isVisible()) && await page.locator('.wp-hint').count() === 0, 'the next move hides the tip and its highlight');
        for (let j = fromHere + 1; j < n; j++) await page.keyboard.press(keyFor(size, sol[j - 1], sol[j]));
        await wait(2300);
        const r = await result(page);
        check(r?.won && r.tips === 1 && r.trueNorth === false, `keyboard finishes an 8x8 Hard board; result counts the tip (${JSON.stringify(r)})`);
        check(errors.length === 0, `hard: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
        await close();
    }

    // ---------- Expedition countdown ----------
    {
        const { page, close } = await open('difficulty=easy&seed=exp&mode=expedition&time=2');
        check((await page.$eval('.wp-stats', (el) => el.textContent)).includes('Board 1 of 5'), 'expedition: round label in the stats bar');
        await wait(3600);
        const r = await result(page);
        check(r?.won === false && r.timedOut === true && await timeText(page) === '0:00', `expedition: countdown ends the round (${JSON.stringify(r)})`);
        check(await page.locator('[data-wp-tip]').isDisabled(), 'expedition: board and controls locked after time runs out');
        await close();
    }

    // ---------- Reduced motion ----------
    {
        const { page, puzzle, close } = await open('difficulty=easy&seed=calm', { reducedMotion: 'reduce' });
        await mouseDraw(page, puzzle.solution, { steps: 2 });
        const anim = await page.$eval('.wp-line', (el) => getComputedStyle(el).animationName);
        check(anim === 'none', 'reduced motion: the route does not animate');
        await close();
    }

    // ---------- Phone 360 px, Hard 8x8: touch ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=hard&seed=phone', { viewport: { width: 360, height: 780 }, mobile: true });
        const sol = puzzle.solution;
        const box = await page.locator('.wp-board').boundingBox();
        const tile = await page.locator('.wp-cell').first().boundingBox();
        check(box.width <= 360 && box.width >= 330 && tile.width >= 36, `360 px phone: 8x8 board ${Math.round(box.width)} px wide, tiles ${Math.round(tile.width)} px`);
        const docWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        check(docWidth <= 360, `360 px phone: nothing wider than the screen (${docWidth} px)`);
        const tops = await page.$$eval('.wp-control-btn', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
        check(new Set(tops).size === 1, '360 px phone: Undo, Clear line and Route Tip fit on one row');
        const points = [];
        for (const c of sol.slice(0, 12)) points.push(await center(page, c));
        if (name === 'chrome') {
            const cdp = await page.context().newCDPSession(page);
            const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
            await touch('touchStart', points[0]);
            for (let i = 1; i < points.length; i++) {
                for (let s = 1; s <= 3; s++) await touch('touchMove', { x: points[i - 1].x + ((points[i].x - points[i - 1].x) * s) / 3, y: points[i - 1].y + ((points[i].y - points[i - 1].y) * s) / 3 });
            }
            await touch('touchEnd');
        } else {
            await page.evaluate((pts) => {
                const board = document.querySelector('.wp-board');
                const fire = (type, p) => board.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, button: 0 }));
                fire('pointerdown', pts[0]);
                for (let i = 1; i < pts.length; i++) {
                    for (let s = 1; s <= 3; s++) fire('pointermove', { x: pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * s) / 3, y: pts[i - 1].y + ((pts[i].y - pts[i - 1].y) * s) / 3 });
                }
                fire('pointerup', pts[pts.length - 1]);
            }, points);
        }
        check(same(await line(page), sol.slice(0, 12)), `360 px phone: a touch drag draws the line through 12 cells${name === 'webkit' ? ' (touch pointer events)' : ''}`);
        check(await page.evaluate(() => window.scrollY) === 0, '360 px phone: drawing does not scroll the page');
        await page.click('[data-wp-tip]');
        await page.screenshot({ path: `${out}/waypoint-${name}-phone-hard.png`, fullPage: true });
        check(errors.length === 0, `phone: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
        await close();
    }

    // ---------- Every size renders square ----------
    {
        const { page, errors, close } = await open('difficulty=easy&seed=sizes');
        for (const [difficulty, size] of [['easy', 5], ['medium', 6], ['daily', 7], ['hard', 8], ['hard', 10]]) {
            await page.goto(`${base}?difficulty=${difficulty}&size=${size}&seed=sizes`, { waitUntil: 'networkidle' });
            const ok = await page.evaluate((s) => {
                const cells = [...document.querySelectorAll('.wp-cell')].map((e) => e.getBoundingClientRect());
                const w = new Set(cells.map((r) => Math.round(r.width)));
                const h = new Set(cells.map((r) => Math.round(r.height)));
                return cells.length === s * s && w.size === 1 && h.size === 1 && [...w][0] === [...h][0];
            }, size);
            check(ok, `${size}x${size}: square, equal tiles`);
        }
        check(errors.length === 0, 'sizes: no console errors');
        await close();
    }

    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
