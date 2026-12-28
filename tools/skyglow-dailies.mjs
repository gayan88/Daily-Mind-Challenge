// Skyglow Dailies written by hand (content/skyglow/*.txt): checks them, and stores them.
//
//   node tools/skyglow-dailies.mjs              check only
//   node tools/skyglow-dailies.mjs sit          ... and store them in the SIT test database
//   node tools/skyglow-dailies.mjs live         ... in the live database (owner's approval first)
//
// A puzzle is stored as the extra field `sky` of connectionsDailyPuzzles/{date}. The puzzle that was
// loaded for that date stays untouched in `groups`, and the page uses `sky` when there is one.
// Checks: 4x4 different words of 3 to 9 letters, four different known drawings and one single answer with the
// marked double words.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countAnswers, makeSky } from '../src/js/games/skyglow/skyglow-sky.js';
import { FIGURES } from '../src/js/games/skyglow/skyglow-figures.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECTS = { sit: 'playdailymindchallenge-sit', live: 'playdailymindchallenge' };
const target = process.argv[2];
if (target && !PROJECTS[target]) throw new Error('Use: sit, live, or nothing to check only.');

const puzzles = [];
const folder = join(root, 'content/skyglow');
const txtIn = (dir) => readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().map((f) => join(dir, f));
// content/skyglow/sit-only: days that only exist on the test site, never sent to live.
const files = [...(target === 'live' ? [] : txtIn(join(folder, 'sit-only'))), ...txtIn(folder)];
for (const file of files) {
    for (const line of readFileSync(file, 'utf8').split('\n').map((l) => l.trim())) {
        if (!line || line.startsWith('#')) continue;
        if (/^\d{4}-\d\d-\d\d$/.test(line)) { puzzles.push({ date: line, groups: [], also: {} }); continue; }
        const [name, figure, words] = line.split('|').map((part) => part.trim());
        const puzzle = puzzles.at(-1);
        puzzle.groups.push({
            name,
            figure,
            words: words.split(/\s+/).map((w) => {
                const [word, other] = w.split('>');
                if (other) puzzle.also[word] = Number(other) - 1;
                return word;
            }),
        });
    }
}

const problems = [];
let doubles = 0;
for (const { date, groups, also } of puzzles) {
    const words = groups.flatMap((g) => g.words);
    const bad = (text) => problems.push(`${date}: ${text}`);
    if (groups.length !== 4 || groups.some((g) => g.words.length !== 4)) { bad('needs 4 groups of 4 words'); continue; }
    if (new Set(words).size !== 16) bad(`repeated word: ${words.filter((w, i) => words.indexOf(w) !== i)}`);
    words.filter((w) => !/^[A-Z]{3,9}$/.test(w)).forEach((w) => bad(`"${w}" is not 3 to 9 letters`));
    if (new Set(groups.map((g) => g.figure)).size !== 4) bad('the same drawing twice');
    groups.filter((g) => !FIGURES[g.figure]).forEach((g) => bad(`no drawing "${g.figure}"`));
    groups.forEach((g, i) => g.words.forEach((w) => { if (also[w] === i || also[w] > 3) bad(`${w} points at its own group`); }));
    const { stars } = makeSky(groups);
    const answers = countAnswers(stars.map(({ word, group }) => [group, ...(word in also ? [also[word]] : [])]));
    if (answers !== 1) bad(`${answers} answers. Change the order of two words to get another sky`);
    doubles += Object.keys(also).length;
}
const dates = puzzles.map((p) => p.date);
if (new Set(dates).size !== dates.length) problems.push('a date appears twice');
console.log(`${puzzles.length} puzzles, ${dates[0]} to ${dates.at(-1)}, ${doubles} words that fit two groups`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('All fine: every sky has one single answer.');
if (!target) process.exit(0);

const req = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'firebase-tools', 'package.json'));
const { Client } = req('./lib/apiv2.js');
const { requireAuth } = req('./lib/requireAuth.js');
const auth = req('./lib/auth.js');
const account = auth.getProjectDefaultAccount(root) || auth.getGlobalDefaultAccount();
if (!account) throw new Error('Not signed in to the Firebase CLI. Run: firebase login');
await requireAuth({ user: account.user, tokens: account.tokens, project: PROJECTS[target] });
const client = new Client({ urlPrefix: 'https://firestore.googleapis.com', auth: true, apiVersion: 'v1' });
const base = `projects/${PROJECTS[target]}/databases/(default)/documents`;
const text = (v) => ({ stringValue: v });
const list = (values) => ({ arrayValue: { values } });
const writes = puzzles.map(({ date, groups }) => ({
    update: {
        name: `${base}/connectionsDailyPuzzles/${date}`,
        fields: { sky: list(groups.map((g) => ({ mapValue: { fields: { name: text(g.name), figure: text(g.figure), words: list(g.words.map(text)) } } }))) },
    },
    updateMask: { fieldPaths: ['sky'] },
    currentDocument: { exists: true }, // never creates a day the calendar doesn't have
}));
const res = await client.post(`/${base}:batchWrite`, { writes });
const failed = (res.body.status || []).filter((s) => s.code);
if (failed.length) throw new Error(`${failed.length} writes failed: ${failed[0].message}`);
console.log(`Stored ${writes.length} puzzles in ${PROJECTS[target]}.`);
