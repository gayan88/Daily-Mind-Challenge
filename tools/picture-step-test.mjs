// "Today's picture" on all game pages (home page revamp, HR-07), in system Chrome and WebKit against
// the local emulators: the done screen on every page, and the popup's picture part in
// every game's own summary popup (piece revealed, offer, star, not now, gold frame). A real finished
// Daily is covered by tools/pounce-e2e-test.mjs. From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/picture-step-test.mjs <screenshot-dir>"
import { chromium, webkit } from 'playwright';
import { useFirebaseFiles } from './firebase-files.mjs';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = process.argv[2] ?? '.';
const site = `http://127.0.0.1:${process.argv[3] || 5002}`;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = { wordle: 'splotch', connections: 'skyglow' }; // renewed games keep their id
const GAMES = ['wordle', 'sudoku', 'wordsearch', 'connections', 'quilt', 'pounce', 'waypoint'];
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };

// Wiring: once per page, in the Daily handler (after recordDailyResult, before the Classic one).
for (const g of GAMES) {
    const code = readFileSync(join(root, `src/js/games/${PAGES[g] ?? g}/${PAGES[g] ?? g}-page.js`), 'utf8');
    const calls = code.split(`showPictureStep(uid, '${g}'`).length - 1;
    const at = code.indexOf(`showPictureStep(uid, '${g}'`);
    const daily = code.indexOf('await recordDailyResult(');
    const others = [...code.matchAll(/await record(?!Daily)\w+Result\(/g)].map((m) => m.index);
    check(calls === 1 && at > daily && others.every((i) => i < daily || i > at), `${g}: called once, only for the Daily`);
}

async function run(name, launch) {
    const browser = await launch();
    const freshGuest = async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await useFirebaseFiles(context);
        await context.addInitScript(() => { localStorage.setItem('dmc_cookie_consent', 'rejected'); });
        const page = await context.newPage();
        await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });
        await page.evaluate(async () => { await (await import('/js/utils/guest-start.js')).startGuestSession(); });
        return page;
    };
    // Plays a Daily (its score record), opens that game's own popup, and runs the picture part.
    const finish = (page, game) => page.evaluate(async (game) => {
        document.querySelectorAll('.modal-overlay').forEach((e) => e.remove());
        const { auth } = await import('/js/api/firebase-init.js');
        const { loadSessionProfile } = await import('/js/auth/user-profile.js');
        const { recordGameScore } = await import('/js/utils/points.js');
        const { showPictureStep } = await import('/js/progression/picture-step.js');
        const modal = await import(`/js/games/${game}/${game}-summary-modal.js`);
        const show = modal[Object.keys(modal).find((k) => /^show\w+SummaryModal$/.test(k))];
        const uid = auth.currentUser.uid;
        const profile = await loadSessionProfile(auth.currentUser);
        await recordGameScore(uid, profile, game, 10, '4:00');
        // The parts of a game page that the popup also updates.
        if (!document.getElementById('badge-bar')) document.body.insertAdjacentHTML('beforeend', '<div id="badge-bar"></div><div id="journey-card"></div>');
        (await import('/js/progression/game-page.js')).initGamePage({ uid, profile, gameId: game });
        if (!document.querySelector(`link[href="/css/pages/${game}.css"]`)) {
            await new Promise((done) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `/css/pages/${game}.css`; l.onload = done; l.onerror = done; document.head.append(l); });
        }
        show({ title: 'Solved!', subtitle: 'Nice work', breakdown: [{ label: 'Completed', points: 10 }], totalPoints: 10, celebrate: true, shareText: 'x', communityUrl: 'https://example.com' });
        await showPictureStep(uid, game);
        return document.querySelector('.picture-step')?.innerText ?? '';
    }, game);
    const stepText = (page) => page.$eval('.picture-step', (e) => e.innerText);
    const myGames = (page) => page.evaluate(async () => {
        const { auth } = await import('/js/api/firebase-init.js');
        return (await (await import('/js/auth/user-profile.js')).loadSessionProfile(auth.currentUser)).raw.myGames.join();
    });

    const story = async () => {
        const page = await freshGuest();
        await page.evaluate(async () => {
            const { auth } = await import('/js/api/firebase-init.js');
            const { loadSessionProfile } = await import('/js/auth/user-profile.js');
            await loadSessionProfile(auth.currentUser);
            await (await import('/js/progression/picture-data.js')).saveSlots(auth.currentUser.uid, ['sudoku', 'quilt', 'pounce', 'waypoint']);
        });
        check(/revealed a piece[\s\S]*Your first Sudoku![\s\S]*Next piece: Quilt/.test(await finish(page, 'sudoku')), `${name}: a starred game reveals a piece`);
        const offer = await finish(page, 'tally');
        check(/Enjoyed Tally\?/.test(offer) && /Sudoku is already revealed today, so it stays/.test(offer), `${name}: a game not starred is offered`);
        check(await page.$$eval('.picture-step [data-out]', (e) => e.map((b) => b.dataset.out).join()) === 'quilt,pounce,waypoint', `${name}: only games not revealed can be replaced`);
        const sizes = await page.$$eval('.picture-step button, .picture-step a', (e) => e.map((b) => b.getBoundingClientRect()).every((r) => r.height >= 47.5 && r.right <= innerWidth && r.left >= 0));
        check(sizes, `${name}: buttons are at least 48 px and fit the phone`);
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${out}/step-${name}-offer.png` });
        await page.click('.picture-step-no');
        check(!/Enjoyed/.test(await stepText(page)) && await myGames(page) === 'sudoku,quilt,pounce,waypoint', `${name}: Not now changes nothing`);
        await finish(page, 'wordsearch');
        await page.click('.picture-step [data-out="waypoint"]');
        await page.waitForFunction(() => /^Saved/.test(document.querySelector('.picture-step').innerText));
        check(/revealed a piece/.test(await stepText(page)) && (await page.$$('.picture-step .picture-piece')).length === 2 && await myGames(page) === 'sudoku,quilt,pounce,wordsearch', `${name}: starring it swaps it in and reveals its piece at once`);
        await finish(page, 'quilt');
        check(/whole picture/.test(await finish(page, 'pounce')), `${name}: the 4th piece completes the picture`);
        const saved = () => page.evaluate(async () => { const { auth } = await import('/js/api/firebase-init.js'); return (await import('/js/progression/picture-data.js')).getCollection(auth.currentUser.uid); });
        const list = await saved();
        // Tally was also played today without being in the picture, so the frame is already gold.
        check(list.length === 1 && list[0].goldFrame, `${name}: collected from the game page, gold because Tally was extra`);
        check(!/Enjoyed/.test(await finish(page, 'connections')), `${name}: no offer once all 4 are revealed`);
    };
    // One browser session per game: tabs of one session share 6 connections to the emulator, and each
    // open page holds one, so 7 tabs side by side would block each other.
    const oneGame = async (game) => {
        const page = await freshGuest();
        const text = await finish(page, game);
        const placed = await page.$eval('.picture-step', (e) => { const r = e.getBoundingClientRect(); return r.width > 200 && !!e.closest('.modal-dialog'); }).catch(() => false);
        check(placed && /picture/i.test(text), `${name} ${game}: picture part shows inside its popup`);
        const start = Date.now();
        await page.goto(`${site}/${game}`, { waitUntil: 'domcontentloaded' });
        const ok = await page.waitForSelector('.daily-done a[href="/"]', { timeout: 60000 }).then(() => true).catch(() => false);
        check(ok, `${name} ${game}: the done screen links to the picture (${((Date.now() - start) / 1000).toFixed(1)} s)`);
        if (!ok) console.log(`  page shows: ${(await page.$eval('.content', (e) => e.innerText)).replace(/\s+/g, ' ').slice(0, 250)}`);
        await page.context().close();
    };
    // Three at a time, so the computer isn't overloaded.
    const everyGame = async () => {
        const queue = GAMES.filter((g) => g !== 'wordle'); // hidden: its page redirects
        await Promise.all([1, 2, 3].map(async () => {
            for (let g = queue.shift(); g; g = queue.shift()) await oneGame(g).catch((e) => check(false, `${name} ${g}: ${e.message.split('\n')[0]}`));
        }));
    };
    await Promise.all([story, everyGame].map((f) => f().catch((e) => check(false, `${name} ${f.name}: ${e.message.split('\n')[0]}`))));
    await browser.close();
}
await Promise.all([run('chrome', () => chromium.launch({ channel: 'chrome' })), run('webkit', () => webkit.launch())]);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
