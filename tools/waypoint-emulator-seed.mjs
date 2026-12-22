// Seeds the LOCAL Firestore emulator (never the real project -- it only talks to 127.0.0.1:8080
// with the emulator's "owner" bypass) for tools/waypoint-e2e-test.mjs and waypoint-e2e-modes-test.mjs:
// today's Daily Waypoint (#1, 7x7), 3 Classic boards per level (ids easy-1 … hard-3), two active
// Expeditions ("Expedition A", "Expedition B", completion bonus 100) and short Expedition settings
// (20 s per board) so the timed paths are quick.
//   node tools/waypoint-emulator-seed.mjs
const repo = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const { generatePuzzle, buildExpedition } = await import(`${repo}/src/js/games/waypoint/waypoint-generator.js`);
const { getTodayDateString } = await import(`${repo}/src/js/utils/helpers.js`);

const base = 'http://127.0.0.1:8080/v1/projects/playdailymindchallenge/databases/(default)/documents';
const enc = (v) => {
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
await put('waypointDailyPuzzles/_meta', { totalCount: 1, firstDate: today, lastDate: today });
await put(`waypointDailyPuzzles/${today}`, { challengeNumber: 1, ...puzzle });
console.log(`seeded waypointDailyPuzzles/${today}: ${puzzle.size}x${puzzle.size}, ${puzzle.checkpoints.length} pins, ${puzzle.walls.length} walls`);

for (const difficulty of ['easy', 'medium', 'hard']) {
    for (let i = 1; i <= 3; i++) await put(`waypointClassicPuzzles/${difficulty}-${i}`, generatePuzzle({ difficulty, seed: `classic-${difficulty}-${i}` }));
}
for (const name of ['Expedition A', 'Expedition B']) {
    await put(`waypointTournaments/${name.replace(' ', '-').toLowerCase()}`, { name, active: true, completionBonus: 100, boards: buildExpedition({ seed: name }) });
}
await put('config/waypointTournamentSettings', { timeLimitSeconds: 20, description: 'test settings' });
console.log('seeded 9 Classic boards, 2 Expeditions, Expedition settings 20 s per board');
