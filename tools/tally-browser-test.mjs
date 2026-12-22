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
import { neighboursOf, legalJoins, joinValue, applyJoin } from '../src/js/games/tally/tally-solver.js';
import { generatePuzzle } from '../src/js/games/tally/tally-generator.js';
import { nudge } from '../src/js/games/tally/tally-hints.js';
import { mulberry32 } from '../src/js/utils/helpers.js';

// A Medium board and a few joins after which the target can't be made any more (for the "back" Nudge).
function findStuck() {
    const rand = mulberry32(5);
    for (let s = 0; s < 400; s++) {
        const p = generatePuzzle({ difficulty: 'medium', seed: `stuck-${s}` });
        let tiles = p.tiles.slice();
        const played = [];
        for (let k = 0; k < 3; k++) {
            const legal = legalJoins(tiles, p.size).filter((j) => j.value !== p.target);
            const j = legal[Math.floor(rand() * legal.length)];
            played.push({ from: j.from, to: j.to, op: j.op });
            tiles = applyJoin(tiles, j);
            const n = nudge(p, played);
            if (n.kind === 'back' && n.proven) return { seed: `stuck-${s}`, played, keep: n.keep };
        }
    }
    throw new Error('no stuck board found');
}
const STUCK = findStuck();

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

    // ---------- The round: clock, Nudges, Bullseye, Restart ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=daily&seed=round');
        check(await page.locator('.ta-stats').count() === 1 && (await page.textContent('[data-ta-time]')).trim() === '0:00', 'round: stats bar, clock waits for the first tap');
        check(await page.locator('[data-ta-undo]').isDisabled() && await page.locator('[data-ta-restart]').isDisabled(), 'Undo and Restart start disabled');
        await page.click('[data-ta-nudge]');
        check((await page.textContent('[data-ta-nudges]')).trim() === '1', 'a Nudge is counted');
        const first = puzzle.solution[0];
        check(await page.locator(`.ta-tile.ta-hint-from[data-idx="${first.from}"]`).count() === 1
            && await page.locator(`.ta-tile.ta-hint-to[data-idx="${first.to}"]`).count() === 1
            && await page.locator(`.ta-op.ta-hint[data-op="${first.op}"]`).count() === 1, 'the Nudge marks the two tiles and the operator');
        const text = (await page.textContent('[data-ta-nudge-text]')).trim();
        check(await page.locator('.ta-nudge').isVisible() && text.includes(`tap the ${puzzle.tiles[first.from]}`), `the Nudge sentence shows ("${text}")`);
        await doJoin(page, first);
        check(!(await page.locator('.ta-nudge').isVisible()) && await page.locator('.ta-hint-from').count() === 0, 'the next join hides the Nudge');
        check((await page.textContent('[data-ta-joins]')).trim() === '1', 'joins counted');
        await wait(1300);
        check((await page.textContent('[data-ta-time]')).trim() !== '0:00', 'the clock runs after the first tap');
        // follow Nudges to the end
        for (let k = 0; k < 6 && !(await page.evaluate(() => window.__view.isSolved())); k++) {
            await page.click('[data-ta-nudge]');
            const from = await page.getAttribute('.ta-hint-from', 'data-idx');
            const to = await page.getAttribute('.ta-hint-to', 'data-idx');
            const op = await page.getAttribute('.ta-op.ta-hint', 'data-op');
            await doJoin(page, { from: Number(from), to: Number(to), op });
        }
        await page.waitForFunction(() => window.__result, null, { timeout: 5000 });
        const r = await page.evaluate(() => window.__result);
        check(r.won && !r.bullseye && r.nudges === puzzle.solution.length && r.joins === puzzle.solution.length, `Nudges alone solve it (${r.nudges} Nudges); no Bullseye`);
        check((await page.textContent('[data-ta-message]')).includes('Solved'), 'the end message shows');
        await page.screenshot({ path: `${out}/tally-${name}-round-nudge.png` });
        check(errors.length === 0, 'round: no console errors');
        await close();
    }
    {
        const { page, errors, puzzle, close } = await open('difficulty=hard&seed=bullseye');
        const legal = legalJoins(puzzle.tiles, puzzle.size).find((j) => j.value !== puzzle.target);
        await doJoin(page, legal);
        await page.click('[data-ta-undo]');
        check((await page.evaluate(() => window.__view.getJoins())).length === 0, 'Undo button undoes');
        for (const j of puzzle.solution) await doJoin(page, j);
        await page.waitForFunction(() => window.__result, null, { timeout: 5000 });
        const r = await page.evaluate(() => window.__result);
        check(r.won && r.bullseye && r.nudges === 0 && r.restarts === 0, 'solved with an undo but no Nudge or Restart: Bullseye');
        check(/Bullseye/.test(await page.textContent('[data-ta-message]')), 'the Bullseye message shows');
        check(await page.locator('.ta-board.ta-celebrate').count() === 1 && await page.locator('[data-ta-nudge]').isDisabled(), 'celebrate, controls locked');
        await page.screenshot({ path: `${out}/tally-${name}-round-bullseye.png` });
        check(errors.length === 0, 'bullseye: no console errors');
        await close();
    }
    {
        const { page, errors, puzzle, close } = await open('difficulty=daily&seed=restart');
        await doJoin(page, puzzle.solution[0]);
        await page.click('[data-ta-restart]');
        check(JSON.stringify(await tiles(page)) === JSON.stringify(puzzle.tiles), 'Restart goes back to the start');
        for (const j of puzzle.solution) await doJoin(page, j);
        await page.waitForFunction(() => window.__result, null, { timeout: 5000 });
        const r = await page.evaluate(() => window.__result);
        check(r.won && !r.bullseye && r.restarts === 1, 'a Restart loses the Bullseye');
        check(errors.length === 0, 'restart: no console errors');
        await close();
    }
    // ---------- A Nudge that goes back ----------
    {
        const { page, errors, close } = await open(`difficulty=medium&seed=${STUCK.seed}`);
        for (const j of STUCK.played) await page.evaluate((x) => window.__view.join(x.from, x.to, x.op), j);
        await page.click('[data-ta-nudge]');
        const text = (await page.textContent('[data-ta-nudge-text]')).trim();
        check((await joins(page)).length === STUCK.keep && /can’t make .* any more/.test(text), `a stuck board: the Nudge goes back to ${STUCK.keep} joins ("${text.slice(0, 60)}…")`);
        await page.click('[data-ta-undo]');
        check((await joins(page)).length === STUCK.played.length, 'Undo after a back Nudge returns to the stuck board');
        check(errors.length === 0, 'back Nudge: no console errors');
        await close();
    }
    // ---------- Number Run countdown ----------
    {
        const { page, errors, close } = await open('difficulty=daily&seed=run&mode=run&time=3');
        check((await page.textContent('.ta-round-label')).includes('Board 1 of 5') && (await page.textContent('.ta-stat-label')).includes('Left'), 'Number Run: round label and "Left"');
        await page.waitForFunction(() => window.__result, null, { timeout: 8000 });
        const r = await page.evaluate(() => window.__result);
        check(r.timedOut && !r.won && r.timeTakenSeconds === 3, 'the countdown runs out: timed out');
        check(/Time’s up/.test(await page.textContent('[data-ta-message]')) && await page.locator('.ta-board.ta-locked').count() === 1, '"Time’s up!" and the board locks');
        check(errors.length === 0, 'run: no console errors');
        await close();
    }
    // ---------- Reduced motion ----------
    {
        const { page, errors, puzzle, close } = await open('difficulty=daily&seed=motion', { reducedMotion: 'reduce' });
        await doJoin(page, puzzle.solution[0]);
        const anim = await page.$eval(`.ta-tile[data-idx="${puzzle.solution[0].to}"]`, (e) => getComputedStyle(e).animationName);
        check(anim === 'none', 'reduced motion: no pop animation');
        check(errors.length === 0, 'motion: no console errors');
        await close();
    }
    {
        const { page, puzzle, close } = await open('difficulty=daily&seed=motion');
        await doJoin(page, puzzle.solution[0]);
        const anim = await page.$eval(`.ta-tile[data-idx="${puzzle.solution[0].to}"]`, (e) => getComputedStyle(e).animationName);
        check(anim === 'ta-pop', 'the answer pops in');
        await close();
    }
    {
        const { page, close } = await open('difficulty=hard&seed=phone-round', { viewport: { width: 360, height: 740 }, mobile: true });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(!overflow, 'phone: the round fits 360 px');
        await page.screenshot({ path: `${out}/tally-${name}-phone-round.png`, fullPage: true });
        await close();
    }

    await browser.close();
}

if (which === 'chrome' || which === 'both') await run(chromium, 'chrome', { channel: 'chrome', headless: true });
if (which === 'webkit' || which === 'both') await run(webkit, 'webkit', { headless: true });
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
