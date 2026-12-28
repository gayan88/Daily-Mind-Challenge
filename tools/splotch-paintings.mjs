// Splotch's weekly paintings (content/splotch/*.txt): checks them, shows them, and stores them.
//
//   node tools/splotch-paintings.mjs                      check only
//   node tools/splotch-paintings.mjs prepare "<image>"    a new painting -> src/assets/paintings/<random>.webp, prints the name
//   node tools/splotch-paintings.mjs show <folder> [week]  screenshots: each week's painting with its outlines, and in grey
//   node tools/splotch-paintings.mjs sit                  store in the SIT test database (with content/splotch/sit-only)
//   node tools/splotch-paintings.mjs live                 store in the live database (owner's approval first)
//
// One block per week: "monday | file | title", then seven lines "WORD | shape | x,y | sentence when it is found".
// Shape: polygons and circles in percent of the painting, see splotch-painting.js. The seven words are stored as the extra
// field `splotch` of wordleDailyWords/{date}; the word that was loaded for that date stays untouched.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { datesOfWeek, mondayOf, parseShape } from '../src/js/games/splotch/splotch-painting.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const paintings = join(root, 'src/assets/paintings');
const PROJECTS = { sit: 'playdailymindchallenge-sit', live: 'playdailymindchallenge' };
const [command, argument, onlyWeek] = process.argv.slice(2);
if (command && !['prepare', 'show', 'sit', 'live'].includes(command)) throw new Error('Use: prepare, show, sit, live, or nothing to check only.');

if (command === 'prepare') {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ channel: 'chrome' });
    const page = await browser.newPage();
    const webp = await page.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(data)).blob());
        const side = Math.min(image.width, image.height); // a square from the middle
        const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 1024, 1024);
        return canvas.toDataURL('image/webp', 0.82).split(',')[1];
    }, `data:image/png;base64,${readFileSync(argument).toString('base64')}`);
    await browser.close();
    const file = `${randomBytes(6).toString('hex')}.webp`;
    writeFileSync(join(paintings, file), Buffer.from(webp, 'base64'));
    console.log(file);
    process.exit(0);
}

const txtIn = (dir) => readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().map((f) => join(dir, f));
const folder = join(root, 'content/splotch');
const weeks = [];
for (const file of [...(command === 'live' ? [] : txtIn(join(folder, 'sit-only'))), ...txtIn(folder)]) {
    for (const line of readFileSync(file, 'utf8').split('\n').map((l) => l.trim())) {
        if (!line || line.startsWith('#')) continue;
        const cells = line.split('|').map((cell) => cell.trim());
        if (/^\d{4}-\d\d-\d\d$/.test(cells[0])) weeks.push({ monday: cells[0], file: cells[1], title: cells[2], parts: [] });
        else weeks.at(-1).parts.push({ word: cells[0], shape: cells[1], at: (cells[2] ?? '').split(',').map(Number), line: cells[3] });
    }
}

const problems = [];
const lastUse = new Map();
for (const { monday, file, title, parts } of weeks) {
    const bad = (text) => problems.push(`${monday}: ${text}`);
    if (mondayOf(monday) !== monday) bad('is not a Monday');
    if (!/^[\w-]+\.webp$/.test(file ?? '') || !existsSync(join(paintings, file))) bad(`no painting "${file}"`);
    if (!title) bad('no title');
    if (parts.length !== 7) bad(`${parts.length} words, needs 7`);
    parts.forEach(({ word, shape, at, line }) => {
        if (!/^[A-Z]{5}$/.test(word)) bad(`"${word}" is not five letters`);
        if (title?.toUpperCase().includes(word)) bad(`the title gives ${word} away`);
        const before = lastUse.get(word);
        if (before && Date.parse(monday) - Date.parse(before) < 365 * 86400000) bad(`${word} was used in the week of ${before}`);
        lastUse.set(word, monday);
        const pieces = parseShape(shape);
        if (!pieces.length) bad(`${word} has no shape`);
        const all = pieces.flatMap(({ circle, points }) => circle ?? points.flat());
        if (all.some((n) => !(n >= -5 && n <= 105))) bad(`${word}: a point outside the painting`);
        if (at.length !== 2 || at.some((n) => !(n >= 0 && n <= 100))) bad(`${word}: needs a middle point x,y`);
        if (!line || !/[.!]$/.test(line)) bad(`${word}: needs a sentence`);
    });
}
if (new Set(weeks.map((w) => w.monday)).size !== weeks.length) problems.push('a week appears twice');
console.log(`${weeks.length} painting(s)${weeks.length ? `, ${weeks[0].monday} to ${weeks.at(-1).monday}` : ''}`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('All fine.');

if (command === 'show') {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ channel: 'chrome' });
    const page = await browser.newPage({ viewport: { width: 1640, height: 830 } });
    const colours = ['#e6194B', '#4363d8', '#3cb44b', '#f58231', '#911eb4', '#00b7c7', '#f032e6'];
    for (const { monday, file, parts } of weeks.filter((w) => !onlyWeek || w.monday === onlyWeek)) {
        const src = `data:image/webp;base64,${readFileSync(join(paintings, file)).toString('base64')}`;
        const outline = parts.map(({ word, shape, at }, i) => parseShape(shape).map(({ circle, points }) => (circle
            ? `<circle cx="${circle[0]}" cy="${circle[1]}" r="${circle[2]}"` : `<polygon points="${points.join(' ')}"`) + ` fill="${colours[i]}55" stroke="${colours[i]}" stroke-width=".4"/>`).join('')
            + `<text x="${at[0]}" y="${at[1]}" font-size="4" font-weight="800" text-anchor="middle" fill="#fff" stroke="#000" stroke-width=".8" paint-order="stroke">${word}</text>`).join('');
        await page.setContent(`<body style="margin:10px;display:flex;gap:10px"><div style="position:relative;width:800px;height:800px"><img src="${src}" width="800"><svg viewBox="0 0 100 100" style="position:absolute;inset:0">${outline}</svg></div><img src="${src}" width="800" height="800" style="filter:grayscale(1) brightness(1.1) contrast(.82)">`);
        await page.screenshot({ path: join(argument, `painting-${monday}.png`) });
    }
    await browser.close();
}
if (command !== 'sit' && command !== 'live') process.exit(0);

const req = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'firebase-tools', 'package.json'));
const { Client } = req('./lib/apiv2.js');
const { requireAuth } = req('./lib/requireAuth.js');
const auth = req('./lib/auth.js');
const account = auth.getProjectDefaultAccount(root) || auth.getGlobalDefaultAccount();
if (!account) throw new Error('Not signed in to the Firebase CLI. Run: firebase login');
await requireAuth({ user: account.user, tokens: account.tokens, project: PROJECTS[command] });
const client = new Client({ urlPrefix: 'https://firestore.googleapis.com', auth: true, apiVersion: 'v1' });
const base = `projects/${PROJECTS[command]}/databases/(default)/documents`;
const text = (v) => ({ stringValue: v });
const writes = weeks.flatMap(({ monday, file, title, parts }) => datesOfWeek(monday).map((date, i) => {
    const { word, shape, at, line } = parts[i];
    return {
        update: {
            name: `${base}/wordleDailyWords/${date}`,
            fields: { splotch: { mapValue: { fields: { word: text(word), file: text(file), title: text(title), shape: text(shape), line: text(line), at: { arrayValue: { values: at.map((n) => ({ doubleValue: n })) } } } } } },
        },
        updateMask: { fieldPaths: ['splotch'] },
        currentDocument: { exists: true }, // never creates a day the calendar doesn't have
    };
}));
const res = await client.post(`/${base}:batchWrite`, { writes });
const failed = (res.body.status || []).filter((s) => s.code);
if (failed.length) throw new Error(`${failed.length} writes failed: ${failed[0].message}`);
console.log(`Stored ${writes.length} days in ${PROJECTS[command]}.`);
