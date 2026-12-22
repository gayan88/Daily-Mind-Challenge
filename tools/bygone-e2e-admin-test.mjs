// End-to-end check of Admin → Bygone (sessions BY-13, BY-14) against the local Firebase emulators, in the
// system Google Chrome. BY-13, the event bank: the pilot batch (content/bygone/pilot.json) imported
// through the preview (all-or-nothing; a batch with one broken event refused whole; a duplicate
// refused), the table by category with search and filter, an edit and an add that show the checker's
// errors, delete, the "used in Dailies" column, and a Download round trip.
// Setup as in waypoint-e2e-test.mjs. It WIPES the local emulator database first (local data only), so
// re-run `node tools/bygone-emulator-seed.mjs` (and the other seeds) afterwards:
//   node tools/bygone-e2e-admin-test.mjs <screenshot-dir> [hostingPort=5002]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const pilot = JSON.parse(readFileSync(join(repo, 'content/bygone/pilot.json'), 'utf8'));
const out = process.argv[2] ?? '.';
const site = `http://127.0.0.1:${process.argv[3] || 5002}`;
const fsBase = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const OWNER = { Authorization: 'Bearer owner' };
const USER = `bgadmin${Date.now() % 100000}`;
let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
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
const fsPut = (path, data) => fetch(`${fsBase}/${path}`, { method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }) });

await fetch('http://127.0.0.1:8080/emulator/v1/projects/playdailymindchallenge/databases/(default)/documents', { method: 'DELETE' });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (/Could not reach Cloud Firestore backend|favicon|googlesyndication|adsbygoogle|google-analytics|googletagmanager|facebook|fbevents|ERR_BLOCKED|net::ERR|Failed to load resource/.test(m.text())) return;
    errors.push(m.text());
});
page.on('dialog', (d) => d.accept());
const toast = () => page.textContent('.toast').catch(() => '');

// ---- Sign up, become admin ----
await page.goto(`${site}/?redirect=%2Fadmin`, { waitUntil: 'domcontentloaded' });
await page.locator('#cookie-banner-decline').click({ timeout: 15000 }).catch(() => {});
await page.waitForSelector('#tab-signup', { state: 'visible', timeout: 60000 });
await page.click('#tab-signup');
await page.fill('#signup-username', USER);
await page.fill('#signup-displayname', 'Bygone Admin');
await page.fill('#signup-password', 'TestPassword123');
await page.click('#signup-submit');
let uid = null;
for (let i = 0; i < 60 && !uid; i++) { await wait(1000); uid = (await fsList('registeredUsers')).find((u) => u.username === USER || u.usernameLower === USER)?.id || null; }
check(!!uid, 'registered account created');
await fetch(`${fsBase}/registeredUsers/${uid}?updateMask.fieldPaths=isAdmin`, { method: 'PATCH', headers: { ...OWNER, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { isAdmin: { booleanValue: true } } }) });

await page.goto(`${site}/admin`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#bygone-admin-root #ba-import-btn', { state: 'attached', timeout: 90000 });
await page.waitForFunction(() => !document.querySelector('#ba-table .loading-text'), null, { timeout: 90000 });
await page.evaluate(() => [...document.querySelectorAll('.admin-section-header')].find((b) => b.textContent.trim().startsWith('Bygone'))?.click());
check(/No events yet/.test(await page.textContent('#ba-table')), 'empty bank: "No events yet"');
const openImport = () => page.evaluate(() => document.querySelector('#ba-json').closest('[data-collapsible]').classList.add('open'));

// ---- Import: a batch with one broken event is refused whole ----
await openImport();
const broken = [...pilot.slice(0, 5), { ...pilot[5], id: 'broken-one', title: 'Something happens in 1215' }];
await page.fill('#ba-json', JSON.stringify(broken));
await page.click('#ba-import-btn');
await page.waitForSelector('#ba-import-preview .qa-preview-error', { timeout: 30000 }).catch(() => {});
const bad = await page.textContent('#ba-import-preview');
check(/6 events read — 1 problem/.test(bad) && /broken-one/.test(bad) && !(await page.$('#ba-import-add')), 'a batch with a broken event: the problem is named, nothing can be added');

// ---- Import the pilot batch ----
await page.fill('#ba-json', JSON.stringify(pilot));
await page.click('#ba-import-btn');
await page.waitForSelector('#ba-import-add', { timeout: 30000 });
check(new RegExp(`${pilot.length} events ready`).test(await page.textContent('#ba-import-preview')), `preview: ${pilot.length} events ready, with the era and fame spread`);
await page.click('#ba-import-add');
await page.waitForFunction((n) => new RegExp(`${n} events`).test(document.querySelector('#ba-summary')?.innerText || ''), pilot.length, { timeout: 60000 }).catch(() => {});
const bank = await fsList('bygoneEvents');
check(bank.length === pilot.length && bank.find((e) => e.id === 'magna-carta')?.year === 1215, `bank: ${bank.length} events saved (magna-carta 1215)`);
check(/Fame 1: \d+%/.test(await page.textContent('#ba-summary')), 'summary shows the fame-1 share');
await page.fill('#ba-json', JSON.stringify([pilot[0]]));
await page.click('#ba-import-btn');
await page.waitForSelector('#ba-import-preview .qa-preview-error', { timeout: 30000 }).catch(() => {});
check(/already in the bank/.test(await page.textContent('#ba-import-preview')), 'a duplicate import is refused');

// ---- Table, search and filter ----
const groups = await page.$$eval('#ba-table > .admin-subsection > .admin-subsection-header', (els) => els.map((e) => e.textContent.trim()));
check(groups.length >= 10 && groups.some((g) => /^Science \(\d+\)$/.test(g)), `table grouped by category (${groups.length} groups)`);
await page.fill('#ba-search', 'Magna');
await wait(300);
const rows = await page.$$eval('#ba-table .sudoku-daily-meta', (els) => els.map((e) => e.textContent));
check(rows.length === 1 && /Magna Carta/.test(rows[0]), 'search "Magna" finds one event');
await page.fill('#ba-search', '');
await page.selectOption('#ba-filter-category', 'space');
await wait(300);
const spaceCount = pilot.filter((e) => e.category === 'space').length;
check((await page.$$('#ba-table .sudoku-daily-meta')).length === spaceCount, `filter Space shows ${spaceCount} events`);
await page.selectOption('#ba-filter-category', '');

// ---- Edit: an error, then a fix ----
await page.fill('#ba-search', 'magna-carta');
await wait(300);
await page.click('[data-ba-edit="magna-carta"]');
await page.fill('#ba-edit-magna-carta-title', 'King John seals Magna Carta in 1215');
await page.click('[data-ba-save="ba-edit-magna-carta"]');
await page.waitForSelector('[data-ba-error="ba-edit-magna-carta"]:not([hidden])', { timeout: 10000 }).catch(() => {});
check(/must not contain a year/.test(await page.textContent('[data-ba-error="ba-edit-magna-carta"]')), 'edit: a year in the title is refused with the checker\u2019s reason');
await page.fill('#ba-edit-magna-carta-title', 'King John seals Magna Carta at Runnymede');
await page.fill('#ba-edit-magna-carta-detail', 'The charter limited the king\u2019s power and is still quoted today.');
await page.click('[data-ba-save="ba-edit-magna-carta"]');
await wait(1500);
check((await fsGet('bygoneEvents/magna-carta'))?.detail === 'The charter limited the king\u2019s power and is still quoted today.', 'edit: the new detail is saved');

// ---- Add: a bad day, then a valid event ----
await page.fill('#ba-search', '');
await page.click('#ba-add-toggle');
await page.fill('#ba-new-id', 'first-telephone-exchange');
await page.fill('#ba-new-year', '1878');
await page.selectOption('#ba-new-precision', 'day');
await page.selectOption('#ba-new-month', '2');
await page.fill('#ba-new-day', '30');
await page.fill('#ba-new-title', 'The first commercial telephone exchange opens in New Haven');
await page.fill('#ba-new-detail', 'It connected 21 subscribers in Connecticut.');
await page.selectOption('#ba-new-category', 'inventions');
await page.selectOption('#ba-new-region', 'americas');
await page.fill('#ba-new-source', 'https://en.wikipedia.org/wiki/Telephone_exchange');
await page.click('[data-ba-save="ba-new"]');
await page.waitForSelector('[data-ba-error="ba-new"]:not([hidden])', { timeout: 10000 }).catch(() => {});
check(/doesn't exist in month 2/.test(await page.textContent('[data-ba-error="ba-new"]')), 'add: 30 February is refused');
await page.fill('#ba-new-day', '28');
await page.click('[data-ba-save="ba-new"]');
await wait(1500);
const added = await fsGet('bygoneEvents/first-telephone-exchange');
check(added?.year === 1878 && added.month === 2 && added.day === 28 && added.fame === 2 && added.category === 'inventions', 'add: the new event is saved');

// ---- Delete, and the Daily-use column ----
await fsPut('bygoneDailyPuzzles/2027-01-05', { challengeNumber: 1, events: pilot.slice(10, 16).map(({ id, title, detail, year, category }) => ({ id, title, detail, year, category })) });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('#bygone-admin-root #ba-search', { state: 'attached', timeout: 90000 });
await page.waitForFunction(() => !document.querySelector('#ba-table .loading-text'), null, { timeout: 90000 });
await page.evaluate(() => [...document.querySelectorAll('.admin-section-header')].find((b) => b.textContent.trim().startsWith('Bygone'))?.click());
await page.fill('#ba-search', pilot[10].id);
await wait(300);
check(/in 1 Daily \(last 2027-01-05\)/.test(await page.textContent('#ba-table')), 'an event used in a Daily shows "in 1 Daily (last …)"');
await page.fill('#ba-search', 'first-telephone-exchange');
await wait(300);
await page.click('[data-ba-delete="first-telephone-exchange"]');
await wait(1500);
check(!(await fsGet('bygoneEvents/first-telephone-exchange')), 'delete removes the event');
await page.screenshot({ path: `${out}/ba1-bank.png`, fullPage: true });

// ---- Download round trip ----
await page.fill('#ba-search', '');
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#ba-export')]);
const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
check(download.suggestedFilename() === 'bygone-events.json' && exported.length === pilot.length && exported.every((e) => !('updatedAt' in e) && !('createdAt' in e)), `download: ${exported.length} events in the bank format`);

check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
