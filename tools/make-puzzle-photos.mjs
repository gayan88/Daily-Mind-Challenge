// Puzzle photos for the January 2027 plan (docs/marketing-campaigns/january-2027.md): one small question people can
// answer in a comment. For each puzzle: a 1080×1350 picture (Facebook, Instagram), a 1000×1500 one (Pinterest) and
// the answer picture for the next day's comment.
//
//   node tools/make-puzzle-photos.mjs "<output folder>" [seed]
//
// Pictures go to OneDrive (marketing/campaigns/2027-01-puzzle-photos/), never into git. The puzzles are made for the photo;
// they are not taken from the site. Needs Playwright and the system Chrome. Prints the answers.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePuzzle, validatePuzzle } from '../src/js/games/waypoint/waypoint-generator.js';
import { generatePuzzle as generatePounce, validatePuzzle as validatePounce } from '../src/js/games/pounce/pounce-generator.js';
import { catSvg, boardCoats } from '../src/js/games/pounce/pounce-cats.js';
import { REGION_COLOURS } from '../src/js/games/pounce/pounce-engine.js';
import { mulberry32, stringToSeed } from '../src/js/utils/helpers.js';

const outDir = process.argv[2];
if (!outDir) { console.error('Usage: node tools/make-puzzle-photos.mjs <output folder> [seed]'); process.exit(1); }
mkdirSync(outDir, { recursive: true });
const seed = process.argv[3] || '2027-01-photos';
const rand = mulberry32(stringToSeed(seed));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const img = (p) => `data:image/png;base64,${readFileSync(join(root, 'src/assets/images', p)).toString('base64')}`;
const NAVY = '#1C1B3A', GOLD = '#FFC02E';

const page = (title, sub, body, tile) => `<!DOCTYPE html><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0}
    body{width:100vw;height:100vh;font-family:'Avenir Next','Helvetica Neue',Arial,sans-serif;color:${NAVY};background:linear-gradient(160deg,#6A5BD0,#352B86);display:flex;flex-direction:column;padding:44px 44px 36px}
    .card{background:#fff;border-radius:36px;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;padding:30px 36px}
    h1{font-size:62px;line-height:1.1;font-weight:800;text-align:center} .sub{font-size:35px;font-weight:600;color:#55536b;text-align:center;margin-top:12px;line-height:1.3}
    .foot{display:flex;align-items:center;gap:22px;margin-top:28px;color:#fff;font-size:36px;font-weight:700} .foot div{flex:1} .foot small{display:block;font-size:27px;font-weight:600;opacity:.9}
    .foot img{height:104px;background:#fff;border-radius:18px;padding:6px 10px}
    </style><div class="card"><div><h1>${title}</h1><div class="sub">${sub}</div></div>${body}</div>
    <div class="foot"><img src="${img('logo-header.png')}"><div>dailymindchallenge.com<small>A new free puzzle every day</small></div><img src="${img(tile)}"></div>`;

// ---- Sudoku: one marked square whose number follows from its own row, column and box.
const peers = (i) => { const r = Math.floor(i / 9), c = i % 9, s = new Set(); for (let k = 0; k < 9; k++) { s.add(r * 9 + k); s.add(k * 9 + c); s.add((Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + (k % 3)); } s.delete(i); return [...s]; };
const PEERS = [...Array(81).keys()].map(peers);
const options = (g, i) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !PEERS[i].some((p) => g[p] === d));
function count(g) {
    let best = -1, opts = null;
    for (let i = 0; i < 81; i++) if (!g[i]) { const o = options(g, i); if (!opts || o.length < opts.length) { best = i; opts = o; } if (!o.length) return 0; }
    if (best < 0) return 1;
    let n = 0;
    for (const d of opts) { g[best] = d; n += count(g); g[best] = 0; if (n > 1) break; }
    return n;
}
function sudoku(givens = 34) {
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const lines = () => shuffle([0, 1, 2]).flatMap((b) => shuffle([0, 1, 2]).map((r) => b * 3 + r));
    const rows = lines(), cols = lines();
    const full = rows.flatMap((r) => cols.map((c) => digits[(r * 3 + Math.floor(r / 3) + c) % 9]));
    const g = [...full];
    let left = 81;
    for (const i of shuffle([...Array(81).keys()])) { if (left <= givens) break; const v = g[i]; g[i] = 0; if (count([...g]) !== 1) g[i] = v; else left--; }
    // A square with one possible number that needs its row, its column and its box together.
    const unitGivens = (i) => { const r = Math.floor(i / 9), c = i % 9; return [PEERS[i].filter((p) => Math.floor(p / 9) === r), PEERS[i].filter((p) => p % 9 === c), PEERS[i].filter((p) => Math.floor(Math.floor(p / 9) / 3) === Math.floor(r / 3) && Math.floor((p % 9) / 3) === Math.floor(c / 3))].map((u) => u.filter((p) => g[p]).length); };
    const marked = g.map((v, i) => i).filter((i) => !g[i] && options(g, i).length === 1)
        .sort((a, b) => Math.max(...unitGivens(a)) - Math.max(...unitGivens(b)))[0];
    if (marked === undefined || options(g, marked)[0] !== full[marked] || count([...g]) !== 1) throw new Error('No good Sudoku with this seed: try another one');
    return { g, marked, answer: full[marked] };
}
const sudokuHtml = ({ g, marked, answer }, solved) => `<style>.sd{display:grid;grid-template-columns:repeat(9,94px);border:5px solid ${NAVY}}.sd div{height:94px;border:1px solid #C9C6D6;display:grid;place-items:center;font-size:56px;font-weight:700}
    .sd .r{border-right:4px solid ${NAVY}}.sd .b{border-bottom:4px solid ${NAVY}}.sd .m{background:${GOLD}}.sd .p{background:#EFECFB}</style><div class="sd">${g.map((v, i) => `<div class="${[2, 5].includes(i % 9) ? 'r' : ''} ${[2, 5].includes(Math.floor(i / 9)) ? 'b' : ''} ${i === marked ? 'm' : solved && PEERS[marked].includes(i) ? 'p' : ''}">${i === marked ? (solved ? answer : '?') : v || ''}</div>`).join('')}</div>`;

// ---- Waypoint: three marked squares; in which order does the line visit them?
function waypoint(size = 5) {
    const w = generatePuzzle({ difficulty: 'easy', size, seed });
    const errors = validatePuzzle(w);
    if ((errors.errors ?? errors).length) throw new Error(`Waypoint: ${JSON.stringify(errors)}`);
    const pins = new Map(w.checkpoints.map((p) => [p.y * size + p.x, p.n]));
    const free = w.solution.map((cell, at) => ({ cell, at })).filter(({ cell }) => !pins.has(cell));
    // Far apart on the line, not side by side on the board.
    const near = (a, b) => Math.abs((a % size) - (b % size)) + Math.abs(Math.floor(a / size) - Math.floor(b / size)) < 2;
    const sets = [];
    for (const a of free) for (const b of free) for (const c of free) if (b.at - a.at > 4 && c.at - b.at > 4 && ![[a, b], [b, c], [a, c]].some(([x, y]) => near(x.cell, y.cell))) sets.push([a, b, c]);
    if (!sets.length) throw new Error('No three good squares with this seed: try another one');
    const chosen = sets[Math.floor(rand() * sets.length)].map((s) => s.cell);
    const order = [['B', 'A', 'C'], ['C', 'A', 'B'], ['B', 'C', 'A'], ['C', 'B', 'A'], ['A', 'C', 'B']][Math.floor(rand() * 5)];
    return { ...w, pins, marks: new Map(chosen.map((cell, i) => [cell, order[i]])), answer: order.join(', ') };
}
function waypointHtml(w, solved) {
    const S = 164, at = (c) => [(c % w.size) * S + S / 2, Math.floor(c / w.size) * S + S / 2];
    const cells = [...Array(w.size ** 2).keys()].map((c) => { const [x, y] = at(c); return `<rect x="${x - S / 2 + 4}" y="${y - S / 2 + 4}" width="${S - 8}" height="${S - 8}" rx="18" fill="${w.marks.has(c) ? GOLD : '#EFECFB'}"/>`; }).join('');
    const line = solved ? `<polyline points="${w.solution.map((c) => at(c).join()).join(' ')}" fill="none" stroke="#6A5BD0" stroke-width="30" stroke-linejoin="round" stroke-linecap="round"/>` : '';
    const text = (c, t, fill) => { const [x, y] = at(c); return `<text x="${x}" y="${y + 23}" text-anchor="middle" font-size="66" font-weight="800" fill="${fill}">${t}</text>`; };
    const pins = [...w.pins].map(([c, n]) => { const [x, y] = at(c); return `<circle cx="${x}" cy="${y}" r="52" fill="${NAVY}"/>${text(c, n, '#fff')}`; }).join('');
    const marks = [...w.marks].map(([c, t]) => { const [x, y] = at(c); return `${solved ? `<circle cx="${x}" cy="${y}" r="48" fill="${GOLD}"/>` : ''}${text(c, t, NAVY)}`; }).join('');
    const walls = w.walls.map(({ x, y, side }) => (side === 'right' ? `<line x1="${(x + 1) * S}" x2="${(x + 1) * S}" y1="${y * S}" y2="${(y + 1) * S}"` : `<line x1="${x * S}" x2="${(x + 1) * S}" y1="${(y + 1) * S}" y2="${(y + 1) * S}"`) + ` stroke="${NAVY}" stroke-width="12"/>`).join('');
    return `<svg width="${w.size * S}" height="${w.size * S}" font-family="Avenir Next, Arial">${cells}${line}${walls}${pins}${marks}</svg>`;
}

// ---- Pounce: in which square of the bottom row is the cat?
function pounce() {
    const p = generatePounce({ difficulty: 'easy', size: 6, seed: 'jan-c' });
    const errors = validatePounce(p);
    if (errors.length) throw new Error(`Pounce: ${errors.join(', ')}`);
    return { ...p, answer: 'ABCDEF'[p.solution[5]] };
}
function pounceHtml({ size: n, regions, solution }, solved) {
    const coats = boardCoats(n, regions.join(''));
    const at = (x, y) => regions[y]?.[x];
    return `<style>.pn{display:grid;grid-template-columns:repeat(${n},138px);border:7px solid ${NAVY};border-radius:14px;overflow:hidden}.pn div{height:138px;display:grid;place-items:center;font-size:64px;font-weight:800;border:1px solid rgba(28,27,58,.18)} .pn svg{width:112px}</style>
        <div class="pn">${Array.from({ length: n * n }, (_, i) => { const x = i % n, y = Math.floor(i / n), edge = (on) => `${on ? 6 : 1}px solid ${on ? NAVY : 'rgba(28,27,58,.18)'}`;
        return `<div style="background:${REGION_COLOURS[+at(x, y)].colour};border-right:${edge(x < n - 1 && at(x + 1, y) !== at(x, y))};border-bottom:${edge(y < n - 1 && at(x, y + 1) !== at(x, y))}">${solved && solution[y] === x ? catSvg({ coat: coats[y] }) : y === n - 1 ? 'ABCDEF'[x] : ''}</div>`; }).join('')}</div>`;
}

const s = sudoku(), w = waypoint(), c = pounce();
const photos = [
    ['06-jan-sudoku', 'home-tile-sudoku.png', 'Which number goes in<br>the yellow square?', 'Every row, column and box has 1 to 9', `The answer is ${s.answer}`, 'The other eight are in its row, column or box', (x) => sudokuHtml(s, x)],
    ['09-jan-waypoint', 'home-tile-waypoint.png', 'In which order does the<br>line visit A, B and C?', 'One line joins 1 to 9 in order and fills every square.<br>It goes up, down, left or right, never twice.', `The answer is ${w.answer}`, 'One line, every square, all the numbers in order', (x) => waypointHtml(w, x)],
    ['13-jan-pounce', 'home-tile-pounce.png', 'Where is the cat<br>in the bottom row?', 'One cat in every row, column and colour.<br>No two cats touch, not even at a corner.', `The answer is ${c.answer}`, 'One cat in every row, column and colour', (x) => pounceHtml(c, x)],
];
const browser = await chromium.launch({ channel: 'chrome' });
await Promise.all(photos.flatMap(([name, tile, title, sub, answer, why, board]) => [
    [name, 1080, 1350, page(title, sub, board(false), tile)],
    [`${name}-pinterest`, 1000, 1500, page(title, sub, board(false), tile)],
    [`${name}-answer`, 1080, 1350, page(answer, why, board(true), tile)],
].map(async ([file, width, height, html]) => {
    const p = await browser.newPage({ viewport: { width, height } });
    await p.setContent(html, { waitUntil: 'load' });
    await p.screenshot({ path: join(outDir, `${file}.png`) });
})));
await browser.close();
console.log(`Sudoku: ${s.answer} | Waypoint: ${w.answer} | Pounce: ${c.answer} | pins ${w.checkpoints.length}, walls ${w.walls.length}`);
