// Makes a short vertical (1080×1920) cartoon sketch with Penny, our puzzle-loving cartoon character, for
// Facebook Reels: relatable puzzle moments ("just ONE quick Sudoku…") in big yellow captions, ending on
// the site address. Penny is drawn in code (no image files), so her mouth follows the voice, she blinks,
// changes expression and pose, and the wall clock can race forward.
//
//   cd tools && node make-cartoon-video.mjs video-scripts/<sketch>.json "<output .mp4>"
//
// The .json lists scenes: what Penny says (macOS `say`; first installed voice from `voice`), the caption,
// her expression (happy, puzzled, shock, aha, smug), pose (hold, cheeks, wave), the clock time
// (`clock` or `clock: [from, to]` to spin), whether the tea steams, the zoom and a sound (ding).
// Needs Playwright + system Chrome and ffmpeg. Output goes to OneDrive (marketing/videos/), never git.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { PENNY_JS } from './video-lib/penny.js';

const here = dirname(fileURLToPath(import.meta.url));
const [configPath, outPath] = process.argv.slice(2);
if (!configPath || !outPath) {
    console.error('Usage: node make-cartoon-video.mjs <sketch .json> <output .mp4>');
    process.exit(1);
}
const cfg = JSON.parse(readFileSync(resolve(configPath), 'utf8'));
const FPS = 30;
const GAP = 0.35;
const work = join(tmpdir(), `dmc-cartoon-${process.pid}`);
mkdirSync(join(work, 'frames'), { recursive: true });
mkdirSync(dirname(resolve(outPath)), { recursive: true });
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).toString();
const duration = (file) => parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

// ---- 1. Voice and timeline ---------------------------------------------------------------------------
const installed = run('say', ['-v', '?']).split('\n');
const voice = [].concat(cfg.voice || []).concat(['Samantha']).find((v) => installed.some((l) => l.startsWith(v + ' ')));
console.log(`Voice: ${voice}`);
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const scenes = [];
let t = 0.3;
cfg.scenes.forEach((s, n) => {
    const wav = join(work, `line${n}.aiff`);
    run('say', ['-v', voice, '-r', String(s.rate || cfg.rate || 170), '-o', wav, s.say]);
    const dur = duration(wav);
    const lead = s.lead ?? 0.25; // a beat before she speaks (time for the expression to land)
    const len = lead + dur + (s.hold ?? 0.5);
    const clock = s.clock ? [].concat(s.clock).map(toMin) : null;
    scenes.push({ ...s, wav, start: t, talkStart: t + lead, talkEnd: t + lead + dur, end: t + len, clock });
    t += len + GAP;
});
const total = t + 0.2;

// Voice loudness per frame (0..1) for the lip sync.
const RATE = 24000, PER = RATE / FPS;
const env = new Array(Math.ceil(total * FPS) + 2).fill(0);
for (const s of scenes) {
    const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', s.wav, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 });
    const n = pcm.length / 2;
    for (let f = 0; f * PER < n; f++) {
        let sum = 0, cnt = 0;
        for (let k = Math.floor(f * PER); k < Math.min(n, Math.floor((f + 1) * PER)); k++) { const v = pcm.readInt16LE(k * 2) / 32768; sum += v * v; cnt++; }
        const idx = Math.round(s.talkStart * FPS) + f;
        if (idx < env.length) env[idx] = Math.sqrt(sum / Math.max(1, cnt));
    }
}
const peak = Math.max(...env) || 1;
for (let i = 0; i < env.length; i++) env[i] = Math.min(1, env[i] / (peak * 0.7));

// ---- 2. Audio: voice + sound effects ---------------------------------------------------------------------
const sfx = {
    ding: ['sine=frequency=1568:duration=0.9', 'afade=t=out:st=0:d=0.9,volume=0.25'],
    tick: ['sine=frequency=2400:duration=0.025', 'afade=t=out:st=0:d=0.025,volume=0.35'],
    pop: ['sine=frequency=660:duration=0.12', 'afade=t=out:st=0:d=0.12,volume=0.3'],
};
const events = []; // { name, t }
for (const s of scenes) {
    if (s.sound) events.push({ name: s.sound, t: s.start + 0.05 });
    if (s.clock && s.clock.length === 2) for (let x = s.start + 0.1; x < s.end - 0.2; x += 0.12) events.push({ name: 'tick', t: x });
}
const inputs = [], parts = [];
scenes.forEach((s, k) => {
    inputs.push('-i', s.wav);
    parts.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=mono,adelay=delays=${Math.round(s.talkStart * 1000)}:all=1[v${k}]`);
});
const names = [...new Set(events.map((e) => e.name))];
names.forEach((name, j) => {
    const file = join(work, `${name}.wav`);
    run('ffmpeg', ['-y', '-f', 'lavfi', '-i', sfx[name][0], '-af', sfx[name][1], file]);
    inputs.push('-i', file);
    const evs = events.filter((e) => e.name === name);
    const idx = scenes.length + j;
    parts.push(`[${idx}:a]aformat=sample_rates=44100:channel_layouts=mono,asplit=${evs.length}${evs.map((_, k) => `[${name}${k}]`).join('')}`);
    evs.forEach((e, k) => parts.push(`[${name}${k}]adelay=delays=${Math.round(e.t * 1000)}:all=1[${name}d${k}]`));
});
const mixIns = [...scenes.map((_, k) => `[v${k}]`), ...names.flatMap((name) => events.filter((e) => e.name === name).map((_, k) => `[${name}d${k}]`))];
parts.push(`${mixIns.join('')}amix=inputs=${mixIns.length}:normalize=0,apad=whole_dur=${total.toFixed(2)}[out]`);
const audio = join(work, 'audio.m4a');
run('ffmpeg', ['-y', ...inputs, '-filter_complex', parts.join(';'), '-map', '[out]', '-c:a', 'aac', '-b:a', '160k', '-t', total.toFixed(2), audio]);

// ---- 3. Frames -----------------------------------------------------------------------------------------------
const logo = `data:image/png;base64,${readFileSync(join(here, '../src/assets/images/logo-header.png')).toString('base64')}`;
const TL = { fps: FPS, env, scenes: scenes.map(({ wav, say, ...s }) => s) };

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
* { margin: 0; box-sizing: border-box; }
body { width: 1080px; height: 1920px; overflow: hidden; position: relative; font-family: 'Avenir Next', 'Helvetica Neue', Arial, sans-serif; }
#cap { position: absolute; left: 70px; right: 70px; top: 1470px; background: #FFD83D; padding: 22px 34px; text-align: center;
       font-size: 84px; font-weight: 900; line-height: 1.08; color: #111; box-shadow: 0 10px 0 rgba(0,0,0,.18); }
#brand { position: absolute; left: 50%; top: 70px; transform: translateX(-50%); display: flex; align-items: center; gap: 16px;
         background: rgba(255,255,255,.92); padding: 10px 26px 10px 12px; border-radius: 50px; font-size: 36px; font-weight: 800; color: #3C3489;
         box-shadow: 0 6px 16px rgba(0,0,0,.12); white-space: nowrap; }
#brand img { width: 60px; height: 60px; }
.room [stroke="#1b1b1f"] { stroke: #6B5A50; stroke-width: 4; }
#name { position: absolute; left: 70px; top: 1400px; background: #534AB7; color: #fff; font-size: 34px; font-weight: 800; padding: 8px 24px; border-radius: 30px; }
</style></head><body>
<div id="stage"></div>
<div id="brand"><img src="${logo}">Daily Mind Challenge</div>
<div id="name">Penny</div>
<div id="cap"></div>
<script>
const TL = ${JSON.stringify(TL)};
${PENNY_JS}

function clockFace(min) {
  const h = (min / 60) % 12, m = min % 60;
  const ha = h * 30 - 90, ma = m * 6 - 90, cx = 870, cy = 470;
  const hand = (a, len, w) => '<path d="M' + cx + ' ' + cy + ' L' + (cx + len * Math.cos(a * Math.PI / 180)) + ' ' + (cy + len * Math.sin(a * Math.PI / 180)) + '" stroke="#2a2a2a" stroke-width="' + w + '" stroke-linecap="round"/>';
  let marks = '';
  for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; marks += '<path d="M' + (cx + 84 * Math.cos(a)) + ' ' + (cy + 84 * Math.sin(a)) + ' L' + (cx + 96 * Math.cos(a)) + ' ' + (cy + 96 * Math.sin(a)) + '" stroke="' + K + '" stroke-width="' + (i % 3 ? 4 : 9) + '"/>'; }
  return '<circle cx="' + cx + '" cy="' + cy + '" r="118" fill="#8A6A4A" stroke="' + K + '" stroke-width="8"/><circle cx="' + cx + '" cy="' + cy + '" r="104" fill="#FFFDF6"/>' + marks + hand(ha, 55, 12) + hand(ma, 82, 8) + '<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="' + K + '"/>';
}

function room(min, steam, t) {
  let stripes = '';
  for (let x = 20; x < 1080; x += 72) stripes += '<rect x="' + x + '" y="0" width="26" height="1180" fill="#E6DFF3" opacity=".6"/>';
  const st = steam ? '<g stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".9">'
    + [0, 1].map((k) => '<path d="M' + (880 + k * 36) + ' 1040 q-' + (14 + 6 * Math.sin(t * 3 + k)) + ' -24 0 -48 q14 -24 0 -48"/>').join('') + '</g>' : '';
  return '<rect width="1080" height="1920" fill="#F1ECF8"/>' + stripes
    + '<rect x="60" y="300" width="310" height="420" fill="#CDE9F5" stroke="#8A6A4A" stroke-width="18"/><path d="M215 300 V720 M60 510 H370" stroke="#8A6A4A" stroke-width="12"/>'
    + '<path d="M40 280 Q70 520 40 760 L110 760 Q90 520 120 280 Z M390 280 Q360 520 390 760 L320 760 Q340 520 310 280 Z" fill="#7FCBB0" stroke="' + K + '" stroke-width="6"/>'
    + '<path d="M30 280 H400" stroke="#8A6A4A" stroke-width="14" stroke-linecap="round"/>'
    + clockFace(min)
    + '<rect x="0" y="1500" width="1080" height="420" fill="#B98A5A"/><path d="M0 1610 H1080 M0 1720 H1080 M0 1830 H1080 M300 1500 V1610 M700 1610 V1720 M180 1720 V1830 M820 1500 V1610" stroke="#9C7148" stroke-width="5"/>'
    + '<path d="M840 1060 h120 v115 q0 22 -22 22 h-76 q-22 0 -22 -22 z" fill="#1D9E75" stroke="' + K + '" stroke-width="8"/><path d="M960 1085 q42 0 42 38 q0 38 -42 38" fill="none" stroke="' + K + '" stroke-width="8"/>'
    + '<text x="900" y="1140" text-anchor="middle" font-size="36" font-weight="900" fill="#fff" font-family="Avenir Next, Arial">I ♥</text><text x="900" y="1176" text-anchor="middle" font-size="21" font-weight="900" fill="#fff" font-family="Avenir Next, Arial">PUZZLES</text>'
    + st;
}


window.preview = (e, o, pose) => {
  document.getElementById('stage').innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">' + DEFS + '<g class="room">' + room(420, true, 0) + '</g>' + penny(e, o, 0, pose, 0.5) + '</svg>';
  document.getElementById('cap').style.opacity = 0;
};
window.render = (t) => {
  const s = TL.scenes.find((x, k) => t >= x.start && t < (TL.scenes[k + 1]?.start ?? 1e9)) || TL.scenes[0];
  const fi = Math.round(t * TL.fps);
  let o = 0; for (let k = 0; k < 3; k++) o = Math.max(o, (TL.env[fi - k] || 0) * (1 - k * 0.3));
  // Clock: fixed, or racing from one time to the next across the scene.
  const prevClock = TL.scenes.filter((x) => x.start <= t && x.clock).at(-1)?.clock;
  let min = prevClock ? prevClock[prevClock.length - 1] : 420;
  if (s.clock) min = s.clock.length === 2 ? lerp(s.clock[0], s.clock[1], ease((t - s.start) / Math.max(0.5, s.end - s.start - 0.2))) : s.clock[0];
  const bt = (t + 0.7) % 3.4, blink = bt < 0.16 ? 1 - Math.abs(bt - 0.08) / 0.08 : 0;
  // Punch-in zoom on each new scene (the usual cartoon-short cut).
  const z = s.zoom || 1, zin = ease((t - s.start) / 0.18);
  const zoom = lerp(TL.scenes[Math.max(0, TL.scenes.indexOf(s) - 1)].zoom || 1, z, zin);
  const steam = s.steam !== false;
  document.getElementById('stage').innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">'
    + DEFS + '<g transform="translate(600 820) scale(' + zoom + ') translate(-600 -820)"><g class="room">' + room(min, steam, t) + '<rect width="1080" height="1500" fill="url(#lightG)"/></g>' + penny(s.expr || 'happy', o, blink, s.pose, t) + '</g></svg>';
  const cap = document.getElementById('cap');
  const hh = Math.floor(min / 60), mm = Math.floor(min % 60);
  const clockText = ((hh + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0');
  cap.innerHTML = (s.caption || '').replace('{time}', clockText);
  const ci = ease((t - s.start) / 0.2);
  cap.style.transform = 'scale(' + (0.85 + 0.15 * ci) + ')';
  cap.style.opacity = s.caption ? 1 : 0;
};
</script></body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.setContent(html);
if (process.env.PREVIEW) {
    for (const [e, o, pose] of [['happy', 0, 'hold'], ['happy', 0.7, 'hold'], ['puzzled', 0, 'hold'], ['shock', 0.3, 'cheeks'], ['aha', 0.4, 'hold'], ['smug', 0, 'wave']]) {
        await page.evaluate(([a, b, c]) => window.preview(a, b, c), [e, o, pose]);
        await page.screenshot({ path: join(process.env.PREVIEW, `${e}-${o}-${pose}.jpg`), type: 'jpeg', quality: 90 });
    }
    await browser.close();
    process.exit(0);
}
const frames = Math.ceil(total * FPS);
for (let f = 0; f < frames; f++) {
    await page.evaluate((x) => window.render(x), f / FPS);
    await page.screenshot({ path: join(work, 'frames', `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
}
const coverScene = scenes.find((s) => s.cover) || scenes[0];
await page.evaluate((x) => window.render(x), coverScene.start + 0.6);
const cover = resolve(outPath).replace(/\.mp4$/i, '') + '-cover.jpg';
await page.screenshot({ path: cover, type: 'jpeg', quality: 92 });
await browser.close();

run('ffmpeg', ['-y', '-framerate', String(FPS), '-i', join(work, 'frames', '%05d.jpg'), '-i', audio,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'copy', '-shortest', '-movflags', '+faststart', resolve(outPath)]);
rmSync(work, { recursive: true, force: true });
console.log(`Wrote ${resolve(outPath)} (${frames} frames, ${total.toFixed(1)} s) and ${cover}`);
