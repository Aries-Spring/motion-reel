// type.js: how the words are sung on screen. Every style reads the word timings in lyrics.json, so a
// word lights on its sung onset (40 ms early) and nothing is keyed by hand.
//   karaoke  the verse line, bottom-left serif; dim until sung, teal while sung, white after
//   giant    one word at a time, huge (the chorus)
//   slam     the whole line slams in, words light as sung (final chorus)
//   tiny     small, centred, alone in the dark (five turns)
//   typed    the line typed into a UI bubble as it is sung (Bing's voice)
import * as M from './lib/motion.js';
import { C, fD, fUI } from './ui.js';
import { lines } from './perform.js';

const { W, H } = M;
const LEAD = 0.04;
export const L = (i) => lines()[i];
// the visible window of line i: from a little before its first word until the next line takes over
export function windowOf(i, pre = 0.3, post = 0.6) {
  const a = L(i), n = lines()[i + 1];
  const end = Math.min(a.t1 + post, n ? n.t0 - pre - 0.02 : 1e9);
  return [a.t0 - pre, Math.max(a.t1 + 0.15, end)];
}
// the fraction of line i's characters sung by time t (inside a word, by its duration)
export function sungChars(i, t) {
  const ws = L(i).words; let n = 0;
  for (let k = 0; k < ws.length; k++) {
    const w = ws[k], len = w.w.length + (k < ws.length - 1 ? 1 : 0);
    const f = M.clamp((t + LEAD - w.t0) / Math.max(0.08, Math.min(0.35, w.t1 - w.t0)));
    n += f * len;
    if (f < 1) break;
  }
  return Math.round(n);
}
export function typedText(i, t, text = null) { const s = text || L(i).text; return s.slice(0, sungChars(i, t)); }
export const wordState = (w, t) => (t < w.t0 - LEAD ? 0 : t <= w.t1 + 0.08 ? 1 : 2);   // 0 waiting, 1 sung now, 2 done

function shadowed(ctx, on, blur = 22, a = 0.55) {
  if (on) { ctx.shadowColor = `rgba(2,4,14,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = 2; } else { ctx.shadowColor = 'transparent'; }
}

// ---------------------------------------------------------------- karaoke
const layoutCache = new Map();
function layoutWords(ctx, words, f, maxW, space) {
  const key = f + maxW + words.map((w) => w.w).join(' ');
  if (layoutCache.has(key)) return layoutCache.get(key);
  ctx.font = f;
  const rows = [[]]; let x = 0;
  for (const w of words) {
    const ww = ctx.measureText(w.w).width;
    if (x > 0 && x + ww > maxW) { rows.push([]); x = 0; }
    rows[rows.length - 1].push({ w, x, ww }); x += ww + space;
  }
  const out = rows.map((r) => ({ items: r, width: r.length ? r[r.length - 1].x + r[r.length - 1].ww : 0 }));
  layoutCache.set(key, out);
  return out;
}
export function karaoke(ctx, t, i, { x = 120, y = H - 110, size = 70, align = 'left', light = false, maxW = 1250, pre = 0.3, post = 0.7, accent = C.teal, shadow = true, alpha = 1, rise = 22 } = {}) {
  const [a, b] = windowOf(i, pre, post);
  if (t < a || t > b + 0.35) return;
  const A = alpha * M.E.outCubic(M.clamp((t - a) / 0.22)) * (1 - M.E.inCubic(M.clamp((t - b) / 0.3)));
  const f = fD(size), lh = size * 1.08;
  const rows = layoutWords(ctx, L(i).words, f, maxW, size * 0.26);
  const y0 = y - (rows.length - 1) * lh;
  if (!light && shadow) {   // a soft dark scrim under the line, so it reads over light shards and glows
    const wMax = Math.max(...rows.map((r) => r.width)), x0 = align === 'center' ? x - wMax / 2 : align === 'right' ? x - wMax : x;
    ctx.save(); ctx.globalAlpha = A * 0.55;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(2,4,14,0.85)'); g.addColorStop(1, 'rgba(2,4,14,0)');
    ctx.translate(x0 + wMax / 2, y0 + (rows.length - 1) * lh / 2 - size * 0.3); ctx.scale(wMax * 0.72 + size, (rows.length * lh) * 0.9 + size * 0.6);
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  ctx.save(); ctx.font = f; ctx.textBaseline = 'alphabetic';
  rows.forEach((r, ri) => {
    const rx = align === 'center' ? x - r.width / 2 : align === 'right' ? x - r.width : x;
    for (const it of r.items) {
      const st = wordState(it.w, t);
      const k = M.spring(Math.max(0, t - (it.w.t0 - LEAD)), M.SPRING.snappy);
      const dy = st === 0 ? rise * 0.35 : rise * 0.35 * (1 - k);
      const col = st === 1 ? accent : light ? C.ink : '#FFFFFF';
      ctx.globalAlpha = A * (st === 0 ? 0.36 : 1);
      shadowed(ctx, shadow && !light);
      ctx.fillStyle = col;
      ctx.fillText(it.w.w, rx + it.x, y0 + ri * lh + dy);
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- giant: one word at a time
export function giant(ctx, t, i, { x = W / 2, y = H * 0.6, max = 250, maxW = W * 0.82, keys = [], color = '#FFFFFF', shadow = true, alpha = 1, pre = 0.05, post = 0.45, tilt = 0 } = {}) {
  const ln = L(i), ws = ln.words;
  const nxt = lines()[i + 1];
  const end = Math.min(ln.t1 + post, nxt ? nxt.t0 - pre - 0.01 : 1e9);
  if (t < ws[0].t0 - pre || t > end) return;
  let k = 0; for (let j = 0; j < ws.length; j++) if (t >= ws[j].t0 - pre) k = j;
  const w = ws[k], word = w.w;
  ctx.save();
  let size = max; ctx.font = fD(size);
  const tw = ctx.measureText(word).width; if (tw > maxW) size = (max * maxW) / tw;
  const e = M.spring(Math.max(0, t - (w.t0 - pre)), { stiffness: 380, damping: 22 });
  const s = 1.22 - 0.22 * e;
  const out = M.clamp((t - (end - 0.18)) / 0.18);
  ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s);
  ctx.font = fD(size); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = alpha * M.clamp(e * 3) * (1 - out);
  shadowed(ctx, shadow, 40, 0.6);
  const bare = word.replace(/[^A-Za-z']/g, '').toLowerCase();
  ctx.fillStyle = keys.includes(bare) ? C.teal : color;
  ctx.fillText(word, 0, size * 0.3);
  ctx.restore();
  return { word: bare, k, size };
}

// ---------------------------------------------------------------- slam: the whole line, hard
export function slam(ctx, t, i, { x = W / 2, y = H * 0.84, size = 118, maxW = W * 0.86, pre = 0.12, post = 0.5, accent = C.teal, alpha = 1, until = 1e9 } = {}) {
  const ln = L(i), [a, b] = windowOf(i, pre, post);
  if (t < a || t > b + 0.2) return;
  const f = fD(size), lh = size * 1.0;
  const rows = layoutWords(ctx, ln.words, f, maxW, size * 0.25);
  const e = M.spring(t - a, { stiffness: 520, damping: 26 });
  const s = 1.35 - 0.35 * e, out = Math.max(M.clamp((t - b) / 0.2), M.clamp((t - until) / 0.12));   // `until`: the next line is coming, clear out fast but not in one frame
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.font = f; ctx.textBaseline = 'alphabetic';
  const y0 = -(rows.length - 1) * lh;
  {   // a soft dark scrim so the line holds over bubbles and glows
    const wMax = Math.max(...rows.map((r) => r.width));
    ctx.save(); ctx.globalAlpha = alpha * M.clamp(e * 2.5) * (1 - out) * 0.6;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(2,4,14,0.9)'); g.addColorStop(0.6, 'rgba(2,4,14,0.55)'); g.addColorStop(1, 'rgba(2,4,14,0)');
    ctx.translate(0, y0 + (rows.length - 1) * lh / 2 - size * 0.32); ctx.scale(wMax * 0.66 + size, rows.length * lh * 0.62 + size * 0.45);
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  rows.forEach((r, ri) => {
    for (const it of r.items) {
      const st = wordState(it.w, t);
      ctx.globalAlpha = alpha * M.clamp(e * 2.5) * (1 - out) * (st === 0 ? 0.42 : 1);
      shadowed(ctx, true, 36, 0.65);
      ctx.fillStyle = st === 1 ? accent : '#FFFFFF';
      ctx.fillText(it.w.w, -r.width / 2 + it.x, y0 + ri * lh);
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- tiny: alone in the dark
export function tiny(ctx, t, i, { x = W / 2, y = H * 0.83, size = 46, color = '#E8ECF6', pre = 0.2, post = 1.2, alpha = 1, accent = null, shadow = true } = {}) {
  const ln = L(i), [a, b] = windowOf(i, pre, post);
  if (t < a || t > b + 0.5) return;
  const f = fD(size);
  const rows = layoutWords(ctx, ln.words, f, W * 0.8, size * 0.26);
  const out = M.clamp((t - b) / 0.5);
  ctx.save(); ctx.font = f; ctx.textBaseline = 'alphabetic';
  rows.forEach((r, ri) => {
    for (const it of r.items) {
      const k = M.E.outCubic(M.clamp((t - (it.w.t0 - 0.12)) / 0.35));
      const st = wordState(it.w, t);
      ctx.globalAlpha = alpha * k * (1 - out);
      ctx.fillStyle = accent && st === 1 ? accent : color;
      shadowed(ctx, shadow, 18, 0.8);
      ctx.fillText(it.w.w, x - r.width / 2 + it.x, y + ri * size * 1.1 + (1 - k) * 8);
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------- scramble: a word that decodes
const GLY = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=?';
export function scramble(str, k, seed = 1, step = 0) {
  return [...str].map((ch, j) => {
    if (ch === ' ') return ' ';
    const lock = (j + 1) / str.length;
    return k >= lock ? ch : GLY[Math.floor(M.hash01(j * 31 + step, seed) * GLY.length)];
  }).join('');
}
export { fD, fUI };
