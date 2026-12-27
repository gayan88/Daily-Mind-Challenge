// "Today's picture": prepares new pictures and gives each one its day (docs/picture-prompts.md).
//
//   node tools/daily-pictures.mjs prepare "<folder>"           new NN-*.png files -> src/assets/pictures/<random>.webp
//   node tools/daily-pictures.mjs check sit|live               days left; warns below 7
//   node tools/daily-pictures.mjs load sit|live [--from YYYY-MM-DD] [--write]
//
// `prepare` takes the title from row NN of docs/picture-prompts.md and adds the picture to
// tools/daily-pictures.json. Names are random so nobody can guess a coming picture.
// `load` gives the pictures that have no day yet the days after the last one (or from --from). Without --write
// it only shows the plan. Deploy the files first: a picture missing from the site stops it. A day that already
// has a picture of the list is never changed; on SIT, other (test) pictures are replaced.
// Uses the Firebase CLI's sign-in for this folder, like copy-content-to-sit.mjs.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDaysToDateString, getTodayDateString } from '../src/js/utils/helpers.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const listFile = join(root, 'tools/daily-pictures.json');
const list = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : [];
const SITES = {
    sit: { project: 'playdailymindchallenge-sit', url: 'https://playdailymindchallenge-sit.web.app' },
    live: { project: 'playdailymindchallenge', url: 'https://dailymindchallenge.com' },
};
const LOW = 7;
const stop = (message) => { console.error(message); process.exit(1); };
const [command, target, ...options] = process.argv.slice(2);

if (command === 'prepare' && target) {
    const titles = new Map([...readFileSync(join(root, 'docs/picture-prompts.md'), 'utf8').matchAll(/^\| (\d+) \| (.+?) \|/gm)].map((m) => [Number(m[1]), m[2]]));
    const out = join(root, 'src/assets/pictures');
    mkdirSync(out, { recursive: true });
    for (const name of readdirSync(target).filter((f) => /^\d+-.*\.png$/.test(f)).sort()) {
        const number = parseInt(name, 10);
        if (list.some((p) => p.number === number)) continue;
        if (!titles.has(number)) stop(`${name}: no row ${number} in docs/picture-prompts.md`);
        const file = `${randomBytes(6).toString('hex')}.webp`;
        execFileSync('cwebp', ['-quiet', '-q', '80', '-m', '6', '-resize', '1080', '1080', join(target, name), '-o', join(out, file)]);
        list.push({ number, title: titles.get(number), file });
        console.log(`${number} ${titles.get(number)} -> ${file}`);
    }
    list.sort((a, b) => a.number - b.number);
    writeFileSync(listFile, `${JSON.stringify(list, null, 2)}\n`);
} else if (['check', 'load'].includes(command) && Object.hasOwn(SITES, target)) {
    const { project, url } = SITES[target];
    const req = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'firebase-tools', 'package.json'));
    const { Client } = req('./lib/apiv2.js');
    const auth = req('./lib/auth.js');
    const account = auth.getProjectDefaultAccount(root) || auth.getGlobalDefaultAccount();
    if (!account) stop('Not signed in to the Firebase CLI. Run: firebase login');
    await req('./lib/requireAuth.js').requireAuth({ user: account.user, tokens: account.tokens, project });
    const client = new Client({ urlPrefix: 'https://firestore.googleapis.com', auth: true, apiVersion: 'v1' });
    const documents = `projects/${project}/databases/(default)/documents`;

    const today = getTodayDateString();
    const days = new Map(); // date -> file
    for (let pageToken = ''; ;) {
        const { body } = await client.get(`/${documents}/dailyPictures`, { queryParams: { pageSize: 300, ...(pageToken && { pageToken }) } });
        for (const d of body.documents ?? []) days.set(d.name.split('/').pop(), d.fields.file.stringValue);
        pageToken = body.nextPageToken;
        if (!pageToken) break;
    }
    const ours = new Set(list.map((p) => p.file));
    const real = [...days].filter(([, file]) => ours.has(file)).map(([date]) => date).sort();
    const daysLeft = () => { let n = 0; while (real.includes(addDaysToDateString(today, n))) n++; return n; };
    const report = () => {
        const n = daysLeft();
        console.log(`${target}: ${n} days of pictures, today included${n ? `, until ${addDaysToDateString(today, n - 1)}` : ''}`);
        if (n < LOW) console.log(`WARNING: fewer than ${LOW} days left. Make the next batch now.`);
    };

    if (command === 'load') {
        const from = options.includes('--from') ? options[options.indexOf('--from') + 1] : null;
        if (options.includes('--from') && !/^\d{4}-\d{2}-\d{2}$/.test(from ?? '')) stop('--from needs a date: YYYY-MM-DD');
        const afterLast = real.length ? addDaysToDateString(real.at(-1), 1) : today;
        const start = from ?? (afterLast > today ? afterLast : today);
        const used = new Set(days.values());
        const plan = list.filter((p) => !used.has(p.file)).map((p, i) => ({ ...p, date: addDaysToDateString(start, i) }));
        for (const { date, title, file } of plan) {
            const there = days.get(date);
            if (there && (ours.has(there) || target === 'live')) stop(`${date} already has a picture (${there}). Nothing was changed.`);
            const answer = await fetch(`${url}/assets/pictures/${file}`, { method: 'HEAD' });
            if (!answer.ok || !/image/.test(answer.headers.get('content-type'))) stop(`${file} is not on ${url} yet. Deploy first. Nothing was changed.`);
            console.log(`${date}  ${title}${there ? `  (replaces ${there})` : ''}`);
        }
        if (!plan.length) console.log('Every picture already has a day.');
        else if (!options.includes('--write')) console.log('Plan only. Add --write to save it.');
        else {
            await client.post(`/${documents}:commit`, { writes: plan.map(({ date, title, file }) => ({ update: { name: `${documents}/dailyPictures/${date}`, fields: { file: { stringValue: file }, title: { stringValue: title } } } })) });
            real.push(...plan.map((p) => p.date));
            console.log(`Saved ${plan.length} days.`);
        }
    }
    report();
} else {
    stop('Use: prepare "<folder>" | check sit|live | load sit|live [--from YYYY-MM-DD] [--write]');
}
