// End-to-end check of Admin → Tally (session TA-10) against the local Firebase emulators, in the
// system Google Chrome: the section renders; Daily JSON import (start date for #1, _meta, table,
// View thumbnail, Regenerate keeps the date and number, a board whose target can't be made and a
// non-Daily board refused); Classic import (levels, fallback level, a board without a solution gets
// the solver's, duplicate refused, Delete); Download round trip; the Number Runs table (View,
// Deactivate, Delete). TA-11 adds Generate, the Number Run builder and the settings form.
// Setup as in tally-e2e-test.mjs. It WIPES the local emulator database first (local data only), so
// re-run `node tools/tally-emulator-seed.mjs` afterwards for the other tests:
//   node tools/tally-e2e-admin-test.mjs <screenshot-dir> [hostingPort=5002]
// The admin account is made by signing up, then setting isAdmin through the emulator's owner bypass
// (the same manual step as the README's "bootstrapping the first admin").
import { chromium } from 'playwright';

const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { generatePuzzle, buildRun } = await import(`${repo}/src/js/games/tally/tally-generator.js`);

const out = process.argv[2] ?? '.';
const site = `http://127.0.0.1:${process.argv[3] || 5002}`;
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const OWNER = { Authorization: 'Bearer owner' };
const USER = `taadmin${Date.now() % 100000}`;
let failures = 0;
const check = (cond, msg) => {
    if (!cond) failures++;
    console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const val = (f) => {
    if (!f) return undefined;
    if (f.integerValue !== undefined) return Number(f.integerValue);
    if (f.doubleValue !== undefined) return f.doubleValue;
    if (f.booleanValue !== undefined) return f.booleanValue;
    if (f.stringValue !== undefined) return f.stringValue;
    if (f.nullValue !== undefined) return null;
    if (f.arrayValue) return (f.arrayValue.values || []).map(val);
    if (f.mapValue) return Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, v]) => [k, val(v)]));
    return null;
};
const fsList = async (coll) => ((await (await fetch(`${fsBase}/${coll}?pageSize=1000`, { headers: OWNER })).json()).documents || [])
    .map((d) => ({ id: d.name.split('/').pop(), ...val({ mapValue: { fields: d.fields } }) }));
const fsGet = async (path) => { const r = await fetch(`${fsBase}/${path}`, { headers: OWNER }); return r.ok ? val({ mapValue: { fields: (await r.json()).fields } }) : null; };
const enc = (v) => {
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (v === null) return { nullValue: null };
    return { stringValue: String(v) };
};
const fsPut = (path, data) => fetch(`${fsBase}/${path}`, {
    method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }),
});
const sig = (p) => `${p.size}|${p.tiles.join(',')}|${p.target}`;
const plain = ({ difficulty, size, tiles, target, solution }) => ({ difficulty, size, tiles, target, solution: solution.map(({ from, to, op }) => ({ from, to, op })) });

// Start from an EMPTY local emulator database (the emulator's clear-all endpoint -- local data only).
await fetch('http://127.0.0.1:8080/emulator/v1/projects/playdailymindchallenge/databases/(default)/documents', { method: 'DELETE' });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
// Errors the page logs on purpose before showing them as a toast (an expected refusal) are allowed.
const EXPECTED = /already in the Classic pool|must be difficulty "daily"/;
page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (EXPECTED.test(text) || /Could not reach Cloud Firestore backend|favicon|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(text)) return;
    errors.push(text);
});
page.on('dialog', (d) => d.accept());
const toastText = () => page.textContent('.toast').catch(() => '');

// ---- Sign up, become admin -------------------------------------------------------------------
await page.goto(`${site}/?redirect=%2Fadmin`, { waitUntil: 'domcontentloaded' });
await page.locator('#cookie-banner-decline').click({ timeout: 15000 }).catch(() => {});
await page.waitForSelector('#tab-signup', { state: 'visible', timeout: 60000 });
await page.click('#tab-signup');
await page.fill('#signup-username', USER);
await page.fill('#signup-displayname', 'Tally Admin');
await page.fill('#signup-password', 'TestPassword123');
await page.click('#signup-submit');
let uid = null;
for (let i = 0; i < 60 && !uid; i++) {
    await wait(1000);
    uid = (await fsList('registeredUsers')).find((u) => u.username === USER || u.usernameLower === USER)?.id || null;
}
check(!!uid, 'registered account created');
await fetch(`${fsBase}/registeredUsers/${uid}?updateMask.fieldPaths=isAdmin`, { method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { isAdmin: { booleanValue: true } } }) });

// One Number Run made directly in the database (the builder comes in TA-11).
const testRun = buildRun({ seed: 'admin-test' });
await fsPut('tallyTournaments/run-test', { name: 'Test Run', active: true, completionBonus: 150, boards: testRun, importOrder: 0 });

await page.goto(`${site}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#tally-admin-root #tl-daily-import-btn', { state: 'attached', timeout: 90000 });
await page.waitForFunction(() => !document.querySelector('#tl-daily-table .loading-text') && !document.querySelector('#tl-runs-table .loading-text'), null, { timeout: 90000 });
await page.evaluate(() => {
    [...document.querySelectorAll('.admin-section-header')].find((b) => b.textContent.trim().startsWith('Tally'))?.click();
});
check(await page.isVisible('#tl-daily-export') && await page.isVisible('#tl-runs-table'), 'admin page renders the Tally section (opened)');
check(await page.$eval('#tl-daily-start-field', (el) => !el.hidden), 'daily: start-date field shown while the pool is empty');
const openImport = async (prefix) => page.evaluate((pre) => document.querySelector(`#${pre}-json`).closest('[data-collapsible]').classList.add('open'), prefix);

// ---- Daily: import 3 boards from a start date ------------------------------------------------
const daily = [1, 2, 3].map((i) => plain(generatePuzzle({ difficulty: 'daily', seed: `admin-daily-${i}` })));
await openImport('tl-daily');
await page.fill('#tl-daily-json', JSON.stringify(daily));
await page.click('#tl-daily-import-btn');
await page.waitForSelector('#tl-daily-add', { timeout: 60000 });
const dPreview = await page.textContent('#tl-daily-preview');
check(/3 imported boards valid/.test(dPreview) && /Fewest joins/.test(dPreview), 'daily: 3 imported boards valid, with a joins summary');
check(await page.$$eval('#tl-daily-preview .wa-thumb', (els) => els.length) === 3, 'daily: 3 preview thumbnails');
await page.screenshot({ path: `${out}/tally-a1-daily-preview.png` });
await page.fill('#tl-daily-start', '2027-01-01');
await page.click('#tl-daily-add');
await page.waitForFunction(() => document.querySelector('#tl-daily-table')?.innerText.includes('3 Daily boards'), null, { timeout: 60000 }).catch(() => {});
const meta = await fsGet('tallyDailyPuzzles/_meta');
check(meta?.totalCount === 3 && meta.firstDate === '2027-01-01' && meta.lastDate === '2027-01-03', `daily: _meta 3 boards, 2027-01-01 → 2027-01-03 (${JSON.stringify(meta)})`);
const d1 = await fsGet('tallyDailyPuzzles/2027-01-01');
check(d1?.challengeNumber === 1 && d1.size === 3 && d1.difficulty === 'daily' && d1.solution?.length === d1.grade?.moves && d1.grade.ways >= 1 && JSON.stringify(d1.tiles) === JSON.stringify(daily[0].tiles), 'daily: 2027-01-01 is #1, a 3×3 Daily with its solution and a worked-out grade');
check(await page.$eval('#tl-daily-start-field', (el) => el.hidden), 'daily: start-date field hidden once seeded');

// View + Regenerate.
await page.evaluate(() => document.querySelectorAll('#tl-daily-table [data-collapsible]').forEach((el) => el.classList.add('open')));
await page.click('[data-tl-view="2027-01-02"]');
check(await page.$$eval('#tl-daily-table .cx-admin-editor:not([hidden]) svg.wa-thumb', (els) => els.length) === 1, 'daily: View shows the board thumbnail');
await page.screenshot({ path: `${out}/tally-a2-daily-table.png`, fullPage: true });
const before = await fsGet('tallyDailyPuzzles/2027-01-02');
await page.click('[data-tl-regen="2027-01-02"]');
await page.waitForFunction(() => /regenerated/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
const after = await fsGet('tallyDailyPuzzles/2027-01-02');
check(after?.challengeNumber === 2 && sig(after) !== sig(before) && after.difficulty === 'daily', 'daily: Regenerate swaps the board, same date and #2');

// A board whose target can't be made, and a Classic board offered to the Daily.
const broken = { difficulty: 'daily', size: 3, tiles: [1, 1, 1, 1, 1, 1, 1, 1, 2], target: 997 };
await page.fill('#tl-daily-json', JSON.stringify([plain(generatePuzzle({ difficulty: 'daily', seed: 'ok-4' })), broken]));
await page.click('#tl-daily-import-btn');
await page.waitForFunction(() => /1 of 2 boards valid/.test(document.querySelector('#tl-daily-preview')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
const badPreview = await page.textContent('#tl-daily-preview');
check(/1 of 2 boards valid/.test(badPreview) && /Board 2: The target can’t be made/.test(badPreview) && !(await page.$('#tl-daily-add')), 'daily: an impossible target is named and nothing can be added');
await page.fill('#tl-daily-json', JSON.stringify([plain(generatePuzzle({ difficulty: 'easy', seed: 'not-daily' }))]));
await page.click('#tl-daily-import-btn');
await page.waitForSelector('#tl-daily-add', { timeout: 30000 });
await page.click('#tl-daily-add');
await page.waitForFunction(() => /must be difficulty/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
check(/must be difficulty "daily"/.test(await toastText()) && (await fsGet('tallyDailyPuzzles/_meta'))?.totalCount === 3, 'daily: an Easy board is refused for the Daily, nothing written');

// ---- Classic: import, fallback level, duplicate refused, Delete --------------------------------
const easy = [1, 2].map((i) => plain(generatePuzzle({ difficulty: 'easy', seed: `admin-easy-${i}` })));
const hardNoLevel = plain(generatePuzzle({ difficulty: 'hard', seed: 'admin-hard-1' }));
delete hardNoLevel.difficulty;
delete hardNoLevel.solution; // the solver supplies one
await openImport('tl-classic');
await page.selectOption('#tl-classic-difficulty', 'hard');
await page.fill('#tl-classic-json', JSON.stringify([...easy, hardNoLevel]));
await page.click('#tl-classic-import-btn');
await page.waitForSelector('#tl-classic-add', { timeout: 60000 });
await page.click('#tl-classic-add');
await page.waitForFunction(() => document.querySelectorAll('#tl-classic-table [data-tl-delete]').length === 3, null, { timeout: 60000 }).catch(() => {});
const classic = (await fsList('tallyClassicPuzzles')).filter((d) => d.id !== '_meta');
check(classic.length === 3 && classic.filter((d) => d.difficulty === 'easy').length === 2 && classic.find((d) => d.id === '3')?.difficulty === 'hard',
    'classic: 3 boards added (ids 1–3), the one without a level took the chosen fallback (Hard)');
const h3 = classic.find((d) => d.id === '3') || {};
check(h3.solution?.length === 3 && h3.grade?.moves === 3 && h3.solution.every((j) => Number.isInteger(j.value)), 'classic: the board without a solution got the solver\'s shortest one');
const groups = await page.$$eval('#tl-classic-table > .admin-subsection > .admin-subsection-header', (els) => els.map((e) => e.textContent.trim()).join(' | '));
check(groups === 'Easy (2) | Hard (1)', `classic: table grouped by level (${groups})`);
await page.fill('#tl-classic-json', JSON.stringify([easy[0]]));
await page.click('#tl-classic-import-btn');
await page.waitForSelector('#tl-classic-add', { timeout: 30000 });
await page.click('#tl-classic-add');
await page.waitForFunction(() => /already in the Classic pool/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
check(/already in the Classic pool/.test(await toastText()), 'classic: a duplicate board is refused');
await page.click('[data-tl-delete="2"]');
await page.waitForFunction(() => document.querySelectorAll('#tl-classic-table [data-tl-delete]').length === 2, null, { timeout: 30000 }).catch(() => {});
check(!(await fsGet('tallyClassicPuzzles/2')), 'classic: Delete removes board 2');

// ---- Download round trip ------------------------------------------------------------------------
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#tl-classic-export')]);
const exported = JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(), 'utf8'));
check(download.suggestedFilename() === 'tally-classic-boards.json' && exported.length === 2 && exported.every((b) => b.tiles?.length === b.size * b.size && b.target && b.solution?.length && !b.grade), 'download: 2 Classic boards in the import format');

// ---- Number Runs table ---------------------------------------------------------------------------
const runRow = await page.textContent('#tl-runs-table');
check(/Test Run/.test(runRow) && /5 boards \(3×3 → \d+, 3×3 → \d+, 3×3 → \d+, 4×4 → \d+, 4×4 → \d+\)/.test(runRow) && /\+150 bonus/.test(runRow) && /Active/.test(runRow), 'runs: listed with sizes and targets, bonus and Active');
await page.click('[data-tl-run-view="run-test"]');
check(await page.$$eval('#tl-runs-table .wa-expedition-boards svg.wa-thumb', (els) => els.length) === 5, 'runs: View shows the 5 boards');
await page.screenshot({ path: `${out}/tally-a3-runs.png`, fullPage: true });
await page.click('[data-toggle-tl-run="run-test"]');
await page.waitForFunction(() => /Inactive/.test(document.querySelector('#tl-runs-table')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
check((await fsGet('tallyTournaments/run-test'))?.active === false, 'runs: Deactivate saved');
await page.click('[data-delete-tl-run="run-test"]');
await page.waitForFunction(() => /No Number Runs yet/.test(document.querySelector('#tl-runs-table')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
check(!(await fsGet('tallyTournaments/run-test')), 'runs: Delete removes it');

check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
