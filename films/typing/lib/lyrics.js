// Typing...: every sung line on screen, each in a material that belongs to its scene, each word on its sung time.
// Pure functions of t (seeded noise only). Words come from lyrics.json (forced-aligned to the vocal).
//
//   lyric(ctx, t, li, { style, x, y, size, align, breaks, w0, w1, out, a, rot, from, color })
//
// styles: ink (her handwriting on light), light (dust-mote words in sunbeams), cloud (sky), stars (night),
//         fog (written in window condensation), rain (on rainy glass), note (paper slips from the jar),
//         snow (words settling like snow), white (soft grey in white light), glow (jar light in the dark),
//         sun (gold, sun-glinted). Every style has its own entrance and exit.
import * as M from './motion.js';

const { clamp, lerp, E, mulberry32, TAU, FORMAT } = M;
let LY = null;
export const setLyrics = (ly) => { LY = ly; };
const DISP = 'Display';

const LEAD = 0.05;                 // the eye leads the ear a little
const rowsCache = new Map();

function layoutRows(ctx, li, w0, w1, size, weight, breaks) {
  const key = `${li}|${w0}|${w1}|${size}|${weight}|${breaks.join(',')}`;
  if (rowsCache.has(key)) return rowsCache.get(key);
  ctx.save();
  ctx.font = M.font(size, weight, DISP);
  const ws = LY.lines[li].words.slice(w0, w1);
  const space = ctx.measureText(' ').width;
  const rows = [];
  let row = null;
  ws.forEach((w, k) => {
    if (!row || breaks.includes(k + w0)) { row = { words: [], w: 0 }; rows.push(row); }
    const wd = ctx.measureText(w.w).width;
    row.words.push({ s: w.w, t0: w.t0, t1: w.t1, x: row.w ? row.w + space : 0, w: wd, k });
    row.w = (row.w ? row.w + space : 0) + wd;
  });
  ctx.restore();
  rowsCache.set(key, rows);
  return rows;
}

// sample points on a word's ink (for stars / glints), cached
const ptsCache = new Map();
function inkPoints(s, size, weight, step) {
  const key = `${s}|${size}|${weight}|${step}`;
  if (ptsCache.has(key)) return ptsCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(size * (s.length * 0.75 + 2)); cv.height = Math.ceil(size * 1.6);
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.font = M.font(size, weight, DISP); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  c.fillText(s, 0, size * 1.15);
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  const out = [];
  for (let y = 0; y < cv.height; y += step) for (let x = 0; x < cv.width; x += step) {
    const a = d[(y * cv.width + x) * 4 + 3];
    // edges only: an inked pixel with a blank neighbour
    if (a > 140 && (d[(y * cv.width + Math.min(cv.width - 1, x + step)) * 4 + 3] < 60 || d[((y + step < cv.height ? y + step : y) * cv.width + x) * 4 + 3] < 60)) out.push([x, y - size * 1.15]);
  }
  ptsCache.set(key, out);
  return out;
}

const STY = {
  ink:   { weight: 500, fill: '#4A2E1F', halo: 'rgba(255,248,235,0.9)', haloBlur: 0.45, wipe: true },
  inkc:  { weight: 500, fill: '#39424C', halo: 'rgba(236,240,245,0.9)', haloBlur: 0.45, wipe: true },
  white: { weight: 450, fill: '#7A6E66', halo: 'rgba(255,255,255,0.95)', haloBlur: 0.5, rise: 6 },
  light: { weight: 500, fill: '#FFF4DC', glow: 'rgba(255,186,96,0.95)', glowBlur: 0.55, halo: 'rgba(70,38,16,0.55)', haloBlur: 0.42, motes: true },
  lightc: { weight: 500, fill: '#EEF3F8', glow: 'rgba(170,195,225,0.9)', glowBlur: 0.5, halo: 'rgba(30,38,50,0.55)', haloBlur: 0.42, motes: true, moteColor: '215,228,245' },
  cloud: { weight: 500, fill: 'rgba(255,255,255,0.97)', glow: 'rgba(255,255,255,0.95)', glowBlur: 0.7, halo: 'rgba(70,105,160,0.5)', haloBlur: 0.35, drift: 7 },
  stars: { weight: 400, fill: 'rgba(225,235,255,0.78)', glow: 'rgba(160,195,255,0.9)', glowBlur: 0.45, halo: 'rgba(5,10,25,0.5)', haloBlur: 0.3, stars: true },
  fog:   { weight: 500, fill: 'rgba(236,242,248,0.88)', glow: 'rgba(255,255,255,0.55)', glowBlur: 0.25, halo: 'rgba(40,50,62,0.45)', haloBlur: 0.35, wipe: true, drips: true },
  rain:  { weight: 500, fill: 'rgba(236,242,248,0.9)', glow: 'rgba(255,255,255,0.5)', glowBlur: 0.25, halo: 'rgba(30,38,48,0.55)', haloBlur: 0.35, streaks: true, wobble: 1.6 },
  snow:  { weight: 500, fill: '#FBFDFF', glow: 'rgba(220,235,255,0.8)', glowBlur: 0.35, halo: 'rgba(25,35,55,0.6)', haloBlur: 0.4, fall: true },
  glow:  { weight: 500, fill: '#FFE2AE', glow: 'rgba(255,176,84,0.95)', glowBlur: 0.7, halo: 'rgba(10,8,6,0.6)', haloBlur: 0.45, rise: 10, float: 18 },
  sun:   { weight: 500, fill: '#FFF4DA', glow: 'rgba(255,168,64,0.9)', glowBlur: 0.45, halo: 'rgba(66,32,8,0.85)', haloBlur: 0.5, glints: true },
  note:  { weight: 500, fill: '#4A2E1F', note: true, wipe: true },
  notec: { weight: 500, fill: '#4F555C', note: true, wipe: true, paper: '#E6E4DF' },
};

function wordAlpha(t, w) { return clamp((t - (w.t0 - LEAD)) / Math.max(0.12, Math.min(0.3, w.t1 - w.t0 + 0.08))); }

export function lyric(ctx, t, li, o = {}) {
  if (!LY || !LY.lines[li]) return;
  const L = LY.lines[li];
  const st = { ...STY[o.style || 'ink'], ...(o.over || {}) };
  const size = o.size ?? FORMAT.pick({ '16x9': 52, '9x16': 58 });
  const lh = size * (o.lh ?? 1.28);
  const w0 = o.w0 ?? 0, w1 = o.w1 ?? L.words.length;
  const first = L.words[w0], last = L.words[w1 - 1];
  if (t < first.t0 - LEAD - 0.4) return;
  const out = o.out ?? last.t1 + 1.1;
  const ex = clamp((t - out) / (o.exitDur ?? 0.6));
  if (ex >= 1) return;
  const A = (o.a ?? 1) * (1 - E.inOutSine(ex));
  const rows = layoutRows(ctx, li, w0, w1, size, st.weight, o.breaks || []);
  const f = M.font(size, st.weight, DISP);
  const align = o.align || 'left';
  const t00 = first.t0 - LEAD;
  ctx.save();
  ctx.font = f; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  // whole-block motion
  let bx = o.x, by = o.y;
  if (st.drift) bx += (t - t00) * st.drift;
  if (st.float) by -= E.inOutSine(ex) * st.float;
  if (o.rise) by -= Math.max(0, t - t00) * o.rise;
  // a soft shadow behind the block, for words over busy light (the bridge)
  if (o.scrim) {
    const bw = Math.max(...rows.map((r) => r.w)), bh = rows.length * lh;
    const cx = align === 'center' ? bx : align === 'right' ? bx - bw / 2 : bx + bw / 2, cy = by + bh / 2 - size * 0.7;
    const vis = clamp((t - t00 + 0.3) / 0.5) * A;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, (bh + size * 1.6) / (bw + size * 2.4));
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, (bw + size * 2.4) / 2);
    g.addColorStop(0, `rgba(8,6,4,${0.5 * vis})`); g.addColorStop(0.6, `rgba(8,6,4,${0.3 * vis})`); g.addColorStop(1, 'rgba(8,6,4,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, (bw + size * 2.4) / 2, 0, TAU); ctx.fill();
    ctx.restore();
  }
  rows.forEach((row, r) => {
    const rx = align === 'center' ? bx - row.w / 2 : align === 'right' ? bx - row.w : bx;
    let ry = by + r * lh;
    // a paper slip behind each row: it lifts out (from o.from), turns and settles
    if (st.note) {
      const k = E.outCubic(clamp((t - (row.words[0].t0 - 0.45)) / 0.7));
      if (k <= 0) return;
      const fx = o.from ? o.from[0] : rx, fy = o.from ? o.from[1] : ry + size;
      const px = lerp(fx, rx, k), py = lerp(fy, ry, k) - E.inOutSine(ex) * 30;
      const rot = (o.rot ?? 0) * (r % 2 ? -1 : 1) + (1 - k) * 0.35 + Math.sin(t * 0.8 + r) * 0.006;
      ctx.save();
      ctx.translate(px + row.w / 2, py - size * 0.32); ctx.rotate(rot); ctx.scale(lerp(0.5, 1, k), lerp(0.5, 1, k));
      ctx.globalAlpha = A * clamp(k * 1.5);
      ctx.shadowColor = 'rgba(60,35,15,0.28)'; ctx.shadowBlur = size * 0.5; ctx.shadowOffsetY = size * 0.12;
      ctx.fillStyle = st.paper || '#FBF4E4';
      const pw = row.w + size * 1.1, ph = size * 1.45;
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(160,120,90,0.18)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-pw / 2 + 6, ph * 0.08); ctx.lineTo(pw / 2 - 6, ph * 0.08); ctx.stroke();   // the fold
      ctx.translate(-row.w / 2, size * 0.32);
      drawWords(ctx, t, row, 0, 0, size, st, A * clamp(k * 1.5), o, li);
      ctx.restore();
      return;
    }
    if (st.fall) ry += 0;   // per-word
    drawWords(ctx, t, row, rx, ry, size, st, A, o, li);
  });
  ctx.restore();
}

function drawWords(ctx, t, row, rx, ry, size, st, A, o, li) {
  row.words.forEach((w) => {
    let p = wordAlpha(t, w);
    if (p <= 0) return;
    const pe = E.outCubic(p);
    let x = rx + w.x, y = ry;
    if (st.rise) y += (1 - pe) * st.rise;
    if (st.fall) y -= (1 - E.outCubic(clamp((t - (w.t0 - LEAD)) / 0.6))) * size * 1.3;
    if (st.wobble) x += Math.sin(t * 2.6 + w.k * 1.7) * st.wobble;
    const a = A * (st.wipe ? clamp(p * 2.5) : pe);
    ctx.save();
    if (st.wipe) {       // written left to right, like a pen or a fingertip
      ctx.beginPath(); ctx.rect(x - size * 0.2, y - size * 1.2, (w.w + size * 0.4) * pe, size * 1.8); ctx.clip();
    }
    // 1. a soft halo in the ground colour so the word reads over any painting
    if (st.halo) {
      ctx.globalAlpha = a * 0.9;
      ctx.shadowColor = st.halo; ctx.shadowBlur = size * st.haloBlur;
      ctx.fillStyle = st.halo; ctx.fillText(w.s, x, y);
      ctx.fillText(w.s, x, y);
    }
    // 2. the word, with its own light
    ctx.globalAlpha = a;
    ctx.shadowColor = st.glow || 'transparent'; ctx.shadowBlur = st.glow ? size * st.glowBlur : 0;
    ctx.fillStyle = st.fill; ctx.fillText(w.s, x, y);
    ctx.shadowBlur = 0;
    ctx.fillText(w.s, x, y);
    ctx.restore();
    const r = mulberry32(li * 977 + w.k * 131 + 7);
    // dust motes that gather into the word
    if (st.motes && p < 1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const tx = x + r() * w.w, ty = y - size * (0.15 + r() * 0.55);
        const sx = tx + (r() - 0.5) * size * 3, sy = ty + (r() - 0.3) * size * 2.2;
        const q = E.inOutSine(clamp(p * 1.25));
        ctx.globalAlpha = A * (1 - p) * 0.9;
        ctx.fillStyle = `rgba(${st.moteColor || '255,226,170'},1)`;
        ctx.beginPath(); ctx.arc(lerp(sx, tx, q), lerp(sy, ty, q), size * 0.045, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    // the star points of a constellation word, twinkling
    if (st.stars) {
      const pts = inkPoints(w.s, size, st.weight, Math.max(4, Math.round(size / 7)));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#FFFFFF';
      pts.forEach((pt, i) => {
        if (i % 3) return;
        const rr = mulberry32(li * 31 + w.k * 7 + i);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1.2 + rr() * 2.4) + rr() * 6));
        const s = size * (0.03 + rr() * 0.04) * tw;
        ctx.globalAlpha = a * tw;
        ctx.beginPath(); ctx.arc(x + pt[0], y + pt[1], s, 0, TAU); ctx.fill();
        if (rr() < 0.15) { ctx.globalAlpha = a * tw * 0.6; ctx.fillRect(x + pt[0] - s * 4, y + pt[1] - 0.6, s * 8, 1.2); ctx.fillRect(x + pt[0] - 0.6, y + pt[1] - s * 4, 1.2, s * 8); }
      });
      ctx.restore();
    }
    // a glint of sun that runs across the word once it lands
    if (st.glints) {
      const g = clamp((t - w.t0 - 0.15) / 0.6);
      if (g > 0 && g < 1) {
        const gx = x + w.w * g, gy = y - size * 0.45;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = A * Math.sin(g * Math.PI) * 0.9; ctx.fillStyle = '#FFF6DF';
        const s = size * 0.5;
        ctx.beginPath(); ctx.moveTo(gx - s, gy); ctx.lineTo(gx, gy - s * 0.12); ctx.lineTo(gx + s, gy); ctx.lineTo(gx, gy + s * 0.12); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(gx, gy - s * 0.6); ctx.lineTo(gx + s * 0.1, gy); ctx.lineTo(gx, gy + s * 0.6); ctx.lineTo(gx - s * 0.1, gy); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // condensation runs down from a few letters
    if (st.drips) {
      ctx.save(); ctx.strokeStyle = 'rgba(236,242,248,1)'; ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        if (r() < 0.45) continue;
        const dx = x + r() * w.w, d = clamp((t - w.t1) / 2.5) * size * (0.5 + r() * 0.9);
        if (d <= 0) continue;
        ctx.globalAlpha = a * 0.45; ctx.lineWidth = size * 0.045;
        ctx.beginPath(); ctx.moveTo(dx, y + size * 0.05); ctx.lineTo(dx, y + size * 0.05 + d); ctx.stroke();
        ctx.beginPath(); ctx.arc(dx, y + size * 0.05 + d, size * 0.04, 0, TAU); ctx.fillStyle = 'rgba(236,242,248,1)'; ctx.fill();
      }
      ctx.restore();
    }
    // rain streaks pass through words on wet glass
    if (st.streaks) {
      ctx.save(); ctx.strokeStyle = 'rgba(225,232,240,1)';
      for (let i = 0; i < 3; i++) {
        const sx = x + ((r() * w.w + t * 0) % w.w), sp = 0.6 + r() * 0.8;
        const sy = y - size + ((t * size * 2.2 * sp + r() * size * 2) % (size * 2.2));
        ctx.globalAlpha = a * 0.35; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 1, sy + size * 0.45); ctx.stroke();
      }
      ctx.restore();
    }
  });
}
