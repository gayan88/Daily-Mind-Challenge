// Makes a vertical (1080×1920) Sudoku video for Facebook Reels: Biscuit the cat (the Pounce cat art)
// talks the viewer through the first moves of a real Daily puzzle, fast-forwards a little, then hands
// over ("your turn") and ends on the site address. It stops well before the end, so it never spoils
// the puzzle.
//
//   cd tools && node make-sudoku-video.mjs video-scripts/<video>.json "<output .mp4>"
//
// The .json holds the puzzle, the lines the cat says (spoken with macOS `say`) and what each line shows
// (highlighted rows/boxes, pencil notes, circled cells, filled cells). Needs Playwright + system Chrome
// and ffmpeg (brew install ffmpeg). Output goes to OneDrive (marketing/videos/), never into git; it also
// writes a cover picture next to the video.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { COATS } from '../src/js/games/pounce/pounce-cats.js';

const here = dirname(fileURLToPath(import.meta.url));
const [configPath, outPath] = process.argv.slice(2);
if (!configPath || !outPath) {
    console.error('Usage: node make-sudoku-video.mjs <video .json> <output .mp4>');
    process.exit(1);
}
const cfg = JSON.parse(readFileSync(resolve(configPath), 'utf8'));
const FPS = 30;
const GAP = 0.45; // silence between lines
const INTRO = 0.7; // board appears before the first line
const work = join(tmpdir(), `dmc-video-${process.pid}`);
mkdirSync(join(work, 'frames'), { recursive: true });
mkdirSync(dirname(resolve(outPath)), { recursive: true });

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const duration = (file) => parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

// ---- 1. Voice lines and the timeline ------------------------------------------------------------
const grid = [...cfg.puzzle].map(Number);
const sol = [...cfg.solution].map(Number);
const known = [...grid];
const fills = []; // { i, d, t }
const segs = [];
let t = INTRO;

function nakedSingles(g) {
    const out = [];
    for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const r = Math.floor(i / 9), c = i % 9;
        const used = new Set();
        for (let k = 0; k < 9; k++) {
            used.add(g[r * 9 + k]); used.add(g[k * 9 + c]);
            used.add(g[(3 * Math.floor(r / 3) + Math.floor(k / 3)) * 9 + 3 * Math.floor(c / 3) + (k % 3)]);
        }
        const cands = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !used.has(d));
        if (cands.length === 1) out.push(i);
    }
    return out;
}

// Best installed voice from the list (Premium/Enhanced voices sound far more natural; download them in
// System Settings > Accessibility > Read & Speak > System voice > Manage Voices).
const installed = run('say', ['-v', '?']);
const wanted = [].concat(cfg.voice || []).concat(['Samantha']);
const voice = wanted.find((v) => installed.split('\n').some((l) => l.startsWith(v + ' ') || l.startsWith(v + '  ')));
console.log(`Voice: ${voice}`);
cfg.segments.forEach((s, n) => {
    const wav = join(work, `line${n}.aiff`);
    run('say', ['-v', voice, '-r', String(cfg.rate || 175), '-o', wav, s.say]);
    const dur = duration(wav);
    let len = dur;
    if (s.fastForward) len = Math.max(dur, 4.2);
    if (s.endCard) len = dur + 2.6;
    const seg = { ...s, start: t, talkEnd: t + dur, end: t + len, wav };
    for (const f of s.fills || []) {
        const i = f.cell[0] * 9 + f.cell[1];
        known[i] = sol[i];
        fills.push({ i, d: sol[i], t: t + dur * f.at });
    }
    if (s.fastForward) {
        // Fill the next easy cells in a logical order (naked singles, one at a time).
        const picked = [];
        while (picked.length < s.fastForward) {
            const next = nakedSingles(known)[0];
            if (next === undefined) break;
            known[next] = sol[next];
            picked.push(next);
        }
        picked.forEach((i, k) => fills.push({ i, d: sol[i], t: t + 0.25 + (len - 0.5) * (k / picked.length), fast: true }));
        seg.ffEnd = t + len;
    }
    segs.push(seg);
    t = seg.end + GAP;
});
const total = segs.at(-1).end + 0.3;

// Loudness of the voice per video frame (0..1), so the cat's mouth follows the real words.
const RATE = 24000, PER = RATE / FPS;
const env = new Array(Math.ceil(total * FPS) + 1).fill(0);
for (const s of segs) {
    const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', s.wav, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 });
    const n = pcm.length / 2;
    for (let f = 0; f * PER < n; f++) {
        let sum = 0, cnt = 0;
        for (let k = Math.floor(f * PER); k < Math.min(n, Math.floor((f + 1) * PER)); k++) { const v = pcm.readInt16LE(k * 2) / 32768; sum += v * v; cnt++; }
        const idx = Math.round(s.start * FPS) + f;
        if (idx < env.length) env[idx] = Math.sqrt(sum / Math.max(1, cnt));
    }
}
const peak = Math.max(...env) || 1;
for (let i = 0; i < env.length; i++) env[i] = Math.min(1, env[i] / (peak * 0.7));
const left = known.filter((v) => !v).length;
console.log(`Length ${total.toFixed(1)} s, ${fills.length} cells filled, ${left} left for the viewer`);

// ---- 2. Audio: lines + a soft pop for each placed number ------------------------------------------
const pop = join(work, 'pop.wav');
run('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'sine=frequency=1320:duration=0.09', '-af', 'afade=t=out:st=0.01:d=0.08,volume=0.28', pop]);
const inputs = [];
const parts = [];
segs.forEach((s, k) => {
    inputs.push('-i', s.wav);
    parts.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=mono,adelay=delays=${Math.round(s.start * 1000)}:all=1[v${k}]`);
});
const popIdx = segs.length;
inputs.push('-i', pop);
parts.push(`[${popIdx}:a]aformat=sample_rates=44100:channel_layouts=mono,asplit=${fills.length}${fills.map((_, k) => `[p${k}]`).join('')}`);
fills.forEach((f, k) => parts.push(`[p${k}]adelay=delays=${Math.round(f.t * 1000)}:all=1[q${k}]`));
const mixIns = [...segs.map((_, k) => `[v${k}]`), ...fills.map((_, k) => `[q${k}]`)].join('');
parts.push(`${mixIns}amix=inputs=${segs.length + fills.length}:normalize=0,apad=whole_dur=${total.toFixed(2)}[out]`);
const audio = join(work, 'audio.m4a');
run('ffmpeg', ['-y', ...inputs, '-filter_complex', parts.join(';'), '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', '-t', total.toFixed(2), audio]);

// ---- 3. Frames ---------------------------------------------------------------------------------------
const logo = `data:image/png;base64,${readFileSync(join(here, '../src/assets/images/logo-header.png')).toString('base64')}`;
const cat = cfg.cat || {};
// Biscuit, a full sitting cat in the Pounce cat style, with parts the frames can move: head, eyes
// (gaze + blinks), eyelids for the smug look, mouth, ears, pointing arm, tail.
function catRig(coatId = 'ginger', accessory = 'none') {
    const c = COATS[coatId] ?? COATS.ginger;
    const O = '#3a3340';
    const eye = (id, cx) => `<g id="${id}"><ellipse cx="${cx}" cy="51" rx="7.5" ry="8.5" fill="#fff" stroke="${O}" stroke-width="2"/>`
        + `<g class="pupil"><ellipse cx="${cx}" cy="51.5" rx="5.6" ry="6.8" fill="${c.eye}"/><ellipse cx="${cx}" cy="51.8" rx="2.4" ry="5" fill="#1C1A20"/>`
        + `<circle cx="${cx + 2}" cy="48.6" r="1.6" fill="#fff"/></g>`
        + `<path class="lid" d="M${cx - 8.5} 51 Q${cx} 38 ${cx + 8.5} 51 Z" fill="${c.fur}" stroke="${O}" stroke-width="2" stroke-linejoin="round" opacity="0"/></g>`;
    const stripes = (coatId === 'ginger' || coatId === 'tabby')
        ? `<path d="M50 26 L50 38 M42 28 L44 37 M58 28 L56 37" stroke="${c.dark}" stroke-width="3.5" stroke-linecap="round"/><path d="M16 54 L26 56 M16 61 L25 61 M84 54 L74 56 M84 61 L75 61" stroke="${c.dark}" stroke-width="3" stroke-linecap="round"/>`
        : '';
    const bow = accessory === 'bow' ? '<path d="M66 22 L80 14 L80 30 Z M66 22 L54 13 L55 30 Z" fill="#E8556D" stroke="#3a3340" stroke-width="2" stroke-linejoin="round"/><circle cx="66" cy="22" r="3.5" fill="#C23B55"/>' : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 270" width="340" height="459">
  <g id="tail"><path d="M140 232 Q192 236 190 188 Q188 160 170 150" fill="none" stroke="${O}" stroke-width="20" stroke-linecap="round"/>
    <path d="M140 232 Q192 236 190 188 Q188 160 170 150" fill="none" stroke="${c.fur}" stroke-width="13" stroke-linecap="round"/>
    <path d="M186 176 L196 180 M184 196 L194 203" stroke="${c.dark}" stroke-width="3" stroke-linecap="round"/></g>
  <g id="arm"><rect x="120" y="160" width="21" height="78" rx="10.5" fill="${c.fur}" stroke="${O}" stroke-width="3"/>
    <path d="M122 200 L139 200 M122 214 L139 214" stroke="${c.dark}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="130.5" cy="238" rx="14" ry="10" fill="${c.light}" stroke="${O}" stroke-width="3"/>
    <path d="M125 242 L125 247 M130.5 243 L130.5 248 M136 242 L136 247" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/></g>
  <g id="body">
    <ellipse cx="100" cy="182" rx="58" ry="62" fill="${c.fur}" stroke="${O}" stroke-width="3.5"/>
    <ellipse cx="100" cy="190" rx="30" ry="44" fill="${c.light}" opacity="0.9"/>
    <path d="M52 168 L64 172 M50 184 L62 186 M148 168 L136 172 M150 184 L138 186" stroke="${c.dark}" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="74" cy="244" rx="20" ry="11" fill="${c.fur}" stroke="${O}" stroke-width="3"/>
    <ellipse cx="126" cy="244" rx="20" ry="11" fill="${c.fur}" stroke="${O}" stroke-width="3"/>
    <rect x="78" y="198" width="19" height="42" rx="9.5" fill="${c.fur}" stroke="${O}" stroke-width="3"/>
    <ellipse cx="87.5" cy="240" rx="12" ry="8.5" fill="${c.light}" stroke="${O}" stroke-width="3"/>
    <rect x="103" y="198" width="19" height="42" rx="9.5" fill="${c.fur}" stroke="${O}" stroke-width="3"/>
    <ellipse cx="112.5" cy="240" rx="12" ry="8.5" fill="${c.light}" stroke="${O}" stroke-width="3"/>
  </g>
  <g id="catHead"><g transform="translate(37.5 4) scale(1.25)">
    <g id="earL"><path d="M18 46 L22 10 L44 28 Z" fill="${c.fur}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M24 38 L26 19 L38 29 Z" fill="#F4A7B4"/></g>
    <g id="earR"><path d="M82 46 L78 10 L56 28 Z" fill="${c.fur}" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M76 38 L74 19 L62 29 Z" fill="#F4A7B4"/></g>
    <ellipse cx="50" cy="56" rx="36" ry="32" fill="${c.fur}" stroke="${O}" stroke-width="3"/>
    ${stripes}
    <ellipse cx="50" cy="68" rx="15" ry="10" fill="${c.light}" opacity="0.9"/>
    <ellipse cx="30" cy="63" rx="6" ry="3.5" fill="#F4A7B4" opacity="0.55"/><ellipse cx="70" cy="63" rx="6" ry="3.5" fill="#F4A7B4" opacity="0.55"/>
    ${eye('eyeL', 35)}${eye('eyeR', 65)}
    <g id="mouthOpen" opacity="0"><ellipse cx="50" cy="73" rx="6" ry="5" fill="#6B2737" stroke="${O}" stroke-width="2"/><ellipse cx="50" cy="76" rx="3.6" ry="2" fill="#F08A9A"/></g>
    <path d="M45.5 62 L54.5 62 L50 67 Z" fill="#E8798A" stroke="#B9505F" stroke-width="1" stroke-linejoin="round"/>
    <path d="M50 67 Q50 72 45 72 M50 67 Q50 72 55 72" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    <path d="M33 66 L14 62 M33 70 L14 72 M67 66 L86 62 M67 70 L86 72" stroke="${O}" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
    ${bow}
  </g></g>
</svg>`;
}
const catRigSvg = catRig(cat.coat || 'ginger', cat.accessory || 'none');
const timeline = {
    grid, fills, total, env, fps: FPS,
    segs: segs.map(({ wav, say, ...s }) => s),
};

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
* { box-sizing: border-box; margin: 0; }
body { width: 1080px; height: 1920px; overflow: hidden; position: relative;
       font-family: 'Avenir Next', 'Helvetica Neue', Arial, sans-serif;
       background: linear-gradient(165deg, #1D9E75 0%, #0F6E56 100%); }
.dots { position: absolute; inset: 0; opacity: .08;
        background-image: radial-gradient(#fff 3px, transparent 3px); background-size: 54px 54px; }
.head { position: absolute; top: 150px; left: 0; right: 0; text-align: center; color: #fff; }
.head h1 { font-size: 92px; font-weight: 800; letter-spacing: 3px; text-shadow: 0 6px 18px rgba(0,0,0,.2); }
.head .label { font-size: 40px; font-weight: 600; opacity: .92; margin-top: 6px; }
.board { position: absolute; left: 90px; top: 400px; width: 900px; height: 900px; background: #fff;
         border-radius: 22px; box-shadow: 0 24px 60px rgba(0,0,0,.28); overflow: hidden; }
.cell { position: absolute; width: 100px; height: 100px; display: flex; align-items: center; justify-content: center;
        font-size: 60px; font-weight: 600; color: #2C2C2A; }
.cell .hl { position: absolute; inset: 0; background: #FFE58A; opacity: 0; }
.cell .flash { position: absolute; inset: 0; background: #7FE0B8; opacity: 0; }
.cell .num { position: relative; }
.cell.user .num { color: #534AB7; font-weight: 800; }
.cell .notes { position: absolute; inset: 6px; font-size: 30px; color: #888780; font-weight: 700;
               display: flex; justify-content: space-between; align-items: flex-start; padding: 0 8px; }
.cell .ring { position: absolute; inset: 8px; border: 8px solid #E8556D; border-radius: 50%; opacity: 0; }
.line { position: absolute; background: #D3D1C7; }
.line.thick { background: #2C2C2A; }
.badge { position: absolute; top: 330px; right: 90px; background: #534AB7; color: #fff; font-size: 38px; font-weight: 800;
         padding: 12px 28px; border-radius: 40px; opacity: 0; }
.turn { position: absolute; top: 330px; left: 0; right: 0; text-align: center; opacity: 0; }
.turn span { display: inline-block; background: #FFC22E; color: #1C1B3A; font-size: 40px; font-weight: 800;
             padding: 12px 30px; border-radius: 40px; box-shadow: 0 8px 20px rgba(0,0,0,.2); }
.catbox { position: absolute; left: 22px; top: 1300px; width: 340px; height: 459px; }
.catbox svg { position: absolute; inset: 0; overflow: visible; filter: drop-shadow(0 14px 18px rgba(0,0,0,.28)); }
.catbox svg g { transform-box: view-box; }
.name { position: absolute; left: 400px; top: 1318px; background: #FFC22E; color: #1C1B3A; font-size: 30px; font-weight: 800;
        padding: 6px 20px; border-radius: 30px; z-index: 2; }
.bubble { position: absolute; left: 370px; right: 40px; top: 1340px; min-height: 250px; background: #fff; border-radius: 34px;
          padding: 34px 38px; font-size: 50px; line-height: 1.2; font-weight: 700; color: #1C1B3A;
          box-shadow: 0 18px 40px rgba(0,0,0,.25); display: flex; align-items: center; }
.bubble:before { content: ''; position: absolute; left: -34px; top: 90px; border: 22px solid transparent;
                 border-right: 22px solid #fff; border-right-width: 34px; border-left-width: 0; top: 120px; }
.end { position: absolute; left: 0; right: 0; top: 0; height: 1320px; display: flex; flex-direction: column;
       align-items: center; justify-content: center; text-align: center; color: #fff; opacity: 0; }
.end img { width: 260px; height: 260px; background: #fff; border-radius: 56px; padding: 22px; box-shadow: 0 20px 50px rgba(0,0,0,.3); }
.end .url { font-size: 70px; font-weight: 800; margin-top: 50px; }
.end .tag { font-size: 44px; font-weight: 600; margin-top: 22px; opacity: .95; }
.end .pill { margin-top: 46px; background: #FFC22E; color: #1C1B3A; font-size: 46px; font-weight: 800; padding: 18px 44px; border-radius: 60px; }
</style></head><body>
<div class="dots"></div>
<div class="head" id="head"><h1>${cfg.title || 'Daily Sudoku'}</h1><div class="label">${cfg.label || ''}</div></div>
<div class="badge" id="badge">⏩ Fast forward</div>
<div class="turn" id="turn"><span id="turnText"></span></div>
<div class="board" id="board"></div>
<div class="end" id="end"><img src="${logo}"><div class="url">dailymindchallenge.com</div>
  <div class="tag">Free · No download · No sign-up</div><div class="pill">New puzzle every morning ☀️</div></div>
<div class="catbox" id="catbox">${catRigSvg}</div>
<div class="name">🐾 ${cat.name || 'Biscuit'}</div>
<div class="bubble" id="bubble"><span id="say"></span></div>
<script>
const TL = ${JSON.stringify(timeline)};
const board = document.getElementById('board');
const cells = [];
for (let i = 0; i < 81; i++) {
  const r = Math.floor(i / 9), c = i % 9;
  const el = document.createElement('div');
  el.className = 'cell';
  el.style.left = c * 100 + 'px'; el.style.top = r * 100 + 'px';
  el.innerHTML = '<div class="hl"></div><div class="flash"></div><div class="notes"></div><div class="ring"></div><span class="num"></span>';
  board.appendChild(el);
  cells.push(el);
}
for (let k = 1; k < 9; k++) {
  const thick = k % 3 === 0, w = thick ? 6 : 2;
  for (const v of [true, false]) {
    const l = document.createElement('div');
    l.className = 'line' + (thick ? ' thick' : '');
    if (v) Object.assign(l.style, { left: k * 100 - w / 2 + 'px', top: 0, width: w + 'px', height: '900px' });
    else Object.assign(l.style, { top: k * 100 - w / 2 + 'px', left: 0, height: w + 'px', width: '900px' });
    board.appendChild(l);
  }
}
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
function inUnit(i, hl) {
  if (!hl) return false;
  const r = Math.floor(i / 9), c = i % 9, b = 3 * Math.floor(r / 3) + Math.floor(c / 3);
  return (hl.rows || []).includes(r) || (hl.cols || []).includes(c) || (hl.boxes || []).includes(b);
}
window.render = (t) => {
  const seg = TL.segs.find((s, k) => t >= s.start && t < (TL.segs[k + 1]?.start ?? 1e9)) || null;
  const segIn = seg ? ease((t - seg.start) / 0.3) : 0;
  // Board intro.
  const bi = ease(t / 0.6);
  board.style.transform = 'scale(' + (0.92 + 0.08 * bi) + ')';
  board.style.opacity = bi;
  // Cells.
  const placed = new Map();
  for (const f of TL.fills) if (t >= f.t) placed.set(f.i, f);
  for (let i = 0; i < 81; i++) {
    const el = cells[i], f = placed.get(i);
    const num = el.querySelector('.num');
    if (TL.grid[i]) { num.textContent = TL.grid[i]; el.classList.remove('user'); num.style.transform = ''; }
    else if (f) {
      num.textContent = f.d; el.classList.add('user');
      const a = clamp((t - f.t) / 0.28);
      num.style.transform = 'scale(' + (1.7 - 0.7 * ease(a)) + ')';
      el.querySelector('.flash').style.opacity = 0.9 * (1 - clamp((t - f.t) / 0.7));
    } else { num.textContent = ''; el.querySelector('.flash').style.opacity = 0; }
    if (!f) el.querySelector('.flash').style.opacity = 0;
    el.querySelector('.hl').style.opacity = seg && inUnit(i, seg.hl) ? 0.85 * segIn : 0;
    const note = seg && !f && (seg.notes || []).find((n) => n.cell[0] * 9 + n.cell[1] === i);
    const notesEl = el.querySelector('.notes');
    notesEl.innerHTML = note ? note.digits.map((d) => '<span>' + d + '</span>').join('') : '';
    notesEl.style.opacity = note ? segIn : 0;
    const ring = seg && (seg.circle || []).some((c) => c[0] * 9 + c[1] === i);
    const ringEl = el.querySelector('.ring');
    const ra = ring ? ease((t - seg.start - 0.3) / 0.35) : 0;
    ringEl.style.opacity = ra; ringEl.style.transform = 'scale(' + (1.4 - 0.4 * ra) + ')';
  }
  // Badges.
  const ff = seg && seg.fastForward;
  document.getElementById('badge').style.opacity = ff ? 0.75 + 0.25 * Math.sin(t * 8) : 0;
  const turn = seg && seg.yourTurn;
  const left = TL.grid.filter((v, i) => !v && !placed.has(i)).length;
  document.getElementById('turnText').textContent = '🧩 ' + left + ' squares left: your move!';
  const tu = turn ? ease((t - seg.start) / 0.4) : 0;
  const turnEl = document.getElementById('turn');
  turnEl.style.opacity = tu; turnEl.style.transform = 'scale(' + (0.8 + 0.2 * tu) + ')';
  // End card.
  const endA = seg && seg.endCard ? ease((t - seg.start) / 0.5) : 0;
  document.getElementById('end').style.opacity = endA;
  board.style.opacity = bi * (1 - endA);
  document.getElementById('head').style.opacity = 1 - endA;
  // Cat: breathing, real lip sync, gaze, blinks, ears, pointing paw, tail.
  const fi = Math.round(t * TL.fps);
  let open = 0; for (let k = 0; k < 3; k++) open = Math.max(open, (TL.env[fi - k] || 0) * (1 - k * 0.3));
  const talking = seg && t < seg.talkEnd;
  const lookBoard = seg && (seg.hl || seg.fills || seg.circle || seg.fastForward) && !seg.endCard;
  const $ = (id) => document.getElementById(id);
  const pop = ease(t / 0.6);
  $('catbox').style.transform = 'translateY(' + (1 - pop) * 260 + 'px)';
  $('body').setAttribute('transform', 'translate(100 244) scale(1 ' + (1 + 0.012 * Math.sin(t * 2.4)) + ') translate(-100 -244)');
  $('tail').setAttribute('transform', 'rotate(' + (Math.sin(t * 1.7) * 7 + Math.sin(t * 4.1) * 2) + ' 140 232)');
  // Head: small turns while talking, nods on loud syllables, leans toward the board when looking at it.
  const nod = open * 2.2;
  const tilt = (lookBoard ? 5 : 0) + (talking ? Math.sin(t * 2.1) * 2.5 + Math.sin(t * 5.3) * 1 : Math.sin(t * 0.9) * 1.5);
  $('catHead').setAttribute('transform', 'translate(0 ' + (nod + Math.sin(t * 2.4) * 0.8) + ') rotate(' + tilt + ' 100 118)');
  // Mouth follows the voice loudness.
  const m = $('mouthOpen');
  m.setAttribute('opacity', open > 0.08 ? 1 : 0);
  m.setAttribute('transform', 'translate(50 70) scale(' + (0.7 + 0.4 * open) + ' ' + (0.2 + 1.3 * open) + ') translate(-50 -70)');
  // Eyes: look at the board (up-right) or at the viewer, with small glances; blink every few seconds.
  const gx = lookBoard ? 2.2 : Math.sin(t * 0.7) * 0.8, gy = lookBoard ? -2.2 : 0.3;
  const blinkT = (t + 0.4) % 3.7, blink = blinkT < 0.16 ? 1 - Math.abs(blinkT - 0.08) / 0.08 : 0;
  const smug = seg && seg.eyes === 'smug';
  for (const [id, cx] of [['eyeL', 35], ['eyeR', 65]]) {
    const e = $(id);
    e.querySelector('.pupil').setAttribute('transform', 'translate(' + gx + ' ' + gy + ')');
    e.setAttribute('transform', 'translate(' + cx + ' 51) scale(1 ' + Math.max(0.08, 1 - blink) + ') translate(' + -cx + ' -51)');
    e.querySelector('.lid').setAttribute('opacity', smug ? 1 : 0);
  }
  // Ear twitches.
  const tw = (t % 4.3) < 0.22 ? Math.sin(((t % 4.3) / 0.22) * Math.PI) * -12 : 0;
  $('earL').setAttribute('transform', 'rotate(' + tw + ' 30 40)');
  const tw2 = ((t + 2) % 5.1) < 0.22 ? Math.sin((((t + 2) % 5.1) / 0.22) * Math.PI) * 12 : 0;
  $('earR').setAttribute('transform', 'rotate(' + tw2 + ' 70 40)');
  // Arm: points at the board when explaining, taps each number in, waves at the end.
  let arm = 0;
  const bump = (a, b) => ease((t - a) / 0.3) * (1 - ease((t - b) / 0.3));
  if (seg && (seg.hl || seg.circle) && !seg.fills && !seg.fastForward) arm = -120 * bump(seg.start + 0.15, seg.talkEnd - 0.1);
  for (const f of TL.fills) if (!f.fast) arm = Math.min(arm, -135 * bump(f.t - 0.55, f.t + 0.35) + (t > f.t - 0.1 && t < f.t + 0.1 ? 12 : 0));
  if (seg && seg.fastForward) arm = -125 * bump(seg.start, seg.ffEnd - 0.2) + Math.sin(t * 22) * 9 * bump(seg.start, seg.ffEnd - 0.2);
  if (seg && (seg.endCard || seg.yourTurn)) arm = -150 * bump(seg.start + 0.2, seg.end + 5) + Math.sin(t * 9) * 16 * bump(seg.start + 0.2, seg.end + 5);
  $('arm').setAttribute('transform', 'rotate(' + arm + ' 130 166)');
  // Speech bubble.
  const bubble = document.getElementById('bubble');
  document.getElementById('say').textContent = seg ? seg.text : '';
  bubble.style.opacity = seg ? segIn : 0;
  bubble.style.transform = 'translateY(' + (1 - segIn) * 30 + 'px)';
};
</script></body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.setContent(html);
const frames = Math.ceil(total * FPS);
for (let f = 0; f < frames; f++) {
    await page.evaluate((x) => window.render(x), f / FPS);
    await page.screenshot({ path: join(work, 'frames', `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
}
// Cover picture: the top-middle box lesson, or 4 s in.
const coverSeg = segs.find((s) => s.circle) || segs[1];
await page.evaluate((x) => window.render(x), coverSeg.start + 1.2);
if (cfg.coverText) await page.evaluate((s) => { document.getElementById('say').textContent = s; document.getElementById('mouthOpen').setAttribute('opacity', 0); }, cfg.coverText);
const cover = resolve(outPath).replace(/\.mp4$/i, '') + '-cover.jpg';
await page.screenshot({ path: cover, type: 'jpeg', quality: 92 });
await browser.close();

// ---- 4. Video ----------------------------------------------------------------------------------------
run('ffmpeg', ['-y', '-framerate', String(FPS), '-i', join(work, 'frames', '%05d.jpg'), '-i', audio,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'copy', '-shortest', '-movflags', '+faststart', resolve(outPath)]);
rmSync(work, { recursive: true, force: true });
console.log(`Wrote ${resolve(outPath)} (${frames} frames) and ${cover}`);
