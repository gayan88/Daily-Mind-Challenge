// Seeds the LOCAL Firestore emulator (never the real project -- it only talks to 127.0.0.1:8080 with
// the emulator's "owner" bypass) for tools/bygone-e2e-test.mjs and bygone-e2e-modes-test.mjs, all built
// from the event bank in content/bygone/ by the real puzzle builder: today's Daily Bygone (#1), Classic
// sets (3 per level, ids easy-1 …; 3 per theme with enough events, ids science-1 …), two active Odysseys
// ("Odyssey A", "Odyssey B", completion bonus 100) and short Odyssey settings (20 s per set).
//   node tools/bygone-emulator-seed.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const { buildDailySets, buildClassicSets, buildOdyssey, availableThemes } = await import(join(repo, 'src/js/games/bygone/bygone-builder.js'));
const { getTodayDateString } = await import(join(repo, 'src/js/utils/helpers.js'));

const base = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const enc = (v) => {
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (v === null || v === undefined) return { nullValue: null };
    return { stringValue: String(v) };
};
async function put(path, data) {
    const res = await fetch(`${base}/${path}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) }),
    });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
}

const dir = join(repo, 'content/bygone');
const bank = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));
const today = getTodayDateString();
const [set] = buildDailySets(bank, { count: 1, seed: `daily-${today}` }).sets;
await put('bygoneDailyPuzzles/_meta', { totalCount: 1, firstDate: today, lastDate: today });
await put(`bygoneDailyPuzzles/${today}`, { challengeNumber: 1, events: set.events, grade: set.grade });
console.log(`seeded bygoneDailyPuzzles/${today}: ${set.events.map((e) => e.year).sort((a, b) => a - b).join(', ')}`);

let classic = 0;
for (const level of ['easy', 'medium', 'hard']) {
    const { sets } = buildClassicSets(bank, { level, count: 3, seed: `classic-${level}` });
    for (const [i, x] of sets.entries()) { await put(`bygoneClassicSets/${level}-${i + 1}`, { level, theme: null, events: x.events, grade: x.grade }); classic++; }
}
const themes = availableThemes(bank);
for (const theme of themes) {
    const { sets } = buildClassicSets(bank, { theme, count: 3, seed: `classic-${theme}` });
    for (const [i, x] of sets.entries()) { await put(`bygoneClassicSets/${theme}-${i + 1}`, { level: 'theme', theme, events: x.events, grade: x.grade }); classic++; }
}
for (const name of ['Odyssey A', 'Odyssey B']) {
    const sets = buildOdyssey(bank, { seed: name }).map((x, i) => ({ events: x.events, grade: x.grade, level: ['easy', 'medium', 'medium', 'hard', 'hard'][i] }));
    await put(`bygoneTournaments/${name.replace(' ', '-').toLowerCase()}`, { name, active: true, completionBonus: 100, sets });
}
await put('config/bygoneTournamentSettings', { timeLimitSeconds: 20, description: 'test settings' });
console.log(`seeded ${classic} Classic sets (themes: ${themes.join(', ')}), 2 Odysseys, Odyssey settings 20 s per set`);
