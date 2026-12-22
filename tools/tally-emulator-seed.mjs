// Seeds the LOCAL Firestore emulator (never the real project -- it only talks to 127.0.0.1:8080
// with the emulator's "owner" bypass) for tools/tally-e2e-test.mjs (and the modes test from TA-09):
// today's Daily Tally (#1, 3×3).
//   node tools/tally-emulator-seed.mjs
const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { generatePuzzle } = await import(`${repo}/src/js/games/tally/tally-generator.js`);
const { getTodayDateString } = await import(`${repo}/src/js/utils/helpers.js`);

const base = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const enc = (v) => {
    if (v === null) return { nullValue: null };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    if (v && typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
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

const today = getTodayDateString();
const puzzle = generatePuzzle({ difficulty: 'daily', seed: `daily-${today}` });
await put('tallyDailyPuzzles/_meta', { totalCount: 1, firstDate: today, lastDate: today });
await put(`tallyDailyPuzzles/${today}`, { challengeNumber: 1, ...puzzle });
console.log(`seeded tallyDailyPuzzles/${today}: ${puzzle.size}×${puzzle.size}, target ${puzzle.target}, ${puzzle.grade.moves} joins`);
