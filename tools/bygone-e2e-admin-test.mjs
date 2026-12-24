// End-to-end check of Admin → Bygone (sessions BY-13, BY-14) against the local Firebase emulators, in the
// system Google Chrome. BY-13, the event bank: the pilot batch (content/bygone/pilot.json) imported
// through the preview (all-or-nothing; a batch with one broken event refused whole; a duplicate
// refused), the table by category with search and filter, an edit and an add that show the checker's
// errors, delete, the "used in Dailies" column, and a Download round trip. BY-14, sets: Daily (10 from a
// start date, 5 more continuing the calendar, no event within 120 days, a 365 batch the pilot bank can't
// fill refused with a readable error, Regenerate), Classic (Easy and a theme, Regenerate, Delete), the
// Odyssey settings form, and Odysseys (one, many, Activate).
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
await fetch(`${fsBase}/bygoneDailyPuzzles/2027-01-05`, { method: 'DELETE', headers: OWNER }); // the stand-in Daily, before BY-14 makes real ones
await page.screenshot({ path: `${out}/ba1-bank.png`, fullPage: true });

// ---- Download round trip ----
await page.fill('#ba-search', '');
const [download] = await Promise.all([page.waitForEvent('download'), page.click('#ba-export')]);
const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
check(download.suggestedFilename() === 'bygone-events.json' && exported.length === pilot.length && exported.every((e) => !('updatedAt' in e) && !('createdAt' in e)), `download: ${exported.length} events in the bank format`);

// ================= BY-14: sets =================
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('#bygone-admin-root #ba-daily-generate', { state: 'attached', timeout: 90000 });
await page.waitForFunction(() => !document.querySelector('#ba-daily-table .loading-text') && !document.querySelector('#ba-table .loading-text'), null, { timeout: 90000 });
await page.evaluate(() => [...document.querySelectorAll('.admin-section-header')].find((b) => b.textContent.trim().startsWith('Bygone'))?.click());
check(await page.$eval('#ba-daily-start-field', (el) => !el.hidden), 'daily: start-date field shown while there are no Daily sets');

const generateDaily = async (count) => {
    await page.fill('#ba-daily-count', String(count));
    await page.click('#ba-daily-generate');
    await page.waitForFunction(() => document.querySelector('#ba-daily-add') || document.querySelector('#ba-daily-preview .qa-preview-error'), null, { timeout: 120000 });
    return page.textContent('#ba-daily-preview');
};
await page.fill('#ba-daily-start', '2027-01-01');
let prev = await generateDaily(10);
check(/10 Daily sets ready from 2027-01-01/.test(prev) && (await page.$$('#ba-daily-preview .ba-set')).length === 3, 'daily: 10 sets ready from 2027-01-01, three samples shown');
await page.click('#ba-daily-add');
await page.waitForFunction(() => /10 Daily sets/.test(document.querySelector('#ba-daily-table')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
let meta = await fsGet('bygoneDailyPuzzles/_meta');
check(meta?.totalCount === 10 && meta.firstDate === '2027-01-01' && meta.lastDate === '2027-01-10', `daily: _meta 10 sets, 2027-01-01 → 2027-01-10 (${JSON.stringify(meta)})`);
const d1 = await fsGet('bygoneDailyPuzzles/2027-01-01');
check(d1?.challengeNumber === 1 && d1.events.length === 6 && new Set(d1.events.map((e) => e.year)).size === 6 && d1.grade?.minGap >= 10, 'daily: #1 has six events, all years different and ≥ 10 apart');
prev = await generateDaily(5);
await page.click('#ba-daily-add');
await page.waitForFunction(() => /15 Daily sets/.test(document.querySelector('#ba-daily-table')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
meta = await fsGet('bygoneDailyPuzzles/_meta');
const dailies = (await fsList('bygoneDailyPuzzles')).filter((d) => d.id !== '_meta');
const ids = dailies.flatMap((d) => d.events.map((e) => e.id));
check(meta?.totalCount === 15 && meta.lastDate === '2027-01-15' && new Set(ids).size === ids.length, 'daily: 5 more continue to 2027-01-15, and no event appears twice in the 15 sets');
prev = await generateDaily(365);
check(/not enough events/.test(prev) && !(await page.$('#ba-daily-add')), `daily: a year can't be made from the pilot bank -- readable error ("${prev.trim().slice(0, 60)}…")`);
const before3 = await fsGet('bygoneDailyPuzzles/2027-01-03');
await page.evaluate(() => document.querySelectorAll('#ba-daily-table [data-collapsible]').forEach((el) => el.classList.add('open')));
await page.click('[data-ba-dregen="2027-01-03"]');
await page.waitForFunction(() => /regenerated/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
const after3 = await fsGet('bygoneDailyPuzzles/2027-01-03');
const others = (await fsList('bygoneDailyPuzzles')).filter((d) => d.id !== '_meta' && d.id !== '2027-01-03').flatMap((d) => d.events.map((e) => e.id));
check(after3?.challengeNumber === 3 && after3.events.map((e) => e.id).join() !== before3.events.map((e) => e.id).join() && after3.events.every((e) => !others.includes(e.id)),
    'daily: Regenerate swaps the set, keeps #3, and uses no event from the other Dailies');
await page.evaluate(() => document.querySelectorAll('#ba-daily-table [data-collapsible]').forEach((el) => el.classList.add('open'))); // the table redraws closed after Regenerate
await page.click('[data-ba-dview="2027-01-01"]');
check((await page.$$('#ba-daily-table .cx-admin-editor:not([hidden]) .ba-set li')).length === 6, 'daily: View lists the six events');

// Classic
const generateClassic = async (kind, count) => {
    await page.selectOption('#ba-classic-kind', kind);
    await page.fill('#ba-classic-count', String(count));
    await page.click('#ba-classic-generate');
    await page.waitForFunction(() => document.querySelector('#ba-classic-add') || document.querySelector('#ba-classic-preview .qa-preview-error'), null, { timeout: 120000 });
    return page.textContent('#ba-classic-preview');
};
check(/5 Easy sets ready/.test(await generateClassic('level:easy', 5)), 'classic: 5 Easy sets ready');
await page.click('#ba-classic-add');
await page.waitForFunction(() => /Easy \(5\)/.test(document.querySelector('#ba-classic-table')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
check(/3 Science sets ready/.test(await generateClassic('theme:science', 3)), 'classic: 3 Science theme sets ready');
await page.click('#ba-classic-add');
await page.waitForFunction(() => /Theme: Science \(3\)/.test(document.querySelector('#ba-classic-table')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
const classic = (await fsList('bygoneClassicSets')).filter((d) => d.id !== '_meta');
check(classic.length === 8 && classic.filter((d) => d.level === 'easy').every((d) => d.grade.minGap >= 40) && classic.filter((d) => d.level === 'theme').every((d) => d.theme === 'science' && d.events.every((e) => e.category === 'science')),
    'classic: 5 Easy (≥ 40 years apart) + 3 Science (all science) saved with ids 1–8');
const c2 = await fsGet('bygoneClassicSets/2');
await page.evaluate((s) => { const g = document.querySelector(s)?.closest('[data-collapsible]'); if (g && !g.classList.contains('open')) g.querySelector(':scope > .admin-subsection-header').click(); }, '[data-ba-cregen="2"]'); // Classic groups start closed
await page.click('[data-ba-cregen="2"]');
await page.waitForFunction(() => /regenerated/.test(document.querySelector('.toast')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
const c2b = await fsGet('bygoneClassicSets/2');
check(c2b.level === 'easy' && c2b.events.map((e) => e.id).join() !== c2.events.map((e) => e.id).join(), 'classic: Regenerate makes a new Easy set under the same id');
await page.evaluate((s) => { const g = document.querySelector(s)?.closest('[data-collapsible]'); if (g && !g.classList.contains('open')) g.querySelector(':scope > .admin-subsection-header').click(); }, '[data-ba-cdelete="8"]'); // Classic groups start closed
await page.click('[data-ba-cdelete="8"]');
await wait(1500);
check(!(await fsGet('bygoneClassicSets/8')), 'classic: Delete removes set 8');

// Settings
await page.waitForSelector('#bygone-tournament-settings-form input', { timeout: 60000 });
check(await page.$eval('#cfg-bygoneTournamentSettings-timeLimitSeconds', (el) => el.value) === '120', 'settings: default 120 seconds per set');
await page.fill('#cfg-bygoneTournamentSettings-timeLimitSeconds', '90');
await page.click('#bygone-tournament-settings-form [data-save-config="bygoneTournamentSettings"]');
await wait(2000);
check((await fsGet('config/bygoneTournamentSettings'))?.timeLimitSeconds === 90, 'settings: 90 seconds saved');

// Odysseys
await page.fill('#ba-od-name', 'Through the Ages');
await page.fill('#ba-od-bonus', '150');
await page.click('#ba-od-preview-btn');
await page.waitForFunction(() => !document.querySelector('#ba-od-create')?.disabled, null, { timeout: 60000 }).catch(() => {});
check((await page.$$('#ba-od-preview .ba-set')).length === 5, 'odyssey: preview of five sets');
await page.click('#ba-od-create');
await page.waitForFunction(() => /Through the Ages/.test(document.querySelector('#ba-odyssey-table')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
const od = (await fsList('bygoneTournaments')).find((t) => t.name === 'Through the Ages');
const odIds = od?.sets.flatMap((x) => x.events.map((e) => e.id)) || [];
check(od?.active === true && od.completionBonus === 150 && od.sets.map((x) => x.level).join() === 'easy,medium,medium,hard,hard' && new Set(odIds).size === 30, 'odyssey: created active, bonus 150, Easy → Hard, 30 different events');
await page.fill('#ba-odb-count', '2');
await page.fill('#ba-odb-name', 'Voyage');
await page.click('#ba-odb-generate');
await page.waitForSelector('#ba-odb-create', { timeout: 60000 });
await page.click('#ba-odb-create');
await page.waitForFunction(() => /Voyage 2/.test(document.querySelector('#ba-odyssey-table')?.innerText || ''), null, { timeout: 60000 }).catch(() => {});
const voyages = (await fsList('bygoneTournaments')).filter((t) => t.name.startsWith('Voyage'));
check(voyages.length === 2 && voyages.every((t) => t.active === false), 'odyssey: 2 created Inactive');
await page.click(`[data-ba-otoggle="${voyages[0].id}"]`);
await wait(1500);
check((await fsGet(`bygoneTournaments/${voyages[0].id}`))?.active === true, 'odyssey: Activate saved');
await page.screenshot({ path: `${out}/ba2-sets.png`, fullPage: true });

check(errors.length === 0, `no console errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
