// "Today's picture" reads and writes (home page revamp, HR-02): src/js/progression/picture-data.js run
// in system Chrome against the local emulators: stars before and after having an account, collecting,
// the gold frame, and the fallback when a day has no picture. Needs puppeteer-core in tools/
// (see guest-e2e-test.mjs). From the repo root:
//   PATH="/opt/homebrew/opt/openjdk/bin:$PATH" firebase emulators:exec --only firestore,auth,hosting \
//     --project playdailymindchallenge "node tools/picture-data-e2e-test.mjs"      [hostingPort=5002]
import puppeteer from 'puppeteer-core';
import { useFirebaseFilesPuppeteer } from './firebase-files.mjs';

const site = `http://127.0.0.1:${process.argv[2] || 5002}`;
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const same = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? '' : `: got ${JSON.stringify(a)}`}`);

async function seedPicture(date) {
    const res = await fetch(`${fsBase}/dailyPictures/${date}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { file: { stringValue: `${date}.webp` }, title: { stringValue: `Picture ${date}` } } }),
    });
    if (!res.ok) throw new Error(await res.text());
}
// Past dates, so nothing clashes with other tests on the same emulators.
await Promise.all(['2026-03-01', '2026-03-15', '2026-03-20'].map(seedPicture));

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 120000 });
const page = await browser.newPage();
await useFirebaseFilesPuppeteer(page);
await page.goto(`${site}/privacy-policy`, { waitUntil: 'domcontentloaded' });

const r = await page.evaluate(async () => {
    const data = await import('/js/progression/picture-data.js');
    const rules = await import('/js/progression/my-games.js');
    const { getTodayDateString } = await import('/js/utils/helpers.js');
    const { startGuestSession } = await import('/js/utils/guest-start.js');
    const { loadSessionProfile } = await import('/js/auth/user-profile.js');
    const { auth } = await import('/js/api/firebase-init.js');
    const { recordGameScore } = await import('/js/utils/points.js');
    const today = getTodayDateString();
    const out = { today };

    // A visitor without an account: popular 4, then one star changed.
    out.visitor = data.loadVisitorSlots();
    const changed = rules.replaceGame(out.visitor, 'quilt', 'waypoint', new Set()).slots;
    await data.saveSlots(null, changed);
    out.visitorAgain = data.loadVisitorSlots();

    // The same browser becomes a guest: the stars move to the profile.
    await startGuestSession();
    const uid = auth.currentUser.uid;
    let profile = await loadSessionProfile(auth.currentUser);
    out.guestSlots = await data.loadPlayerSlots(uid, profile, await data.getUserScores(uid));
    out.localLeft = localStorage.getItem('dmc_my_games');
    profile = await loadSessionProfile(auth.currentUser);
    out.savedOnProfile = profile.raw.myGames;

    // Finish Dailies one by one; collect after each, as the pages will.
    out.steps = [];
    for (const game of ['sudoku', 'waypoint', 'pounce', 'wordle', 'wordle', 'wordsearch', 'quilt']) {
        await recordGameScore(uid, profile, game, 10, '4:00');
        const finished = rules.finishedDailies(await data.getUserScores(uid), today);
        const state = rules.pictureState(out.guestSlots, finished);
        out.steps.push([game, state.revealedCount, await data.collectPicture(uid, state)]);
    }
    out.collection = await data.getCollection(uid);

    // Refused writes surface as errors, so the page can put the star back.
    out.badSave = await data.saveSlots(uid, ['sudoku', 'sudoku', 'quilt', 'wordsearch']).then(() => 'saved', (e) => e.code);

    const pic = async (d) => (await data.getPicture(d))?.sourceDate ?? null;
    out.pictures = [await pic('2026-03-20'), await pic('2026-03-29'), await pic('2026-03-23'), await pic('2026-01-10')];
    return out;
});
await browser.close();

same(r.visitor, ['sudoku', 'quilt', 'pounce', 'wordle'], 'a visitor sees the popular 4');
same(r.visitorAgain, ['sudoku', 'waypoint', 'pounce', 'wordle'], 'their star change is remembered in the browser');
same(r.guestSlots, r.visitorAgain, 'it is kept when they become a guest');
same(r.savedOnProfile, r.visitorAgain, 'and saved on the guest profile');
check(r.localLeft === null, 'the browser copy is removed');
same(r.steps, [['sudoku', 1, null], ['waypoint', 2, null], ['pounce', 3, null], ['wordle', 4, 'collected'], ['wordle', 4, null], ['wordsearch', 4, 'gold'], ['quilt', 4, null]], 'collected on the 4th piece, gold frame on the 5th Daily, nothing twice');
same(r.collection, [{ date: r.today, games: ['sudoku', 'waypoint', 'pounce', 'wordle'], goldFrame: true }], 'the collection holds one gold-framed picture');
check(r.badSave === 'permission-denied', 'a refused save throws');
same(r.pictures, ['2026-03-20', '2026-03-01', '2026-03-20', null], 'own picture; else from 4, 3, 2 or 1 weeks earlier; else the nearest past one; else none');

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
