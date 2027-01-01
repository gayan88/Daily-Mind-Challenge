// Site-wide smoke test against the local emulators (hosting on :5002 by default), in the system
// Google Chrome: signs in as a guest, then opens home, every game page (each tab), leaderboard and
// profile, and fails on any page error / console error or a page that never leaves "Loading".
// One guest, a fresh tab per page. Setup as in tools/pounce-e2e-test.mjs.   node tools/site-smoke-test.mjs [hostingPort=5002]
import { chromium } from 'playwright';
import { useFirebaseFiles } from './firebase-files.mjs';

const site = `http://127.0.0.1:${process.argv[2] || 5002}`;
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const NOISE = /Could not reach Cloud Firestore backend|favicon|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR/;

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 400, height: 860 } });
await useFirebaseFiles(context);
let page;
let errors;
async function newTab() {
    await page?.close();
    page = await context.newPage();
    const mine = errors = [];
    page.on('pageerror', (e) => mine.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { 
        const url = m.location().url;
        // A day without a word or puzzle: utils/daily-doc.js asks for it and "not found" is the answer.
        if (/localhost:8080.*(DailyPuzzles|DailyWords)\//.test(url) && /404/.test(m.text())) return;
        if (m.type() === 'error' && !NOISE.test(`${m.text()} ${url}`)) mine.push(m.text());
    });
}

await newTab();
await page.goto(`${site}/?redirect=%2Fleaderboard`, { waitUntil: 'domcontentloaded' });
await page.click('#cookie-banner-decline', { timeout: 15000 }).catch(() => {});
// One-tap guest (since 2026-11-14 there's no name to type; the guest gets an automatic name).
await page.click('#guest-submit', { timeout: 60000 });
await page.waitForURL('**/leaderboard', { timeout: 60000 });

const settled = (sel) => page.waitForFunction((s) => { const el = document.querySelector(s); return el && !/Loading/.test(el.innerText); }, sel, { timeout: 90000 });
async function visit(path, sel, label, after) {
    await newTab();
    await page.goto(`${site}${path}`, { waitUntil: 'domcontentloaded' });
    const ok = await settled(sel).then(() => true).catch(() => false);
    if (ok && after) await after();
    check(ok && errors.length === 0, `${label}${ok ? '' : ' (never finished loading)'}${errors.length ? `: ${errors.join(' | ')}` : ''}`);
}
const tabs = async (selector) => {
    const modes = await page.$$eval(selector, (els) => els.map((e) => e.dataset.mode));
    if (!modes.length) errors.push('no mode tabs found');
    for (const mode of modes) {
        await page.click(`${selector}[data-mode="${mode}"]`);
        await settled('#game-mount').catch(() => errors.push(`tab ${mode} never finished loading`));
    }
};

await visit('/', '#game-grid', 'home (every launched game)', async () => {
    const n = await page.$$eval('#game-grid .game-card[data-game]', (els) => els.length);
    if (n !== 9) errors.push(`expected 9 game cards, saw ${n}`);
});
for (const game of ['splotch', 'sudoku', 'wordsearch', 'skyglow', 'quilt', 'pounce', 'waypoint', 'tally', 'bygone']) {
    await visit(`/${game}`, '#game-mount', `${game}: every mode tab`, () => tabs(`.${{ skyglow: 'cx', splotch: 'wordle' }[game] ?? game}-mode-tab`));
}
await visit('/leaderboard', '.content', 'leaderboard (Pounce in the picker)', async () => {
    if (!(await page.$('#lb-game-select option[value="pounce"]'))) errors.push('no Pounce option');
});
await visit('/profile', '#profile-history', 'profile (Cat Café panel present)', async () => {
    if (!(await page.$('#profile-cafe'))) errors.push('no Cat Café panel');
});

// Short links for social posts (docs/marketing-campaigns/README.md): right page, right tags, never a missing page.
for (const [link, want] of Object.entries({
    '/fb': '/ facebook page short', '/fb/launch': '/ facebook page launch', ...Object.fromEntries(['splotch', 'sudoku', 'wordsearch', 'quilt', 'pounce', 'skyglow', 'waypoint', 'tally', 'bygone'].map((g) => [`/fb/${g}`, `/${g} facebook page short`])),
    '/ig': '/ instagram social short', '/tt': '/ tiktok social short', '/yt': '/ youtube video short', '/pin': '/ pinterest organic short', '/fb?fbclid=abc': '/ facebook page short',
})) {
    const res = await fetch(`${site}${link}`);
    const url = new URL(res.url);
    const got = [url.pathname, ...['source', 'medium', 'campaign'].map((k) => url.searchParams.get(`utm_${k}`))].join(' ');
    check(res.status === 200 && got === want, `short link ${link}: ${res.status} ${got}`);
}

await browser.close();
process.exit(failures ? 1 : 0);
