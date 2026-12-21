// Makes the tall (1000×1500) Pinterest pins: real, uniquely solvable puzzles with a small Daily Mind
// Challenge footer. See docs/marketing-campaigns/pinterest.md for the titles, texts and links.
//
//   cd tools && node make-pinterest-pins.mjs "<output folder>" [seed]
//
// Output goes to OneDrive (marketing/campaigns/<campaign>/), never into git. Needs Playwright and
// the system Chrome (setup line in waypoint-browser-test.mjs).
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePuzzle as quiltPuzzle, validatePuzzle as quiltErrors } from '../src/js/games/quilt/quilt-generator.js';
import { generatePuzzle as pouncePuzzle, validatePuzzle as pounceErrors } from '../src/js/games/pounce/pounce-generator.js';
import { staticBoardHtml } from '../src/js/games/pounce/pounce-engine.js';

// The board renderer escapes its labels through a DOM element; ours are fixed, plain strings.
globalThis.document ??= { createElement: () => ({ set textContent(t) { this.innerHTML = String(t); }, innerHTML: '' }) };

const here = dirname(fileURLToPath(import.meta.url));
const src = (p) => join(here, '../src', p);
const outDir = process.argv[2];
const seedText = process.argv[3] || '2026-12-pinterest';
if (!outDir) { console.error('Usage: node make-pinterest-pins.mjs <output folder> [seed]'); process.exit(1); }
mkdirSync(outDir, { recursive: true });

let h = 0; for (const ch of seedText) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
const rand = () => { h |= 0; h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const img = (p) => `data:image/png;base64,${readFileSync(src(p)).toString('base64')}`;

const css = ['css/base.css', 'css/pages/pounce.css'].map((f) => readFileSync(src(f), 'utf8')).join('\n');
const GREEN = ['#1D9E75', '#0F6E56'], PURPLE = ['#7F77DD', '#3C3489'], ORANGE = ['#F28C38', '#C9651A'], BLUE = ['#3B7DDD', '#1F4FA8'];

function page(title, sub, body, accent, foot = 'Free · no download · no sign-up') {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}
    * { box-sizing: border-box; margin: 0; }
    body { width: 1000px; height: 1500px; padding: 48px 44px 36px; font-family: 'Avenir Next', 'Helvetica Neue', Arial, sans-serif;
           background: linear-gradient(160deg, ${accent[0]}, ${accent[1]}); color: #2C2C2A; display: flex; flex-direction: column; align-items: center; }
    .card { background: #fff; border-radius: 40px; width: 100%; flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center;
            padding: 48px 40px; box-shadow: 0 18px 50px rgba(0,0,0,.18); }
    h1 { font-size: 76px; line-height: 1.08; text-align: center; font-weight: 800; color: #1C1B3A; }
    .sub { font-size: 38px; line-height: 1.3; color: #5F5E5A; margin-top: 18px; text-align: center; font-weight: 600; }
    .fill { flex: 1; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 30px; }
    .foot { display: flex; align-items: center; gap: 22px; margin-top: 30px; color: #fff; }
    .foot img { width: 92px; height: 92px; background: #fff; border-radius: 22px; padding: 8px; }
    .foot b { display: block; font-size: 42px; line-height: 1.2; } .foot span { font-size: 30px; font-weight: 600; }
    .step { display: flex; align-items: center; gap: 32px; width: 100%; }
    .num { flex: none; width: 76px; height: 76px; border-radius: 50%; background: ${accent[1]}; color: #fff; font-size: 42px; font-weight: 800; display: grid; place-items: center; }
    .step h2 { font-size: 42px; line-height: 1.2; color: #1C1B3A; } .step p { font-size: 32px; line-height: 1.35; margin-top: 6px; color: #444; font-weight: 500; }
    </style></head><body><div class="card"><h1>${title}</h1><div class="sub">${sub}</div><div class="fill">${body}</div></div>
    <div class="foot"><img src="${img('assets/images/logo-header.png')}"><div><b>dailymindchallenge.com</b><span>${foot}</span></div></div></body></html>`;
}

// ---- Sudoku: dig holes from a full grid while the solution stays unique.
function countSolutions(g, limit = 2) {
    let best = -1, options = null;
    for (let i = 0; i < 81; i++) if (!g[i]) {
        const r = Math.floor(i / 9), c = i % 9, used = new Set();
        for (let k = 0; k < 9; k++) { used.add(g[r * 9 + k]); used.add(g[k * 9 + c]); used.add(g[(Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + k % 3]); }
        const o = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !used.has(d));
        if (!options || o.length < options.length) { best = i; options = o; }
        if (!o.length) return 0;
    }
    if (best < 0) return 1;
    let n = 0;
    for (const d of options) { g[best] = d; n += countSolutions(g, limit - n); g[best] = 0; if (n >= limit) break; }
    return n;
}
function sudokuGrid(givens = 34) {
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const lines = () => shuffle([0, 1, 2]).flatMap((b) => shuffle([0, 1, 2]).map((r) => b * 3 + r));
    const rows = lines(), cols = lines();
    const g = rows.flatMap((r) => cols.map((c) => digits[(r * 3 + Math.floor(r / 3) + c) % 9]));
    let left = 81;
    for (const i of shuffle([...Array(81).keys()])) {
        if (left <= givens) break;
        const v = g[i]; g[i] = 0;
        if (countSolutions([...g]) !== 1) g[i] = v; else left--;
    }
    if (countSolutions([...g]) !== 1) throw new Error('Sudoku is not unique');
    return g;
}
const sudokuHtml = (g, px) => `<style>.sd{display:grid;grid-template-columns:repeat(9,${px}px);border:5px solid #1C1B3A}
    .sd div{height:${px}px;border:1px solid #C9C6D6;display:grid;place-items:center;font-size:${px * 0.58}px;font-weight:700;color:#1C1B3A}
    .sd .r{border-right:4px solid #1C1B3A}.sd .b{border-bottom:4px solid #1C1B3A}</style><div class="sd">${g.map((v, i) =>
    `<div class="${i % 9 === 2 || i % 9 === 5 ? 'r' : ''} ${Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5 ? 'b' : ''}">${v || ''}</div>`).join('')}</div>`;

// ---- Quilt: a simple heart picture, turned into a puzzle by the game's own generator.
const HEART = { palette: ['#fdf0d5', '#e5533d', '#f7a8a0'],
    pixels: ['00000000', '01100110', '12211111', '12111111', '11111111', '01111110', '00111100', '00011000'] };
const quilt = quiltPuzzle({ title: 'Heart', difficulty: 'easy', ...HEART, seed: seedText });
const qErr = quiltErrors(quilt); if (qErr.length) throw new Error(qErr.join('; '));
function quiltHtml(px, { solved = false, patches = [] } = {}) {
    const { width: w, height: ht, rects, clues, palette, pixels } = quilt;
    const show = solved ? rects : patches;
    return `<div style="position:relative;width:${w * px}px;height:${ht * px}px;outline:5px solid #1C1B3A;border-radius:4px;background:#fff">
      ${Array.from({ length: w * ht }, (_, i) => `<div style="position:absolute;left:${(i % w) * px}px;top:${Math.floor(i / w) * px}px;width:${px}px;height:${px}px;border:1px solid #D5D2E2"></div>`).join('')}
      ${show.map((r) => `<div style="position:absolute;left:${r.x * px}px;top:${r.y * px}px;width:${r.w * px}px;height:${r.h * px}px;background:${palette[Number(pixels[r.y][r.x])]};border:${solved ? 1 : 4}px solid ${solved ? 'rgba(255,255,255,.55)' : '#1C1B3A'};border-radius:${solved ? 0 : 8}px"></div>`).join('')}
      ${solved ? '' : clues.map((c) => `<div style="position:absolute;left:${c.x * px}px;top:${c.y * px}px;width:${px}px;height:${px}px;display:grid;place-items:center;font-size:${px * 0.52}px;font-weight:800;color:#1C1B3A">${c.n}</div>`).join('')}</div>`;
}

// ---- Pounce: the game's own generator and board.
const pounce = pouncePuzzle({ difficulty: 'easy', size: 6, seed: seedText });
const pErr = pounceErrors(pounce); if (pErr.length) throw new Error(pErr.join('; '));

// ---- Word search: 10×10, words across, down or diagonal.
function wordSearch(words, N = 10) {
    const dirs = [[0, 1], [1, 0], [1, 1], [-1, 1]];
    for (let attempt = 0; attempt < 2000; attempt++) {
        const g = Array(N * N).fill('');
        const ok = words.every((w) => {
            for (let t = 0; t < 300; t++) {
                const [dr, dc] = dirs[Math.floor(rand() * 4)], r0 = Math.floor(rand() * N), c0 = Math.floor(rand() * N);
                const at = [...w].map((_, i) => [r0 + dr * i, c0 + dc * i]);
                if (at.every(([r, c], i) => r >= 0 && r < N && c >= 0 && c < N && (!g[r * N + c] || g[r * N + c] === w[i]))) { at.forEach(([r, c], i) => { g[r * N + c] = w[i]; }); return true; }
            }
            return false;
        });
        if (ok) return g.map((ch) => ch || 'ABDEFGHILMNOPRSTUWY'[Math.floor(rand() * 19)]);
    }
    throw new Error('Could not place the words');
}
const birds = ['ROBIN', 'EAGLE', 'HERON', 'FINCH', 'PUFFIN', 'SPARROW'];
const step = (n, t, p, extra = '') => `<div class="step"><div class="num">${n}</div>${extra}<div><h2>${t}</h2><p>${p}</p></div></div>`;
const games = ['sudoku', 'quilt', 'pounce', 'wordsearch', 'connections', 'wordle'];

const pins = [
    ['pin-1-six-games', page('6 free puzzles, every single day', 'Coffee in one hand, puzzle in the other ☕', `<div style="display:grid;grid-template-columns:1fr 1fr;gap:28px">
        ${games.map((g) => `<div style="border:3px solid #E0DFF0;border-radius:28px;overflow:hidden;height:285px;display:grid;place-items:center"><img src="${img(`assets/images/home-tile-${g}.png`)}" style="width:345px"></div>`).join('')}</div>`, PURPLE)],
    ['pin-2-sudoku', page('Can you solve this Sudoku?', 'Every row, column and box needs 1 to 9', sudokuHtml(sudokuGrid(), 88), GREEN, 'A new free Sudoku every day')],
    ['pin-3-quilt', page('Solve the puzzle, reveal the picture', 'Each number is the size of its patch', `${quiltHtml(60)}<div style="font-size:44px;font-weight:800;color:#3C3489">⬇ solved ⬇</div><div>${quiltHtml(40, { solved: true })}</div>`, PURPLE, 'Quilt: a new picture every day')],
    ['pin-4-pounce', page('Where do the<br>6 cats go?', 'One cat in every row, column and colour.<br>No two cats may touch, not even at a corner 🐾', `<style>.pn-board{width:800px!important;max-width:none!important;height:800px!important}</style><div style="width:800px">${staticBoardHtml(pounce, { cats: false, seed: seedText })}</div>`, ORANGE, 'Pounce: a new cat puzzle every day')],
    ['pin-5-word-search', page('Find 6 birds 🐦', 'Across, down or diagonal', `<div style="display:grid;grid-template-columns:repeat(10,76px);gap:6px">${wordSearch(birds).map((c) => `<div style="height:76px;display:grid;place-items:center;font-size:50px;font-weight:700;color:#1C1B3A;background:#F1F6FD;border-radius:14px">${c}</div>`).join('')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center">${birds.map((w) => `<span style="background:#E8F0FC;color:#1F4FA8;font-size:34px;font-weight:700;padding:8px 22px;border-radius:99px">${w}</span>`).join('')}</div>`, BLUE, 'A new free word search every day')],
    ['pin-6-sudoku-tips', page('3 tips to solve Sudoku faster', 'Save this for your next puzzle 📌', `<div style="display:flex;flex-direction:column;gap:80px;zoom:1.15">
        ${step(1, 'Start where it’s nearly full', 'Look for the row, column or box with the fewest empty squares. It has the fewest choices left.')}
        ${step(2, 'Hunt one number at a time', 'Pick a number that already appears a lot. Its rows and columns rule out squares in the boxes still missing it.')}
        ${step(3, 'Pencil in when you’re stuck', 'Note the possible numbers in each square. If a square has only one, that’s your answer.')}</div>`, GREEN, 'Practise on a new free Sudoku every day')],
    ['pin-7-how-quilt-works', page('How to play Quilt', 'A logic puzzle that turns into a picture', `<div style="display:flex;flex-direction:column;gap:42px">
        ${step(1, 'Read the numbers', 'Each number tells you how many squares its patch covers.', `<div style="flex:none">${quiltHtml(38)}</div>`)}
        ${step(2, 'Draw the patches', 'Every patch is a rectangle with exactly one number in it.', `<div style="flex:none">${quiltHtml(38, { patches: quilt.rects.slice(0, Math.ceil(quilt.rects.length / 2)) })}</div>`)}
        ${step(3, 'See the picture', 'Fill the whole board and the picture appears.', `<div style="flex:none">${quiltHtml(38, { solved: true })}</div>`)}</div>`, PURPLE, 'Quilt: a new picture every day')],
];

const browser = await chromium.launch({ channel: 'chrome' });
const tab = await browser.newPage({ viewport: { width: 1000, height: 1500 } });
for (const [name, html] of pins) {
    await tab.setContent(html, { waitUntil: 'load' });
    const over = await tab.evaluate(() => { const c = document.querySelector('.card'); return c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1 || document.documentElement.scrollHeight > 1500; });
    await tab.screenshot({ path: join(outDir, `${name}.png`) });
    console.log(name, over ? 'OVERFLOWS' : 'ok');
}
// Contact sheet for a quick look (written to the path in PIN_SHEET, if set).
if (process.env.PIN_SHEET) {
    await tab.setViewportSize({ width: 2000, height: 1520 });
    await tab.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${pins.map(([n]) => `<img style="width:100%" src="data:image/png;base64,${readFileSync(join(outDir, `${n}.png`)).toString('base64')}">`).join('')}</body>`);
    await tab.screenshot({ path: process.env.PIN_SHEET });
}
await browser.close();
