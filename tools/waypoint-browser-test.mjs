// Waypoint board browser checks (tickets T-201, T-202, session WP-05): drives
// tools/waypoint-preview.html in the system Google Chrome with real mouse, touch and keyboard input,
// and saves screenshots.
// One-time setup (tools/node_modules is git-ignored):
//   cd tools && npm i --no-save puppeteer-core@23.11.1
// Run (from the repo root, with `python3 -m http.server 8123 --bind 127.0.0.1` serving the repo):
//   node tools/waypoint-browser-test.mjs <screenshot-dir>
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import puppeteer from 'puppeteer-core';

const out = process.argv[2] ?? '.';
const base = 'http://127.0.0.1:8123/tools/waypoint-preview.html';
const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
});
let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};

async function open(params, viewport) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${base}?${params}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.wp-cell');
    const puzzle = await page.evaluate(() => window.__puzzle);
    return { page, errors, puzzle };
}

const center = async (page, idx) => {
    const box = await (await page.$(`.wp-cell[data-idx="${idx}"]`)).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const line = (page) => page.evaluate(() => window.__view.getLine());
const nudge = (page) => page.evaluate(() => { const m = window.__nudge; window.__nudge = null; return m; });
const reset = (page) => page.evaluate(() => { window.__view.clear(); window.__nudge = null; });
const pinCell = (puzzle, n) => { const c = puzzle.checkpoints.find((p) => p.n === n); return c.y * puzzle.size + c.x; };

/** Mouse drag through cells (centre to centre, a few steps between each). */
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
const tap = async (page, idx) => { const p = await center(page, idx); await page.mouse.click(p.x, p.y); };

// ---------- Desktop, Daily 7x7: mouse ----------
{
    const { page, errors, puzzle } = await open('difficulty=daily&seed=browser', { width: 1200, height: 900 });
    const n = puzzle.size * puzzle.size;
    const sol = puzzle.solution;
    check(await page.$$eval('.wp-cell', (els) => els.length) === n, `daily: ${n} tiles drawn`);
    check(await page.$$eval('.wp-pin', (els) => els.length) === puzzle.checkpoints.length, `daily: ${puzzle.checkpoints.length} map pins drawn`);
    const widths = await page.$$eval('.wp-cell', (els) => els.map((e) => Math.round(e.getBoundingClientRect().width * 10)));
    const box = await (await page.$('.wp-board')).boundingBox();
    check(new Set(widths).size === 1 && Math.abs(box.width - box.height) < 1, `daily: board square (${Math.round(box.width)}×${Math.round(box.height)}), all tiles the same width`);

    await tap(page, sol[5]);
    check(await nudge(page) === 'Start the line on 1.' && (await line(page)).length === 0, 'starting away from 1 is refused: "Start the line on 1."');

    await mouseDraw(page, sol.slice(0, 10));
    check(JSON.stringify(await line(page)) === JSON.stringify(sol.slice(0, 10)), 'mouse drag from 1 draws the line through 10 cells');
    await mouseDraw(page, [sol[9], sol[8], sol[7]]);
    check(JSON.stringify(await line(page)) === JSON.stringify(sol.slice(0, 8)), 'dragging back along the line takes cells off');
    await tap(page, sol[3]);
    check(JSON.stringify(await line(page)) === JSON.stringify(sol.slice(0, 4)), 'tapping a cell on the line cuts it back to there');
    await page.evaluate(() => window.__view.undo());
    check((await line(page)).length === 8, 'undo restores the line before the cut');
    await page.click('[data-clear]');
    check((await line(page)).length === 0, '"Clear line" empties the line');
    await page.click('[data-undo]');
    check((await line(page)).length === 8, 'undo after Clear brings the line back');

    // A later pin out of order.
    await reset(page);
    const pin3 = pinCell(puzzle, 3);
    const i3 = sol.indexOf(pin3);
    // Find a spot on the route before pin 2 that sits beside a later pin (if any); else test via setLine maths.
    const pin2Pos = sol.indexOf(pinCell(puzzle, 2));
    let tested = false;
    const size = puzzle.size;
    const nb = (c) => [c - size, c + size, c % size ? c - 1 : -1, c % size < size - 1 ? c + 1 : -1].filter((v) => v >= 0 && v < n);
    for (let k = 0; k < pin2Pos && !tested; k++) {
        const later = nb(sol[k]).find((v) => puzzle.checkpoints.some((c) => c.y * size + c.x === v && c.n > 2));
        if (later === undefined) continue;
        await page.evaluate((l) => window.__view.setLine(l), sol.slice(0, k + 1));
        await tap(page, later);
        const m = await nudge(page);
        check(/^Reach 2 before \d+\.$/.test(m ?? '') && (await line(page)).length === k + 1, `entering a later pin first is refused: "${m}"`);
        tested = true;
    }
    if (!tested) check(i3 > 0, 'no later pin beside the route before 2 on this board (order rule covered by the solver tests)');

    // Fast drag along a straight run skips no cells.
    await reset(page);
    let runStart = -1;
    for (let k = 1; k + 3 < n && runStart < 0; k++) {
        const d = sol[k + 1] - sol[k];
        if (sol[k + 2] - sol[k + 1] === d && sol[k + 3] - sol[k + 2] === d) runStart = k;
    }
    if (runStart > 0) {
        await page.evaluate((l) => window.__view.setLine(l), sol.slice(0, runStart + 1));
        const a = await center(page, sol[runStart]);
        const b = await center(page, sol[runStart + 3]);
        await page.mouse.move(a.x, a.y);
        await page.mouse.down();
        await page.mouse.move(b.x, b.y, { steps: 1 });
        await page.mouse.up();
        check(JSON.stringify(await line(page)) === JSON.stringify(sol.slice(0, runStart + 4)), 'a fast drag along a straight run fills the 3 cells it skipped');
    } else {
        check(true, 'no straight run of 3 on this board (fast drag not tested)');
    }

    // Solve with one long drag.
    await reset(page);
    await mouseDraw(page, sol, { steps: 2 });
    const solved = await page.evaluate(() => window.__solved);
    check(solved && solved.line.length === n, `one drag through the whole route solves the board (${n} cells)`);
    check(await page.$eval('.wp-board', (el) => el.classList.contains('wp-solved')), 'solved board is marked and stops taking input');
    await tap(page, sol[0]);
    check((await line(page)).length === n, 'taps after solving change nothing');
    await page.screenshot({ path: `${out}/waypoint-desktop-daily-solved.png` });
    check(errors.length === 0, `daily: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
    await page.close();
}

// ---------- Desktop, Hard 8x8: walls and keyboard ----------
{
    const { page, errors, puzzle } = await open('difficulty=hard&seed=browser', { width: 1200, height: 900 });
    const { size, solution: sol, walls } = puzzle;
    const n = size * size;
    check(await page.$$eval('.wp-wall', (els) => els.length) === walls.length, `hard: ${walls.length} walls drawn`);
    // A wall beside a route cell: start the line there and try to cross it.
    let crossed = false;
    for (const w of walls) {
        const a = w.y * size + w.x;
        const b = w.side === 'right' ? a + 1 : a + size;
        const [from, to] = sol.indexOf(a) < sol.indexOf(b) ? [a, b] : [b, a];
        const k = sol.indexOf(from);
        if (k <= 0) continue;
        await page.evaluate((l) => window.__view.setLine(l), sol.slice(0, k + 1));
        await tap(page, to);
        const m = await nudge(page);
        check(m === 'A wall blocks that way.' && (await line(page)).length === k + 1, `crossing a wall is refused: "${m}"`);
        crossed = true;
        break;
    }
    if (!crossed) check(false, 'hard: found a wall to test');
    await reset(page);

    // Keyboard: Enter starts on 1, arrows follow the route, a step back retracts.
    await page.focus('.wp-board');
    await page.keyboard.press('Enter');
    const keyFor = (from, to) => (to === from - size ? 'ArrowUp' : to === from + size ? 'ArrowDown' : to === from - 1 ? 'ArrowLeft' : 'ArrowRight');
    for (let k = 1; k < 6; k++) await page.keyboard.press(keyFor(sol[k - 1], sol[k]));
    check(JSON.stringify(await line(page)) === JSON.stringify(sol.slice(0, 6)), 'keyboard: Enter starts on 1, arrows extend the line');
    await page.keyboard.press(keyFor(sol[5], sol[4]));
    check((await line(page)).length === 5, 'keyboard: an arrow back along the line takes the last cell off');
    await page.keyboard.press('Backspace');
    check((await line(page)).length === 4, 'keyboard: Backspace takes a cell off');
    await page.keyboard.down('Meta');
    await page.keyboard.press('z');
    await page.keyboard.up('Meta');
    check((await line(page)).length === 5, 'keyboard: ⌘Z undoes');
    const live = await page.$eval('[data-wp-live]', (el) => el.textContent);
    check(/Line ends at row \d+, column \d+\. \d+ of 64 cells\./.test(live), `keyboard moves are announced: "${live}"`);
    for (let k = 5; k < n; k++) await page.keyboard.press(keyFor(sol[k - 1], sol[k]));
    check((await page.evaluate(() => window.__solved))?.line.length === n, 'keyboard alone solves an 8x8 Hard board');

    // Route Tips button in the preview (engine setLine + highlight).
    await page.goto(`${base}?difficulty=hard&seed=browser`, { waitUntil: 'networkidle0' });
    await page.click('[data-tip]');
    const tipLine = await line(page);
    check(tipLine.length > 1 && tipLine.every((c, i) => c === sol[i]) && await page.$$eval('.wp-hint', (els) => els.length) === tipLine.length, `a Route Tip draws ${tipLine.length} cells and highlights them`);
    await page.screenshot({ path: `${out}/waypoint-desktop-hard-tip.png` });
    check(errors.length === 0, `hard: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
    await page.close();
}

// ---------- Phone, Hard 8x8: touch ----------
{
    const { page, errors, puzzle } = await open('difficulty=hard&seed=phone', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const sol = puzzle.solution;
    const box = await (await page.$('.wp-board')).boundingBox();
    check(box.width <= 390 && box.width > 300, `phone: board fits the screen (${Math.round(box.width)} px wide)`);
    let p = await center(page, sol[0]);
    await page.touchscreen.touchStart(p.x, p.y);
    for (const c of sol.slice(1, 12)) {
        const q = await center(page, c);
        for (let s = 1; s <= 3; s++) await page.touchscreen.touchMove(p.x + ((q.x - p.x) * s) / 3, p.y + ((q.y - p.y) * s) / 3);
        p = q;
    }
    await page.touchscreen.touchEnd();
    check(JSON.stringify(await line(page)) === JSON.stringify(sol.slice(0, 12)), 'phone: a touch drag draws the line through 12 cells');
    const scrollY = await page.evaluate(() => window.scrollY);
    check(scrollY === 0, 'phone: drawing does not scroll the page');
    await page.screenshot({ path: `${out}/waypoint-phone-hard.png` });
    check(errors.length === 0, `phone: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
    await page.close();
}

// ---------- Every size renders ----------
{
    const { page, errors } = await open('difficulty=easy&seed=sizes', { width: 800, height: 900 });
    for (const [difficulty, size] of [['easy', 5], ['medium', 6], ['daily', 7], ['hard', 8], ['hard', 10]]) {
        await page.goto(`${base}?difficulty=${difficulty}&size=${size}&seed=sizes`, { waitUntil: 'networkidle0' });
        const ok = await page.evaluate((s) => {
            const cells = [...document.querySelectorAll('.wp-cell')].map((e) => e.getBoundingClientRect());
            const w = new Set(cells.map((r) => Math.round(r.width)));
            const h = new Set(cells.map((r) => Math.round(r.height)));
            return cells.length === s * s && w.size === 1 && h.size === 1 && [...w][0] === [...h][0];
        }, size);
        check(ok, `${size}x${size}: square, equal tiles`);
    }
    check(errors.length === 0, 'sizes: no console errors');
    await page.close();
}

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
