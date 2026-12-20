// Makes the square (1080×1080) puzzle images for Facebook group posts: puzzles people can solve
// right in the group, with a small Daily Mind Challenge footer. See
// docs/marketing-campaigns/facebook-groups.md for the posts that use them.
//
//   cd tools && node make-group-post-images.mjs "<output folder>" [seed]
//
// Output goes to OneDrive (marketing/campaigns/<campaign>/), never into git. Needs Playwright and
// the system Chrome (setup line in waypoint-browser-test.mjs). Prints each puzzle's answer (copy it into the doc).
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2];
const seedText = process.argv[3] || '2026-12-group-posts';
if (!outDir) { console.error('Usage: node make-group-post-images.mjs <output folder> [seed]'); process.exit(1); }
mkdirSync(outDir, { recursive: true });

function mulberry32(a) {
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let h = 0; for (const ch of seedText) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
const rand = mulberry32(h);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const logo = `data:image/png;base64,${readFileSync(join(here, '../src/assets/images/logo-header.png')).toString('base64')}`;

function page(body, accent) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: 1080px; height: 1080px; font-family: 'Avenir Next', 'Helvetica Neue', Arial, sans-serif;
           background: linear-gradient(160deg, ${accent[0]}, ${accent[1]}); color: #2C2C2A;
           display: flex; flex-direction: column; align-items: center; padding: 56px 60px 40px; }
    .card { background: #fff; border-radius: 36px; width: 100%; flex: 1; display: flex; flex-direction: column;
            align-items: center; padding: 44px 48px; box-shadow: 0 18px 50px rgba(0,0,0,.18); }
    h1 { font-size: 58px; line-height: 1.12; text-align: center; font-weight: 800; color: #1C1B3A; }
    .sub { font-size: 34px; color: #5F5E5A; margin-top: 14px; text-align: center; font-weight: 600; }
    .foot { display: flex; align-items: center; gap: 18px; margin-top: 28px; color: #fff; font-size: 32px; font-weight: 700; }
    .foot img { width: 64px; height: 64px; background: #fff; border-radius: 16px; padding: 6px; }
    .foot span { opacity: .92; font-weight: 600; }
    </style></head><body><div class="card">${body}</div>
    <div class="foot"><img src="${logo}"> Daily Mind Challenge <span>· dailymindchallenge.com</span></div></body></html>`;
}

// 1. Sudoku: one gold square that only one number fits (the other 8 digits are all in its row,
//    column or box), on an otherwise ordinary easy grid.
function sudoku() {
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const rows = shuffle([0, 1, 2]).flatMap((b) => shuffle([0, 1, 2]).map((r) => b * 3 + r));
    const cols = shuffle([0, 1, 2]).flatMap((b) => shuffle([0, 1, 2]).map((c) => b * 3 + c));
    const sol = rows.map((r) => cols.map((c) => digits[(r * 3 + Math.floor(r / 3) + c) % 9]));
    const [gr, gc] = [4, 4];
    const answer = sol[gr][gc];
    const shown = new Set();
    const peers = [];
    for (let i = 0; i < 9; i++) { peers.push([gr, i], [i, gc]); }
    for (let r = 3; r < 6; r++) for (let c = 3; c < 6; c++) peers.push([r, c]);
    const need = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== answer));
    for (const [r, c] of shuffle(peers.filter(([r, c]) => !(r === gr && c === gc)))) {
        if (need.has(sol[r][c])) { need.delete(sol[r][c]); shown.add(r * 9 + c); }
    }
    for (const i of shuffle([...Array(81).keys()]).slice(0, 34)) if (i !== gr * 9 + gc) shown.add(i);
    let cells = '';
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
        const gold = r === gr && c === gc;
        const b = [c % 3 === 0 ? 'l' : '', r % 3 === 0 ? 't' : '', c === 8 ? 'r' : '', r === 8 ? 'b' : ''].join(' ');
        cells += `<div class="c ${b} ${gold ? 'g' : ''}">${gold ? '?' : shown.has(r * 9 + c) ? sol[r][c] : ''}</div>`;
    }
    const body = `<style>
      .grid { display: grid; grid-template-columns: repeat(9, 66px); margin-top: 30px; }
      .c { width: 66px; height: 66px; border: 1px solid #C9C6D6; display: flex; align-items: center; justify-content: center;
           font-size: 38px; font-weight: 700; color: #1C1B3A; }
      .c.l { border-left: 4px solid #1C1B3A; } .c.t { border-top: 4px solid #1C1B3A; }
      .c.r { border-right: 4px solid #1C1B3A; } .c.b { border-bottom: 4px solid #1C1B3A; }
      .c.g { background: #FFC22E; color: #1C1B3A; font-size: 44px; }
    </style>
    <h1>Which number goes in the gold square?</h1>
    <div class="sub">Only one number fits. Answer in the comments 👇</div>
    <div class="grid">${cells}</div>`;
    return { name: 'group-1-sudoku-gold-square.png', html: page(body, ['#1D9E75', '#0F6E56']), answer: `${answer} (every other number is already in its row, column or box)` };
}

// 2. Word search: six winter words in a 10×10 grid.
function wordSearch() {
    const words = ['SNOW', 'FROST', 'SCARF', 'COCOA', 'SLEIGH', 'MITTENS'];
    const N = 10;
    const dirs = [[0, 1], [1, 0], [1, 1], [-1, 1]];
    for (let attempt = 0; attempt < 500; attempt++) {
        const g = Array.from({ length: N }, () => Array(N).fill(''));
        const placed = [];
        let ok = true;
        for (const w of words) {
            let done = false;
            for (let t = 0; t < 300 && !done; t++) {
                const [dr, dc] = dirs[Math.floor(rand() * dirs.length)];
                const r0 = Math.floor(rand() * N), c0 = Math.floor(rand() * N);
                const cells = [...w].map((_, i) => [r0 + dr * i, c0 + dc * i]);
                if (cells.every(([r, c], i) => r >= 0 && r < N && c >= 0 && c < N && (g[r][c] === '' || g[r][c] === w[i]))) {
                    cells.forEach(([r, c], i) => { g[r][c] = w[i]; });
                    placed.push(`${w} (row ${r0 + 1}, column ${c0 + 1}, ${dr === 0 ? 'across' : dc === 0 ? 'down' : dr > 0 ? 'diagonal down' : 'diagonal up'})`);
                    done = true;
                }
            }
            if (!done) { ok = false; break; }
        }
        if (!ok) continue;
        const letters = 'ABCDEFGHIJKLMNOPRSTUWY';
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!g[r][c]) g[r][c] = letters[Math.floor(rand() * letters.length)];
        const cells = g.flat().map((ch) => `<div class="w">${ch}</div>`).join('');
        const body = `<style>
          .ws { display: grid; grid-template-columns: repeat(10, 52px); gap: 4px; margin-top: 18px; }
          .w { width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; font-size: 36px;
               font-weight: 700; color: #1C1B3A; background: #F1F6FD; border-radius: 10px; }
          .list { display: flex; flex-wrap: wrap; gap: 10px 14px; justify-content: center; margin-top: 16px; }
          .list span { background: #E8F0FC; color: #1F4FA8; font-size: 26px; font-weight: 700; padding: 5px 14px; border-radius: 999px; }
        </style>
        <h1>Find 6 winter words ❄️</h1>
        <div class="sub">Across, down or diagonal. How many did you find?</div>
        <div class="ws">${cells}</div>
        <div class="list">${words.map((w) => `<span>${w}</span>`).join('')}</div>`;
        return { name: 'group-2-winter-word-search.png', html: page(body, ['#3B7DDD', '#1F4FA8']), answer: placed.join('; ') };
    }
    throw new Error('Could not place the words');
}

// 3. What links these four words? (BUTTER, DRAGON, FIRE, HORSE -> FLY)
function linkWords() {
    const words = ['BUTTER', 'DRAGON', 'FIRE', 'HORSE'];
    const body = `<style>
      .tiles { display: grid; grid-template-columns: repeat(2, 380px); gap: 22px; margin-top: 46px; }
      .t { height: 200px; border-radius: 26px; background: #EEEDFE; color: #3C3489; display: flex; align-items: center;
           justify-content: center; font-size: 56px; font-weight: 800; letter-spacing: 2px; }
      .hint { margin-top: 40px; font-size: 32px; color: #5F5E5A; font-weight: 600; text-align: center; }
    </style>
    <h1>What links these four words?</h1>
    <div class="sub">One word fits after all four 🤔</div>
    <div class="tiles">${words.map((w) => `<div class="t">${w}</div>`).join('')}</div>
    <div class="hint">Put your answer in the comments 👇</div>`;
    return { name: 'group-3-link-four-words.png', html: page(body, ['#7F77DD', '#3C3489']), answer: 'FLY (butterfly, dragonfly, firefly, horsefly)' };
}

const browser = await chromium.launch({ channel: 'chrome' });
const tab = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
for (const make of [sudoku, wordSearch, linkWords]) {
    const { name, html, answer } = make();
    await tab.setContent(html, { waitUntil: 'load' });
    await tab.screenshot({ path: join(outDir, name) });
    console.log(`${name}  ->  answer: ${answer}`);
}
await browser.close();
