// End-to-end check of Admin → Waypoint (session WP-10) against the local Firebase emulators, in the
// system Google Chrome: the section renders; Daily JSON import (start date for #1, _meta, table,
// View thumbnail, Regenerate keeps the date and number, a broken board and a non-Daily board
// refused); Classic import (levels, fallback level, duplicate refused, Delete); Download round trip;
// the Expeditions table (View, Deactivate, Delete). WP-11 adds Generate, the Expedition builder and
// the settings form.
// Setup as in waypoint-e2e-test.mjs. It WIPES the local emulator database first (local data only),
// so re-run `node tools/waypoint-emulator-seed.mjs` afterwards for the other tests:
//   node tools/waypoint-e2e-admin-test.mjs <screenshot-dir> [hostingPort=5002]
// The admin account is made by signing up, then setting isAdmin through the emulator's owner bypass
// (the same manual step as the README's "bootstrapping the first admin").
import { chromium } from 'playwright';

const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { generatePuzzle, buildExpedition } = await import(`${repo}/src/js/games/waypoint/waypoint-generator.js`);

const out = process.argv[2] ?? '.';
const site = `http://127.0.0.1:${process.argv[3] || 5002}`;
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const OWNER = { Authorization: 'Bearer owner' };
const USER = `wpadmin${Date.now() % 100000}`;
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
const sig = (p) => `${p.size}|${p.checkpoints.map((c) => `${c.n}@${c.x},${c.y}`).sort().join(';')}|${(p.walls || []).map((w) => `${w.x},${w.y}${w.side}`).sort().join(';')}`;
const plain = ({ difficulty, size, checkpoints, walls, solution }) => ({ difficulty, size, checkpoints, walls, solution });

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
await page.fill('#signup-displayname', 'Waypoint Admin');
await page.fill('#signup-password', 'TestPassword123');
await page.click('#signup-submit');
let uid = null;
for (let i = 0; i < 60 && !uid; i++) {
    await wait(1000);
    uid = (await fsList('registeredUsers')).find((u) => u.username === USER || u.usernameLower === USER)?.id || null;
}
check(!!uid, 'registered account created');
await fetch(`${fsBase}/registeredUsers/${uid}?updateMask.fieldPaths=isAdmin`, { method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { isAdmin: { booleanValue: true } } }) });

// One Expedition made directly in the database (the builder comes in WP-11).
await fsPut('waypointTournaments/exp-test', { name: 'Test Expedition', active: true, completionBonus: 150, boards: buildExpedition({ seed: 'admin-test' }), importOrder: 0 });

await page.goto(`${site}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#waypoint-admin-root #wa-daily-import-btn', { state: 'attached', timeout: 90000 });
await page.waitForFunction(() => !document.querySelector('#wa-daily-table .loading-text') && !document.querySelector('#wa-expeditions-table .loading-text'), null, { timeout: 90000 });
await page.evaluate(() => {
    [...document.querySelectorAll('.admin-section-header')].find((b) => b.textContent.trim().startsWith('Waypoint'))?.click();
});
check(await page.isVisible('#wa-daily-export') && await page.isVisible('#wa-expeditions-table'), 'admin page renders the Waypoint section (opened)');
check(await page.$eval('#wa-daily-start-field', (el) => !el.hidden), 'daily: start-date field shown while the pool is empty');
const openImport = async (prefix) => page.evaluate((pre) => document.querySelector(`#${pre}-json`).closest('[data-collapsible]').classList.add('open'), prefix);

// ---- Daily: import 3 boards from a start date ------------------------------------------------
const daily = [1, 2, 3].map((i) => plain(generatePuzzle({ difficulty: 'daily', seed: `admin-daily-${i}` })));
await openImport('wa-daily');
await page.fill('#wa-daily-json', JSON.stringify(daily));
await page.click('#wa-daily-import-btn');
await page.waitForSelector('#wa-daily-add', { timeout: 60000 });
const dPreview = await page.textContent('#wa-daily-preview');
check(/3 imported boards valid/.test(dPreview) && /exactly one route/.test(dPreview), 'daily: 3 imported boards valid, with a pin summary');
check(await page.$$eval('#wa-daily-preview .wa-thumb', (els) => els.length) === 3, 'daily: 3 preview thumbnails');
await page.screenshot({ path: `${out}/a1-daily-preview.png` });
await page.fill('#wa-daily-start', '2027-01-01');
await page.click('#wa-daily-add');
await page.waitForFunction(() => document.querySelector('#wa-daily-table')?.innerText.includes('3 Daily boards'), null, { timeout: 60000 }).catch(() => {});
const meta = await fsGet('waypointDailyPuzzles/_meta');
check(meta?.totalCount === 3 && meta.firstDate === '2027-01-01' && meta.lastDate === '2027-01-03', `daily: _meta 3 boards, 2027-01-01 → 2027-01-03 (${JSON.stringify(meta)})`);
const d1 = await fsGet('waypointDailyPuzzles/2027-01-01');
check(d1?.challengeNumber === 1 && d1.size === 7 && d1.difficulty === 'daily' && d1.solution?.length === 49 && d1.grade?.checkpoints === d1.checkpoints.length, 'daily: 2027-01-01 is #1, a 7×7 Daily with its route and a worked-out grade');
check(await page.$eval('#wa-daily-start-field', (el) => el.hidden), 'daily: start-date field hidden once seeded');

// View + Regenerate.
await page.evaluate(() => document.querySelectorAll('#wa-daily-table [data-collapsible]').forEach((el) => el.classList.add('open')));
await page.click('[data-wa-view="2027-01-02"]');
check(await page.$$eval('#wa-daily-table .cx-admin-editor:not([hidden]) svg.wa-thumb', (els) => els.length) === 1, 'daily: View shows the board thumbnail');
await page.screenshot({ path: `${out}/a2-daily-table.png`, fullPage: true });
const before = await fsGet('waypointDailyPuzzles/2027-01-02');
await page.click('[data-wa-regen="2027-01-02"]');
await page.waitForFunction(() => /regenerated/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
const after = await fsGet('waypointDailyPuzzles/2027-01-02');
check(after?.challengeNumber === 2 && sig(after) !== sig(before) && after.difficulty === 'daily', 'daily: Regenerate swaps the board, same date and #2');

// A broken board (route breaks the rules) and a Classic board offered to the Daily.
const broken = { ...plain(generatePuzzle({ difficulty: 'daily', seed: 'broken' })) };
broken.solution = [...broken.solution].reverse();
await page.fill('#wa-daily-json', JSON.stringify([plain(generatePuzzle({ difficulty: 'daily', seed: 'ok-4' })), broken]));
await page.click('#wa-daily-import-btn');
await page.waitForFunction(() => /1 of 2 boards valid/.test(document.querySelector('#wa-daily-preview')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
const badPreview = await page.textContent('#wa-daily-preview');
check(/1 of 2 boards valid/.test(badPreview) && /Board 2: The solution breaks the rules/.test(badPreview) && !(await page.$('#wa-daily-add')), 'daily: a broken route is named and nothing can be added');
await page.fill('#wa-daily-json', JSON.stringify([plain(generatePuzzle({ difficulty: 'easy', seed: 'not-daily' }))]));
await page.click('#wa-daily-import-btn');
await page.waitForSelector('#wa-daily-add', { timeout: 30000 });
await page.click('#wa-daily-add');
await page.waitForFunction(() => /must be difficulty/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
check(/must be difficulty "daily"/.test(await toastText()) && (await fsGet('waypointDailyPuzzles/_meta'))?.totalCount === 3, 'daily: an Easy board is refused for the Daily, nothing written');

// ---- Classic: import, fallback level, duplicate refused, Delete --------------------------------
const easy = [1, 2].map((i) => plain(generatePuzzle({ difficulty: 'easy', seed: `admin-easy-${i}` })));
const hardNoLevel = plain(generatePuzzle({ difficulty: 'hard', seed: 'admin-hard-1' }));
delete hardNoLevel.difficulty;
await openImport('wa-classic');
await page.selectOption('#wa-classic-difficulty', 'hard');
await page.fill('#wa-classic-json', JSON.stringify([...easy, hardNoLevel]));
await page.click('#wa-classic-import-btn');
await page.waitForSelector('#wa-classic-add', { timeout: 60000 });
await page.click('#wa-classic-add');
await page.waitForFunction(() => document.querySelectorAll('#wa-classic-table [data-wa-delete]').length === 3, null, { timeout: 60000 }).catch(() => {});
const classic = (await fsList('waypointClassicPuzzles')).filter((d) => d.id !== '_meta');
check(classic.length === 3 && classic.filter((d) => d.difficulty === 'easy').length === 2 && classic.find((d) => d.id === '3')?.difficulty === 'hard',
    'classic: 3 boards added (ids 1–3), the one without a level took the chosen fallback (Hard)');
const groups = await page.$$eval('#wa-classic-table > .admin-subsection > .admin-subsection-header', (els) => els.map((e) => e.textContent.trim()).join(' | '));
check(groups === 'Easy (2) | Hard (1)', `classic: table grouped by level (${groups})`);
await page.fill('#wa-classic-json', JSON.stringify([easy[0]]));
await page.click('#wa-classic-import-btn');
await page.waitForSelector('#wa-classic-add', { timeout: 30000 });
await page.click('#wa-classic-add');
await page.waitForFunction(() => /already in the Classic pool/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
check(/already in the Classic pool/.test(await toastText()), 'classic: a duplicate board is refused');
await page.click('[data-wa-delete="2"]');
await page.waitForFunction(() => document.querySelectorAll('#wa-classic-table [data-wa-delete]').length === 2, null, { timeout: 30000 }).catch(() => {});
check(!(await fsGet('waypointClassicPuzzles/2')), 'classic: Delete removes board 2');

// ---- Download round trip ------------------------------------------------------------------------
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#wa-classic-export')]);
const exported = JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(), 'utf8'));
check(download.suggestedFilename() === 'waypoint-classic-boards.json' && exported.length === 2 && exported.every((b) => b.solution?.length === b.size * b.size && b.checkpoints?.length), 'download: 2 Classic boards in the import format');

// ---- Expeditions table ---------------------------------------------------------------------------
const expRow = await page.textContent('#wa-expeditions-table');
check(/Test Expedition/.test(expRow) && /5 boards \(5×5, 6×6, 7×7, 8×8, 8×8\)/.test(expRow) && /\+150 bonus/.test(expRow) && /Active/.test(expRow), 'expeditions: listed with sizes, bonus and Active');
await page.click('[data-wa-expedition-view="exp-test"]');
check(await page.$$eval('#wa-expeditions-table .wa-expedition-boards svg.wa-thumb', (els) => els.length) === 5, 'expeditions: View shows the 5 boards');
await page.screenshot({ path: `${out}/a3-expeditions.png`, fullPage: true });
await page.click('[data-toggle-wa-expedition="exp-test"]');
await page.waitForFunction(() => /Inactive/.test(document.querySelector('#wa-expeditions-table')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
check((await fsGet('waypointTournaments/exp-test'))?.active === false, 'expeditions: Deactivate saved');
await page.click('[data-delete-wa-expedition="exp-test"]');
await page.waitForFunction(() => /No Expeditions yet/.test(document.querySelector('#wa-expeditions-table')?.innerText || ''), null, { timeout: 30000 }).catch(() => {});
check(!(await fsGet('waypointTournaments/exp-test')), 'expeditions: Delete removes it');

check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
