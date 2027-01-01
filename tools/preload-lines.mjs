// Names every script of a game page in its <head> (<link rel="modulepreload">), so the browser fetches them
// together instead of finding them one after another (docs/puzzle-first.md). Run it after adding or removing
// an import; tools/plain-pages-test.mjs fails when the lines are out of date. From the repo root:
//   node tools/preload-lines.mjs           writes the lines
//   node tools/preload-lines.mjs --check   only says which pages are out of date (exit 1)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const PAGES = ['sudoku', 'wordsearch', 'skyglow', 'quilt', 'pounce', 'waypoint', 'tally', 'bygone', 'splotch'];
const START = '    <!-- scripts of this page, made by tools/preload-lines.mjs -->\n';
const END = '    <!-- /scripts -->\n';

/** Every script `entry` loads, itself first: site paths ("/js/app.js") and full addresses (the Firebase SDK). */
function scriptsOf(entry, found = new Set()) {
    if (found.has(entry)) return found;
    found.add(entry);
    if (entry.startsWith('https:')) return found;
    for (const [, from] of readFileSync(join(src, entry), 'utf8').matchAll(/^(?:import |(?:import|export|\}).* from )'((?:\.{1,2}\/|https:)[^']+)';/gm)) {
        scriptsOf(from.startsWith('.') ? posix.join(posix.dirname(entry), from) : from, found);
    }
    return found;
}

/** The page with up-to-date lines. */
function withLines(html) {
    const entry = html.match(/<script type="module" src="([^"]+)"/)[1];
    const lines = ['<link rel="preconnect" href="https://firestore.googleapis.com" crossorigin>', ...[...scriptsOf(entry)].map((url) => `<link rel="modulepreload" href="${url}">`)];
    const clean = html.includes(START) ? html.slice(0, html.indexOf(START)) + html.slice(html.indexOf(END) + END.length) : html;
    return clean.replace('</head>', () => `${START}${lines.map((l) => `    ${l}\n`).join('')}${END}</head>`);
}

/** The game pages whose lines are out of date; writes them when `write`. */
export function outdatedPages(write = false) {
    return PAGES.filter((page) => {
        const file = join(src, 'html', `${page}.html`);
        if (!existsSync(file)) return false; // Splotch, before its launch
        const html = readFileSync(file, 'utf8');
        const next = withLines(html);
        if (next !== html && write) writeFileSync(file, next);
        return next !== html;
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const checkOnly = process.argv.includes('--check');
    const pages = outdatedPages(!checkOnly);
    console.log(pages.length ? `${checkOnly ? 'Out of date' : 'Written'}: ${pages.join(', ')}` : 'All up to date');
    process.exit(checkOnly && pages.length ? 1 : 0);
}
