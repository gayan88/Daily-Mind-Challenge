// Bygone puzzle-builder soak test (ticket T-104, session BY-07). Plain Node:
//   node tools/bygone-builder-test.mjs
// 1. A synthetic bank of 800 events (the planned bank size, with the target era / fame spread) must
//    build a year of Dailies that keeps every rule -- including no event inside 120 days -- plus 100
//    Classic sets per level, theme sets and 10 Odysseys, seed-stable.
// 2. The real bank in content/bygone/ is then measured: how many Dailies it can make today with the
//    120-day rule, and the longest repeat window that still gives a year (a report, not a failure,
//    until the bank is complete in BY-06).
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const { buildDailySets, buildClassicSets, buildOdyssey, setProblems, availableThemes, DAILY_REPEAT_DAYS, LEVELS } =
    await import(`${repo}/src/js/games/bygone/bygone-builder.js`);
const { CATEGORIES, eraOf } = await import(`${repo}/src/js/games/bygone/bygone-bank.js`);
const { mulberry32 } = await import(`${repo}/src/js/utils/helpers.js`);

let failures = 0;
const check = (cond, msg) => { if (!cond) failures++; console.log(`${cond ? 'PASS' : 'FAIL'} ${msg}`); };
const time = (fn) => { const t = Date.now(); const r = fn(); return [r, Date.now() - t]; };

// ---- 1. Synthetic bank ----
function syntheticBank(n, seed = 1) {
    const r = mulberry32(seed);
    const eras = [[-2500, 499, 0.1], [500, 1499, 0.15], [1500, 1799, 0.2], [1800, 1899, 0.25], [1900, 2016, 0.3]];
    const cats = Object.keys(CATEGORIES);
    const events = [];
    const years = new Set();
    for (let i = 0; i < n; i++) {
        let x = r();
        const era = eras.find((e) => (x -= e[2]) < 0) || eras[4];
        let year;
        do { year = Math.round(era[0] + r() * (era[1] - era[0])); } while (year === 0);
        years.add(year);
        const f = r();
        // The bank's target fame mix (docs/bygone-backlog.md, T-102): a third well known, half middling.
        events.push({ id: `ev-${i}`, title: `Event ${i}`, detail: `Detail ${i}.`, year, category: cats[Math.floor(r() * cats.length)], fame: f < 0.34 ? 1 : f < 0.84 ? 2 : 3 });
    }
    return events;
}
const bank = syntheticBank(800);

const [daily, dailyMs] = time(() => buildDailySets(bank, { count: 365, seed: 'soak' }));
check(daily.sets.length === 365, `a year of Dailies builds from 800 events (${dailyMs} ms)`);
const bad = daily.sets.map((s, i) => [i, setProblems(s.events)]).filter(([, p]) => p.length);
check(bad.length === 0, `every Daily keeps the set rules${bad.length ? `: day ${bad[0][0] + 1}: ${bad[0][1].join(' ')}` : ''}`);
let repeat = null;
const last = new Map();
daily.sets.forEach((s, day) => s.events.forEach((e) => {
    if (last.has(e.id) && day - last.get(e.id) < DAILY_REPEAT_DAYS && !repeat) repeat = `${e.id} on days ${last.get(e.id) + 1} and ${day + 1}`;
    last.set(e.id, day);
}));
check(!repeat, `no event comes back within ${DAILY_REPEAT_DAYS} days${repeat ? ` (${repeat})` : ''}`);
const byId = new Map(bank.map((e) => [e.id, e]));
const fameOk = daily.sets.filter((s) => s.events.map((e) => byId.get(e.id).fame).sort().join() === '1,1,2,2,2,3').length;
check(fameOk / 365 >= 0.9, `the fame mix (two 1s, three 2s, one 3) on ${fameOk} of 365 days (at least 90%)`);
const shared = daily.sets.filter((s) => s.grade.sharedCentury).length;
check(shared / 365 >= 0.8, `two pins share a century on ${shared} of 365 days (at least 80%, so the Era Clue is worth taking)`);
check(daily.sets.every((s) => s.grade.categories >= 3 && s.grade.eras >= 3), 'every Daily mixes at least 3 categories and 3 eras');
const again = buildDailySets(bank, { count: 365, seed: 'soak' });
check(JSON.stringify(again.sets.map((s) => s.events.map((e) => e.id))) === JSON.stringify(daily.sets.map((s) => s.events.map((e) => e.id))), 'the same seed gives the same year');
check(JSON.stringify(buildDailySets(bank, { count: 30, seed: 'other' }).sets[0]) !== JSON.stringify(daily.sets[0]), 'a different seed gives different sets');
// Continuing from existing Dailies: events used recently are held back.
const history = Object.fromEntries(daily.sets.slice(-10).flatMap((s, k) => s.events.map((e) => [e.id, k - 10])));
const next = buildDailySets(bank, { count: 20, seed: 'next', history });
check(next.sets.every((s, day) => s.events.every((e) => !(e.id in history) || day - history[e.id] >= DAILY_REPEAT_DAYS)), 'a new batch respects the last Dailies already scheduled (history)');

for (const level of ['easy', 'medium', 'hard']) {
    const [res, ms] = time(() => buildClassicSets(bank, { level, count: 100, seed: 'soak' }));
    const probs = res.sets.flatMap((s) => setProblems(s.events, { level }));
    const keys = new Set(res.sets.map((s) => s.events.map((e) => e.id).sort().join('|')));
    check(res.sets.length === 100 && probs.length === 0 && keys.size === 100,
        `100 ${LEVELS[level].label} Classic sets, all different, dates ≥ ${LEVELS[level].minGap} years apart (${ms} ms)`);
}
const easyFame = buildClassicSets(bank, { level: 'easy', count: 100, seed: 'soak' }).sets.reduce((s, x) => s + x.grade.fame, 0) / 100;
const hardFame = buildClassicSets(bank, { level: 'hard', count: 100, seed: 'soak' }).sets.reduce((s, x) => s + x.grade.fame, 0) / 100;
check(easyFame < hardFame - 0.6, `Easy sets use better-known events than Hard (average fame ${easyFame.toFixed(2)} vs ${hardFame.toFixed(2)})`);
const themes = availableThemes(bank);
let themeOk = true;
for (const theme of themes) {
    const res = buildClassicSets(bank, { theme, count: 20, seed: 'soak' });
    if (res.sets.some((s) => setProblems(s.events, { theme }).length)) themeOk = false;
}
check(themes.length >= 8 && themeOk, `20 theme sets for each of ${themes.length} themes, one category each`);
const odysseys = Array.from({ length: 10 }, (_, i) => buildOdyssey(bank, { seed: `od${i}` }));
check(odysseys.every((o) => o.length === 5 && new Set(o.flatMap((s) => s.events.map((e) => e.id))).size === 30), '10 Odysseys: 5 sets each, no event twice in a run');
check(odysseys.every((o) => o[0].grade.minGap >= 40 && o[4].grade.minGap >= 2), 'Odysseys run Easy → Hard');
let threw = '';
try { buildDailySets(bank.slice(0, 60), { count: 30, seed: 'x' }); } catch (e) { threw = e.message; }
check(/not enough events/.test(threw), `a bank too small for the repeat window gives a readable error ("${threw.slice(0, 70)}…")`);

// ---- 2. The real bank, as it is today ----
const dir = join(repo, 'content/bygone');
const real = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
let possible = 0;
for (let n = 5; n <= 365; n += 5) {
    try { buildDailySets(real, { count: n, seed: 'real' }); possible = n; } catch { break; }
}
let window = 0;
for (const w of [120, 90, 60, 45, 30, 21, 14, 10, 7]) {
    try { buildDailySets(real, { count: 365, seed: 'real', repeatDays: w }); window = w; break; } catch { /* try a shorter window */ }
}
const realOk = buildDailySets(real, { count: 10, seed: 'real', repeatDays: Math.max(window, 7) }).sets.every((s) => setProblems(s.events).length === 0);
check(realOk, 'sets built from the real bank keep the rules');
console.log(`REPORT real bank: ${real.length} events -- with the ${DAILY_REPEAT_DAYS}-day rule it fills about ${possible} Dailies; a year of Dailies needs a repeat window of ${window || '<7'} days. (Target: ~800 events by BY-06.)`);
const realThemes = availableThemes(real);
const realFame1 = real.filter((e) => e.fame === 1).length;
console.log(`REPORT real bank fame-1 share: ${Math.round((100 * realFame1) / real.length)}% (target at least 33%: each Daily uses two well-known events, 240 in a 120-day window)`);
console.log(`REPORT real bank themes with ≥ 12 events: ${realThemes.join(', ') || 'none'}; eras: ${['ancient', 'medieval', 'early-modern', 'nineteenth', 'modern'].map((e) => `${e} ${real.filter((x) => eraOf(x.year) === e).length}`).join(' · ')}`);

console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
