// D.B. COOPER — a YouTube Short (9:16, 59.4 s). Pure function of time: window.seek(t) paints frame t.
// 100 bpm, 99 beats; vo.json (audio/score.py) puts every phrase and word on the grid. The last line
// ("The only name we have is:") runs into frame 0 ("Dan Cooper."): the Short loops.
import * as M from './lib/motion.js';
import * as P from './lib/ps1.js';
import * as S from './sets/world.js';

const { W, H, E, prog, lerp, clamp, springU, layout, text, fill, noise1, hash01 } = M;
const VO = await fetch('vo.json').then((r) => r.json());
const BEAT = 0.6, DUR = 59.4;
const ub = (t) => t / BEAT;
const WORDS = VO.words;
const word = (pid, k) => WORDS.filter((w) => w.p === pid)[k];
const wb = (pid, k) => ub(word(pid, k).t0);
const ph = (pid) => VO.phrases.find((p) => p.id === pid).beat;
const q4 = (b) => Math.round(b * 4) / 4;
const cut = (pid) => q4(ph(pid) - 0.25);

const C = { bone: '#F2EEE4', red: '#D7262B', paper: '#EFE7D2', ink: '#1d1a17', navy: '#0b1222', amber: '#ffcf80', cash: '#6f8560' };
const DISPLAY = 'Anton', TYPE = 'Elite';
const SAFE = M.FORMAT.safe;
const CX = SAFE.x + SAFE.w / 2;

const K = {
  ticket: wb('P2', 0), y71: wb('P3', 0), night: wb('P4', 1), jumps: wb('P4', 3), jet: wb('P4', 7), never: wb('P4b', 2),
  takeoff: wb('P5', 2), fa: wb('P5', 7), note: wb('P5', 9), miss: wb('N1', 0), bomb: wb('N2', 3), brief: wb('N2', 6),
  and: wb('N2', 7), me: wb('N2', 13), red: wb('P6', 0), wires: wb('P7', 0), battery: wb('P8', 1),
  two: wb('P9', 2), dollars: wb('P9', 5), four: wb('P10', 1), seattle: wb('P11', 1), pass: wb('P11', 9),
  back: wb('P12', 0), t813: wb('P14', 1), tail: wb('P14', 3), jolts: wb('P14', 4), jumped: wb('P15', 1),
  freezing: wb('P16', 1), dark: wb('P16', 2), loafers: wb('P16b', 1), reno: wb('P17', 4), stairs: wb('P18', 0),
  cabin: wb('P19', 0), empty: wb('P19', 1), y80: wb('P20', 0), eight: wb('P21', 1), digging: wb('P21', 2),
  columbia: wb('P21', 5), finds: wb('P21', 7), twenties: wb('P21', 9), fifty: wb('P22', 0), serial: wb('P23', 1),
  match: wb('P23', 3), rest: wb('P24', 1), nfound: wb('P24', 5), y16: wb('P25', 1), fbi: wb('P25', 4),
  invest: wb('P25', 7), only: wb('P26', 3), unsolved: wb('P26', 4), record: wb('P26', 8), db: wb('P27', 1),
  mistake: wb('P27', 5), name: wb('P28', 2), is: wb('P28', 5),
};
const CUT = {
  ff: cut('P4'), cabin: cut('P5'), note: cut('N1'), brief: cut('P6'), demands: cut('P9'), seattle: cut('P11'),
  takeoff: cut('P12'), t813: cut('P14'), jump: cut('P15'), reno: cut('P17'), empty: cut('P19'), y80: cut('P20'),
  money: cut('P22'), rest: cut('P24'), fbi: cut('P25'), unsolved: cut('P26'), paper: cut('P27'), name: cut('P28'),
};

// ---------------------------------------------------------------- hits (sfx.mjs + audio/sfx_el.py)
const HITS = [
  [0, 'DAN COOPER', 'thud', { gain: 0.3 }],
  [K.ticket, 'ONE WAY stamp', null, { el: 'stamp', gain: 1.0 }],
  [K.y71, '24 NOV 1971 stamp', 'thud', { el: 'stamp', elGain: 0.6, gain: 0.25 }],
  [CUT.ff, 'the jet at night', 'whoosh', { len: 0.8, from: 300, to: 1800, gain: 0.08 }],
  [K.night, 'thunder', null, { el: 'thunder', elGain: 0.45, align: 'first' }],
  [K.jumps, 'he jumps', 'whoosh', { len: 1.0, from: 2500, to: 300, gain: 0.1 }],
  [K.never, 'NEVER FOUND', 'impact', { gain: 0.4 }],
  [CUT.cabin, 'the cabin chime', null, { el: 'chime', elGain: 0.35, align: 'first' }],
  [K.note - 0.6, 'the note passes', null, { el: 'note', elGain: 0.7, align: 'first' }],
  [K.miss, 'MISS', 'tick', { gain: 0.2 }],
  [K.bomb, 'BOMB', 'thud', { gain: 0.35 }],
  [CUT.brief, 'the latches', null, { el: 'latches', elGain: 0.8, align: 'first' }],
  [K.red, 'RED CYLINDERS', 'click', { gain: 0.3 }],
  [K.wires, 'WIRES', 'click', { gain: 0.3 }],
  [K.battery, 'A BATTERY', 'click', { gain: 0.3 }],
  [CUT.demands + 0.15, 'the count', null, { el: 'cash', elGain: 0.55, align: 'first' }],
  [K.dollars, '$200,000', 'impact', { gain: 0.3 }],
  ...[0, 1, 2, 3].map((k) => [K.four + 0.2 + k * 0.38, `parachute ${k + 1}`, 'thud', { el: 'chute', elGain: 0.45, gain: 0.2 }]),
  [CUT.seattle, 'Seattle', 'whoosh', { len: 0.7, from: 2000, to: 500, gain: 0.07 }],
  [K.pass, 'passengers released', 'click', { gain: 0.25 }],
  [CUT.takeoff, 'takeoff', null, { el: 'takeoff', elGain: 0.7, align: 'first' }],
  [K.t813, '8:13 PM', 'tick', { el: 'chime', elGain: 0.5, align: 'first', gain: 0.2 }],
  [K.jolts, 'the tail jolts', 'impact', { el: 'airstair', elGain: 0.55, gain: 0.4 }],
  [K.jumped, 'JUMPED', 'impact', { gain: 0.5 }],
  [K.dark, 'lightning', null, { el: 'thunder', elGain: 0.8 }],
  [K.loafers, 'IN LOAFERS', 'thud', { gain: 0.3 }],
  [CUT.reno, 'Reno touchdown', null, { el: 'touchdown', elGain: 0.7, align: 'first' }],
  [K.stairs, 'STAIRS DOWN', 'click', { gain: 0.3 }],
  [K.empty, 'CABIN EMPTY', 'thud', { gain: 0.35 }],
  [K.y80, '1980', 'impact', { gain: 0.35 }],
  [K.digging, 'digging', null, { el: 'dig', elGain: 0.6, align: 'first' }],
  [K.finds, 'the packets', 'click', { gain: 0.3 }],
  [K.fifty, '$5,800', 'thud', { el: 'cash', elGain: 0.35, align: 'first', gain: 0.25 }],
  [K.match, 'MATCH', null, { el: 'stamp', gain: 1.0 }],
  [K.nfound, 'NEVER FOUND', 'thud', { gain: 0.35 }],
  [CUT.fbi, 'the typewriter', null, { el: 'typewriter', elGain: 0.6, align: 'first' }],
  [K.invest, 'SUSPENDED', null, { el: 'stamp', gain: 1.0 }],
  [K.unsolved, 'UNSOLVED', 'impact', { el: 'stamp', elGain: 0.8, gain: 0.3 }],
  [CUT.paper, 'the presses', null, { el: 'presses', elGain: 0.35, align: 'first' }],
  [K.db + 0.1, 'D.B. struck out', 'whoosh', { len: 0.25, from: 3500, to: 1500, gain: 0.08 }],
  [K.name, 'the name', 'tick', { gain: 0.25 }],
];

// ---------------------------------------------------------------- helpers
const SETS = {};
let GRAIN = [], SCAN = null, VIG = null;

function camKeys(u, keys, ease = E.inOutCubic) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const [a, A] = keys[i - 1], [b, B] = keys[i];
      const p = ease((u - a) / (b - a));
      return [A[0].map((v, k) => lerp(v, B[0][k], p)), A[1].map((v, k) => lerp(v, B[1][k], p)), lerp(A[2] ?? 50, B[2] ?? 50, p), lerp(A[3] ?? 0, B[3] ?? 0, p)];
    }
  }
  return keys[keys.length - 1][1];
}
function stage(ctx, set, t3, u3, o, pres = {}) { P.renderSet(SETS[set], t3, u3, o); P.present(ctx, { bleed: 1, ...pres }); }
function vignette(ctx, k = 1) { ctx.save(); ctx.globalAlpha = k; ctx.drawImage(VIG, 0, 0); ctx.restore(); }
function veil(ctx, a, col = '#000') { ctx.save(); ctx.globalAlpha = a; fill(ctx, col); ctx.restore(); }
const fnt = (size, fam = DISPLAY) => `400 ${Math.round(size)}px ${fam}`;

function tag(ctx, str, x, y, size, u, u0, { bg = C.red, fg = '#ffffff', align = 'center', rot = -0.03, fam = DISPLAY, pad = 0.28 } = {}) {
  if (u < u0) return;
  const a = u - u0;
  const k = springU(u, u0, { stiffness: 700, damping: 26 });
  const f = fnt(size, fam);
  const L = layout(ctx, str, f, 0);
  const w = L.width + size * pad * 2, h = size * 1.12;
  const ox = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot * (1 - 0.5 * k)); ctx.scale(lerp(1.35, 1, k), lerp(1.35, 1, k));
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(ox, -h * 0.82, w, h); }
  const d = 10 * Math.exp(-a * 6);
  if (d > 0.5) { ctx.globalCompositeOperation = 'lighter'; text(ctx, str, ox + size * pad - d, 0, f, 'rgba(255,40,60,0.6)'); text(ctx, str, ox + size * pad + d, 0, f, 'rgba(40,200,255,0.5)'); ctx.globalCompositeOperation = 'source-over'; }
  text(ctx, str, ox + size * pad, 0, f, fg);
  ctx.restore();
}
function slam(ctx, str, x, y, size, u, u0, { color = C.bone, stroke = '#000', sw = 0.06, over = 1.4, fam = DISPLAY } = {}) {
  if (u < u0) return;
  const a = u - u0;
  const k = springU(u, u0, { stiffness: 900, damping: 30 });
  ctx.save();
  ctx.translate(x + 10 * Math.exp(-a * 8) * noise1(u * 50, 2), y);
  ctx.scale(lerp(over, 1, k), lerp(over, 1, k));
  ctx.font = fnt(size, fam); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = size * sw * 2; ctx.strokeStyle = stroke; ctx.strokeText(str, 0, 0); }
  const d = 14 * Math.exp(-a * 5);
  if (d > 0.5) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,40,60,0.6)'; ctx.fillText(str, -d, 0); ctx.fillStyle = 'rgba(40,200,255,0.5)'; ctx.fillText(str, d, 0); ctx.globalCompositeOperation = 'source-over'; }
  ctx.fillStyle = color; ctx.fillText(str, 0, 0);
  ctx.restore();
}
// typewriter text: types on at `rate` characters per beat from u0
function typed(ctx, str, x, y, size, color, align = 'center', u = null, u0 = null, rate = 30, stroke = true) {
  const s = u != null ? str.slice(0, Math.max(0, Math.floor((u - u0) * rate))) : str;
  if (!s) return;
  ctx.save(); ctx.font = fnt(size, TYPE); ctx.textAlign = align; ctx.lineJoin = 'round';
  if (stroke) { ctx.lineWidth = size * 0.16; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore();
}
// a rubber stamp: red ink, rough edges, slammed
function inkStamp(ctx, str, x, y, size, u, u0, rot = -0.12, col = C.red, sub = null) {
  if (u < u0) return;
  const k = springU(u, u0, { stiffness: 1100, damping: 36 });
  const s = lerp(1.6, 1, k);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.globalAlpha = clamp(k * 3) * 0.92;
  ctx.font = fnt(size); ctx.textAlign = 'center';
  let w = ctx.measureText(str).width + size * 0.6;
  const h = size * (sub ? 1.6 : 1.15);
  if (sub) { ctx.font = fnt(size * 0.3, TYPE); w = Math.max(w, ctx.measureText(sub).width + size * 0.5); ctx.font = fnt(size); }
  ctx.strokeStyle = col; ctx.lineWidth = size * 0.08; ctx.strokeRect(-w / 2, -size * 0.94, w, h);
  ctx.fillStyle = col; ctx.fillText(str, 0, 0);
  if (sub) { ctx.font = fnt(size * 0.3, TYPE); ctx.fillText(sub, 0, size * 0.48); }
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 70; i++) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect((hash01(i, 2) - 0.5) * w, -size * 0.9 + hash01(i, 3) * h, 3 + hash01(i, 4) * 8, 2 + hash01(i, 5) * 3); }
  ctx.restore();
}
function paperRect(ctx, x, y, w, h, { col = C.paper, seed = 1, torn = 0, shadow = true, dark = '#a89470' } = {}) {
  ctx.save();
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; }
  ctx.beginPath();
  const r = M.mulberry32(seed), n = 40;
  ctx.moveTo(x, y);
  for (let i = 0; i <= n; i++) ctx.lineTo(x + (w * i) / n, y + (torn ? (r() - 0.5) * torn : 0));
  for (let i = 0; i <= n; i++) ctx.lineTo(x + w + (torn ? (r() - 0.5) * torn : 0), y + (h * i) / n);
  for (let i = 0; i <= n; i++) ctx.lineTo(x + w - (w * i) / n, y + h + (torn ? (r() - 0.5) * torn : 0));
  for (let i = 0; i <= n; i++) ctx.lineTo(x + (torn ? (r() - 0.5) * torn : 0), y + h - (h * i) / n);
  ctx.closePath();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, col); g.addColorStop(1, M.mix(col, dark, 0.35));
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- captions (word by word)
// spoken numbers are shown as numerals: a run of words becomes one token
const MERGE = [['P3', 0, 1, '1971'], ['P9', 2, 5, '$200,000.'], ['P14', 1, 1, '8:13,'], ['P20', 0, 1, '1980.'], ['P21', 1, 1, '8-year-old'],
  ['P22', 0, 2, '$5,800.'], ['P25', 1, 2, '2016,']];
const CW = (() => {
  const out = [];
  for (const p of VO.phrases) {
    const ws = WORDS.filter((w) => w.p === p.id);
    for (let k = 0; k < ws.length; k++) {
      const m = MERGE.find(([pid, a]) => pid === p.id && a === k);
      if (m) { out.push({ p: p.id, w: m[3], t0: ws[k].t0, t1: ws[m[2]].t1 }); k = m[2]; continue; }
      out.push(ws[k]);
    }
  }
  return out;
})();
const CHUNKS = (() => {
  const out = [];
  for (const p of VO.phrases) {
    const ws = CW.filter((w) => w.p === p.id);
    let cur = [];
    const flush = () => { if (cur.length) out.push({ p: p.id, kind: p.kind, words: cur }); cur = []; };
    ws.forEach((w) => { cur.push(w); const chars = cur.map((x) => x.w).join(' ').length; if (cur.length >= 3 || chars >= 13 || /[.,?:]$/.test(w.w) || w.w.endsWith('...')) flush(); });
    flush();
  }
  out.forEach((c, i) => { c.t0 = i === 0 ? 0 : c.words[0].t0 - 0.04; const next = out[i + 1]; c.t1 = Math.min(c.words[c.words.length - 1].t1 + 0.35, next ? next.words[0].t0 - 0.04 : 99); });
  return out;
})();
const clean = (w) => (/^D\.B\.$/.test(w) ? 'D.B.' : w.toUpperCase().replace(/[,.:]$/, ''));
function captions(ctx, t, y = 1290) {
  const c = CHUNKS.find((k) => t >= k.t0 && t < k.t1);
  if (!c) return;
  const note = c.kind === 'note';
  const size = note ? 92 : 104, f = fnt(size, note ? TYPE : DISPLAY);
  const toks = c.words.map((w) => clean(w.w));
  const widths = toks.map((s) => layout(ctx, s, f, 0).width);
  const gap = size * 0.24;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (toks.length - 1);
  const s = Math.min(1, (SAFE.w * 0.98) / total);
  const k = springU(ub(t), ub(c.t0), { stiffness: 620, damping: 24 });
  const pop = lerp(1.18, 1, k);
  ctx.save(); ctx.translate(CX, y); ctx.scale(s * pop, s * pop);
  let x = -total / 2;
  ctx.font = f; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  toks.forEach((tok, i) => {
    const w = c.words[i];
    const active = t >= w.t0 - 0.03 && (i === toks.length - 1 || t < c.words[i + 1].t0 - 0.03);
    const said = t >= w.t0 - 0.03;
    ctx.save(); ctx.translate(x, 0);
    if (active) { const kk = springU(ub(t), ub(w.t0 - 0.03), { stiffness: 900, damping: 30 }); ctx.translate(widths[i] / 2, -size * 0.35); ctx.scale(lerp(1.22, 1.08, kk), lerp(1.22, 1.08, kk)); ctx.translate(-widths[i] / 2, size * 0.35); }
    ctx.lineWidth = size * 0.17; ctx.strokeStyle = '#000'; ctx.strokeText(tok, 0, 0);
    ctx.fillStyle = active ? C.red : said ? '#ffffff' : 'rgba(255,255,255,0.55)';
    ctx.fillText(tok, 0, 0);
    ctx.restore();
    x += widths[i] + gap;
  });
  ctx.restore();
}

// ---------------------------------------------------------------- felt-tip capitals, stroke by stroke
const arc = (cx, cy, rx, ry, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const GL = {
  A: [[[0, 1], [0.5, 0], [1, 1]], [[0.22, 0.62], [0.78, 0.62]]],
  B: [[[0, 1], [0, 0]], [[0, 0], [0.6, 0], [0.85, 0.12], [0.85, 0.36], [0.6, 0.48], [0, 0.48]], [[0.6, 0.48], [0.92, 0.62], [0.92, 0.86], [0.66, 1], [0, 1]]],
  C: [arc(0.55, 0.5, 0.45, 0.5, -0.25 * Math.PI, -1.75 * Math.PI)],
  D: [[[0, 1], [0, 0]], [[0, 0], [0.5, 0], [0.9, 0.25], [0.95, 0.6], [0.6, 0.95], [0, 1]]],
  E: [[[0.9, 0], [0, 0], [0, 1], [0.9, 1]], [[0, 0.5], [0.7, 0.5]]],
  F: [[[0.9, 0], [0, 0], [0, 1]], [[0, 0.5], [0.7, 0.5]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  I: [[[0.5, 0], [0.5, 1]], [[0.2, 0], [0.8, 0]], [[0.2, 1], [0.8, 1]]],
  M: [[[0, 1], [0.05, 0], [0.5, 0.62], [0.95, 0], [1, 1]]],
  N: [[[0, 1], [0, 0], [1, 1], [1, 0]]],
  O: [arc(0.5, 0.5, 0.48, 0.5, -Math.PI / 2, 1.55 * Math.PI, 16)],
  R: [[[0, 1], [0, 0], [0.65, 0], [0.9, 0.14], [0.9, 0.36], [0.65, 0.5], [0, 0.5]], [[0.4, 0.5], [0.95, 1]]],
  S: [[[0.9, 0.12], [0.6, 0], [0.2, 0.04], [0.05, 0.24], [0.25, 0.46], [0.75, 0.56], [0.95, 0.76], [0.8, 0.96], [0.4, 1], [0.05, 0.88]]],
  T: [[[0, 0], [1, 0]], [[0.5, 0], [0.5, 1]]],
  U: [[[0, 0], [0, 0.72], [0.2, 1], [0.8, 1], [1, 0.72], [1, 0]]],
  V: [[[0, 0], [0.5, 1], [1, 0]]],
  W: [[[0, 0], [0.22, 1], [0.5, 0.35], [0.78, 1], [1, 0]]],
  Y: [[[0, 0], [0.5, 0.5], [1, 0]], [[0.5, 0.5], [0.5, 1]]],
  '—': [[[0, 0.5], [1.2, 0.5]]],
  '.': [[[0.35, 0.92], [0.5, 1.0]]],
  ',': [[[0.5, 0.86], [0.35, 1.12]]],
};
function feltGlyph(ctx, ch, x, y, s, p, seed, col = '#121216', lw = 0.12) {
  const strokes = GL[ch];
  if (!strokes) return;
  const tot = strokes.reduce((a, st) => a + st.length - 1, 0);
  let left = p * tot;
  ctx.strokeStyle = col; ctx.lineWidth = s * lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokes.forEach((st, si) => {
    if (left <= 0) return;
    const segs = Math.min(st.length - 1, left);
    ctx.beginPath();
    for (let i = 0; i <= Math.ceil(segs); i++) {
      const j = Math.min(i, st.length - 1);
      let [px, py] = st[j];
      if (i > segs) { const f = segs - Math.floor(segs); const [qx, qy] = st[Math.floor(segs)]; px = lerp(qx, px, f); py = lerp(qy, py, f); }
      const jx = (hash01(seed * 31 + si * 7 + j, 3) - 0.5) * 0.08, jy = (hash01(seed * 17 + si * 5 + j, 4) - 0.5) * 0.07;
      const X = x + (px + jx) * s * 0.66, Y = y + (py + jy) * s + Math.sin(seed * 1.7) * s * 0.03;
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.stroke();
    left -= st.length - 1;
  });
}
// write a line of capitals; p = 0..1 of the line written
function feltLine(ctx, str, x, y, s, p, seed = 0, col, lw) {
  const chars = [...str];
  const n = chars.filter((c) => c !== ' ').length;
  let k = 0, cx = x;
  chars.forEach((ch, i) => {
    if (ch === ' ') { cx += s * 0.42; return; }
    const q = clamp(p * n - k);
    if (q > 0) feltGlyph(ctx, ch, cx, y, s, q, seed + i, col, lw);
    cx += s * (ch === '—' ? 0.95 : ch === '.' || ch === ',' ? 0.4 : ch === 'I' ? 0.62 : 0.84);
    k++;
  });
  return cx;
}
const feltWidth = (str, s) => [...str].reduce((a, ch) => a + s * (ch === ' ' ? 0.42 : ch === '—' ? 0.95 : ch === '.' || ch === ',' ? 0.4 : ch === 'I' ? 0.62 : 0.84), 0);

// ---------------------------------------------------------------- the ticket
const HOOK = { s: 1.0, rot: -0.04, y: H * 0.42 };
// behind the ticket, frames 0 and last: the 727 in the rain, its airstair down. tb runs straight through
// the loop seam (shot 19 passes t - DUR), so the last frame flows into the first.
function hookBg(ctx, tb) {
  stage(ctx, 'sky', tb, ub(tb), { cam: [[-24 + 0.3 * tb, -12, 42], [0, 10, 0], 42, 0.1], jet: { stairs: 1, pitch: 0.03 }, rain: { dir: [0, -0.3, 1], speed: 60, len: 2.2, box: 16 } });
  veil(ctx, 0.3);
}
function ticket(ctx, cx, cy, s, rot, { nameHi = 1 } = {}) {
  const w = 900, h = 470;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s, s);
  paperRect(ctx, -w / 2, -h / 2, w, h, { col: '#ece3cc', seed: 5 });
  ctx.fillStyle = '#b8222a'; ctx.fillRect(-w / 2, -h / 2, w, 70);
  ctx.font = fnt(24, TYPE); ctx.fillStyle = '#f6efe0'; ctx.textAlign = 'left';
  ctx.fillText('PASSENGER TICKET AND BAGGAGE CHECK', -w / 2 + 30, -h / 2 + 44);
  ctx.textAlign = 'right'; ctx.fillText('NORTHWEST ORIENT', w / 2 - 30, -h / 2 + 44);
  // perforations down the left edge, the coupon number
  ctx.fillStyle = '#121010'; for (let y = -h / 2 + 90; y < h / 2 - 10; y += 22) { ctx.beginPath(); ctx.arc(-w / 2 + 70, y, 4, 0, M.TAU); ctx.fill(); }
  ctx.save(); ctx.translate(-w / 2 + 38, 40); ctx.rotate(-Math.PI / 2); ctx.font = fnt(22, TYPE); ctx.fillStyle = '#6a5a48'; ctx.textAlign = 'center'; ctx.fillText('FLIGHT COUPON', 0, 0); ctx.restore();
  const L = (str, x, y) => { ctx.font = fnt(20, TYPE); ctx.fillStyle = '#7a6a56'; ctx.textAlign = 'left'; ctx.fillText(str, x, y); };
  const V = (str, x, y, size = 40) => { ctx.font = fnt(size, TYPE); ctx.fillStyle = '#1d1a17'; ctx.textAlign = 'left'; ctx.fillText(str, x, y); };
  const x0 = -w / 2 + 110;
  L('NAME OF PASSENGER', x0, -h / 2 + 118);
  V('DAN COOPER', x0, -h / 2 + 176, 62);
  if (nameHi > 0) { ctx.fillStyle = C.red; ctx.fillRect(x0, -h / 2 + 190, 380 * nameHi, 7); }
  ctx.strokeStyle = 'rgba(120,100,80,0.5)'; ctx.lineWidth = 2;
  for (const y of [-h / 2 + 212, -h / 2 + 322]) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(w / 2 - 30, y); ctx.stroke(); }
  L('FROM', x0, -h / 2 + 246); V('PORTLAND, ORE.', x0, -h / 2 + 296, 38);
  L('TO', x0 + 380, -h / 2 + 246); V('SEATTLE, WASH.', x0 + 380, -h / 2 + 296, 38);
  L('FLIGHT', x0, -h / 2 + 356); V('305', x0, -h / 2 + 404, 38);
  L('CARRIER', x0 + 170, -h / 2 + 356); V('NW', x0 + 170, -h / 2 + 404, 38);
  L('DATE', x0 + 380, -h / 2 + 356); V('24 NOV', x0 + 380, -h / 2 + 404, 38);
  ctx.restore();
}

// ---------------------------------------------------------------- the money
function bill(ctx, x, y, w, h, { rot = 0, decay = 0, seed = 1, serial = null } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = M.mix('#8fa07e', '#5a5a40', decay * 0.6); ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = M.mix('#3e4a34', '#2a2618', decay); ctx.lineWidth = Math.max(2, w * 0.012); ctx.strokeRect(-w / 2 + w * 0.04, -h / 2 + h * 0.08, w * 0.92, h * 0.84);
  ctx.fillStyle = M.mix('#4a5a40', '#3a3626', decay); ctx.beginPath(); ctx.ellipse(0, 0, w * 0.13, h * 0.32, 0, 0, M.TAU); ctx.fill();
  ctx.font = fnt(h * 0.3); ctx.textAlign = 'center'; ctx.fillStyle = M.mix('#2e3a26', '#2a2418', decay);
  ctx.fillText('20', -w * 0.38, -h * 0.12); ctx.fillText('20', w * 0.38, h * 0.38);
  if (serial) {
    ctx.font = fnt(h * 0.15, TYPE); ctx.fillStyle = '#2a5a3a'; ctx.textAlign = 'left';
    ctx.fillText('L', -w * 0.34, -h * 0.22);
    for (let i = 0; i < 8; i++) { ctx.fillStyle = `rgba(40,80,50,${0.5 + 0.4 * hash01(i, seed)})`; ctx.fillRect(-w * 0.27 + i * w * 0.035, -h * 0.33, w * 0.03, h * 0.13); }
    ctx.fillStyle = '#2a5a3a'; ctx.fillText('A', -w * 0.27 + 8 * w * 0.035 + 4, -h * 0.22);
  }
  if (decay > 0) {   // rot: brown edges, holes
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 40 * decay; i++) { const rx = (hash01(i, seed + 3) - 0.5) * w, ry = (hash01(i, seed + 4) - 0.5) * h; ctx.fillStyle = `rgba(70,50,30,${0.3 + 0.4 * hash01(i, seed + 5)})`; ctx.beginPath(); ctx.arc(rx, ry, w * 0.02 + w * 0.06 * hash01(i, seed + 6), 0, M.TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9 * decay; i++) { ctx.beginPath(); ctx.arc((hash01(i, seed + 7) - 0.5) * w, (hash01(i, seed + 8) > 0.5 ? 1 : -1) * h * 0.5, w * 0.03 + w * 0.05 * hash01(i, seed + 9), 0, M.TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}
function brick(ctx, x, y, w, h, col = '#8fa07e') {
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 1; i < 6; i++) ctx.fillRect(x, y + (h * i) / 6, w, 1.5);
  ctx.fillStyle = '#e8e0c8'; ctx.fillRect(x + w * 0.42, y, w * 0.16, h);
}
function chute(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; M.rrect(ctx, -110, -80, 230, 180, 24); ctx.fill();
  ctx.fillStyle = '#5e6440'; M.rrect(ctx, -120, -95, 230, 180, 24); ctx.fill();
  ctx.strokeStyle = '#3a3e26'; ctx.lineWidth = 6; M.rrect(ctx, -104, -80, 198, 150, 16); ctx.stroke();
  ctx.fillStyle = '#2e301e'; for (const dx of [-60, 40]) ctx.fillRect(dx, -100, 22, 190);
  ctx.fillStyle = '#c8c8c0'; ctx.fillRect(-20, -18, 34, 34); ctx.fillStyle = '#b8222a'; ctx.fillRect(-14, -12, 22, 22);
  ctx.restore();
}

// ---------------------------------------------------------------- shots
const SHOTS = [
  // 1. HOOK: the ticket. DAN COOPER / ONE WAY / 24 NOV 1971
  [0, CUT.ff, (ctx, u, t, u3, t3) => {
    hookBg(ctx, t3);
    const p = E.inOutSine(prog(u, 0, CUT.ff));
    const s = HOOK.s * (1 + 0.06 * p), y = HOOK.y + 40 * p;
    ticket(ctx, CX, y, s, HOOK.rot + 0.02 * p, { nameHi: 1 });
    inkStamp(ctx, 'ONE WAY', CX + 220, y + 120, 92, u, K.ticket, -0.16);
    inkStamp(ctx, 'PAID CASH', CX - 250, y + 175, 58, u, K.ticket + 0.9, 0.1);
    inkStamp(ctx, '24 NOV 1971', CX + 120, y - 250, 82, u, K.y71, 0.06, '#1f3c8a');
    typed(ctx, 'the day before Thanksgiving', CX, y + 305, 46, C.bone, 'center', u, K.y71 + 0.6, 30);
    vignette(ctx, 0.9);
    tag(ctx, 'NEVER FOUND · 1971', CX, SAFE.y + 110, 70, u, -4);
    captions(ctx, t);
  }],
  // 2. that night he jumps out of a jet... and is never found (the flash-forward)
  [CUT.ff, CUT.cabin, (ctx, u, t, u3, t3) => {
    const p = prog(u3, CUT.ff, CUT.cabin);
    const fall = clamp((u3 - K.jumps) / 4.3);
    const man = u3 < K.jumps ? { pos: [0, -3.75, 15.6], stand: true } : { pos: [-0.8 * fall, -3.75 - 60 * fall * fall, 15.6 + 12 * fall], rx: fall * 6, rz: fall * 2.5 };
    const fe = E.inOutSine(clamp((u3 - K.jumps) / 2.2));
    const look = [lerp(0, man.pos[0], fe), lerp(-3.2, man.pos[1], fe), lerp(15, man.pos[2], fe)];
    const cam = [lerp(-4.5, -5, p), lerp(-14, -16, p), 23];
    const flash = u3 > K.night && u3 < K.night + 0.4 ? 0.25 : 0;
    stage(ctx, 'sky', t3, u3, { cam: [cam, look, 46, 0.08], jet: { stairs: 1, pitch: 0.03 }, man, flash, rain: { dir: [0, -0.3, 1], speed: 60, len: 2.2, box: 16 } });
    vignette(ctx, 1);
    tag(ctx, 'THAT NIGHT', CX, SAFE.y + 110, 70, u, K.night, { bg: '#ffffff', fg: '#000' });
    slam(ctx, 'NEVER FOUND', CX, 620, 150, u, K.never, { color: C.red });
    captions(ctx, t);
  }],
  // 3. right after takeoff, he hands the flight attendant a note
  [CUT.cabin, CUT.note, (ctx, u, t, u3, t3) => {
    const c = camKeys(u3, [[CUT.cabin, [[0, 0.62, 1.0], [-0.15, 0.0, 9], 56, 0]], [K.fa, [[0.04, 0.55, 4.0], [0, -0.05, 9], 52, 0]], [CUT.note, [[0.1, 0.42, 5.5], [0.15, -0.2, 8.6], 46, 0]]], E.inOutSine);
    stage(ctx, 'cabin', t3, u3, { cam: c, hand: E.inOutCubic(prog(u3, K.note - 1.4, K.note)) });
    vignette(ctx, 0.9);
    tag(ctx, 'FLIGHT 305', CX, SAFE.y + 110, 66, u, CUT.cabin + 0.1);
    typed(ctx, 'Portland → Seattle', CX, SAFE.y + 200, 44, C.bone, 'center', u, CUT.cabin + 0.5, 40);
    if (u >= K.fa) tag(ctx, 'FLORENCE SCHAFFNER', CX, SAFE.y + 300, 54, u, K.fa, { bg: '#ffffff', fg: '#000', rot: 0.02 });
    captions(ctx, t);
  }],
  // 4. the note, in felt-tip capitals, as he whispers it
  [CUT.note, CUT.brief, (ctx, u, t) => {
    fill(ctx, '#0c0b0a');
    const zoom = 1 + 0.06 * prog(u, CUT.note, CUT.brief);
    ctx.save(); ctx.translate(CX, 830); ctx.scale(zoom, zoom); ctx.rotate(0.03); ctx.translate(-CX, -830);
    const unf = E.outCubic(prog(u, CUT.note, CUT.note + 0.6));
    ctx.save(); ctx.translate(CX, 830); ctx.scale(1, lerp(0.1, 1, unf)); ctx.translate(-CX, -830);
    paperRect(ctx, 150, 430, 780, 800, { col: '#f3efe6', seed: 9, dark: '#c8bca0' });
    ctx.strokeStyle = 'rgba(120,110,90,0.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(150, 830); ctx.lineTo(930, 830); ctx.stroke();
    ctx.restore();
    const lines = [['MISS —', K.miss - 0.1, K.miss + 0.9], ['I HAVE A BOMB', wb('N2', 0) - 0.1, wb('N2', 4)], ['IN MY BRIEFCASE', wb('N2', 4), wb('N2', 7) - 0.4],
      ['AND WANT YOU TO', wb('N2', 7) - 0.1, wb('N2', 11)], ['SIT BY ME.', wb('N2', 11), K.me + 0.8]];
    lines.forEach(([str, a, b], i) => { const s = 62; feltLine(ctx, str, 215, 520 + i * 125, s, clamp((u - a) / (b - a)), i * 50); });
    ctx.restore();
    if (u >= K.bomb) { const hb = Math.exp(-((u - K.bomb) % 1.25) * 5); veil(ctx, 0.22 * hb, '#4a0000'); }
    vignette(ctx, 0.9);
    tag(ctx, 'THE NOTE', CX, SAFE.y + 110, 66, u, CUT.note + 0.2, { bg: '#ffffff', fg: '#000' });
    captions(ctx, t, 1430);
  }],
  // 5. the attaché case: red cylinders, wires, a battery
  [CUT.brief, CUT.demands, (ctx, u, t, u3, t3) => {
    const hi = { flare: Math.exp(-Math.max(0, u - K.red) * 1.2) * (u >= K.red ? 1 : 0), wire: Math.exp(-Math.max(0, u - K.wires) * 1.2) * (u >= K.wires ? 1 : 0), bat: Math.exp(-Math.max(0, u - K.battery) * 1.2) * (u >= K.battery ? 1 : 0) };
    const p = prog(u3, CUT.brief, CUT.demands);
    stage(ctx, 'case', t3, u3, { cam: [[lerp(-0.25, 0.1, p), lerp(1.6, 1.2, p), lerp(0.9, 0.55, p)], [0.05, 0, 0.0], 42, 0.05], open: prog(u3, CUT.brief, CUT.brief + 0.8), hi });
    vignette(ctx, 1);
    tag(ctx, 'RED CYLINDERS', CX, SAFE.y + 110, 70, u, K.red);
    if (u >= K.wires) tag(ctx, 'WIRES', CX - 170, SAFE.y + 230, 70, u, K.wires, { rot: 0.03 });
    if (u >= K.battery) tag(ctx, 'A BATTERY', CX + 130, SAFE.y + 350, 70, u, K.battery, { rot: -0.02 });
    typed(ctx, 'FBI agents later thought: probably road flares', CX, 1130, 38, C.bone, 'center', u, K.battery + 0.7, 50);
    captions(ctx, t, 1330);
  }],
  // 6. $200,000 in twenties. And four parachutes.
  [CUT.demands, CUT.seattle, (ctx, u, t) => {
    fill(ctx, '#101410');
    // the bricks of twenties stack up as the count runs
    const cnt = E.outCubic(prog(u, CUT.demands + 0.15, K.dollars + 0.3));
    const nB = Math.round(cnt * 40);
    const sh = E.inOutCubic(prog(u, K.four - 0.3, K.four + 0.3));
    ctx.save(); ctx.translate(CX, 300); ctx.scale(lerp(1, 0.62, sh), lerp(1, 0.62, sh)); ctx.translate(-CX, -300);
    for (let i = 0; i < nB; i++) { const col = i % 8, row = Math.floor(i / 8); brick(ctx, 140 + col * 102 + (row % 2) * 20, 1110 - row * 74, 92, 62, M.mix('#8fa07e', '#6e8060', hash01(i, 3))); }
    const v = Math.round((cnt * 200000) / 20) * 20;
    slam(ctx, '$' + v.toLocaleString('en-US'), CX, 640, 200, u, CUT.demands + 0.15, { color: '#e6f0d8', over: 1.1 });
    typed(ctx, '10,000 × $20 bills', CX, 740, 50, C.bone, 'center', u, K.two, 30);
    ctx.restore();
    tag(ctx, 'BY 5:00 PM', CX, SAFE.y + 110, 66, u, CUT.demands + 0.3);
    for (let k = 0; k < 4; k++) {
      const b0 = K.four + 0.2 + k * 0.38;
      if (u < b0 - 0.3) continue;
      const d = E.outBounce(clamp((u - b0 + 0.3) / 0.6));
      chute(ctx, 180 + k * 215, lerp(-200, 1060, d), 0.82, (k - 1.5) * 0.08);
    }
    if (u >= K.four) typed(ctx, '2 back · 2 front', CX, 1225, 44, C.bone, 'center', u, K.four + 0.5, 30);
    vignette(ctx, 0.9);
    captions(ctx, t, 1360);
  }],
  // 7. Seattle: he gets it all, and lets the passengers go
  [CUT.seattle, CUT.takeoff, (ctx, u, t, u3, t3) => {
    const c = camKeys(u3, [[CUT.seattle, [[-26, 5, 10], [-2, 3, -8], 50, 0]], [CUT.takeoff, [[-21, 2.6, 5], [-6, 2.4, -8], 46, 0]]], E.inOutSine);
    stage(ctx, 'ground', t3, u3, { cam: c, jet: { pos: [0, 3.8, 0], yaw: 0, stairs: 0 }, walk: prog(u3, K.pass - 0.8, CUT.takeoff + 1) * 1.3 });
    vignette(ctx, 0.9);
    tag(ctx, 'SEATTLE-TACOMA AIRPORT', CX, SAFE.y + 110, 60, u, CUT.seattle + 0.1);
    if (u >= K.pass) tag(ctx, 'PASSENGERS RELEASED', CX, SAFE.y + 220, 60, u, K.pass, { bg: '#ffffff', fg: '#000', rot: 0.02 });
    captions(ctx, t);
  }],
  // 8. back into the night: his orders
  [CUT.takeoff, CUT.t813, (ctx, u, t, u3, t3) => {
    const p = prog(u3, CUT.takeoff, CUT.t813);
    stage(ctx, 'sky', t3, u3, { cam: [[lerp(28, 18, p), lerp(-4, 2, p), lerp(-10, 6, p)], [0, 0.5, 0], 52, -0.05], jet: { stairs: 0, pitch: 0.12, gear: true }, rain: { dir: [0, -0.3, 1], speed: 60, len: 2.2, box: 16 } });
    vignette(ctx, 0.9);
    tag(ctx, '7:40 PM', CX, SAFE.y + 110, 66, u, CUT.takeoff + 0.1);
    const orders = ['→ MEXICO CITY', 'MAX 10,000 FT', 'GEAR DOWN', 'FLAPS 15°', 'UNPRESSURIZED'];
    orders.forEach((s, i) => { const b0 = CUT.takeoff + 0.35 + i * 0.32; if (u >= b0) tag(ctx, s, SAFE.x + 20, 560 + i * 100, 58, u, b0, { align: 'left', bg: i === 0 ? C.red : 'rgba(0,0,0,0.75)', rot: 0 }); });
    captions(ctx, t);
  }],
  // 9. at 8:13, the tail jolts upward
  [CUT.t813, CUT.jump, (ctx, u, t, u3, t3) => {
    const j = u3 >= K.jolts ? Math.exp(-(u3 - K.jolts) * 3) : 0;
    const shake = u3 >= K.jolts ? Math.exp(-(u3 - K.jolts) * 2.5) * Math.sin((u3 - K.jolts) * 40) : 0;
    const p = prog(u3, CUT.t813, CUT.jump);
    stage(ctx, 'sky', t3, u3, { cam: [[lerp(-14, -11, p), lerp(-5, -3, p) + shake * 0.6, lerp(30, 27, p)], [0, -0.5 + shake * 0.4, 13], 46, 0.06 + shake * 0.03], jet: { stairs: 1, pitch: 0.03 - j * 0.09 }, rain: { dir: [0, -0.3, 1], speed: 60, len: 2.2, box: 16 } });
    if (j > 0.02) veil(ctx, j * 0.25, '#ff2020');
    vignette(ctx, 1);
    // the cockpit clock: 8:13
    if (u >= K.t813 - 0.1) {
      const k = springU(u, K.t813 - 0.1, { stiffness: 800, damping: 30 });
      ctx.save(); ctx.translate(CX - 70, 640); ctx.scale(lerp(1.3, 1, k), lerp(1.3, 1, k));
      for (const [i, d] of [[0, '8'], [1, '1'], [2, '3']]) { const x = -250 + i * 170 + (i > 0 ? 60 : 0); ctx.fillStyle = '#111'; M.rrect(ctx, x, -130, 150, 220, 14); ctx.fill(); ctx.fillStyle = '#000'; ctx.fillRect(x, -22, 150, 4); ctx.font = fnt(190); ctx.textAlign = 'center'; ctx.fillStyle = '#f2eee4'; ctx.fillText(d, x + 75, 62); }
      ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(-60, -40, 12, 0, M.TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-60, 30, 12, 0, M.TAU); ctx.fill();
      ctx.font = fnt(70); ctx.fillStyle = C.bone; ctx.textAlign = 'left'; ctx.fillText('PM', 318, 62);
      ctx.restore();
    }
    if (u >= K.jolts) slam(ctx, 'THE TAIL JOLTS', CX, 920, 120, u, K.jolts, { color: C.red });
    captions(ctx, t);
  }],
  // 10. he's jumped. Into freezing darkness... in loafers. (falling away from the jet)
  [CUT.jump, CUT.reno, (ctx, u, t, u3, t3) => {
    const p = prog(u3, CUT.jump, CUT.reno);
    const camY = -6 - 210 * E.inQuad(p);
    const fl = [K.dark, K.dark + 0.5].reduce((a, b) => a + (u3 >= b ? Math.exp(-(u3 - b) * 6) : 0), 0);
    stage(ctx, 'sky', t3, u3, { cam: [[2 * Math.sin(p * 9), camY, 20 + 6 * p], [0, camY + 40 + 30 * p, 14 - 10 * p], 62, p * 2.2], jet: { stairs: 1, pitch: 0.03 }, flash: fl * 0.5, rain: { dir: [0.1, 1, 0.15], speed: 70, len: 2.6, box: 14 }, near: 20, far: 220 });
    veil(ctx, 0.25 * prog(u, K.dark, K.dark + 1.5));
    vignette(ctx, 1);
    slam(ctx, 'JUMPED', CX, 640, 200, u, K.jumped, { color: C.bone });
    if (u >= K.freezing) tag(ctx, '−7°C · SLEET · NIGHT', CX, SAFE.y + 110, 62, u, K.freezing, { bg: '#ffffff', fg: '#000' });
    if (u >= K.loafers) tag(ctx, 'IN LOAFERS', CX, 860, 90, u, K.loafers);
    captions(ctx, t);
  }],
  // 11. Reno: the jet lands, stairs still down
  [CUT.reno, CUT.empty, (ctx, u, t, u3, t3) => {
    const p = prog(u3, CUT.reno, CUT.empty);
    const z = lerp(-30, -150, E.outCubic(p));
    stage(ctx, 'ground', t3, u3, { cam: [[lerp(-30, -17, p), lerp(6, 3, p), z + lerp(50, 30, p)], [0, 3, z + 9], 46, 0], reno: 1, jet: { pos: [0, 3.8, z], yaw: 0, stairs: 1, pitch: lerp(0.06, 0, prog(u3, CUT.reno, CUT.reno + 1.2)) } });
    vignette(ctx, 0.9);
    tag(ctx, 'RENO · 11:02 PM', CX, SAFE.y + 110, 66, u, CUT.reno + 0.1);
    if (u >= K.stairs) tag(ctx, 'STAIRS STILL DOWN', CX, SAFE.y + 220, 62, u, K.stairs, { bg: '#ffffff', fg: '#000', rot: 0.02 });
    captions(ctx, t);
  }],
  // 12. cabin empty; the clip-on tie on his seat
  [CUT.empty, CUT.y80, (ctx, u, t, u3, t3) => {
    const p = prog(u3, CUT.empty, CUT.y80);
    const c = camKeys(u3, [[CUT.empty, [[0, 0.6, 2.0], [0, 0.1, 9.5], 56, 0]], [K.empty + 0.6, [[0.02, 0.62, 5.0], [-0.2, -0.1, 9], 52, 0]], [CUT.y80, [[0.1, 0.78, 7.25], [-0.42, -0.42, 7.75], 50, 0]]], E.inOutSine);
    stage(ctx, 'cabin', t3, u3, { cam: c, empty: 1, doorOpen: 1 });
    vignette(ctx, 1);
    slam(ctx, 'EMPTY', CX, 640, 200, u, K.empty, { color: C.red });
    typed(ctx, 'left behind: a clip-on tie', CX, 760, 48, C.bone, 'center', u, K.empty + 0.25, 75);
    captions(ctx, t);
  }],
  // 13. 1980: an eight-year-old digging by the Columbia River finds rotting twenties
  [CUT.y80, CUT.money, (ctx, u, t, u3, t3) => {
    const c = camKeys(u3, [[CUT.y80, [[6, 2.6, 9], [0, 0.5, 0], 46, 0]], [K.finds, [[-1.6, 1.4, 4.0], [0.3, 0.2, 1.3], 44, 0]], [CUT.money, [[-0.9, 1.5, 2.8], [0.1, 0.05, 1.15], 42, 0]]], E.inOutSine);
    stage(ctx, 'river', t3, u3, { cam: c, found: prog(u3, K.finds, K.twenties + 0.4) });
    vignette(ctx, 0.8);
    slam(ctx, '1980', CX, SAFE.y + 230, 230, u, K.y80, { color: C.bone, over: 1.2 });
    if (u >= K.eight) tag(ctx, 'BRIAN INGRAM, 8', CX, SAFE.y + 400, 60, u, K.eight);
    if (u >= K.columbia) typed(ctx, 'Tena Bar · Columbia River · Feb 10', CX, SAFE.y + 490, 44, C.bone, 'center', u, K.columbia, 40);
    captions(ctx, t);
  }],
  // 14. $5,800. The serial numbers match.
  [CUT.money, CUT.rest, (ctx, u, t) => {
    fill(ctx, '#15130f');
    const d = E.outCubic(prog(u, CUT.money, CUT.money + 0.8));
    for (let i = 0; i < 3; i++) bill(ctx, CX - 200 + i * 200, lerp(1300, 820, d) + (i % 2) * 60, 360, 160, { rot: (i - 1) * 0.12, decay: 0.85, seed: 10 + i });
    slam(ctx, '$5,800', CX, 560, 200, u, K.fifty, { color: '#e6f0d8', over: 1.15 });
    typed(ctx, '290 bills, in three packets', CX, 660, 46, C.bone, 'center', u, K.fifty + 0.8, 40);
    if (u >= K.serial - 0.4) {
      const k = E.outCubic(prog(u, K.serial - 0.4, K.serial + 0.4));
      ctx.save(); ctx.globalAlpha = k;
      bill(ctx, CX, 1060, 620, 270, { seed: 3, serial: true });
      ctx.restore();
      typed(ctx, 'serials microfilmed in 1971: most begin with “L”', CX, 1260, 38, C.bone, 'center', u, K.serial + 0.2, 50);
    }
    inkStamp(ctx, 'MATCH', CX + 150, 1110, 120, u, K.match, -0.12);
    vignette(ctx, 0.9);
    captions(ctx, t, 1420);
  }],
  // 15. the rest has never been found
  [CUT.rest, CUT.fbi, (ctx, u, t) => {
    fill(ctx, '#0f0f10');
    const cols = 10, bw = 78, bh = 44, x0 = CX - (cols * (bw + 8)) / 2, y0 = 460;
    const n = 100, found = 2.9;   // $5,800 of $200,000
    const show = E.outCubic(prog(u, CUT.rest, CUT.rest + 1.2));
    for (let i = 0; i < n * show; i++) {
      const x = x0 + (i % cols) * (bw + 8), y = y0 + Math.floor(i / cols) * (bh + 10);
      if (i < Math.floor(found)) brick(ctx, x, y, bw, bh, '#8fa07e');
      else if (i < found) { brick(ctx, x, y, bw * (found % 1), bh, '#8fa07e'); ctx.strokeStyle = 'rgba(200,200,190,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.strokeRect(x, y, bw, bh); ctx.setLineDash([]); }
      else { ctx.strokeStyle = 'rgba(200,200,190,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.strokeRect(x, y, bw, bh); ctx.setLineDash([]); }
    }
    typed(ctx, 'each block = $2,000 of the ransom', CX, y0 + 10 * (bh + 10) + 50, 40, C.bone, 'center', u, CUT.rest + 0.6, 40);
    tag(ctx, 'FOUND: $5,800', CX - 120, SAFE.y + 110, 62, u, CUT.rest + 0.3, { bg: '#6f8560' });
    if (u >= K.nfound) slam(ctx, 'THE REST: NEVER FOUND', CX, 1210, 96, u, K.nfound, { color: C.red });
    vignette(ctx, 0.8);
    captions(ctx, t, 1420);
  }],
  // 16. 2016: the FBI stops actively investigating (the NORJAK file)
  [CUT.fbi, CUT.unsolved, (ctx, u, t) => {
    fill(ctx, '#121010');
    const z = 1 + 0.05 * prog(u, CUT.fbi, CUT.unsolved);
    ctx.save(); ctx.translate(CX, 860); ctx.scale(z, z); ctx.rotate(-0.02); ctx.translate(-CX, -860);
    paperRect(ctx, 120, 400, 840, 980, { col: '#d8c08a', seed: 13, dark: '#8a7040' });
    ctx.fillStyle = '#d8c08a'; M.rrect(ctx, 650, 360, 280, 70, 12); ctx.fill();
    ctx.font = fnt(40, TYPE); ctx.fillStyle = '#2a2014'; ctx.textAlign = 'center'; ctx.fillText('NORJAK', 790, 410);
    paperRect(ctx, 170, 460, 740, 880, { col: '#efe9dc', seed: 14, dark: '#b8ac90', shadow: false });
    const lines = ['FEDERAL BUREAU OF INVESTIGATION', '', 'NORTHWEST HIJACKING (NORJAK)', 'FLIGHT 305 · 24 NOVEMBER 1971', '', 'SUBJECT: UNKNOWN', 'ALIAS: "DAN COOPER"', 'RANSOM: $200,000', 'RECOVERED: $5,800 (1980)'];
    lines.forEach((l, i) => typed(ctx, l, 220, 540 + i * 58, 34, '#1d1a17', 'left', u, CUT.fbi + 0.2 + i * 0.45, 40, false));
    ctx.restore();
    slam(ctx, '2016', CX - 60, 362, 120, u, K.y16, { color: C.bone, over: 1.2 });
    inkStamp(ctx, 'SUSPENDED', CX, 1170, 130, u, K.invest, -0.1, C.red, 'ACTIVE INVESTIGATION · JULY 2016');
    vignette(ctx, 0.8);
    captions(ctx, t, 1450);
  }],
  // 17. still the only unsolved airline hijacking on record
  [CUT.unsolved, CUT.paper, (ctx, u, t, u3, t3) => {
    const p = prog(u3, CUT.unsolved, CUT.paper);
    stage(ctx, 'sky', t3, u3, { cam: [[lerp(-60, -40, p), lerp(10, 4, p), lerp(60, 80, p)], [0, 0, -10], 40, 0.04], jet: { stairs: 1, pitch: 0.03 }, rain: { dir: [0, -0.3, 1], speed: 60, len: 2.2, box: 16 }, far: 220 });
    veil(ctx, 0.3);
    vignette(ctx, 1);
    inkStamp(ctx, 'UNSOLVED', CX, 760, 170, u, K.unsolved, -0.1);
    if (u >= K.record) tag(ctx, 'THE ONLY ONE ON RECORD', CX, 960, 66, u, K.record, { bg: '#ffffff', fg: '#000' });
    tag(ctx, 'SINCE 1971', CX, SAFE.y + 110, 66, u, CUT.unsolved + 0.2);
    captions(ctx, t);
  }],
  // 18. even "D.B." was a reporter's mistake
  [CUT.paper, CUT.name, (ctx, u, t) => {
    fill(ctx, '#0e0d0c');
    const z = 1 + 0.06 * prog(u, CUT.paper, CUT.name);
    ctx.save(); ctx.translate(CX, 860); ctx.scale(z, z); ctx.rotate(0.025); ctx.translate(-CX, -860);
    paperRect(ctx, 90, 360, 900, 1000, { col: '#e4dfd2', seed: 17, dark: '#a8a090' });
    ctx.fillStyle = '#1d1a17'; ctx.fillRect(130, 400, 820, 8); ctx.fillRect(130, 520, 820, 3);
    ctx.font = fnt(70); ctx.textAlign = 'center'; ctx.fillText('THE EVENING EDITION', CX, 492);
    const HL = '“D. B. COOPER”';
    ctx.font = fnt(170); const hs = Math.min(170, (170 * 800) / ctx.measureText(HL).width);
    ctx.font = fnt(hs); const hw = ctx.measureText(HL).width, hx = CX - hw / 2;
    const db0 = hx + ctx.measureText('“').width, db1 = hx + ctx.measureText('“D. B.').width;
    ctx.fillText(HL, CX, 720);
    ctx.font = fnt(56); ctx.fillText('HIJACKER BAILS OUT WITH $200,000', CX, 810);
    ctx.fillStyle = 'rgba(30,26,23,0.5)';
    for (let i = 0; i < 14; i++) for (const c of [0, 1]) ctx.fillRect(150 + c * 410, 870 + i * 30, 380 - (i % 4 === 3 ? 120 : 0), 10);
    if (u >= K.db + 0.1) {
      const k = E.outCubic(prog(u, K.db + 0.1, K.db + 0.6));
      ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(db0 - 10, 720 - hs * 0.36 + 8); ctx.lineTo(db0 - 10 + (db1 - db0 + 20) * k, 720 - hs * 0.36 - 8); ctx.stroke(); ctx.restore();
      feltLine(ctx, 'DAN', (db0 + db1) / 2 - feltWidth('DAN', 70) / 2, 530, 70, prog(u, K.db + 0.6, K.db + 1.6), 7, C.red, 0.15);
    }
    ctx.restore();
    tag(ctx, 'A REPORTER’S MISTAKE', CX, SAFE.y + 110, 62, u, K.mistake - 0.1);
    typed(ctx, 'on deadline, “Dan Cooper” became “D. B. Cooper”', CX, 1440, 36, C.bone, 'center', u, K.db + 1.0, 60);
    vignette(ctx, 0.8);
    captions(ctx, t, 1330);
  }],
  // 19. the only name we have is: (back to the ticket, landing on frame 0's framing: the loop)
  [CUT.name, 99.01, (ctx, u, t, u3, t3) => {
    hookBg(ctx, t3 - DUR);
    const p = E.outCubic(prog(u, CUT.name, 98.4));
    ticket(ctx, CX, lerp(H * 0.62, HOOK.y, p), HOOK.s * lerp(0.82, 1, p), lerp(0.12, HOOK.rot, p), { nameHi: prog(u, K.name, K.is + 0.6) });
    vignette(ctx, 0.9);
    if (u >= 98.4) tag(ctx, 'NEVER FOUND · 1971', CX, SAFE.y + 110, 70, u, 98.4);
    captions(ctx, t);
  }],
];

// ---------------------------------------------------------------- post
function makePost() {
  for (let k = 0; k < 4; k++) {
    const cv = document.createElement('canvas'); cv.width = 384; cv.height = 384;
    const c = cv.getContext('2d'), img = c.createImageData(384, 384), r = M.mulberry32(900 + k);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (r() + r() + r() - 1.5) * 110; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    c.putImageData(img, 0, 0); GRAIN.push(cv);
  }
  SCAN = document.createElement('canvas'); SCAN.width = W; SCAN.height = H;
  const sc = SCAN.getContext('2d'); sc.fillStyle = 'rgba(0,0,0,0.2)';
  for (let y = 4; y < H; y += 5) sc.fillRect(0, y, W, 1);
  VIG = document.createElement('canvas'); VIG.width = W; VIG.height = H;
  const vc = VIG.getContext('2d');
  const g = vc.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.55);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,0,0,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0.8)');
  vc.fillStyle = g; vc.fillRect(0, 0, W, H);
}
function post(ctx, u, t) {
  const fr = Math.floor(t * 24);
  const pat = ctx.createPattern(GRAIN[fr % 4], 'repeat');
  pat.setTransform(new DOMMatrix().translate(Math.floor(hash01(fr, 1) * 384), Math.floor(hash01(fr, 2) * 384)));
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.18; ctx.fillStyle = pat; ctx.fillRect(0, 0, W, H); ctx.restore();
  const r = M.mulberry32(fr * 7 + 3);
  if (r() < 0.18) { ctx.save(); ctx.fillStyle = 'rgba(230,220,200,0.25)'; ctx.fillRect(r() * W, 0, 2, H); ctx.restore(); }
  for (let i = 0; i < 2; i++) if (r() < 0.3) { ctx.save(); ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.5)' : 'rgba(240,230,210,0.35)'; ctx.beginPath(); ctx.arc(r() * W, r() * H, 1 + r() * 4, 0, M.TAU); ctx.fill(); ctx.restore(); }
  ctx.drawImage(SCAN, 0, 0);
  // 1971 film stock: warm highlights
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.14; fill(ctx, '#c08850'); ctx.restore();
}

M.film({
  fonts: [`400 100px ${DISPLAY}`, `400 60px ${TYPE}`],
  hits: HITS,
  samples: 1,
  async init() {
    P.initPS1();
    S.initWorld();
    SETS.sky = S.skySet();
    SETS.cabin = S.cabinSet();
    SETS.ground = S.groundSet();
    SETS.case = S.caseSet();
    SETS.river = S.riverSet();
    makePost();
    window.SETS = SETS; window.K = K; window.CUT = CUT;
    for (const k of Object.keys(SETS)) P.renderSet(SETS[k], 0, 0, {});
  },
  draw(ctx, u, t) {
    fill(ctx, '#000');
    const t3 = Math.floor(t * 30) / 30, u3 = ub(t3);
    const shot = SHOTS.find(([a, b]) => u >= a && u < b) || SHOTS[SHOTS.length - 1];
    shot[2](ctx, u, t, u3, t3);
  },
  post,
});
