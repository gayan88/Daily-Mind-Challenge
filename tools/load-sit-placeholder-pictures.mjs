// Fills the SIT test site's "Today's picture" list with the placeholder pictures (home page revamp,
// HR-10): one per day for 21 days from yesterday. SIT only; the live project is never touched.
//   node tools/load-sit-placeholder-pictures.mjs
// The files are src/assets/pictures/placeholder-*.webp. Both go when the real pictures arrive (HR-11).
// Uses the Firebase CLI's sign-in for this folder, like copy-content-to-sit.mjs.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SIT = 'playdailymindchallenge-sit';
const PICTURES = [
    { file: 'placeholder-1.webp', title: 'Snowy village at dusk' },
    { file: 'placeholder-2.webp', title: 'Test picture 2' },
    { file: 'placeholder-3.webp', title: 'Test picture 3' },
];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const req = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'firebase-tools', 'package.json'));
const { Client } = req('./lib/apiv2.js');
const { requireAuth } = req('./lib/requireAuth.js');
const auth = req('./lib/auth.js');
const account = auth.getProjectDefaultAccount(root) || auth.getGlobalDefaultAccount();
if (!account) throw new Error('Not signed in to the Firebase CLI. Run: firebase login');
await requireAuth({ user: account.user, tokens: account.tokens, project: SIT });

const documents = `projects/${SIT}/databases/(default)/documents`;
const writes = Array.from({ length: 21 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i - 1);
    const { file, title } = PICTURES[i % PICTURES.length];
    return { update: { name: `${documents}/dailyPictures/${d.toLocaleDateString('en-CA')}`, fields: { file: { stringValue: file }, title: { stringValue: title } } } };
});
const client = new Client({ urlPrefix: 'https://firestore.googleapis.com', auth: true, apiVersion: 'v1' });
await client.post(`/${documents}:commit`, { writes });
console.log(`SIT: ${writes.length} days, ${writes[0].update.name.split('/').pop()} to ${writes.at(-1).update.name.split('/').pop()}`);
