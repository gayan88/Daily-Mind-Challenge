// Bygone event-bank checker (ticket T-101, session BY-02). Plain Node.
//   node tools/bygone-bank-check.mjs [content/bygone/*.json ...]            format + duplicates + spread
//   node tools/bygone-bank-check.mjs --sources [files...]                   ... and reads each source
// With no files it checks every .json in content/bygone/ together (duplicates are found across
// batches). --sources fetches each event's Wikipedia article (plain text, through the public API, with a
// generic client name) and checks that the event's year appears in it -- written the way the
// article writes it, "44 BC" for BC years -- and, for day-precision events, that the full date
// appears ("15 June 1215" or "June 15, 1215"). About one request a second (a first run of ~100 events
// takes about two minutes); results are cached for a day in the system temp folder.
// Exits non-zero on any error; warnings are listed but don't fail.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const { bankProblems, bankSpread, CATEGORIES, REGIONS, ERAS, formatYear } = await import(join(repo, 'src/js/games/bygone/bygone-bank.js'));

const args = process.argv.slice(2);
const checkSources = args.includes('--sources');
let files = args.filter((a) => !a.startsWith('--'));
if (!files.length) {
    const dir = join(repo, 'content/bygone');
    files = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => join(dir, f));
}

let events = [];
for (const f of files) {
    let list;
    try {
        list = JSON.parse(readFileSync(f, 'utf8'));
    } catch (e) {
        console.log(`FAIL ${f}: not valid JSON (${e.message})`);
        process.exit(1);
    }
    if (!Array.isArray(list)) { console.log(`FAIL ${f}: must be a JSON array of events`); process.exit(1); }
    events = events.concat(list.map((e) => ({ ...e, _file: f.split('/').pop() })));
}
const plain = events.map(({ _file, ...e }) => e);
const { errors, warnings } = bankProblems(plain);

const spread = bankSpread(plain);
const line = (obj, names) => Object.entries(names).map(([k, label]) => `${label} ${obj[k] || 0}`).join(' · ');
console.log(`${spread.total} events in ${files.length} file(s)`);
console.log(`  categories: ${line(spread.category, CATEGORIES)}`);
console.log(`  regions:    ${line(spread.region, REGIONS)}`);
console.log(`  eras:       ${line(spread.era, Object.fromEntries(ERAS.map((e) => [e.id, e.label])))}`);
console.log(`  fame:       1 = ${spread.fame[1] || 0} · 2 = ${spread.fame[2] || 0} · 3 = ${spread.fame[3] || 0}`);
console.log(`  before 1500: ${spread.before1500} (${Math.round((100 * spread.before1500) / Math.max(1, spread.total))}%) · BC: ${spread.bc}`);
const outside = plain.filter((e) => e.region !== 'europe' && e.region !== 'americas' && e.region !== 'world').length;
console.log(`  outside Europe and the Americas: ${outside} (${Math.round((100 * outside) / Math.max(1, spread.total))}%)`);
if (spread.total && spread.before1500 / spread.total < 0.15) warnings.push(`Only ${spread.before1500} events before 1500 -- aim for at least 15%.`);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

async function articleText(title) {
    const cacheFile = join(tmpdir(), 'bygone-source-cache.json');
    const cache = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {};
    const hit = cache[title];
    if (hit && Date.now() - hit.at < 24 * 3600 * 1000) return hit;
    const url = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(title)}`;
    // Be polite to the public API: about one request a second, and back off when asked to.
    let res;
    for (let attempt = 0; attempt < 5; attempt++) {
        await new Promise((r) => setTimeout(r, 1100));
        res = await fetch(url, { headers: { 'User-Agent': 'BankCheck/1.0 (puzzle content checker)' } });
        if (res.status !== 429 && res.status < 500) break;
        const wait = Number(res.headers.get('retry-after')) || 10 * (attempt + 1);
        await new Promise((r) => setTimeout(r, wait * 1000));
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const page = Object.values((await res.json()).query.pages)[0];
    const out = { at: Date.now(), missing: 'missing' in page, title: page.title, text: page.extract || '' };
    cache[title] = out;
    writeFileSync(cacheFile, JSON.stringify(cache));
    return out;
}

if (checkSources) {
    let ok = 0;
    for (const e of plain) {
        const m = /^https:\/\/en\.wikipedia\.org\/wiki\/(.+)$/.exec(e.source || '');
        if (!m) { warnings.push(`"${e.id}": source isn't a Wikipedia article, so it wasn't read automatically -- check it by hand.`); continue; }
        let art;
        try {
            art = await articleText(decodeURIComponent(m[1]));
        } catch (err) {
            errors.push(`"${e.id}": couldn't read the source (${err.message}).`);
            continue;
        }
        if (art.missing || !art.text) { errors.push(`"${e.id}": the source article doesn't exist.`); continue; }
        const text = art.text.replace(/\u00a0/g, ' ');
        const y = Math.abs(e.year);
        const yearRe = e.year < 0 ? new RegExp(`\\b${y}\\s*(BC|BCE|B\\.C\\.)`) : new RegExp(`(?<![\\d,.])${y}(?!\\d|,\\d)`);
        if (!yearRe.test(text)) { errors.push(`"${e.id}": ${formatYear(e.year)} doesn't appear in "${art.title}".`); continue; }
        if (e.precision === 'day') {
            const mo = MONTHS[e.month - 1];
            // "15 June", "June 15", a range starting that day ("1 to 19 July"), or Christmas Day for 25 December.
            const dateRe = new RegExp(`\\b${e.day}\\s+${mo}\\b|\\b${mo}\\s+${e.day}\\b|\\b${e.day}\\s*(to|–|-)\\s*\\d{1,2}\\s+${mo}\\b`);
            const christmas = e.month === 12 && e.day === 25 && /Christmas Day/.test(text);
            if (!dateRe.test(text) && !christmas) { warnings.push(`"${e.id}": the date ${e.day} ${mo} isn't written in "${art.title}" -- check the day by hand.`); }
        } else if (e.precision === 'month') {
            if (!new RegExp(`\\b${MONTHS[e.month - 1]}\\b`).test(text)) warnings.push(`"${e.id}": ${MONTHS[e.month - 1]} isn't mentioned in "${art.title}".`);
        }
        ok++;
    }
    console.log(`  sources: ${ok} of ${plain.length} articles mention the event's year`);
}

warnings.forEach((w) => console.log(`WARN ${w}`));
errors.forEach((e) => console.log(`FAIL ${e}`));
console.log(errors.length ? `${errors.length} error(s)` : 'ALL PASS');
process.exit(errors.length ? 1 : 0);
