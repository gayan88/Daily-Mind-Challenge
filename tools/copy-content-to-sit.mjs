// Copy game content from the live database to the SIT test database.
//
//   node tools/copy-content-to-sit.mjs              copy every content collection below
//   node tools/copy-content-to-sit.mjs tallyDailyPuzzles config   copy only these collections
//
// Content only: Daily puzzles, Classic pools, tournaments, Bygone events and site settings (config).
// Player data (accounts, guests, scores, badges, missions, attempts, Challenge-a-Friend puzzles,
// player sources) is NEVER copied, so no real player's details reach the test site.
// Reads live, writes SIT; nothing is ever written to live. Each document is copied whole and
// overwrites the SIT copy (documents deleted on live are not removed from SIT).
//
// Limits: a full copy is about 15,300 writes. SIT is on the free plan (20,000 writes a day), so run a
// full copy at most once a day; copy single collections after loading new content.
//
// Uses the Firebase CLI's sign-in for this folder (firebase login / firebase login:use).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = 'playdailymindchallenge';
const SIT = 'playdailymindchallenge-sit';

const GAMES = ['wordle', 'sudoku', 'wordsearch', 'connections', 'quilt', 'pounce', 'waypoint', 'tally', 'bygone'];
const CONTENT = [
    'config',
    'wordleDailyWords',
    ...GAMES.filter((g) => g !== 'wordle').map((g) => `${g}DailyPuzzles`),
    ...GAMES.filter((g) => g !== 'wordle' && g !== 'bygone').map((g) => `${g}ClassicPuzzles`),
    'bygoneClassicSets',
    'bygoneEvents',
    ...GAMES.map((g) => `${g}Tournaments`),
];

const wanted = process.argv.slice(2);
const unknown = wanted.filter((c) => !CONTENT.includes(c));
if (unknown.length) {
    console.error(`Not content collections (never copied): ${unknown.join(', ')}`);
    process.exit(1);
}
const collections = wanted.length ? wanted : CONTENT;

// Firebase CLI internals, from the global firebase-tools install.
const globalRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
const req = createRequire(join(globalRoot, 'firebase-tools', 'package.json'));
const { Client } = req('./lib/apiv2.js');
const { requireAuth } = req('./lib/requireAuth.js');
const auth = req('./lib/auth.js');

const base = (project) => `/projects/${project}/databases/(default)/documents`;
const client = new Client({ urlPrefix: 'https://firestore.googleapis.com', auth: true, apiVersion: 'v1' });

// Same account the Firebase CLI uses for this folder (`firebase login:use`), else the global one.
async function signIn() {
    const account = auth.getProjectDefaultAccount(root) || auth.getGlobalDefaultAccount();
    if (!account) throw new Error('Not signed in to the Firebase CLI. Run: firebase login');
    await requireAuth({ user: account.user, tokens: account.tokens, project: LIVE });
}

async function copyCollection(col) {
    let pageToken;
    let copied = 0;
    do {
        const page = await client.get(`${base(LIVE)}/${col}`, {
            queryParams: { pageSize: 300, ...(pageToken ? { pageToken } : {}) },
        });
        const docs = page.body.documents || [];
        if (docs.length) {
            const writes = docs.map((d) => ({
                update: { name: d.name.replace(`projects/${LIVE}/`, `projects/${SIT}/`), fields: d.fields || {} },
            }));
            const res = await client.post(`${base(SIT)}:batchWrite`, { writes });
            const failed = (res.body.status || []).filter((s) => s.code);
            if (failed.length) throw new Error(`${col}: ${failed.length} writes failed (${failed[0].message})`);
            copied += docs.length;
        }
        pageToken = page.body.nextPageToken;
    } while (pageToken);
    return copied;
}

await signIn();
let total = 0;
for (const col of collections) {
    const n = await copyCollection(col);
    total += n;
    console.log(`${col.padEnd(28)} ${n}`);
}
console.log(`\nCopied ${total} documents from ${LIVE} to ${SIT}.`);
