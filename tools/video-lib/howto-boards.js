// Demo boards for the "How to play" videos (make-howto-video.mjs). Browser code, injected as text.
// BOARDS[game](ctx) returns the board's HTML for time ctx.t, drawn in a 960×950 box in the site's
// own colours. ctx = { t, k, seg, segs, data, segIn }. All `at` times are already in seconds.
//
// What a segment's `show` can hold, per game:
//   sudoku      hl {rows, cols, boxes}, fills [{cell:[r,c], at}], select [r,c], pad, key, notes [{cell, digits}],
//               ring [[r,c]], wrong {cell, d, at, fixAt}
//   wordle      guesses [{word, at, revealAt}], focus {row, cols}, win {at}
//   connections select {words, at}, submit {at, result: "one"|"ok", group}, solve [{group, at}], shuffle {at, order}
//   wordsearch  find [{word, at}], hl {word}
//   quilt       draw [{rect:[x,y,w,h], at}], err {rect, at, goneAt}, ring [[x,y]], reveal {at}
//   pounce      cats [{cell:[r,c], at}], x [{cells, at}], hiss {cell, at}, hl {rows, cols, region, cells}, touch {cell}
// Persistent things (fills, guesses, finds, rectangles, cats, ✕s, solved groups) carry over from earlier
// segments once their time has passed; highlights only show in their own segment.
export const BOARDS_JS = String.raw`
const acts = (ctx, key) => ctx.segs.slice(0, ctx.k + 1).flatMap((s) => [].concat((s.show || {})[key] || []));
const fired = (ctx, key) => acts(ctx, key).filter((a) => a.at === undefined || ctx.t >= a.at);
const cur = (ctx, key) => (ctx.seg.show || {})[key];
const popScale = (t, at) => 1.6 - 0.6 * ease((t - at) / 0.28);
const BOARDS = {};

// ---------------------------------------------------------------- Sudoku
BOARDS.sudoku = (ctx) => {
  const { t, data, segIn } = ctx;
  const S = 92, off = (960 - S * 9) / 2;
  const fills = new Map(); for (const f of fired(ctx, 'fills')) fills.set(f.cell[0] * 9 + f.cell[1], f);
  const hl = cur(ctx, 'hl'), sel = cur(ctx, 'select'), notes = cur(ctx, 'notes') || [], ring = cur(ctx, 'ring') || [], wrong = cur(ctx, 'wrong');
  const inHl = (r, c) => hl && ((hl.rows || []).includes(r) || (hl.cols || []).includes(c) || (hl.boxes || []).includes(3 * Math.floor(r / 3) + Math.floor(c / 3)));
  let h = '<div style="position:absolute;left:' + off + 'px;top:0;width:' + S * 9 + 'px;height:' + S * 9 + 'px;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.28)">';
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9, g = +data.puzzle[i], f = fills.get(i);
    let bg = 'transparent', txt = '', style = 'color:#2C2C2A;font-weight:600';
    if (inHl(r, c)) bg = 'rgba(255,229,138,' + 0.9 * segIn + ')';
    if (sel && sel[0] === r && sel[1] === c) bg = '#C9C4F5';
    if (g) txt = g;
    else if (f) { txt = data.solution[i]; style = 'color:#534AB7;font-weight:800;transform:scale(' + popScale(t, f.at) + ')'; if (t - f.at < 0.7) bg = 'rgba(127,224,184,' + (1 - (t - f.at) / 0.7) + ')'; }
    else if (wrong && wrong.cell[0] === r && wrong.cell[1] === c && t >= wrong.at && !(wrong.fixAt && t >= wrong.fixAt)) { txt = wrong.d; style = 'color:#C0392B;font-weight:800;transform:scale(' + popScale(t, wrong.at) + ')'; bg = '#FCEBE9'; }
    const note = !g && !f && notes.find((n) => n.cell[0] === r && n.cell[1] === c);
    let inner = '<span style="display:inline-block;' + style + '">' + txt + '</span>';
    if (note) inner = '<div style="position:absolute;inset:4px;display:grid;grid-template-columns:repeat(3,1fr);font-size:24px;font-weight:800;color:#7F77DD;opacity:' + segIn + '">' + [1,2,3,4,5,6,7,8,9].map((d) => '<span style="text-align:center">' + (note.digits.includes(d) ? d : '') + '</span>').join('') + '</div>';
    const isRing = ring.some((x) => x[0] === r && x[1] === c);
    if (isRing) inner += '<div style="position:absolute;inset:6px;border:7px solid #E8556D;border-radius:50%;opacity:' + ease((t - ctx.seg.talkStart - 0.2) / 0.3) + '"></div>';
    h += '<div style="position:absolute;left:' + c * S + 'px;top:' + r * S + 'px;width:' + S + 'px;height:' + S + 'px;background:' + bg + ';display:flex;align-items:center;justify-content:center;font-size:56px">' + inner + '</div>';
  }
  for (let k = 1; k < 9; k++) {
    const w = k % 3 ? 2 : 6, col = k % 3 ? '#D3D1C7' : '#2C2C2A';
    h += '<div style="position:absolute;left:' + (k * S - w / 2) + 'px;top:0;width:' + w + 'px;height:100%;background:' + col + '"></div>';
    h += '<div style="position:absolute;top:' + (k * S - w / 2) + 'px;left:0;height:' + w + 'px;width:100%;background:' + col + '"></div>';
  }
  h += '</div>';
  // Number pad (shown when the segment explains the controls).
  const pad = cur(ctx, 'pad');
  if (pad) {
    const key = cur(ctx, 'key');
    h += '<div style="position:absolute;left:' + off + 'px;top:' + (S * 9 + 30) + 'px;width:' + S * 9 + 'px;display:flex;gap:8px;opacity:' + segIn + '">';
    for (let d = 1; d <= 9; d++) {
      const on = key && key.d === d && t >= key.at - 0.15 && t < key.at + 0.35;
      h += '<div style="flex:1;height:96px;border-radius:14px;background:' + (on ? '#534AB7' : '#fff') + ';color:' + (on ? '#fff' : '#534AB7') + ';font-size:50px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px rgba(0,0,0,.18);transform:scale(' + (on ? 1.08 : 1) + ')">' + d + '</div>';
    }
    h += '</div>';
  }
  return h;
};

// ---------------------------------------------------------------- Wordle
function wordleStates(guess, answer) {
  const st = Array(5).fill('absent'), left = {};
  for (let i = 0; i < 5; i++) { if (guess[i] === answer[i]) st[i] = 'correct'; else left[answer[i]] = (left[answer[i]] || 0) + 1; }
  for (let i = 0; i < 5; i++) if (st[i] !== 'correct' && left[guess[i]]) { st[i] = 'present'; left[guess[i]]--; }
  return st;
}
const WCOL = { correct: '#1D9E75', present: '#D8A030', absent: '#888780' };
BOARDS.wordle = (ctx) => {
  const { t, data } = ctx;
  const T = 98, G = 10, gw = 5 * T + 4 * G, off = (960 - gw) / 2;
  const guesses = acts(ctx, 'guesses').filter((g) => t >= g.at);
  const focus = cur(ctx, 'focus'), win = fired(ctx, 'win')[0];
  const keyState = {};
  let h = '';
  for (let r = 0; r < 6; r++) {
    const g = guesses[r];
    const st = g ? wordleStates(g.word, data.answer) : null;
    for (let c = 0; c < 5; c++) {
      let letter = '', bg = '#fff', border = '#D3D1C7', color = '#2C2C2A', sy = 1, ty = 0, sc = 1;
      if (g && t >= g.at + c * 0.13) { letter = g.word[c]; border = '#888780'; sc = t < g.at + c * 0.13 + 0.12 ? 1.1 : 1; }
      if (g && g.revealAt !== undefined) {
        const ft = (t - (g.revealAt + c * 0.3)) / 0.3;
        if (ft >= 0) {
          sy = Math.abs(Math.cos(Math.min(1, ft) * Math.PI));
          if (ft >= 0.5) { bg = WCOL[st[c]]; border = bg; color = '#fff'; const k = g.word[c]; const rank = { absent: 0, present: 1, correct: 2 }; if (!(k in keyState) || rank[st[c]] > rank[keyState[k]]) keyState[k] = st[c]; }
        }
      }
      if (win && r === guesses.length - 1 && t >= win.at) ty = -28 * Math.max(0, Math.sin(Math.min(1, (t - win.at - c * 0.1) / 0.35) * Math.PI));
      const ring = focus && focus.row === r && focus.cols.includes(c);
      h += '<div style="position:absolute;left:' + (off + c * (T + G)) + 'px;top:' + (r * (T + G)) + 'px;width:' + T + 'px;height:' + T + 'px;background:' + bg + ';border:4px solid ' + border + ';border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:56px;font-weight:900;color:' + color + ';transform:translateY(' + ty + 'px) scale(' + sc + ',' + (sy * sc) + ');'
        + (ring ? 'box-shadow:0 0 0 8px #FFC22E, 0 0 26px 8px rgba(255,194,46,' + (0.5 + 0.4 * Math.sin(t * 8)) + ');' : '') + (focus && focus.row === r && !ring ? 'opacity:.45;' : '') + '">' + letter + '</div>';
    }
  }
  // On-screen keyboard, coloured by what the guesses revealed.
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', '+ZXCVBNM<'];
  const KW = 84, KH = 92, KG = 8, top = 6 * (T + G) + 26;
  rows.forEach((row, ri) => {
    const keys = [...row];
    const widths = keys.map((k) => (k === '+' || k === '<' ? KW * 1.5 : KW));
    const rw = widths.reduce((a, b) => a + b, 0) + KG * (keys.length - 1);
    let x = (960 - rw) / 2;
    keys.forEach((k, i) => {
      const s = keyState[k];
      const enter = k === '+' && guesses.some((g) => g.revealAt !== undefined && t >= g.revealAt - 0.35 && t < g.revealAt);
      const bg = enter ? '#534AB7' : s ? WCOL[s] : '#fff', col = s || enter ? '#fff' : '#2C2C2A';
      h += '<div style="position:absolute;left:' + x + 'px;top:' + (top + ri * (KH + KG)) + 'px;width:' + widths[i] + 'px;height:' + KH + 'px;background:' + bg + ';color:' + col + ';border-radius:10px;font-size:' + (k === '+' ? 26 : 38) + 'px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,.15)">' + (k === '+' ? 'ENTER' : k === '<' ? '⌫' : k) + '</div>';
      x += widths[i] + KG;
    });
  });
  if (win && t >= win.at + 0.5) {
    const a = ease((t - win.at - 0.5) / 0.3);
    h += '<div style="position:absolute;left:0;right:0;top:' + (guesses.length * (T + G) + 4) + 'px;text-align:center;opacity:' + a + '"><span style="background:#1C1B3A;color:#fff;font-size:40px;font-weight:800;padding:12px 30px;border-radius:14px">' + (win.text || 'Solved! 🎉') + '</span></div>';
  }
  return h;
};

// ---------------------------------------------------------------- Connections
const CXCOL = ['#F9DF6D', '#A0C35A', '#B0C4EF', '#BA81C5'];
BOARDS.connections = (ctx) => {
  const { t, data, seg } = ctx;
  const groups = data.groups;
  const solved = [];
  for (const s of fired(ctx, 'submit')) if (s.result === 'ok' && t >= s.at + 0.35 && !solved.includes(s.group)) solved.push(s.group);
  for (const s of fired(ctx, 'solve')) if (t >= s.at + 0.35 && !solved.includes(s.group)) solved.push(s.group);
  const mistakes = fired(ctx, 'submit').filter((s) => s.result !== 'ok').length;
  const sh = fired(ctx, 'shuffle').at(-1);
  const order = (sh ? sh.order : data.order).filter((w) => !solved.some((g) => groups[g].words.includes(w)));
  // Selection in this segment.
  const sel = cur(ctx, 'select'), sub = cur(ctx, 'submit');
  let selected = [];
  if (sel) selected = sel.words.filter((w, i) => t >= sel.at + i * 0.28);
  if (sub && sub.result === 'ok' && t >= sub.at + 0.35) selected = [];
  for (const s of [].concat(cur(ctx, 'solve') || [])) if (t >= s.at - 0.6 && t < s.at + 0.35) selected = groups[s.group].words.slice();
  const W = 222, H = 140, G = 10, left = (960 - (4 * W + 3 * G)) / 2;
  let h = '';
  solved.forEach((g, i) => {
    const s = acts(ctx, 'submit').concat(acts(ctx, 'solve')).find((x) => x.group === g);
    const a = ease((t - s.at - 0.35) / 0.35);
    h += '<div style="position:absolute;left:' + left + 'px;top:' + i * (H + G) + 'px;width:' + (4 * W + 3 * G) + 'px;height:' + H + 'px;background:' + CXCOL[groups[g].color] + ';border-radius:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:scale(' + (0.9 + 0.1 * a) + ');opacity:' + a + '">'
      + '<b style="font-size:40px;color:#1C1B3A;letter-spacing:1px">' + groups[g].name + '</b><span style="font-size:32px;font-weight:600;color:#1C1B3A">' + groups[g].words.join(', ') + '</span></div>';
  });
  order.forEach((w, i) => {
    const r = solved.length + Math.floor(i / 4), c = i % 4;
    const on = selected.includes(w);
    const shake = sub && sub.result !== 'ok' && on && t >= sub.at && t < sub.at + 0.5 ? Math.sin((t - sub.at) * 60) * 10 : 0;
    const flash = sh && t >= sh.at && t < sh.at + 0.35 ? 0.4 + 0.6 * ((t - sh.at) / 0.35) : 1;
    h += '<div style="position:absolute;left:' + (left + c * (W + G) + shake) + 'px;top:' + r * (H + G) + 'px;width:' + W + 'px;height:' + H + 'px;background:' + (on ? '#5A594E' : '#EFEFE6') + ';color:' + (on ? '#fff' : '#1C1B3A') + ';border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:' + (w.length > 7 ? 34 : 40) + 'px;font-weight:900;opacity:' + flash + ';transform:scale(' + (on ? 0.96 : 1) + ')">' + w + '</div>';
  });
  const by = 4 * (H + G) + 20;
  h += '<div style="position:absolute;left:0;right:0;top:' + by + 'px;text-align:center;color:#fff;font-size:38px;font-weight:700">Mistakes left: ' + [0, 1, 2, 3].map((i) => '<span style="display:inline-block;width:30px;height:30px;border-radius:50%;margin:0 6px;vertical-align:middle;background:' + (i < 4 - mistakes ? '#fff' : 'rgba(255,255,255,.25)') + '"></span>').join('') + '</div>';
  const subOn = sub && t >= sub.at - 0.3 && t < sub.at + 0.1, shOn = sh && t >= sh.at - 0.3 && t < sh.at + 0.1;
  const btn = (txt, on, dark) => '<span style="display:inline-block;margin:0 10px;padding:18px 42px;border-radius:50px;font-size:38px;font-weight:800;border:4px solid #fff;background:' + (on ? '#FFC22E' : dark ? '#fff' : 'transparent') + ';color:' + (on || dark ? '#1C1B3A' : '#fff') + ';transform:scale(' + (on ? 1.08 : 1) + ')">' + txt + '</span>';
  h += '<div style="position:absolute;left:0;right:0;top:' + (by + 80) + 'px;text-align:center">' + btn('Shuffle', shOn) + btn('Deselect', false) + btn('Submit', subOn, true) + '</div>';
  if (sub && sub.result === 'one' && t >= sub.at + 0.2 && t < sub.at + 2.2) h += '<div style="position:absolute;left:0;right:0;top:' + (by - 300) + 'px;text-align:center"><span style="background:#1C1B3A;color:#fff;font-size:46px;font-weight:800;padding:16px 36px;border-radius:16px">One away…</span></div>';
  return h;
};

// ---------------------------------------------------------------- Word Search
const WSCOL = ['rgba(242,183,5,.55)', 'rgba(29,158,117,.45)', 'rgba(127,119,221,.5)', 'rgba(216,90,48,.45)', 'rgba(83,160,220,.5)', 'rgba(232,85,109,.45)'];
BOARDS.wordsearch = (ctx) => {
  const { t, data } = ctx;
  const N = data.grid.length, S = Math.floor(800 / N), off = (960 - S * N) / 2;
  let h = '<div style="position:absolute;left:' + off + 'px;top:0;width:' + S * N + 'px;height:' + S * N + 'px;background:#fff;border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,.28)">';
  const finds = fired(ctx, 'find');
  finds.forEach((f) => {
    const w = data.words.find((x) => x.word === f.word), idx = data.words.indexOf(w);
    const p = ease((t - f.at) / 0.7), L = w.word.length - 1;
    const x1 = (w.c + 0.5) * S, y1 = (w.r + 0.5) * S, x2 = x1 + w.dc * L * S * p, y2 = y1 + w.dr * L * S * p;
    const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    h += '<div style="position:absolute;left:' + (x1 - S * 0.42) + 'px;top:' + (y1 - S * 0.42) + 'px;width:' + (len + S * 0.84) + 'px;height:' + S * 0.84 + 'px;border-radius:' + S + 'px;background:' + WSCOL[idx % WSCOL.length] + ';transform-origin:' + S * 0.42 + 'px ' + S * 0.42 + 'px;transform:rotate(' + ang + 'deg)"></div>';
  });
  const hl = cur(ctx, 'hl');
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    let glow = '';
    if (hl && hl.cells && hl.cells.some((x) => x[0] === r && x[1] === c)) glow = 'background:rgba(255,229,138,' + 0.9 * ctx.segIn + ');border-radius:50%;';
    h += '<div style="position:absolute;left:' + c * S + 'px;top:' + r * S + 'px;width:' + S + 'px;height:' + S + 'px;display:flex;align-items:center;justify-content:center;font-size:' + S * 0.52 + 'px;font-weight:700;color:#2C2C2A;' + glow + '">' + data.grid[r][c] + '</div>';
  }
  h += '</div>';
  // Word list.
  h += '<div style="position:absolute;left:30px;right:30px;top:' + (S * N + 30) + 'px;display:flex;flex-wrap:wrap;gap:14px;justify-content:center">';
  data.words.forEach((w) => {
    const f = finds.find((x) => x.word === w.word), done = f && t >= f.at + 0.7;
    h += '<span style="background:' + (done ? 'rgba(255,255,255,.35)' : '#fff') + ';color:#1C1B3A;font-size:38px;font-weight:800;padding:10px 24px;border-radius:40px;' + (done ? 'text-decoration:line-through;text-decoration-thickness:5px' : '') + '">' + w.word + '</span>';
  });
  return h + '</div>';
};

// ---------------------------------------------------------------- Quilt
const QTINT = ['#E8E4F8', '#FDE7D9', '#DFF3EA', '#FDF3C8', '#E3EEFC', '#F8E1EC'];
BOARDS.quilt = (ctx) => {
  const { t, data } = ctx;
  const S = Math.floor(780 / Math.max(data.w, data.h)), W = S * data.w, H = S * data.h, off = (960 - W) / 2;
  const reveal = fired(ctx, 'reveal')[0];
  let h = '<div style="position:absolute;left:' + off + 'px;top:10px;width:' + W + 'px;height:' + H + 'px;background-color:#fff;background-image:linear-gradient(to right,#E4E1EE 2px,transparent 2px),linear-gradient(to bottom,#E4E1EE 2px,transparent 2px);background-size:' + S + 'px ' + S + 'px;border:5px solid #3C3489;border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.28)">';
  const box = (r, extra) => 'position:absolute;left:' + r[0] * S + 'px;top:' + r[1] * S + 'px;width:' + r[2] * S + 'px;height:' + r[3] * S + 'px;' + extra;
  acts(ctx, 'draw').filter((d) => t >= d.at).forEach((d, i) => {
    const p = ease((t - d.at) / 0.55), r = d.rect;
    const sol = data.rects.findIndex((x) => x.rect.join() === r.join());
    let fill = QTINT[i % QTINT.length];
    if (reveal && sol >= 0) { const a = clamp((t - reveal.at - sol * 0.07) / 0.4); if (a > 0.5) fill = data.rects[sol].color; }
    if (p < 1) {
      const pr = [r[0], r[1], Math.max(1, Math.round(r[2] * p)), Math.max(1, Math.round(r[3] * p))];
      h += '<div style="' + box(pr, 'background:rgba(127,119,221,.25);border:4px dashed #534AB7;border-radius:6px') + '"></div>';
      h += '<div style="position:absolute;left:' + (pr[0] + pr[2]) * S + 'px;top:' + ((pr[1] + pr[3]) * S - 10) + 'px;background:#534AB7;color:#fff;font-size:34px;font-weight:800;padding:4px 14px;border-radius:12px;z-index:3">' + pr[2] + '×' + pr[3] + ' = ' + pr[2] * pr[3] + '</div>';
    } else {
      const done = reveal && t >= reveal.at;
      h += '<div style="' + box(r, 'background:' + fill + ';border:3px solid ' + (done ? 'transparent' : '#3C3489') + ';border-radius:' + (done ? 0 : 6) + 'px;box-shadow:inset 0 0 0 6px rgba(255,255,255,' + (done ? 0 : 0.55) + ')') + '"><div style="position:absolute;inset:12px;border:3px dashed rgba(60,52,137,' + (done ? 0.18 : 0.35) + ');border-radius:3px"></div></div>';
    }
  });
  const err = cur(ctx, 'err');
  if (err && t >= err.at && !(err.goneAt && t >= err.goneAt)) {
    h += '<div style="' + box(err.rect, 'border:6px solid #C0392B;border-radius:6px;background-image:repeating-linear-gradient(45deg,rgba(192,57,43,.18) 0 12px,transparent 12px 24px)') + '"></div>';
  }
  const ring = cur(ctx, 'ring') || [];
  for (const [x, y, n] of data.clues) {
    const fade = reveal ? 1 - clamp((t - reveal.at - 0.6) / 0.5) : 1;
    const isRing = ring.some((q) => q[0] === x && q[1] === y);
    h += '<div style="position:absolute;left:' + x * S + 'px;top:' + y * S + 'px;width:' + S + 'px;height:' + S + 'px;display:flex;align-items:center;justify-content:center;font-size:' + S * 0.5 + 'px;font-weight:900;color:#2C2C2A;opacity:' + fade + '">'
      + (isRing ? '<div style="position:absolute;inset:10px;border:7px solid #E8556D;border-radius:50%"></div>' : '') + n + '</div>';
  }
  h += '</div>';
  if (reveal && t >= reveal.at + 1) {
    const a = ease((t - reveal.at - 1) / 0.4);
    h += '<div style="position:absolute;left:0;right:0;top:' + (H + 50) + 'px;text-align:center;opacity:' + a + '"><span style="background:#fff;color:#1C1B3A;font-size:46px;font-weight:900;padding:14px 36px;border-radius:40px">' + (data.pictureName || 'A hidden picture!') + '</span></div>';
  }
  return h;
};

// ---------------------------------------------------------------- Pounce
const PNREG = ['#F9C9A6', '#C5DDB0', '#D3C6EE', '#F6E3A1', '#B9D9F0', '#F2B9C4', '#A9E0D2', '#E4D3BD', '#CFA0C8', '#C9CED8'];
BOARDS.pounce = (ctx) => {
  const { t, data, segIn } = ctx;
  const N = data.regions.length, S = Math.floor(760 / N), off = (960 - S * N) / 2;
  const reg = (r, c) => data.regions[r][c];
  const letters = [...new Set(data.regions.join(''))].sort();
  const hl = cur(ctx, 'hl'), touch = cur(ctx, 'touch');
  const cats = new Map(); fired(ctx, 'cats').forEach((x) => cats.set(x.cell.join(), x));
  const xs = new Map();
  for (const x of acts(ctx, 'x')) (x.cells || []).forEach((cell, i) => { const at = x.at + i * (x.step ?? 0.06); if (t >= at) xs.set(cell.join(), at); });
  const hiss = acts(ctx, 'hiss').filter((x) => t >= x.at);
  hiss.forEach((x) => { if (t >= x.at + 0.9) xs.set(x.cell.join(), x.at + 0.9); });
  let h = '<div style="position:absolute;left:' + off + 'px;top:10px;width:' + S * N + 'px;height:' + S * N + 'px;border:7px solid #3A3340;border-radius:12px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.28);background:#3A3340">';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const g = reg(r, c), b = (dr, dc) => { const rr = r + dr, cc = c + dc; return rr < 0 || cc < 0 || rr >= N || cc >= N || reg(rr, cc) !== g ? 5 : 0.5; };
    const inHl = hl && ((hl.rows || []).includes(r) || (hl.cols || []).includes(c) || hl.region === g || (hl.cells || []).some((q) => q[0] === r && q[1] === c));
    const inTouch = touch && Math.max(Math.abs(touch.cell[0] - r), Math.abs(touch.cell[1] - c)) === 1;
    let inner = '';
    const cat = cats.get(r + ',' + c);
    if (cat) inner = '<div style="width:' + S * 0.86 + 'px;height:' + S * 0.86 + 'px;transform:scale(' + popScale(t, cat.at) + ')">' + CATS[cat.coat || 'ginger'] + '</div>';
    for (const x of hiss) if (x.cell[0] === r && x.cell[1] === c && t < x.at + 0.9) {
      const u = t - x.at, jump = u > 0.5 ? (u - 0.5) / 0.4 : 0;
      inner = '<div style="width:' + S * 0.86 + 'px;height:' + S * 0.86 + 'px;transform:translate(' + jump * 90 + 'px,' + (-jump * 140 + jump * jump * 60) + 'px) rotate(' + (u < 0.5 ? Math.sin(u * 60) * 8 : jump * 40) + 'deg);opacity:' + (1 - jump) + '">' + CATS[x.coat || 'black'] + '</div>'
        + (u > 0.15 && u < 0.8 ? '<div style="position:absolute;top:-6px;right:-10px;background:#C0392B;color:#fff;font-size:26px;font-weight:900;padding:4px 10px;border-radius:12px;z-index:3">HISS!</div>' : '');
    }
    if (!inner && xs.has(r + ',' + c)) inner = '<span style="font-size:' + S * 0.42 + 'px;font-weight:900;color:#3A3340;opacity:.55;display:inline-block;transform:scale(' + popScale(t, xs.get(r + ',' + c)) + ')">✕</span>';
    let over = '';
    if (inHl) over = '<div style="position:absolute;inset:0;background:rgba(255,236,140,' + 0.75 * segIn + ');box-shadow:inset 0 0 0 5px rgba(242,140,56,' + segIn + ')"></div>';
    if (inTouch) over = '<div style="position:absolute;inset:0;background:rgba(192,57,43,' + 0.35 * segIn + ')"></div>';
    h += '<div style="position:absolute;left:' + c * S + 'px;top:' + r * S + 'px;width:' + S + 'px;height:' + S + 'px;background:' + PNREG[letters.indexOf(g)] + ';border-style:solid;border-color:#3A3340;border-width:' + b(-1, 0) + 'px ' + b(0, 1) + 'px ' + b(1, 0) + 'px ' + b(0, -1) + 'px;display:flex;align-items:center;justify-content:center;position:absolute">' + over + '<div style="position:relative;display:flex;align-items:center;justify-content:center">' + inner + '</div></div>';
  }
  return h + '</div>';
};
`;
