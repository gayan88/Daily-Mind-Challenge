// Tally engine browser checks (T-201 – T-206, sessions TA-05 / TA-06): drives tools/tally-preview.html
// with real mouse, touch and keyboard input in the system Google Chrome AND in WebKit (Safari's
// engine), and saves screenshots.
// One-time setup (tools/node_modules is git-ignored; install both together, since a --no-save install
// removes packages it wasn't told about):
//   cd tools && npm i --no-save puppeteer-core@23.11.1 playwright@1.65.2 && npx playwright install webkit
// Run (from the repo root, with `python3 -m http.server 8123 --bind 127.0.0.1` serving the repo):
//   node tools/tally-browser-test.mjs <screenshot-dir> [chrome|webkit|both=both]
// Prints PASS/FAIL per check; exits non-zero on any FAIL.
import { chromium, webkit } from 'playwright';
import { neighboursOf, legalJoins, joinValue } from '../src/js/games/tally/tally-solver.js';

const out = process.argv[2] ?? '.';
const which = process.argv[3] ?? 'both';
const base = 'http://127.0.0.1:8123/tools/tally-preview.html';
let failures = 0;
let engineName = '';
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} [${engineName}] ${msg}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
        await page.waitForSelector('.ta-tile');
        const puzzle = await page.evaluate(() => window.__puzzle);
        return { page, errors, puzzle, close: () => context.close() };
    }
    const tiles = (page) => page.evaluate(() => window.__view.getTiles());
    const joins = (page) => page.evaluate(() => window.__view.getJoins());
    const msg = async (page) => {
        const sel = (await page.$('[data-ta-message]')) ? '[data-ta-message]' : '[data-msg]';
        const m = await page.$eval(sel, (el) => el.textContent.trim());
        await page.$eval(sel, (el) => { el.textContent = ''; });
        return m;
    };
    const clickTile = (page, i) => page.click(`.ta-tile[data-idx="${i}"]`);
    const clickOp = (page, op) => page.click(`.ta-op[data-op="${op}"]`);
    async function doJoin(page, j, how = 'click') {
        if (how === 'tap') {
            await page.locator(`.ta-tile[data-idx="${j.from}"]`).tap();
            await page.locator(`.ta-op[data-op="${j.op}"]`).tap();
            await page.locator(`.ta-tile[data-idx="${j.to}"]`).tap();
        } else {
            await clickTile(page, j.from); await clickOp(page, j.op); await clickTile(page, j.to);
        }
    }

    // ---------- Board: render, select, refuse, join, undo ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=daily&seed=board&board=1');
        const n = puzzle.size * puzzle.size;
        check(await page.locator('.ta-tile').count() === n, `daily: ${n} tiles drawn`);
        check((await page.textContent('[data-ta-target]')).trim() === String(puzzle.target), 'target shown');
        const sizes = await page.$$eval('.ta-tile', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
        check(new Set(sizes.map((s) => s.join('x'))).size === 1 && sizes[0][0] === sizes[0][1], `tiles square and equal (${sizes[0].join('×')})`);

        await clickOp(page, '+');
        check(/Pick a tile first/.test(await msg(page)), 'an operator before a tile: "Pick a tile first."');

        // pick the centre (4 neighbours), then +
        await clickTile(page, 4);
        check(await page.locator('.ta-tile.ta-sel').count() === 1, 'a tapped tile lifts');
        await clickTile(page, 4);
        check(await page.locator('.ta-tile.ta-sel').count() === 0, 'tapping it again drops it');
        await clickTile(page, 4);
        await clickTile(page, 0);
        check((await page.getAttribute('.ta-tile.ta-sel', 'data-idx')) === '0', 'tapping another tile before an operator moves the lift');
        await clickTile(page, 4);
        await clickOp(page, '+');
        const near = neighboursOf(puzzle.tiles, puzzle.size, 4).sort().join();
        const glow = (await page.$$eval('.ta-tile.ta-near', (els) => els.map((e) => Number(e.dataset.idx)))).sort().join();
        check(glow === near, `after an operator the neighbours glow (${glow})`);
        check(await page.locator('.ta-tile.ta-far').count() === n - 1 - near.split(',').length, 'the other tiles dim');
        await clickTile(page, 0); // a corner is not the centre's neighbour
        check(/Only a neighbour/.test(await msg(page)) && (await joins(page)).length === 0, 'a far tile is refused with the neighbour sentence');

        await clickTile(page, 1);
        const after = await tiles(page);
        check(after[4] === null && after[1] === puzzle.tiles[4] + puzzle.tiles[1], 'join: the answer lands on the second tile, the first cell empties');
        check(await page.locator('.ta-empty').count() === 1, 'the empty cell shows as an outline');
        const line = (await page.textContent('.ta-working li')).trim();
        check(line === `${puzzle.tiles[4]} + ${puzzle.tiles[1]} = ${puzzle.tiles[4] + puzzle.tiles[1]}`, `the working shows "${line}"`);

        // across the gap: 1 (top middle) and 7 (bottom middle) are now neighbours
        await clickTile(page, 7); await clickOp(page, '×');
        check(await page.locator('.ta-tile.ta-near[data-idx="1"]').count() === 1, 'an empty cell doesn’t block: the tile across it glows');
        await page.keyboard.press('Escape');
        check(await page.locator('.ta-tile.ta-sel').count() === 0, 'Escape drops the selection');

        // a refused ÷ (if this board has a pair that doesn't divide) and a refused 0
        const cur = await tiles(page);
        const pairs = [];
        cur.forEach((v, i) => { if (v !== null) for (const j of neighboursOf(cur, puzzle.size, i)) pairs.push([i, j]); });
        const bad = pairs.find(([i, j]) => joinValue(cur[i], cur[j], '÷') === null && cur[i] !== cur[j]);
        if (bad) {
            await doJoin(page, { from: bad[0], to: bad[1], op: '÷' });
            check(/divide exactly/.test(await msg(page)) && (await joins(page)).length === 1, 'an inexact ÷ is refused');
            check(await page.locator('.ta-tile.ta-sel').count() === 1, 'the selection stays after a refusal');
            await page.keyboard.press('Escape');
        }

        await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
        check(JSON.stringify(await tiles(page)) === JSON.stringify(puzzle.tiles) && await page.locator('.ta-working li').count() === 0, 'Ctrl/⌘+Z undoes the join');
        await page.screenshot({ path: `${out}/tally-${name}-board.png` });
        check(errors.length === 0, `board: no console errors${errors.length ? ` (${errors[0]})` : ''}`);
        await close();
    }

    // ---------- Solve by mouse ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=daily&seed=solve&board=1');
        for (const j of puzzle.solution) await doJoin(page, j);
        const r = await page.evaluate(() => window.__result);
        check(r?.won && r.joins.length === puzzle.solution.length, `solved by mouse in ${puzzle.solution.length} joins`);
        const hit = await page.$eval('.ta-tile.ta-hit', (e) => e.textContent.trim()).catch(() => null);
        check(hit === String(puzzle.target), 'the winning tile turns gold');
        await clickTile(page, puzzle.tiles.findIndex((v, i) => (r ? true : i)));
        check((await page.evaluate(() => window.__view.isSolved())) && await page.locator('.ta-board.ta-locked').count() === 1, 'the board locks once solved');
        await page.screenshot({ path: `${out}/tally-${name}-solved.png` });
        check(errors.length === 0, 'solve: no console errors');
        await close();
    }

    // ---------- Keyboard ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=hard&seed=keys&board=1');
        const size = puzzle.size;
        await page.focus('.ta-tile[data-idx="0"]');
        await page.keyboard.press('ArrowRight');
        check(await page.evaluate(() => document.activeElement.dataset.idx) === '1', 'ArrowRight moves to the next tile');
        await page.keyboard.press('ArrowDown');
        check(await page.evaluate(() => document.activeElement.dataset.idx) === String(1 + size), 'ArrowDown moves down');
        await page.keyboard.press('Enter');
        await page.keyboard.press('+');
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('Enter');
        const t = await tiles(page);
        check(t[1 + size] === null && t[1] === puzzle.tiles[1] + puzzle.tiles[1 + size], 'Enter, +, arrow, Enter makes a join');
        check(/row 1, column 2/.test(await page.textContent('[data-ta-live]')), 'the join is announced for screen readers');
        await page.keyboard.press('ArrowDown');
        check(await page.evaluate(() => document.activeElement.dataset.idx) === String(1 + 2 * size), 'arrows skip the empty cell');
        await page.keyboard.press('Backspace');
        check(JSON.stringify(await tiles(page)) === JSON.stringify(puzzle.tiles), 'Backspace undoes');
        // x and / keys pick × and ÷
        await page.focus('.ta-tile[data-idx="0"]');
        await page.keyboard.press('Enter');
        await page.keyboard.press('x');
        check((await page.getAttribute('.ta-op.ta-sel', 'data-op')) === '×', 'x picks ×');
        await page.keyboard.press('/');
        check((await page.getAttribute('.ta-op.ta-sel', 'data-op')) === '÷', '/ picks ÷');
        check(errors.length === 0, 'keyboard: no console errors');
        await close();
    }

    // ---------- Phone: touch, 4×4 on 360 px ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=hard&seed=phone&board=1', { viewport: { width: 360, height: 740 }, mobile: true });
        const w = await page.$eval('.ta-tile', (e) => e.getBoundingClientRect().width);
        check(w >= 56, `4×4 tiles on a 360 px phone are ${Math.round(w)} px (≥ 56)`);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(!overflow, 'no sideways scroll on a phone');
        for (const j of puzzle.solution) await doJoin(page, j, 'tap');
        const r = await page.evaluate(() => window.__result);
        check(r?.won, `solved by touch (${puzzle.solution.length} joins)`);
        await page.screenshot({ path: `${out}/tally-${name}-phone.png` });
        check(errors.length === 0, 'phone: no console errors');
        await close();
    }

    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
