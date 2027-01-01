// "Today's picture" from first game to gold frame (home page revamp, HR-09), in Chrome and WebKit: a
// guest who signs up part-way and a member each finish 6 Dailies on the real game pages, then open
// the home page. Only the board is replaced (it finishes when the test says so); saving, XP, streak,
// popup and picture are each page's own code. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/picture-journey-test.mjs <screenshot-dir>"
import { chromium, webkit } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { datesOfWeek, mondayOf } from '../src/js/games/splotch/splotch-painting.js';

const out = process.argv[2] ?? '.';
const site = `http://127.0.0.1:${process.argv[3] || 5002}`;
const tools = dirname(fileURLToPath(import.meta.url));
const today = new Date().toLocaleDateString('en-CA');
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };

// ---- Content: the newer games have seed scripts; the other five need only a readable puzzle.
for (const g of ['pounce', 'waypoint']) execFileSync('node', [join(tools, `${g}-emulator-seed.mjs`)], { stdio: 'ignore' });
const enc = (v) => (Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : v && typeof v === 'object' ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } }
        : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: v });
async function put(path, data) {
    const res = await fetch(`http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: enc(data).mapValue.fields }) });
    if (!res.ok) throw new Error(`${path}: ${await res.text()}`);
}
const collectionOf = (g) => readFileSync(join(tools, `../src/js/games/${g}/${g}-daily-data.js`), 'utf8').match(/const (?:WORDS|PUZZLES)_COLLECTION = '(\w+)'/)[1];
const PUZZLES = {
    sudoku: { puzzle: '0'.repeat(81), solution: '1'.repeat(81) },
    wordsearch: { theme: 'Garden', words: ['ROSE', 'TULIP'] },
    connections: { groups: [1, 2, 3, 4].map((n) => ({ name: `Group ${n}`, words: ['A', 'B', 'C', 'D'].map((w) => w + n), difficulty: n })) },
    quilt: { title: 'Heart', difficulty: 'easy', width: 2, height: 1, palette: ['#ff0000'], pixels: ['00'], rects: [{ x: 0, y: 0, w: 2, h: 1 }], clues: [{ x: 0, y: 0, n: 2 }] },
};
for (const [g, puzzle] of Object.entries(PUZZLES)) {
    await put(`${collectionOf(g)}/_meta`, { totalCount: 1, firstDate: today, lastDate: today });
    await put(`${collectionOf(g)}/${today}`, { challengeNumber: 1, ...puzzle });
}
// Splotch: this week's painting, like tools/game-looks-test.mjs.
const [paintingHead, ...paintingDays] = readFileSync(new URL('../content/splotch/sit-only/weeks-2026-12.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|').map((c) => c.trim()));
await put('wordleDailyWords/_meta', { totalCount: 1, firstDate: today, lastDate: today });
for (const [i, date] of datesOfWeek(mondayOf(today)).entries()) {
    const [word, shape, at, line] = paintingDays[i];
    await put(`wordleDailyWords/${date}`, { challengeNumber: 1, word, splotch: { word, shape, at: at.split(',').map(Number), line, file: paintingHead[1], title: paintingHead[2] } });
}

const RESULT = {
    won: true, attempts: 3, guessStates: [['correct', 'correct', 'correct', 'correct', 'correct']], guessHistory: [], guesses: [], mistakes: 0, errors: 0,
    timeTakenSeconds: 200, wordsFound: 2, totalWords: 2, perfect: false, undos: 0, removals: 0, tips: 0, clears: 0,
    trueNorth: false, joins: 3, nudges: 0, restarts: 0, bullseye: false, checksUsed: 1, correct: 6, clues: 0, spotOn: false, settled: true,
};

async function run(name, launch) {
    const browser = await launch();
    const newPlayer = async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await context.addInitScript(() => { localStorage.setItem('dmc_cookie_consent', 'rejected'); });
        // The board: same file, but its play…Round() waits for window.finishRound().
        await context.route(/\/js\/games\/(\w+)\/\1-engine\.js/, async (route) => {
            const res = await route.fetch();
            const code = (await res.text()).replace(/export function (play\w+Round)\(/, (_, fn) => `export function ${fn}(options) {
                window.finishRound = () => options.onComplete(${JSON.stringify(RESULT)});
                return new Proxy({}, { get: (t, k) => (k === 'then' ? undefined : () => {}) });
            }\nfunction original${fn}(`);
            await route.fulfill({ response: res, body: code });
        });
        const page = await context.newPage();
        page.errors = [];
        // WebKit reports the database requests cut off by leaving a page as errors.
        page.on('pageerror', (e) => { if (!/due to access control checks|^(TypeError: )?Load failed$/.test(e.message)) page.errors.push(`${new URL(page.url()).pathname}: ${e.message}`); });
        page.log = [];
        page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) page.log.push(m.text().slice(0, 200)); });
        await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });
        return page;
    };
    const signUp = (page, username, fromGuest) => page.evaluate(async ({ username, fromGuest }) => {
        const { signUpWithUsername, linkGuestToPassword } = await import('/js/auth/auth.js');
        const { createRegisteredProfile, convertGuestToMember } = await import('/js/auth/user-profile.js');
        const details = { usernameLower: username, displayName: 'Margaret', email: null };
        if (fromGuest) {
            const linked = await linkGuestToPassword(username, 'Passw0rd1', '');
            await convertGuestToMember(linked.user.uid, { ...details, authEmail: linked.authEmail });
        } else {
            const { user, authEmail } = await signUpWithUsername(username, 'Passw0rd1', '');
            await createRegisteredProfile(user.uid, { ...details, authEmail });
        }
    }, { username, fromGuest });
    // Plays one Daily on its real page and returns the picture part's text once it has settled.
    const play = async (page, game) => {
        await page.goto(`${site}/${game}`, { waitUntil: 'domcontentloaded' });
        const start = Date.now();
        await page.waitForFunction(() => window.finishRound, null, { timeout: 60000 }).catch(async () => {
            const state = await page.evaluate(async () => {
                const { auth } = await import('/js/api/firebase-init.js');
                return { user: auth.currentUser && { anonymous: auth.currentUser.isAnonymous }, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 500) };
            });
            await page.screenshot({ path: `${out}/journey-${name}-stuck.png` });
            throw new Error(`${game} never started: ${JSON.stringify(state)} log: ${page.log.slice(-6).join(' | ')} errors: ${page.errors}`);
        });
        if (Date.now() - start > 5000) console.log(`     (${name} ${game}: took ${((Date.now() - start) / 1000).toFixed(1)} s to open)`);
        await page.evaluate(() => { window.finishRound(); });
        await page.waitForSelector('.modal-overlay[id$="-summary-modal"] .picture-step', { timeout: 30000 });
        await page.waitForFunction(() => {
            const step = document.querySelector('.picture-step');
            return step.querySelector('.day-picture img, .picture-piece');
        }, null, { timeout: 8000 }).catch(() => {});
        return (await page.$eval('.picture-step', (e) => e.innerText)).replace(/\s+/g, ' ');
    };
    const steps = async (page, who, list) => {
        for (const [game, expected] of list) {
            const text = await play(page, game);
            check(expected.test(text), `${name} ${who} ${game}: "${text.slice(0, 80)}"`);
            if (who === 'guest' && (game === 'waypoint' || game === 'wordsearch')) { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/journey-${name}-${game}.png` }); }
        }
    };
    const home = async (page, who) => {
        await page.goto(`${site}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#collection-card .collection-count', { timeout: 90000 }); // drawn last
        const seen = await page.evaluate(() => ({
            count: document.getElementById('picture-count').textContent,
            gold: document.querySelector('.picture-card').matches('.picture-complete.picture-gold'),
            done: document.querySelectorAll('.game-card.completed').length,
            collected: document.querySelectorAll('.album-picture-gold').length,
            signup: !document.getElementById('signup-card').hidden,
        }));
        check(seen.count === '4 of 4' && seen.gold && seen.done === 6 && seen.collected === 1 && !seen.signup, `${name} ${who}: home shows all 6 finished, a gold picture in the collection, no sign-up box (${JSON.stringify(seen)})`);
        check(page.errors.length === 0, `${name} ${who}: no page errors${page.errors.length ? `: ${page.errors.slice(0, 3).join(' | ')}` : ''}`);
    };
    const none = /^(?!.*(Enjoyed|revealed)).*Your first .*See today's picture$/;

    // Starts on a game page, so the first game played joins the popular ones.
    const guest = async () => {
        const page = await newPlayer();
        await page.evaluate(async () => { await (await import('/js/utils/guest-start.js')).startGuestSession(); });
        await steps(page, 'guest', [['waypoint', /revealed a piece! Your first Waypoint! Next piece/], ['sudoku', /revealed a piece! Your first Sudoku!/], ['wordsearch', /Enjoyed Word Search\?.*instead of: Quilt Pounce/]]);
        await signUp(page, `g${name}${Date.now() % 1e8}`, true);
        await steps(page, 'guest who signed up', [['quilt', /revealed a piece! Your first Quilt!/], ['pounce', /whole picture/], ['connections', none]]);
        await home(page, 'guest who signed up');
    };
    const member = async () => {
        const page = await newPlayer();
        await signUp(page, `m${name}${Date.now() % 1e8}`, false);
        await steps(page, 'member', [['wordle', /revealed a piece! Your first Splotch!/], ['connections', /Enjoyed Skyglow\?/]]);
        await page.click('.picture-step [data-out="quilt"]');
        await page.waitForFunction(() => /^Saved/.test(document.querySelector('.picture-step').innerText), null, { timeout: 20000 });
        check((await page.$$('.picture-step .picture-piece')).length === 2, `${name} member: starring Skyglow on its page reveals its piece`);
        await steps(page, 'member', [['sudoku', /revealed a piece! Your first Sudoku!/], ['pounce', /whole picture/], ['quilt', /gold frame/], ['waypoint', none]]);
        await home(page, 'member');
    };
    await Promise.all([guest, member].map((f) => f().catch((e) => check(false, `${name} ${f.name}: ${e.message.split('\n')[0]}`))));
    await browser.close();
}
await Promise.all([run('chrome', () => chromium.launch({ channel: 'chrome' })), run('webkit', () => webkit.launch())]);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
