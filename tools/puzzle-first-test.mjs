// "Puzzle first" (docs/puzzle-first.md): a real visitor sees today's puzzle before the account is ready, and
// nothing is lost or counted twice. System Chrome or WebKit against the local emulators, alone on a fresh one.
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/puzzle-first-test.mjs [chrome|webkit]"
import { chromium, webkit } from 'playwright';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePuzzle } from '../src/js/games/quilt/quilt-generator.js';
import { plainValue } from '../src/js/utils/daily-doc-values.js';

const site = 'http://127.0.0.1:5002';
const api = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const OWNER = { Authorization: 'Bearer owner' };
const tools = dirname(fileURLToPath(import.meta.url));
const today = new Date().toLocaleDateString('en-CA');
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---- The plain request gives the same values as the SDK
const sample = { mapValue: { fields: { n: { integerValue: '7' }, d: { doubleValue: 1.5 }, s: { stringValue: '7' }, b: { booleanValue: false }, none: { nullValue: null }, list: { arrayValue: { values: [{ integerValue: '0' }, { mapValue: {} }] } }, empty: { arrayValue: {} } } } };
check(JSON.stringify(plainValue(sample)) === '{"n":7,"d":1.5,"s":"7","b":false,"none":null,"list":[0,{}],"empty":[]}', 'values: numbers, texts, lists, maps and empty ones');

// ---- Content
for (const g of ['pounce', 'waypoint', 'tally', 'bygone']) execFileSync('node', [join(tools, `${g}-emulator-seed.mjs`)], { stdio: 'ignore' });
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
        : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v });
async function put(path, data, mask = '') {
    const res = await fetch(`${api}/${path}${mask}`, { method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: enc(data).mapValue.fields }) });
    if (!res.ok) throw new Error(`${path}: ${await res.text()}`);
}
const solution = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const HEART = ['0110001100', '1111011110', '1111111111', '1111111111', '1111111111', '0111111110', '0011111100', '0001111000', '0000110000', '0000000000'];
const groups = [['Keys', ['PIANO', 'KEYBOARD', 'MAP', 'JANITOR']], ['Breakfast', ['PANCAKES', 'OATMEAL', 'CEREAL', 'TOAST']], ['Weather', ['THUNDER', 'DRIZZLE', 'BLIZZARD', 'FOG']], ['Music', ['TROMBONE', 'CLARINET', 'HARP', 'CELLO']]].map(([name, words]) => ({ name, words }));
const daily = {
    sudokuDailyPuzzles: { puzzle: `${solution.slice(0, 78)}000`, solution },
    wordsearchDailyPuzzles: { theme: 'Garden', words: ['ROSE', 'TULIP', 'DAISY', 'ORCHID', 'PEONY', 'VIOLET', 'LILY'] },
    connectionsDailyPuzzles: { groups },
    wordleDailyWords: { word: 'plant' },
    quiltDailyPuzzles: generatePuzzle({ title: 'Heart', difficulty: 'medium', palette: ['#f4ebd9', '#c2415b'], pixels: HEART }),
};
for (const [col, puzzle] of Object.entries(daily)) {
    await put(`${col}/_meta`, { totalCount: 1, firstDate: today, lastDate: today });
    await put(`${col}/${today}`, { challengeNumber: 1, ...puzzle });
}

const WON = {
    won: true, errors: 0, attempts: 3, guessStates: [Array(5).fill('correct')], settled: true, guesses: [true, true, true, true], mistakes: 0, timeTakenSeconds: 200, wordsFound: 7, totalWords: 7, perfect: true, undos: 0, removals: 0, tips: 0, clears: 0,
    trueNorth: true, joins: 3, nudges: 0, restarts: 0, bullseye: true, checksUsed: 1, correct: 6, clues: 0, spotOn: true,
};
const GAMES = { sudoku: 'sudoku', wordsearch: 'wordsearch', quilt: 'quilt', pounce: 'pounce', waypoint: 'waypoint', tally: 'tally', bygone: 'bygone', skyglow: 'cx', splotch: 'wordle' };
const typeOf = (game) => ({ skyglow: 'connections', splotch: 'wordle' })[game] ?? game;
const AUTH = /localhost:9099/;

async function scoresOf(uid) {
    const res = await fetch(`${api}:runQuery`, { method: 'POST', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'gameScores' }], where: { fieldFilter: { field: { fieldPath: 'userId' }, op: 'EQUAL', value: { stringValue: uid } } } } }) });
    return (await res.json()).filter((r) => r.document).map((r) => r.document.fields.gameType.stringValue);
}

async function run(name, launch) {
    const browser = await launch();
    const errors = [];
    const open = async (game, { human = true, storage = {}, holdAuth = null, routes = [] } = {}) => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(human ? { userAgent: name === 'chrome' ? 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {}) });
        await context.addInitScript(({ human, storage }) => {
            if (human) Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
            try { if (sessionStorage.getItem('test')) return; sessionStorage.setItem('test', '1'); } catch { return; } // an empty frame
            for (const [k, v] of Object.entries({ dmc_cookie_consent: 'rejected', dmc_save_popup_closed: '3', ...storage })) localStorage.setItem(k, v);
        }, { human, storage });
        // The real board, plus window.finishRound() to end it.
        await context.route(/\/js\/games\/(\w+)\/\1-engine\.js/, async (route) => {
            const res = await route.fetch();
            const code = (await res.text()).replace(/export function (play\w+Round)\(/, (_, fn) => `export function ${fn}(options) {
                window.finishRound = (r) => { delete window.finishRound; return options.onComplete({ ...${JSON.stringify(WON)}, ...r }); };
                return original${fn}(options);
            }\nfunction original${fn}(`);
            await route.fulfill({ response: res, body: code });
        });
        if (holdAuth) await context.route(AUTH, async (route) => { await holdAuth; await route.continue().catch(() => {}); });
        for (const [match, handler] of routes) await context.route(match, handler);
        const page = await context.newPage();
        page.on('pageerror', (e) => { if (!/due to access control checks|Load failed/.test(e.message)) errors.push(`${game}: ${e.message}`); });
        await page.goto(`${site}/${game}`, { waitUntil: 'domcontentloaded' });
        return page;
    };
    const board = (page, game, timeout = 30000) => page.waitForSelector(`#${GAMES[game]}-round-mount > *`, { timeout }).then(() => true, () => false);
    const shows = (page, sel, timeout = 30000) => page.waitForSelector(sel, { timeout }).then(() => true, () => false);
    const userOf = (page) => page.evaluate(async () => { const { auth } = await import('/js/api/firebase-init.js'); await auth.authStateReady(); return auth.currentUser?.uid ?? null; });
    const held = () => { let release; const until = new Promise((ok) => { release = ok; }); return { until, release }; };

    const wholeDay = async (game) => {
        const T = `${name} ${game}:`;
        const account = held();
        const page = await open(game, { holdAuth: account.until });
        check(await board(page, game), `${T} a new visitor sees the puzzle while the account is still being made`);
        check(await page.evaluate(() => document.getElementById('user-menu-loggedin')?.hidden !== false), `${T} (the account really isn't there yet)`);
        check(/#\d+/.test(await page.textContent('#game-label')), `${T} the puzzle's number shows`);
        await page.evaluate(() => { window.finishRound(); });
        await wait(700);
        check(!(await page.$('.summary-with-picture')), `${T} finished early: it waits for the account`);
        account.release();
        check(await shows(page, '.summary-with-picture'), `${T} then the result is saved and the popup opens`);
        const uid = await userOf(page);
        check((await scoresOf(uid)).join() === typeOf(game), `${T} one score, under the new player (${await scoresOf(uid)})`);
        // Back later: straight to the "done" screen.
        await page.reload({ waitUntil: 'domcontentloaded' });
        check(await shows(page, '.daily-done') && !(await page.evaluate(() => 'finishRound' in window)), `${T} back later: the "done" screen, the puzzle isn't shown first`);
        // The same player on another device (no note there): the puzzle makes way for the "done" screen.
        await page.evaluate(() => localStorage.removeItem('dmc_look_first'));
        await page.reload({ waitUntil: 'domcontentloaded' });
        check(await shows(page, '.daily-done') && await userOf(page) === uid, `${T} finished on another device: also the "done" screen`);
        check((await scoresOf(uid)).length === 1, `${T} still one score`);
        await page.context().close();
    };
    const games = Object.keys(GAMES);
    for (let i = 0; i < games.length; i += 4) await Promise.all(games.slice(i, i + 4).map((g) => wholeDay(g).catch((e) => check(false, `${name} ${g}: ${e.message.split('\n')[0]}`))));

    const cases = [
        async () => {
            const account = held();
            const page = await open('sudoku', { holdAuth: account.until });
            await board(page, 'sudoku');
            await page.click('.sudoku-mode-tab[data-mode="classic"]');
            await wait(500);
            check(!(await page.$('#sudoku-round-mount')), `${name}: Classic chosen before the account is ready: the Daily goes away`);
            account.release();
            check(await shows(page, '.sudoku-difficulty-picker'), `${name}: and Classic opens once it is`);
            await page.click('.sudoku-mode-tab[data-mode="daily"]');
            check(await board(page, 'sudoku'), `${name}: the Daily opens again after it`);
            await page.context().close();
        },
        async () => {
            const page = await open('sudoku', { human: false });
            check(await shows(page, '.play-gate') && !(await page.$('#sudoku-round-mount')) && !(await userOf(page)), `${name}: a search engine still gets the "Play now" page and no account`);
            await page.context().close();
        },
        async () => {
            const page = await open('sudoku', { storage: { dmc_member: '1' } });
            check(await shows(page, '.play-gate') && /Welcome back/.test(await page.textContent('.play-gate')) && !(await userOf(page)), `${name}: a member who is logged out gets "Welcome back", no new guest`);
            await page.context().close();
        },
        async () => {
            const page = await open('sudoku', { storage: { dmc_member: '1', dmc_signed_in: '1' } });
            check(await shows(page, '.play-gate') && !(await page.$('#sudoku-round-mount')), `${name}: a login that ran out: the puzzle makes way for "Welcome back"`);
            await page.click('.sudoku-mode-tab[data-mode="classic"]');
            check(await page.$('.play-gate') !== null, `${name}: and the tabs leave it alone`);
            await page.context().close();
        },
        async () => {
            const page = await open('sudoku', { routes: [[AUTH, (r) => r.abort()]] });
            check(await shows(page, '.play-gate'), `${name}: no account possible (no connection): the "Play now" page, as before`);
            await page.context().close();
        },
        async () => {
            const page = await open('sudoku', { routes: [[/documents\/sudokuDailyPuzzles\//, (r) => r.abort()]] });
            check(await board(page, 'sudoku'), `${name}: the quick request is blocked: the puzzle still comes through the database connection`);
            await page.context().close();
        },
        async () => {
            const page = await open('skyglow');
            await board(page, 'skyglow');
            await page.waitForFunction(() => document.getElementById('user-menu-loggedin')?.hidden === false, null, { timeout: 30000 });
            await page.evaluate(() => { window.finishRound({ won: false, mistakes: 4 }); });
            const countdown = () => page.waitForFunction(() => /again in/i.test(document.getElementById('game-mount').innerText) && !document.querySelector('#cx-round-mount'), null, { timeout: 30000 }).then(() => true, () => false);
            check(await countdown(), `${name} skyglow: not solved: the hour's wait`);
            await page.reload({ waitUntil: 'domcontentloaded' });
            check(await countdown() && !(await page.evaluate(() => 'finishRound' in window)), `${name} skyglow: reloading doesn't show the puzzle again`);
            await page.evaluate(() => localStorage.removeItem('dmc_look_first'));
            await page.reload({ waitUntil: 'domcontentloaded' });
            check(await countdown(), `${name} skyglow: nor does another device`);
            await page.context().close();
        },
        async () => {
            const page = await open('quilt');
            await board(page, 'quilt');
            await page.waitForFunction(() => document.getElementById('user-menu-loggedin')?.hidden === false, null, { timeout: 30000 });
            // The guest signs up, then is made an admin.
            const uid = await page.evaluate(async (username) => {
                const { linkGuestToPassword } = await import('/js/auth/auth.js');
                const { convertGuestToMember } = await import('/js/auth/user-profile.js');
                const linked = await linkGuestToPassword(username, 'Passw0rd1', '');
                await convertGuestToMember(linked.user.uid, { usernameLower: username, displayName: 'Mary', email: null, authEmail: linked.authEmail });
                return linked.user.uid;
            }, `m${name}${Date.now() % 1e7}`);
            await page.reload({ waitUntil: 'domcontentloaded' });
            check(await board(page, 'quilt') && await userOf(page) === uid, `${name}: a member gets the puzzle too, and stays logged in`);
            await page.waitForFunction(() => document.getElementById('user-menu-loggedin')?.hidden === false, null, { timeout: 30000 });
            check(await page.evaluate(() => Boolean(document.querySelector('#quilt-round-mount > *'))), `${name}: and keeps the same board once the account is there`);
            await put(`registeredUsers/${uid}`, { isAdmin: true }, '?updateMask.fieldPaths=isAdmin');
            await page.reload({ waitUntil: 'domcontentloaded' });
            check(await page.waitForFunction(() => /Admin accounts don't play/.test(document.getElementById('game-mount').innerText), null, { timeout: 30000 }).then(() => true, () => false), `${name}: an admin still doesn't play`);
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.waitForFunction(() => /Admin accounts don't play/.test(document.getElementById('game-mount').innerText), null, { timeout: 30000 });
            check(!(await page.evaluate(() => 'finishRound' in window)), `${name}: and next time doesn't see the puzzle first`);
            await page.context().close();
        },
    ];
    for (let i = 0; i < cases.length; i += 4) await Promise.all(cases.slice(i, i + 4).map((c) => c().catch((e) => check(false, `${name}: ${e.message.split('\n')[0]}`))));

    // No puzzle for today.
    await fetch(`${api}/tallyDailyPuzzles/${today}`, { method: 'DELETE', headers: OWNER });
    const page = await open('tally');
    check(await page.waitForFunction(() => /ready yet/.test(document.getElementById('game-mount').innerText), null, { timeout: 30000 }).then(() => true, () => false), `${name}: no puzzle for today: "isn't ready yet"`);
    await page.context().close();
    execFileSync('node', [join(tools, 'tally-emulator-seed.mjs')], { stdio: 'ignore' });

    check(!errors.length, `${name}: no page errors ${[...new Set(errors)].join(' | ')}`);
    await browser.close();
}

const only = process.argv[2];
if (only !== 'webkit') await run('chrome', () => chromium.launch({ channel: 'chrome' }));
if (only !== 'chrome') await run('webkit', () => webkit.launch());
console.log(failures ? `\n${failures} FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
