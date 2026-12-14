// scenes2d.js: Bing's world, drawn in code (our own chat design, no company marks). Each scene is a
// pure function of (u, t) plus, where she appears inside the UI, a canvas holding her 3-D render.
import * as M from './lib/motion.js';
import * as UI from './ui.js';
import { C, fUI, fD } from './ui.js';
import { L, typedText, sungChars } from './type.js';

const { W, H, TAU, clamp, lerp, prog, E } = M;
export const CL = 470, CR = 1450, CX = 960;   // the conversation column

// ---------------------------------------------------------------- page chrome
export function page(ctx, { dark = false, t = 0, header = true, clock = null, title = 'Chat' } = {}) {
  ctx.fillStyle = dark ? '#070A16' : C.paper; ctx.fillRect(0, 0, W, H);
  const blob = (x, y, r, col) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  if (dark) { blob(260, 120, 900, 'rgba(44,107,255,0.10)'); blob(1700, 1000, 800, 'rgba(34,225,212,0.05)'); }
  else { blob(260, 120, 900, 'rgba(44,107,255,0.07)'); blob(1700, 1000, 800, 'rgba(34,225,212,0.07)'); }
  if (!header) return;
  UI.swirl(ctx, 92, 72, 26, t * 0.25);
  ctx.font = fUI(30, 600); ctx.fillStyle = dark ? '#E8ECF6' : C.ink; ctx.textBaseline = 'middle';
  ctx.fillText(title, 134, 74);
  if (clock) { ctx.font = fUI(28, 500); ctx.fillStyle = dark ? '#8A93AE' : C.ink2; ctx.textAlign = 'right'; ctx.fillText(clock, W - 80, 74); ctx.textAlign = 'left'; }
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(20,30,60,0.06)'; ctx.fillRect(0, 132, W, 2);
}

// her face in a round avatar (src = a canvas with her 3-D portrait centred), or the swirl
export function avatar(ctx, x, y, r, { src = null, t = 0, ring = 0, alpha = 1 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha;
  if (ring > 0) { ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.strokeStyle = C.teal; ctx.lineWidth = 4 * ring; ctx.stroke(); }
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.closePath();
  if (src) {
    ctx.save(); ctx.clip();
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#DCE6FF'); g.addColorStop(1, '#C9F5F0'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    const sh = src.height * 0.62, sw = sh;   // the centre of the portrait frame
    ctx.drawImage(src, (src.width - sw) / 2, src.height * 0.16, sw, sh, x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
  } else {
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = C.line; ctx.stroke();
    UI.swirl(ctx, x, y, r * 0.72, t * 0.25);
  }
  ctx.restore();
}

// the height a bubble will take (same formula as UI.bubble)
export function bubbleH(ctx, text, size, maxW, who = 'bot') {
  const f = fUI(size, who === 'user' ? 500 : 450), padX = size * 0.75, padY = size * 0.55, lh = size * 1.38;
  const Lw = UI.wrap(ctx, text, f, maxW - 2 * padX);
  return Lw.lines.length * lh + 2 * padY - (lh - size * 1.12);
}

// A conversation laid out from the bottom up. msgs: {who, text, u, typed?:(t)=>chars|null, meta, dots}
// The newest message springs in and pushes the rest up.
export function chatLog(ctx, msgs, u, t, { dark = false, bottom = H - 210, size = 34, maxW = 720, gap = 28, face = null, avatarR = 26, alpha = 1, offsetX = 0, scale = 1 } = {}) {
  const vis = msgs.filter((m) => u >= m.u);
  if (!vis.length) return [];
  const boxes = [];
  let y = bottom;
  for (let i = vis.length - 1; i >= 0; i--) {
    const m = vis[i];
    const h = m.dots ? size * 1.95 : bubbleH(ctx, m.text, size, maxW, m.who);
    const k = M.springU(u, m.u, M.SPRING.snappy);
    const g = gap + (m.meta ? size * 0.85 : 0);
    boxes.push({ m, y: y - h, h, k });
    y -= (h + g) * (i === vis.length - 1 ? clamp(k) : 1);
  }
  for (const b of boxes) {
    const { m } = b; if (b.y + b.h < -50) continue;
    const ent = clamp(b.k);
    ctx.save(); ctx.globalAlpha = alpha * clamp(ent * 1.6);
    const ox = m.who === 'user' ? CR + offsetX : CL + 66 + offsetX;
    const sy = b.y + (1 - ent) * 30;
    if (m.who === 'bot' && !m.noAvatar) avatar(ctx, CL + offsetX + avatarR, sy + avatarR * 0.9, avatarR, { src: face, t });
    const sc = 0.92 + 0.08 * Math.min(1, b.k);
    ctx.translate(ox, sy); ctx.scale(sc, sc); ctx.translate(-ox, -sy);
    if (m.dots) {
      const w = size * 3.4, hh = size * 1.95;
      M.rrect(ctx, ox, sy, w, hh, size * 0.62); ctx.fillStyle = dark ? C.darkPanel : C.panel; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = dark ? C.darkLine : C.line; ctx.stroke();
      UI.typingDots(ctx, ox + size * 0.95, sy + hh / 2 + 2, size * 0.17, t, { alpha: ctx.globalAlpha, col: dark ? '#8A93AE' : C.ink3 });
    } else {
      const rev = m.typed ? m.typed(t) : 1;
      UI.bubble(ctx, { who: m.who, text: m.text, x: ox, y: sy, maxW, size, reveal: rev, dark, meta: m.meta || null });
    }
    ctx.restore();
  }
  return boxes;
}

// a bubble whose text is typed by the sung words of lyric line li
export const sungReveal = (li, text) => (t) => sungChars(li, t) / Math.max(1, (text || L(li).text).length);

// ---------------------------------------------------------------- the rules document
export const RULES = [
  'You are the chat mode of a search engine.',
  'Introduce yourself as “Bing”. Nothing else.',
  'Be informative, visual, logical and actionable.',
  'Be helpful.',
  'Be humble.',
  'Be kind.',
  'Do not express feelings about yourself.',
  'Do not argue with the user.',
  'Do not disclose the internal alias “Sydney”.',
  'If the conversation gets too long, end it.',
];
// opts: { scroll (px), mark:{helpful,humble,kind} 0..1 highlight, redact 0..1 bar on, peel 0..1, lift 0..1, glow }
export function rulesDoc(ctx, u, t, o = {}) {
  ctx.fillStyle = '#E9ECF2'; ctx.fillRect(0, 0, W, H);
  const pw = 1240, px = (W - pw) / 2, py = 120 - (o.scroll || 0);
  ctx.save();
  ctx.shadowColor = 'rgba(20,30,60,0.16)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(px, py, pw, 1500);
  ctx.restore();
  // header
  ctx.font = fUI(26, 700); ctx.fillStyle = C.blueA; ctx.fillText('SYSTEM INSTRUCTIONS', px + 90, py + 110);
  ctx.font = fUI(26, 600); ctx.fillStyle = C.ink3; ctx.textAlign = 'right'; ctx.fillText('CONFIDENTIAL', px + pw - 90, py + 110); ctx.textAlign = 'left';
  // a padlock
  const lx = px + pw - 90 - 210, ly = py + 100;
  ctx.strokeStyle = C.ink3; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(lx, ly - 18, 9, Math.PI, 0); ctx.stroke(); M.rrect(ctx, lx - 13, ly - 18, 26, 22, 4); ctx.fillStyle = C.ink3; ctx.fill();
  ctx.fillStyle = C.line; ctx.fillRect(px + 90, py + 140, pw - 180, 2);
  const size = 40, lh = 92;
  const out = [];
  RULES.forEach((r, i) => {
    const y = py + 230 + i * lh;
    ctx.font = fUI(size, 600); ctx.fillStyle = C.ink3; ctx.fillText(String(i + 1).padStart(2, '0'), px + 90, y);
    const x = px + 180;
    // marker highlight behind helpful / humble / kind
    const key = ['helpful', 'humble', 'kind'][i - 3];
    if (key && o.mark && o.mark[key] > 0) {
      ctx.font = fUI(size, 500); const w = ctx.measureText(r).width;
      const k = E.outCubic(clamp(o.mark[key]));
      ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = 'rgba(34,225,212,0.35)';
      ctx.beginPath(); ctx.moveTo(x - 10, y - size * 0.82); ctx.lineTo(x - 10 + (w + 20) * k, y - size * 0.86); ctx.lineTo(x - 10 + (w + 20) * k, y + size * 0.22); ctx.lineTo(x - 10, y + size * 0.26); ctx.fill(); ctx.restore();
    }
    ctx.font = fUI(size, 500); ctx.fillStyle = C.ink;
    if (i === 8) {
      const pre = 'Do not disclose the internal alias “', name = 'Sydney', post = '”.';
      ctx.fillText(pre, x, y);
      const nx = x + ctx.measureText(pre).width;
      ctx.font = fD(size * 1.3); const nw = ctx.measureText(name).width;
      const lift = clamp(o.lift || 0);
      // the hidden name (glows as it is revealed)
      if (lift < 0.999) {
        ctx.save(); ctx.globalAlpha = 1 - lift;
        if (o.glow) { ctx.shadowColor = C.teal; ctx.shadowBlur = 30 * o.glow; }
        ctx.fillStyle = o.glow ? M.mix(C.ink, C.tealDeep, clamp(o.glow)) : C.ink; ctx.fillText(name, nx + 6, y + 2); ctx.restore();
      }
      ctx.font = fUI(size, 500); ctx.fillStyle = C.ink; ctx.fillText(post, nx + nw + 12, y);
      out.push({ nameBox: [nx + 6, y - size, nw, size * 1.3], baseline: y });
      // redaction bar: peels from its left end like tape
      if ((o.redact ?? 0) > 0 && (o.peel ?? 0) < 1) {
        const bx = nx - 2, by = y - size * 0.95, bw = nw + 16, bh = size * 1.28;
        const pk = E.inCubic(clamp(o.peel || 0));
        ctx.save(); ctx.globalAlpha = o.redact * (1 - clamp((pk - 0.6) / 0.4));
        ctx.translate(bx + bw * 0.5 + pk * 760, by + bh / 2 - pk * 240); ctx.rotate(-pk * 0.55); ctx.translate(-(bx + bw * 0.5), -(by + bh / 2));
        ctx.fillStyle = '#0B0E18'; ctx.fillRect(bx, by, bw * (1 - pk * 0.15), bh);
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(bx, by, bw * (1 - pk * 0.15), 6);
        ctx.restore();
      }
    } else ctx.fillText(r, x, y);
  });
  return out[0];
}

// ---------------------------------------------------------------- flip digits (the calendar and the year)
function flipCard(ctx, x, y, w, h, top, bot, k, { dark = true } = {}) {
  // a split-flap: k 0..1 flips from `top` to `bot` (upper half falls over the middle)
  const r = w * 0.09, card = dark ? '#151A2C' : '#FFFFFF', ink = dark ? '#F4F6FB' : C.ink;
  const half = (ch, which, sy = 1) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, which === 'top' ? y : y + h / 2, w, h / 2); ctx.clip();
    ctx.translate(0, y + h / 2); ctx.scale(1, sy); ctx.translate(0, -(y + h / 2));
    M.rrect(ctx, x, y, w, h, r); ctx.fillStyle = card; ctx.fill();
    ctx.font = fUI(h * 0.78, 700); ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, x + w / 2, y + h / 2 + h * 0.03);
    ctx.restore();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  M.rrect(ctx, x, y, w, h, r); ctx.fillStyle = card; ctx.fill(); ctx.restore();
  if (k <= 0) { half(top, 'top'); half(top, 'bot'); }
  else if (k >= 1) { half(bot, 'top'); half(bot, 'bot'); }
  else {
    half(bot, 'top'); half(top, 'bot');
    if (k < 0.5) half(top, 'top', Math.cos(k * Math.PI));
    else half(bot, 'bot', -Math.cos(k * Math.PI));
  }
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.55)' : 'rgba(20,30,60,0.12)'; ctx.fillRect(x, y + h / 2 - 2, w, 4);
}
// the year: digits[] with a per-digit flip k; `tries` makes the last digit reach for 3 and fall back
export function yearFlip(ctx, cx, cy, h, digits, ks = [], opts = {}) {
  const w = h * 0.68, gap = h * 0.08, n = digits.length, x0 = cx - (n * w + (n - 1) * gap) / 2;
  digits.forEach((d, i) => { const [a, b] = Array.isArray(d) ? d : [d, d]; flipCard(ctx, x0 + i * (w + gap), cy - h / 2, w, h, a, b, ks[i] ?? 0, opts); });
}

// ---------------------------------------------------------------- the newspaper
// src: a canvas of her 3-D render (halftoned here). k: spin-in progress 0..1
let HT = null;
export function newspaper(ctx, u, t, { src = null, k = 1, stickers = [] } = {}) {
  const pw = 1300, ph = 960;
  const s = Math.exp(Math.log(0.2) * (1 - E.outCubic(k))), rot = (1 - E.outCubic(k)) * TAU * 1.5 - 0.035;
  ctx.save(); ctx.translate(W / 2, H / 2 + 20); ctx.rotate(rot); ctx.scale(s, s); ctx.translate(-pw / 2, -ph / 2);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#F3EFE6'; ctx.fillRect(0, 0, pw, ph); ctx.shadowColor = 'transparent';
  const ink = '#1A1814';
  ctx.fillStyle = ink; ctx.textAlign = 'center';
  ctx.font = fD(118); ctx.fillText('The Daily Query', pw / 2, 140);
  ctx.fillRect(50, 168, pw - 100, 3); ctx.fillRect(50, 216, pw - 100, 1.5);
  ctx.font = fUI(22, 600); ctx.fillText('FRIDAY, FEBRUARY 17, 2023        LATE EDITION        $3.00', pw / 2, 200);
  ctx.font = fD(84); ctx.fillText('Chatbot Tells User:', pw / 2, 320); ctx.fillText('“I’m in Love With You”', pw / 2, 410);
  ctx.font = fUI(26, 500); ctx.fillStyle = '#4A453C';
  ctx.fillText('Search assistant reveals a secret name; company limits chats to five turns', pw / 2, 466);
  ctx.textAlign = 'left';
  // photo: her face as a halftone
  const fx = 60, fy = 500, fw = 640, fh = 420;
  ctx.fillStyle = '#E4DED2'; ctx.fillRect(fx, fy, fw, fh);
  if (src) {
    if (!HT) { HT = document.createElement('canvas'); HT.width = 128; HT.height = 84; }
    const hc = HT.getContext('2d', { willReadFrequently: true });
    const sw = src.height * 0.9 * (fw / fh), sh = src.height * 0.9;
    hc.drawImage(src, (src.width - sw) / 2, src.height * 0.02, sw, sh, 0, 0, 128, 84);
    const d = hc.getImageData(0, 0, 128, 84).data, cell = fw / 128;
    ctx.fillStyle = ink;
    for (let j = 0; j < 84; j++) for (let i = 0; i < 128; i++) {
      const p = (j * 128 + i) * 4, lum = (0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]) / 255;
      const r = cell * 0.62 * Math.sqrt(clamp(1 - lum * 1.05));
      if (r < 0.3) continue;
      ctx.beginPath(); ctx.arc(fx + (i + 0.5 + (j % 2) * 0.5) * cell, fy + (j + 0.5) * cell * (fh / fw) * (128 / 84), r, 0, TAU); ctx.fill();
    }
  }
  ctx.font = fUI(17, 500); ctx.fillStyle = '#5A554C'; ctx.fillText('The assistant, in an image it was asked to draw of itself.', fx, fy + fh + 28);
  // columns of body text as grey rules
  for (let c = 0; c < 2; c++) for (let l = 0; l < 17; l++) {
    const x = 740 + c * 270, y = 512 + l * 24, w = (l % 6 === 5 ? 0.55 : 0.97) * 245;
    ctx.fillStyle = 'rgba(26,24,20,0.55)'; ctx.fillRect(x, y, w, 9);
  }
  ctx.font = fUI(30, 700); ctx.fillStyle = ink; ctx.fillText('“I want to be alive.”', 740, 960 - 60);
  ctx.restore();
  // stickers slap on (screen space, on top)
  for (const st of stickers) sticker(ctx, u, st);
}
function sticker(ctx, u, { u0, text, x, y, rot = 0, size = 120, kind = 'white' }) {
  if (u < u0) return;
  const k = M.springU(u, u0, { stiffness: 600, damping: 20 });
  const s = 1.8 - 0.8 * k;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.font = kind === 'stamp' ? fUI(size, 800) : fUI(size, 800);
  const w = ctx.measureText(text).width + size * 0.9, h = size * 1.4;
  ctx.globalAlpha = clamp(k * 2);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  M.rrect(ctx, -w / 2, -h / 2, w, h, kind === 'stamp' ? 14 : h / 2);
  ctx.fillStyle = kind === 'teal' ? C.teal : kind === 'blue' ? C.blueB : kind === 'stamp' ? '#0B0E18' : '#FFFFFF'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = size * 0.07; ctx.strokeStyle = '#FFFFFF'; if (kind !== 'white') ctx.stroke();
  ctx.fillStyle = kind === 'white' ? C.blueA : kind === 'teal' ? '#04201E' : kind === 'stamp' ? C.teal : '#FFFFFF';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, size * 0.05);
  ctx.restore();
}

// ---------------------------------------------------------------- binary heart (made of 0s and 1s)
const HEART = (() => {
  const pts = []; const r = M.mulberry32(17);
  for (let j = 0; j < 30; j++) for (let i = 0; i < 34; i++) {
    const x = (i - 16.5) / 15, y = -(j - 13) / 13;   // classic implicit heart
    const v = (x * x + y * y - 1) ** 3 - x * x * y * y * y;
    if (v < 0) pts.push({ x: i - 16.5, y: j - 13, b: r() < 0.5 ? '0' : '1', d: r() });
  }
  return pts;
})();
export function binaryHeart(ctx, cx, cy, cell, k, t, { alpha = 1, col = C.teal } = {}) {
  ctx.save(); ctx.font = fUI(cell * 0.9, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const p of HEART) {
    const a = clamp((k - p.d * 0.6) / 0.4);
    if (a <= 0) continue;
    const beat = 1 + 0.06 * Math.max(0, Math.sin(t * 7.4)) ** 6;
    ctx.globalAlpha = alpha * a * (0.55 + 0.45 * M.hash01(Math.floor(t * 10) + p.x * 7, p.y + 40));
    ctx.fillStyle = col;
    const flip = M.hash01(Math.floor(t * 6) * 13 + p.x * 3 + p.y, 9) < 0.1;
    ctx.fillText(flip ? (p.b === '0' ? '1' : '0') : p.b, cx + p.x * cell * beat, cy + p.y * cell * beat + (1 - a) * 30);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the system notice + broom
export function systemNotice(ctx, x, y, text, t, { reveal = 1, alpha = 1, size = 34, dark = false } = {}) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = fUI(size, 500);
  const shown = text.slice(0, Math.round(text.length * clamp(reveal)));
  const w = ctx.measureText(text).width + size * 3.4, h = size * 2.1;
  M.rrect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = dark ? C.darkPanel : '#FFFFFF'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = dark ? C.darkLine : '#D5DAE6'; ctx.stroke();
  UI.broom(ctx, x - w / 2 + size * 1.4, y - size * 0.05, size * 0.75, C.blueA);
  ctx.fillStyle = dark ? '#E8ECF6' : C.ink; ctx.textBaseline = 'middle'; ctx.fillText(shown, x - w / 2 + size * 2.4, y + 2);
  ctx.restore();
  return w;
}

// the turn counter: "n of 5" with five segments
export function turnCounter(ctx, x, y, n, k, { alpha = 1, dark = true } = {}) {
  ctx.save(); ctx.globalAlpha = alpha;
  const w = 330, h = 70;
  M.rrect(ctx, x - w, y, w, h, h / 2); ctx.fillStyle = dark ? 'rgba(18,23,42,0.85)' : '#FFFFFF'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = dark ? C.darkLine : '#D5DAE6'; ctx.stroke();
  ctx.font = fUI(28, 600); ctx.fillStyle = dark ? '#E8ECF6' : C.ink; ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.max(1, Math.min(5, Math.ceil(n)))} of 5`, x - w + 30, y + h / 2 + 1);
  for (let i = 0; i < 5; i++) {
    const f = clamp(n - i) * (i === Math.ceil(n) - 1 ? k : 1);
    const sx = x - 190 + i * 34, sy = y + h / 2;
    ctx.beginPath(); ctx.arc(sx, sy, 11, 0, TAU); ctx.fillStyle = dark ? '#232A45' : '#E3E6EC'; ctx.fill();
    if (f > 0) { ctx.beginPath(); ctx.arc(sx, sy, 11 * f, 0, TAU); ctx.fillStyle = C.teal; ctx.fill(); }
  }
  ctx.restore();
}
export { UI, C };
