// Makes a vertical (1080×1920) "How to play" video for one of our games: Penny (our cartoon presenter,
// video-lib/penny.js) explains the rules beside an animated demo board, shows the game modes and ends
// on the game's address. For Facebook/Instagram Reels, YouTube Shorts, TikTok and Pinterest.
//
//   cd tools && node make-howto-video.mjs video-scripts/howto-<game>.json "<output .mp4>"
//   PREVIEW=<folder> node make-howto-video.mjs <json> x.mp4   (stills of each segment, no video)
//
// The .json has the game, its colours, demo puzzle data and the segments: what Penny says, the caption,
// her expression and pose, and what the board shows (see video-lib/howto-boards.js). Any `at` (or
// `...At`) time in a segment is a fraction of that line's speech: 0 = she starts, 1 = she stops
// (above 1 runs on after she stops). Needs Playwright + system Chrome and ffmpeg. Output goes to
// OneDrive (marketing/videos/), never git; a cover picture is written next to the video.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { PENNY_JS } from './video-lib/penny.js';
import { BOARDS_JS } from './video-lib/howto-boards.js';
import { FPS, pickVoice, speak, envelope, mixAudio, renderFrames, encode } from './video-lib/media.mjs';
import { catSvg, COAT_IDS } from '../src/js/games/pounce/pounce-cats.js';

const here = dirname(fileURLToPath(import.meta.url));
const [configPath, outPath] = process.argv.slice(2);
if (!configPath || !outPath) {
    console.error('Usage: node make-howto-video.mjs <howto .json> <output .mp4>');
    process.exit(1);
}
const cfg = JSON.parse(readFileSync(resolve(configPath), 'utf8'));
const GAP = 0.3;
const work = join(tmpdir(), `dmc-howto-${process.pid}`);
mkdirSync(join(work, 'frames'), { recursive: true });
mkdirSync(dirname(resolve(outPath)), { recursive: true });

// ---- 1. Voice and timeline ---------------------------------------------------------------------------
const voice = pickVoice(cfg.voice);
console.log(`Voice: ${voice}`);
const DEFAULT_SOUND = { sudoku: 'pop', wordle: 'flip', connections: 'tap', wordsearch: 'pop', quilt: 'pop', pounce: 'pop' };
const segs = [];
const events = [];
let t = 0.5;
cfg.segments.forEach((s, n) => {
    const { wav, dur } = speak(s.say, { voice, rate: s.rate || cfg.rate || 170, work, name: `line${n}` });
    const talkStart = t + (s.lead ?? 0.2);
    let last = talkStart + dur;
    // Turn every `at` / `...At` fraction into seconds; note sounds.
    const conv = (o) => {
        if (Array.isArray(o)) return o.map(conv);
        if (!o || typeof o !== 'object') return o;
        const out = {};
        for (const [k, v] of Object.entries(o)) {
            if ((k === 'at' || /At$/.test(k)) && typeof v === 'number') { out[k] = talkStart + v * dur; last = Math.max(last, out[k]); }
            else out[k] = conv(v);
        }
        if (typeof out.at === 'number' && out.sound !== 'none') events.push({ name: out.sound || DEFAULT_SOUND[cfg.game], t: out.at });
        return out;
    };
    const show = conv(s.show || {});
    const modes = conv(s.modes || null);
    // Word games: a tick per typed letter and a flip per revealed tile.
    for (const g of show.guesses || []) {
        [...g.word].forEach((_, i) => {
            events.push({ name: 'tick', t: g.at + i * 0.13 });
            if (g.revealAt) events.push({ name: 'flip', t: g.revealAt + i * 0.3 });
        });
    }
    const end = Math.max(talkStart + dur + (s.hold ?? 0.35), last + (s.after ?? 0.7));
    segs.push({ ...s, show, modes, wav, start: t, talkStart, talkEnd: talkStart + dur, end });
    if (s.sound) events.push({ name: s.sound, t: t + 0.05 });
    t = end + GAP;
});
const total = t + 0.2;
const lines = segs.map((s) => ({ wav: s.wav, at: s.talkStart }));
const env = envelope(lines, total);
console.log(`Length ${total.toFixed(1)} s, ${segs.length} lines`);

// ---- 2. Audio --------------------------------------------------------------------------------------------
const audio = process.env.PREVIEW ? null : mixAudio(work, lines, events, total);

// ---- 3. Frames -------------------------------------------------------------------------------------------
const logo = `data:image/png;base64,${readFileSync(join(here, '../src/assets/images/logo-header.png')).toString('base64')}`;
const cats = cfg.game === 'pounce' ? Object.fromEntries(COAT_IDS.map((c) => [c, catSvg({ coat: c, eyes: 'smug' })])) : {};
const [c1, c2] = cfg.theme || ['#534AB7', '#3C3489'];
const TL = { fps: FPS, env, total, data: cfg.data || {}, game: cfg.game, segs: segs.map(({ wav, say, ...s }) => s) };

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
* { margin: 0; box-sizing: border-box; }
body { width: 1080px; height: 1920px; overflow: hidden; position: relative; font-family: 'Avenir Next', 'Helvetica Neue', Arial, sans-serif;
       background: linear-gradient(165deg, ${c1} 0%, ${c2} 100%); }
.dots { position: absolute; inset: 0; opacity: .08; background-image: radial-gradient(#fff 3px, transparent 3px); background-size: 54px 54px; }
#brand { position: absolute; left: 50%; top: 48px; transform: translateX(-50%); display: flex; align-items: center; gap: 14px;
         background: rgba(255,255,255,.94); padding: 8px 24px 8px 10px; border-radius: 50px; font-size: 32px; font-weight: 800; color: #3C3489;
         box-shadow: 0 6px 16px rgba(0,0,0,.15); white-space: nowrap; }
#brand img { width: 52px; height: 52px; }
#head { position: absolute; top: 132px; left: 0; right: 0; text-align: center; color: #fff; }
#head .k { font-size: 38px; font-weight: 800; letter-spacing: 8px; opacity: .9; }
#head h1 { font-size: 112px; font-weight: 900; line-height: 1; margin-top: 4px; text-shadow: 0 6px 18px rgba(0,0,0,.22); }
#board { position: absolute; left: 60px; top: 330px; width: 960px; height: 950px; }
#over { position: absolute; left: 60px; top: 330px; width: 960px; height: 950px; display: flex; align-items: center; justify-content: center; }
.modes { width: 900px; background: #fff; border-radius: 34px; padding: 44px 48px; box-shadow: 0 24px 60px rgba(0,0,0,.28); }
.modes h2 { font-size: 54px; font-weight: 900; color: #1C1B3A; margin-bottom: 26px; }
.mode { display: flex; gap: 26px; align-items: center; padding: 22px 0; border-top: 3px solid #EEEDFE; }
.mode .i { width: 96px; height: 96px; border-radius: 24px; display: flex; align-items: center; justify-content: center; font-size: 54px; flex: none; }
.mode b { display: block; font-size: 46px; color: #1C1B3A; }
.mode span { font-size: 34px; color: #5F5E5A; font-weight: 600; }
.end { text-align: center; color: #fff; }
.end img { width: 240px; height: 240px; background: #fff; border-radius: 52px; padding: 20px; box-shadow: 0 20px 50px rgba(0,0,0,.3); }
.end .url { font-size: 52px; font-weight: 900; margin-top: 44px; }
.end .tag { font-size: 42px; font-weight: 700; margin-top: 20px; opacity: .95; }
.end .pill { display: inline-block; margin-top: 44px; background: #FFC22E; color: #1C1B3A; font-size: 46px; font-weight: 900; padding: 18px 44px; border-radius: 60px; }
#penny { position: absolute; left: 0px; top: 1296px; width: 440px; height: 660px; }
#glow { position: absolute; left: -40px; top: 1330px; width: 560px; height: 620px; background: radial-gradient(closest-side, rgba(255,255,255,.55), rgba(255,255,255,0)); }
#name { position: absolute; left: 430px; top: 1318px; background: #FFC22E; color: #1C1B3A; font-size: 32px; font-weight: 900; padding: 6px 24px; border-radius: 30px; z-index: 3; }
#bubble { position: absolute; left: 410px; right: 70px; top: 1340px; min-height: 270px; background: #fff; border-radius: 34px; padding: 40px 38px 34px;
          font-size: 48px; line-height: 1.18; font-weight: 800; color: #1C1B3A; box-shadow: 0 18px 40px rgba(0,0,0,.25); display: flex; align-items: center; }
#bubble:before { content: ''; position: absolute; left: -32px; top: 130px; border: 22px solid transparent; border-right: 32px solid #fff; border-left-width: 0; }
#bubble em { font-style: normal; color: #534AB7; }
${cfg.css || ''}
</style></head><body>
<div class="dots"></div>
<div id="brand"><img src="${logo}">Daily Mind Challenge</div>
<div id="head"><div class="k">HOW TO PLAY</div><h1>${cfg.title}</h1></div>
<div id="board"></div>
<div id="over"></div>
<div id="glow"></div>
<div id="penny"></div>
<div id="name">Penny</div>
<div id="bubble"><span id="say"></span></div>
<script>
const TL = ${JSON.stringify(TL)};
const CATS = ${JSON.stringify(cats)};
const LOGO = '${logo}';
const PATH = '${cfg.path || ''}';
${PENNY_JS}
${BOARDS_JS}
const segAt = (t) => { let k = 0; for (let i = 0; i < TL.segs.length; i++) if (t >= TL.segs[i].start) k = i; return k; };
function modesCard(seg, t) {
  const m = seg.modes;
  return '<div class="modes"><h2>' + (m.title || 'Ways to play') + '</h2>' + m.items.map((x) => {
    const a = ease((t - x.at) / 0.35);
    return '<div class="mode" style="opacity:' + a + ';transform:translateX(' + (1 - a) * 60 + 'px)"><div class="i" style="background:' + (x.bg || '#EEEDFE') + '">' + x.icon + '</div><div><b>' + x.name + '</b><span>' + x.desc + '</span></div></div>';
  }).join('') + '</div>';
}
function endCard() {
  return '<div class="end"><img src="' + LOGO + '"><div class="url">dailymindchallenge.com' + PATH + '</div>'
    + '<div class="tag">Free · No download · No sign-up</div><div class="pill">' + (TL.data.endPill || 'New puzzle every day ☀️') + '</div></div>';
}
function scene(t, stillMode) {
  const k = segAt(t), seg = TL.segs[k];
  const segIn = ease((t - seg.start) / 0.3);
  const ctx = { t, k, seg, segs: TL.segs, data: TL.data, segIn };
  // Board, or a full card (modes / end) over it.
  const card = seg.modes ? 'modes' : seg.endCard ? 'end' : null;
  const prevCard = k > 0 && (TL.segs[k - 1].modes || TL.segs[k - 1].endCard);
  const cardIn = card ? (prevCard ? 1 : ease((t - seg.start) / 0.4)) : 0;
  const boardIn = ease((t - 0.1) / 0.5);
  const board = document.getElementById('board');
  board.innerHTML = BOARDS[TL.game](ctx);
  board.style.opacity = boardIn * (1 - cardIn);
  board.style.transform = 'scale(' + (0.9 + 0.1 * boardIn) + ')';
  const over = document.getElementById('over');
  over.innerHTML = card === 'modes' ? modesCard(seg, t) : card === 'end' ? endCard() : '';
  over.style.opacity = cardIn;
  over.style.transform = 'scale(' + (0.92 + 0.08 * cardIn) + ')';
  document.getElementById('head').style.opacity = seg.endCard ? 1 - cardIn : 1;
  // Penny.
  const fi = Math.round(t * TL.fps);
  let o = 0; for (let j = 0; j < 3; j++) o = Math.max(o, (TL.env[fi - j] || 0) * (1 - j * 0.3));
  if (stillMode) o = 0;
  const bt = (t + 0.7) % 3.6, blink = bt < 0.16 ? 1 - Math.abs(bt - 0.08) / 0.08 : 0;
  const pop = ease((t - 0.05) / 0.5);
  document.getElementById('penny').innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="320 420 580 870" width="440" height="660" style="overflow:visible">'
    + DEFS + penny(seg.expr || 'happy', o, blink, seg.pose || 'hold', t, { desk: false }) + '</svg>';
  document.getElementById('penny').style.transform = 'translateY(' + (1 - pop) * 300 + 'px)';
  // Caption bubble.
  const bubble = document.getElementById('bubble');
  document.getElementById('say').innerHTML = seg.text || '';
  bubble.style.opacity = seg.text ? segIn : 0;
  bubble.style.transform = 'translateY(' + (1 - segIn) * 24 + 'px)';
}
window.render = (t) => scene(t, false);
window.still = (t) => scene(t, true);
</script></body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.setContent(html);
if (process.env.PREVIEW) {
    mkdirSync(process.env.PREVIEW, { recursive: true });
    for (const [k, s] of segs.entries()) {
        await page.evaluate((x) => window.render(x), Math.min(s.end - 0.05, Math.max(s.talkEnd, s.start + 1.2)));
        await page.screenshot({ path: join(process.env.PREVIEW, `${cfg.game}-${String(k).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80 });
    }
    await browser.close();
    rmSync(work, { recursive: true, force: true });
    console.log(`Stills in ${process.env.PREVIEW}`);
    process.exit(0);
}
const frames = await renderFrames(page, total, work, (f, n) => console.log(`  frame ${f}/${n}`));
const coverSeg = segs.find((s) => s.cover) || segs[1];
await page.evaluate((x) => window.still(x), Math.min(coverSeg.end - 0.05, coverSeg.talkEnd));
if (cfg.coverText) await page.evaluate((s) => { document.getElementById('say').innerHTML = s; document.getElementById('bubble').style.opacity = 1; document.getElementById('bubble').style.transform = ''; }, cfg.coverText);
const cover = resolve(outPath).replace(/\.mp4$/i, '') + '-cover.jpg';
await page.screenshot({ path: cover, type: 'jpeg', quality: 92 });
await browser.close();
encode(work, audio, resolve(outPath));
rmSync(work, { recursive: true, force: true });
console.log(`Wrote ${resolve(outPath)} (${frames} frames, ${total.toFixed(1)} s) and ${cover}`);
