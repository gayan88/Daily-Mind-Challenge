// The new game page look on the 8 games besides Sudoku (tools/game-page-test.mjs covers Sudoku and the
// shared parts in depth), in system Chrome or WebKit against the local emulators: every screen of each
// game (Daily, Classic, run, popup, done) with its real board: text >= 16px, tap targets >= 48px, no
// sideways scroll, badge bar, card, popup and done screen. Only a round's result is made up (the page's
// own code does the rest). From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/game-looks-test.mjs <screenshot-dir> [chrome|webkit] [game,game]"
import { readFileSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { useFirebaseFiles } from './firebase-files.mjs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isGameLaunched } from '../src/js/progression/game-registry.js';
import { datesOfWeek, mondayOf } from '../src/js/games/splotch/splotch-painting.js';
import { buildPatchwork, generatePuzzle } from '../src/js/games/quilt/quilt-generator.js';

const PICTURES = JSON.parse(readFileSync(new URL('./daily-pictures.json', import.meta.url)));
const out = process.argv[2] ?? '.';
const only = process.argv[3];
const site = 'http://127.0.0.1:5002';
const tools = dirname(fileURLToPath(import.meta.url));
const today = new Date().toLocaleDateString('en-CA');
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };

// ---- Content
for (const g of ['pounce', 'waypoint', 'tally', 'bygone']) execFileSync('node', [join(tools, `${g}-emulator-seed.mjs`)], { stdio: 'ignore' });
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
        : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v });
async function put(path, data) {
    const res = await fetch(`http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: enc(data).mapValue.fields }) });
    if (!res.ok) throw new Error(`${path}: ${await res.text()}`);
}
const HEART = ['0110001100', '1111011110', '1111111111', '1111111111', '1111111111', '0111111110', '0011111100', '0001111000', '0000110000', '0000000000'];
const picture = { palette: ['#f4ebd9', '#c2415b'], pixels: HEART };
const groups = [
    ['Things with keys', ['PIANO', 'KEYBOARD', 'MAP', 'JANITOR']], ['Breakfast foods', ['PANCAKES', 'OATMEAL', 'CEREAL', 'TOAST']],
    ['Weather', ['THUNDERSTORM', 'DRIZZLE', 'BLIZZARD', 'FOG']], ['Musical instruments', ['TROMBONE', 'CLARINET', 'HARPSICHORD', 'CELLO']],
].map(([name, words]) => ({ name, words }));
const words = ['ROSE', 'TULIP', 'DAISY', 'ORCHID', 'SUNFLOWER', 'LAVENDER', 'MARIGOLD', 'PEONY', 'VIOLET', 'LILY'];
const daily = {
    wordleDailyWords: { word: 'plant' },
    wordsearchDailyPuzzles: { theme: 'In the garden', words },
    connectionsDailyPuzzles: { groups },
    quiltDailyPuzzles: generatePuzzle({ title: 'Heart', difficulty: 'medium', ...picture }),
};
for (const [col, puzzle] of Object.entries(daily)) {
    await put(`${col}/_meta`, { totalCount: 1, firstDate: today, lastDate: today });
    await put(`${col}/${today}`, { challengeNumber: 1, ...puzzle });
}
// Splotch: this week's painting.
const [paintingHead, ...paintingDays] = readFileSync(new URL('../content/splotch/sit-only/weeks-2026-12.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|').map((c) => c.trim()));
for (const [i, date] of datesOfWeek(mondayOf(today)).entries()) {
    const [word, shape, at, line] = paintingDays[i];
    await put(`wordleDailyWords/${date}`, { challengeNumber: 1, word: 'plant', splotch: { word, shape, at: at.split(',').map(Number), line, file: paintingHead[1], title: paintingHead[2] } });
}
await put(`dailyPictures/${today}`, { file: PICTURES[0].file, title: 'Snowy village' });
for (const difficulty of ['easy', 'medium', 'hard']) {
    await put(`wordsearchClassicPuzzles/${difficulty}`, { theme: 'In the garden', words, difficulty });
    await put(`connectionsClassicPuzzles/${difficulty}`, { groups, difficulty });
    await put(`quiltClassicPuzzles/${difficulty}`, generatePuzzle({ title: 'Heart', difficulty, ...picture }));
}
const run1 = { name: 'Winter Warm-up', active: true };
await put('wordleTournaments/t1', { ...run1, words: ['PLANT', 'STONE', 'BRICK'], timePerWordSeconds: 180, bonusPoints: 50 });
await put('wordsearchTournaments/t1', { ...run1, puzzles: [{ theme: 'Flowers', words }, { theme: 'Garden', words }], completionBonus: 50 });
await put('connectionsTournaments/t1', { ...run1, puzzles: [{ groups }, { groups }], timePerPuzzleSeconds: 240, bonusPoints: 50 });
await put('quiltTournaments/t1', { ...run1, completionBonus: 50, ...buildPatchwork({ title: 'Heart', ...picture }) });

const WON = {
    won: true, attempts: 3, guessStates: [['absent', 'correct', 'present', 'absent', 'absent'], Array(5).fill('correct')], guessHistory: [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3]],
    guesses: [true, true, true, true], mistakes: 0, timeTakenSeconds: 200, wordsFound: 10, totalWords: 10, perfect: true, undos: 0, removals: 0, tips: 0, clears: 0,
    trueNorth: true, joins: 3, nudges: 0, restarts: 0, bullseye: true, checksUsed: 1, correct: 6, clues: 0, spotOn: true, settled: true,
};
const GAMES = {
    wordle: { path: 'splotch', label: 'Splotch', cls: 'wordle', run: 'tournaments', praise: 'Solved in 3 tries!', number: '1 in 3 tries or less' },
    wordsearch: { label: 'Word Search', cls: 'wordsearch', run: 'tournament', praise: null, number: '20 words found' },
    connections: { path: 'skyglow', label: 'Skyglow', cls: 'cx', run: 'tournaments', praise: 'No mistakes!', number: '2 without mistakes', fold: true },
    quilt: { label: 'Quilt', cls: 'quilt', run: 'tournament', praise: 'Perfect Stitch!', number: '2 Perfect Stitch', fold: true, scene: /Your finished quilt/ },
    pounce: { label: 'Pounce', cls: 'pounce', run: 'tournament', praise: 'Purrfect!', number: '2 Purrfect', fold: true, scene: /\w/ },
    waypoint: { label: 'Waypoint', cls: 'waypoint', run: 'tournament', praise: 'True North!', number: '2 True North', fold: true },
    tally: { label: 'Tally', cls: 'tally', run: 'tournament', praise: 'Bullseye!', number: '2 Bullseye', fold: true },
    bygone: { label: 'Bygone', cls: 'bygone', run: 'tournament', praise: 'Spot On!', number: '2 Spot On', fold: true },
};

async function run(name, launch) {
    const browser = await launch();
    const oneGame = async (id) => {
        const { path = id, label, cls, run: runMode, praise, number, fold, scene } = GAMES[id];
        const T = `${name} ${id}:`;
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await useFirebaseFiles(context);
        await context.addInitScript(() => { localStorage.setItem('dmc_cookie_consent', 'rejected'); localStorage.setItem('dmc_save_popup_closed', '3'); });
        // The real board, plus window.finishRound() to end it with a win.
        await context.route(/\/js\/games\/(\w+)\/\1-engine\.js/, async (route) => {
            const res = await route.fetch();
            const code = (await res.text()).replace(/export function (play\w+Round)\(/, (_, fn) => `export function ${fn}(options) {
                window.finishRound = (r) => { delete window.finishRound; return options.onComplete({ ...${JSON.stringify(WON)}, ...r }); };
                return original${fn}(options);
            }\nfunction original${fn}(`);
            await route.fulfill({ response: res, body: code });
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(e.message); });
        await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });
        await page.evaluate(async (id) => {
            await (await import('/js/utils/guest-start.js')).startGuestSession();
            const { auth } = await import('/js/api/firebase-init.js');
            const { loadSessionProfile } = await import('/js/auth/user-profile.js');
            for (let left = 3; ; left--) {
                try { await loadSessionProfile(auth.currentUser); break; } catch (err) { if (!left || err.code !== 'unavailable') throw err; }
                await new Promise((r) => setTimeout(r, 800));
            }
            await (await import('/js/progression/picture-data.js')).saveSlots(auth.currentUser.uid, [id, 'sudoku', '', '']);
        }, id);
        const text = (sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ').trim());
        const shot = (state, options = {}) => page.screenshot({ path: `${out}/look-${name}-${id}-${state}.png`, ...options });
        const readable = (root) => page.evaluate((root) => {
            const bad = []; // seven day buttons side by side can't be 48 px wide on a small phone
            for (const e of document.querySelectorAll(`${root} *`)) {
                const r = e.getBoundingClientRect();
                if (!e.checkVisibility() || !r.width) continue;
                const cls = `.${[...e.classList].join('.')}` === '.' ? `${e.tagName}<.${e.parentElement.className}` : `.${[...e.classList].join('.')}`;
                const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
                const size = parseFloat(getComputedStyle(e).fontSize);
                // Long words in Skyglow's sky, and on small phones the labels under a
                // run's steps and Quilt's numbers, are as big as their place allows.
                const least = e.matches('.sg-board text') ? 11 : innerWidth < 360 && e.matches('[class$="-label"], .qt-clue') ? 13 : 16;
                if (own && size < least && !e.closest('[aria-hidden="true"], .pn-dog-z')) bad.push(`text ${cls} ${size}`);
                if (e.matches('a, button, summary, input') && !e.closest('label') && Math.min(r.height, r.width) < (innerWidth < 390 && e.matches('.sp-week button') ? 37 : e.closest('[class*="board"], [class*="grid"]') ? 24 : 47.5)) bad.push(`tap ${cls} ${Math.round(r.width)}x${Math.round(r.height)}`);
                if (r.right > innerWidth + 1) bad.push(`wide ${cls} ${Math.round(r.right)}`);
            }
            if (document.documentElement.scrollWidth > innerWidth) bad.push('page scrolls sideways');
            return [...new Set(bad)].join(', ');
        }, root);
        const look = async (state, root = '.game-section', widths = [390, 320]) => {
            for (const width of widths) {
                await page.setViewportSize({ width, height: width < 390 ? 640 : width > 700 ? 900 : 844 });
                await page.waitForTimeout(150);
                const bad = await readable(root);
                check(!bad, `${T} ${state} at ${width} px is readable ${bad}`);
                if (width !== 390) await shot(`${state}-${width}`);
            }
            await page.setViewportSize({ width: 390, height: 844 });
        };
        const boardReady = () => page.waitForFunction(() => window.finishRound, null, { timeout: 45000 });

        await page.goto(`${site}/${path}`, { waitUntil: 'domcontentloaded' });
        await boardReady();
        await page.waitForSelector('#badge-bar i', { state: 'attached', timeout: 45000 });
        await page.waitForTimeout(500);
        await shot('daily');
        if (await page.$('.game-kind')) { // the line under the name starts where the title and the tabs start, on every width
            const off = [];
            for (const width of [320, 390, 768, 1119, 1120, 1280, 1600]) {
                await page.setViewportSize({ width, height: 844 });
                const [kind, title, tabs] = await page.$$eval('.game-kind, .game-title-row, .game-tabs', (e) => ['game-kind', 'game-title-row', 'game-tabs'].map((c) => e.find((x) => x.classList.contains(c)).getBoundingClientRect().left));
                if (Math.abs(kind - title) > 1 || Math.abs(kind - tabs) > 1) off.push(`${width}px: ${kind} / ${title} / ${tabs}`);
            }
            await page.setViewportSize({ width: 390, height: 844 });
            check(!off.length, `${T} the line under the name lines up with the title and the tabs ${off.join(', ')}`);
        }
        check(await text('h1') === `${label} #1`, `${T} title and number: ${await text('h1')}`);
        check(await text('#badge-bar') === 'Your first badge 25 to Expert', `${T} new player's bar`);
        const ends = await page.evaluate(() => {
            const mount = document.querySelector('#game-mount [id$="-round-mount"]');
            return { top: Math.round(mount.getBoundingClientRect().top), end: Math.round(mount.getBoundingClientRect().bottom) };
        });
        check(ends.end <= 844, `${T} the puzzle and its buttons fit a 390x844 phone (${ends.top} to ${ends.end})`);
        check(await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return y('#game-mount') < y('[data-ad-slot$="-top"]') && y('[data-ad-slot$="-top"]') < y('#how-to-play') && y('#how-to-play') < y('[data-ad-slot$="-bottom"]'); }), `${T} ads are under the puzzle`);
        await look('daily', '.game-section', [390, 320, 360, 768, 1119, 1120, 1280]);
        await page.setViewportSize({ width: 1280, height: 900 });
        check(await page.evaluate(() => { const c = document.getElementById('journey-card').getBoundingClientRect(); const g = document.querySelector('#game-mount').getBoundingClientRect(); return c.left >= g.right && c.right <= innerWidth; }), `${T} on a computer the card is beside the puzzle`);
        await page.setViewportSize({ width: 390, height: 844 });

        let solved = 1;
        if (id !== 'wordle') {
            await page.evaluate(() => { delete window.finishRound; });
            await page.click(`.${cls}-mode-tab[data-mode="classic"]`);
            await page.waitForSelector('#game-mount [data-difficulty], #game-mount [data-level]');
            check(await text('h1') === `${label} Classic`, `${T} Classic opens`);
            await shot('classic');
            await look('classic');
            await page.click('#game-mount [data-difficulty], #game-mount [data-level]');
            await boardReady();
            check((await text('h1')).startsWith(`${label} Classic, `), `${T} Classic round: ${await text('h1')}`);
            await look('classic round');
            await page.evaluate(() => { window.finishRound(); });
            await page.waitForSelector('.modal-overlay[id$="-summary-modal"]', { timeout: 30000 });
            await page.waitForFunction(() => /24 to Expert/.test(document.getElementById('badge-bar').innerText), null, { timeout: 20000 }).then(() => true, () => false).then((ok) => check(ok, `${T} a Classic win moves the bar`));
            await shot('classic-popup');
            await look('classic popup', '.modal-dialog', [390]);
            await page.click('.modal-close');
            await look('after classic', '.game-section', [390]);
            await shot('after-classic');
            solved = 2;
        }
        await page.evaluate(() => { delete window.finishRound; });
        await page.click(`.${cls}-mode-tab[data-mode="${runMode}"]`);
        await page.waitForSelector('#game-mount [data-id], #game-mount [class*="-list"] button', { timeout: 20000 });
        await shot('run');
        await look('run');
        await page.click('#game-mount [data-id], #game-mount [class*="-list"] button');
        await boardReady();
        await page.waitForTimeout(300);
        await shot('run-round');
        await look('run round');
        if (id === 'wordle') {
            await page.click('.wordle-mode-tab[data-mode="challenges"]');
            await page.waitForTimeout(1500);
            await shot('challenges');
            await look('challenges');
            for (const [i, tab] of [[1, 'create'], [2, 'my challenges']]) {
                await page.click(`.wc-subtab >> nth=${i}`);
                await page.waitForTimeout(600);
                await look(tab);
            }
        }

        await page.evaluate(() => { delete window.finishRound; });
        await page.click(`.${cls}-mode-tab[data-mode="daily"]`);
        await boardReady();
        await page.evaluate(() => { window.finishRound(); });
        if (!isGameLaunched(id)) { // hidden games keep the plain popup until their launch day
            await page.waitForSelector('.modal-dialog [class$="-summary-breakdown"]', { timeout: 45000 });
            await page.waitForTimeout(1300);
            check(!await page.$('.summary-with-picture'), `${T} hidden game: plain popup without a picture piece`);
            await look('popup', '.modal-dialog');
            check(errors.length === 0, `${T} no page errors ${errors.slice(0, 3).join(' | ')}`);
            await context.close();
            return;
        }
        await page.waitForSelector('.summary-with-picture', { timeout: 45000 });
        await page.waitForFunction(() => /Next piece/.test(document.querySelector('.picture-step .picture-next').innerText), null, { timeout: 45000 });
        await page.waitForTimeout(1300);
        await shot('popup');
        const popup = await text('.picture-step');
        const good = solved === 1 ? `Your first ${label}!` : praise ?? `That's your 2nd ${label}!`;
        check(popup === `You revealed a piece! ${good} Next piece: Sudoku → See your picture`, `${T} popup: ${popup}`);
        check(!await page.isVisible('.modal-dialog [class$="-summary-breakdown"]') && !await page.isVisible('.modal-dialog [class$="-share-options"]'), `${T} points and sharing are folded`);
        if (scene) check(scene.test(await text('.summary-scene')), `${T} popup also shows: ${await text('.summary-scene')}`);
        await look('popup', '.summary-with-picture');
        await page.click('.summary-fold-points summary');
        await page.click('.summary-fold-share summary');
        await look('popup open', '.summary-with-picture', [390]);
        await shot('popup-open');
        await page.click('.modal-close');
        await page.waitForFunction(() => /Next piece/.test(document.querySelector('.daily-done')?.innerText ?? ''), null, { timeout: 30000 });
        if (fold) {
            await page.waitForSelector('.daily-done-fold', { timeout: 15000 });
            await page.click('.daily-done-fold summary');
        }
        const done = await text('.daily-done');
        check(done.startsWith(`Today's ${label} is done! Next piece: Sudoku → See your picture Play `) && /New .* in (\d+h )?\d+m$/.test(done), `${T} done screen: ${done.slice(0, 160)}`);
        check((await text('#journey-card')).includes(`${solved} ${solved === 1 ? 'puzzle' : 'puzzles'} solved ${number} 3:20 fastest Daily`), `${T} card: ${await text('#journey-card')}`);
        await look('done');
        await shot('done', { fullPage: true });
        const rest = await readable('main > :not(.game-section)');
        console.log(`     ${T} rest of the page: ${rest || 'fine'}`);
        await page.click('.picture-second');
        await page.waitForFunction(() => !document.querySelector('.daily-done'));
        check(errors.length === 0, `${T} no page errors ${errors.slice(0, 3).join(' | ')}`);
        await context.close();
    };
    const queue = (process.argv[4]?.split(',') ?? Object.keys(GAMES));
    await Promise.all([1, 2, 3].map(async () => {
        for (let g = queue.shift(); g; g = queue.shift()) await oneGame(g).catch((e) => check(false, `${name} ${g}: ${e.message.split('\n').slice(0, 3).join(' ')}`));
    }));
    await browser.close();
}
if (only !== 'webkit') await run('chrome', () => chromium.launch({ channel: 'chrome' }));
if (only !== 'chrome') await run('webkit', () => webkit.launch());
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
