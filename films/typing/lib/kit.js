// Typing...: the film's own toolkit on top of lib/motion.js. Everything here is a pure function of its
// arguments (seeded noise only), so window.seek(t) stays frame-exact.
import * as M from './motion.js';

const { W, H, clamp, lerp, E, hash01, mulberry32, TAU } = M;

export const C = {
  black: '#050608', void: '#05070B', cream: '#FBF1E1', honey: '#F2C46D', butter: '#F6D78E', peach: '#F4B69C',
  brown: '#5B3A29', line: '#6B4A3A', slate: '#5D6774', bluegrey: '#8C97A3', cyan: '#CFEFFF', wire: '#4FD3FF',
  his: '#D9D6D2', amber: '#FFB45A', rose: '#E98A6B', coral: '#F08C7A', grey: '#9A9A9F',
};
export const UIF = 'UI', DISP = 'Display';

// ---------------------------------------------------------------- the plate camera
// cam = { cx, cy, z, rot }: (cx, cy) is the image point (0..1) at frame centre, z the zoom over cover-fit.
// Returns a view that maps image pixels to screen pixels so overlays can ride the plate.
export function view(img, cam = {}) {
  const { cx = 0.5, cy = 0.5, z = 1, rot = 0, ox = 0, oy = 0 } = cam;
  const iw = img ? img.width : W, ih = img ? img.height : H;
  const s = Math.max(W / iw, H / ih) * z;
  const hw = W / (2 * s * iw), hh = H / (2 * s * ih);
  const x = cam.free ? cx : clamp(cx, hw, 1 - hw), y = cam.free ? cy : clamp(cy, hh, 1 - hh);
  const c = Math.cos(rot), sn = Math.sin(rot);
  return {
    s, iw, ih, x, y, rot,
    map(px, py) {   // image pixel -> screen
      const dx = (px - x * iw) * s, dy = (py - y * ih) * s;
      return [W / 2 + ox + dx * c - dy * sn, H / 2 + oy + dx * sn + dy * c];
    },
    apply(ctx) { ctx.translate(W / 2 + ox, H / 2 + oy); if (rot) ctx.rotate(rot); ctx.scale(s, s); ctx.translate(-x * iw, -y * ih); },
  };
}
export function plate(ctx, img, cam = {}, { alpha = 1, blend = null, filter = null } = {}) {
  if (!img) return view(null, cam);
  const v = view(img, cam);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (blend) ctx.globalCompositeOperation = blend;
  if (filter) ctx.filter = filter;
  v.apply(ctx);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
  return v;
}
// A nearer layer of the same plate moves more: zoom raised to (1 + p), pan scaled by (1 + p) about rest.
export function parallax(cam, rest, p) {
  return { ...cam, z: (cam.z ?? 1) ** (1 + p), cx: rest.cx + ((cam.cx ?? 0.5) - rest.cx) * (1 + p), cy: rest.cy + ((cam.cy ?? 0.5) - rest.cy) * (1 + p) };
}
// log-space dolly: constant-rate zoom from a to b
export const dolly = (p, a, b) => a * (b / a) ** p;

// ---------------------------------------------------------------- grading (canvas blend modes)
export function grade(ctx, g = {}) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const op = (mode, color, a) => {
    if (a <= 0.001) return;
    ctx.globalCompositeOperation = mode; ctx.globalAlpha = clamp(a); ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
  };
  op('saturation', '#808080', g.desat ?? 0);
  if (g.mult) op('multiply', g.mult, g.multA ?? 0.5);
  if (g.tint) op(g.tintMode || 'soft-light', g.tint, g.tintA ?? 0.4);
  if (g.color) op('color', g.color, g.colorA ?? 0.3);
  if (g.lift) op('screen', g.liftColor || '#ffffff', g.lift);
  if (g.dark) op('source-over', g.darkColor || '#000000', g.dark);
  ctx.restore();
}

// ---------------------------------------------------------------- film grain + vignette (post)
let GRAIN = [];
export function initGrain(n = 8, size = 320) {
  GRAIN = [];
  for (let k = 0; k < n; k++) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const id = c.createImageData(size, size), r = mulberry32(9001 + k * 77);
    for (let i = 0; i < size * size; i++) {
      // soft grain: two uniforms averaged -> triangular distribution around mid grey
      const v = 128 + ((r() + r() - 1) * 120);
      id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255;
    }
    c.putImageData(id, 0, 0);
    GRAIN.push(cv);
  }
}
const patCache = new WeakMap();
export function grain(ctx, t, amt = 0.07) {
  if (!GRAIN.length || amt <= 0) return;
  const f = Math.floor(t * 24);    // the grain changes at 24 fps, like film
  const g = GRAIN[f % GRAIN.length];
  let pat = patCache.get(g);
  if (!pat) { pat = ctx.createPattern(g, 'repeat'); patCache.set(g, pat); }
  const ox = Math.floor(hash01(f, 3) * 320), oy = Math.floor(hash01(f, 5) * 320);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = amt;
  ctx.translate(-ox, -oy); ctx.fillStyle = pat; ctx.fillRect(ox, oy, W, H);
  ctx.restore();
}
let VIG = null;
export function vignette(ctx, amt = 0.35, color = '0,0,0') {
  if (amt <= 0) return;
  if (!VIG || VIG.c !== color) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},1)`);
    VIG = { g, c: color };
  }
  ctx.save(); ctx.globalAlpha = amt; ctx.fillStyle = VIG.g; ctx.fillRect(0, 0, W, H); ctx.restore();
}

// ---------------------------------------------------------------- light
export function glow(ctx, x, y, r, color, a = 1, mode = 'lighter') {
  if (a <= 0.002 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = mode; ctx.globalAlpha = clamp(a);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(0.25, color.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.45})`));
  g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
// a warm point of light that breathes: the firefly / the bubble's ember
export function firefly(ctx, x, y, size, a = 1, t = 0, seed = 1) {
  const br = 0.85 + 0.15 * Math.sin(t * 2.3 + seed * 1.7);
  glow(ctx, x, y, size * 9, 'rgba(255,196,110,0.55)', a * br * 0.7);
  glow(ctx, x, y, size * 3, 'rgba(255,228,170,0.9)', a * br);
  ctx.save(); ctx.globalAlpha = clamp(a); ctx.fillStyle = '#FFF6DE';
  ctx.beginPath(); ctx.arc(x, y, size * 0.7, 0, TAU); ctx.fill(); ctx.restore();
}

// ---------------------------------------------------------------- chat bubbles
const wrapCache = new Map();
function wrap(ctx, str, f, maxW) {
  const key = `${f}|${maxW}|${str}`;
  if (wrapCache.has(key)) return wrapCache.get(key);
  ctx.font = f;
  const words = str.split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const tst = cur ? cur + ' ' + w : w;
    if (ctx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tst;
  }
  if (cur || !lines.length) lines.push(cur);
  const out = { lines, w: Math.max(0, ...lines.map((l) => ctx.measureText(l).width)) };
  wrapCache.set(key, out);
  return out;
}
// One message bubble. (x, y) = the bubble's anchor: its tail corner (bottom-right for 'me', bottom-left for 'them').
// typed: number of characters shown (Infinity = all); dots: show the typing indicator instead of text.
export function bubble(ctx, x, y, str, o = {}) {
  const size = o.size ?? 34, maxW = o.maxW ?? 620, me = o.me ?? true;
  const fill = o.fill ?? (me ? C.butter : C.his), ink = o.ink ?? C.brown;
  const a = o.alpha ?? 1, sc = o.scale ?? 1;
  if (a <= 0.002 || sc <= 0.01) return null;
  const f = M.font(size, 650, UIF);
  const full = wrap(ctx, str || ' ', f, maxW);
  const padX = size * 0.62, padY = size * 0.42, lh = size * 1.22;
  let bw, bh;
  if (o.dots) { bw = size * 2.9; bh = size * 1.6; } else if (o.lines) { bw = o.lines.w ?? size * 7; bh = lh * (o.lines.n ?? 2) + padY * 2; } else { bw = full.w + padX * 2; bh = full.lines.length * lh + padY * 2; }
  if (o.minW) bw = Math.max(bw, o.minW);
  const r = Math.min(size * 0.85, bh / 2);
  // while typing (o.full = the whole message), keep the text's left edge fixed and let the bubble grow to the right
  let dx = 0;
  if (o.full && me && !o.dots) dx = bw - (wrap(ctx, o.full, f, maxW).w + padX * 2);
  else if (o.full && me && o.dots) dx = bw - (wrap(ctx, o.full, f, maxW).w + padX * 2);
  ctx.save();
  ctx.translate(x + dx * sc, y); ctx.scale(sc, sc);
  if (o.rot) ctx.rotate(o.rot);
  const bx = me ? -bw : 0, by = -bh;
  if (o.glow) glow(ctx, bx + bw / 2, by + bh / 2, Math.max(bw, bh) * 1.1, o.glowColor || 'rgba(255,205,120,0.5)', o.glow * a);
  ctx.globalAlpha = a;
  if (o.shadow) { ctx.shadowColor = 'rgba(60,30,10,0.25)'; ctx.shadowBlur = size * 0.6; ctx.shadowOffsetY = size * 0.15; }
  ctx.fillStyle = fill;
  M.rrect(ctx, bx, by, bw, bh, r); ctx.fill();
  // tail
  ctx.beginPath();
  if (me) { ctx.moveTo(-r * 0.9, -size * 0.05); ctx.quadraticCurveTo(size * 0.05, 0, size * 0.32, size * 0.08); ctx.quadraticCurveTo(-size * 0.05, -size * 0.25, -size * 0.1, -r * 0.9); }
  else { ctx.moveTo(r * 0.9, -size * 0.05); ctx.quadraticCurveTo(-size * 0.05, 0, -size * 0.32, size * 0.08); ctx.quadraticCurveTo(size * 0.05, -size * 0.25, size * 0.1, -r * 0.9); }
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (o.dots) {
    const t = o.t ?? 0;
    for (let i = 0; i < 3; i++) {
      const ph = ((t * 1.4 - i * 0.18) % 1 + 1) % 1;
      const k = Math.sin(clamp(ph / 0.45) * Math.PI);
      ctx.globalAlpha = a * (0.45 + 0.55 * k);
      ctx.fillStyle = o.dotColor ?? ink;
      ctx.beginPath(); ctx.arc(bx + bw / 2 + (i - 1) * size * 0.62, by + bh / 2 - k * size * 0.12, size * 0.17, 0, TAU); ctx.fill();
    }
  } else if (o.lines) {
    // his messages: never readable, only soft bars where words would be
    ctx.fillStyle = o.barColor ?? 'rgba(80,80,90,0.35)';
    const n = o.lines.n ?? 2;
    for (let i = 0; i < n; i++) {
      const lw = (bw - padX * 2) * (i === n - 1 ? 0.55 + 0.3 * hash01(i, o.seed ?? 1) : 0.92);
      M.rrect(ctx, bx + padX, by + padY + i * lh + lh * 0.3, lw, lh * 0.38, lh * 0.19); ctx.fill();
    }
  } else {
    ctx.font = f; ctx.fillStyle = ink; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    let left = o.typed ?? Infinity;
    full.lines.forEach((ln, i) => {
      if (left <= 0) return;
      const s = left >= ln.length ? ln : ln.slice(0, Math.floor(left));
      left -= ln.length + 1;
      ctx.fillText(s, bx + padX, by + padY + i * lh + size * 0.98);
    });
    if (o.caret) {
      const shown = Math.min(o.typed ?? Infinity, str.length);
      const before = str.slice(0, shown); const lnI = full.lines.length - 1;
      const cw = ctx.measureText(before.split(' ').slice(-99).join(' ')).width;
      if (o.caret > 0.5) { ctx.fillRect(bx + padX + Math.min(cw, bw - padX * 2) + 3, by + padY + lnI * lh + size * 0.2, size * 0.07, size * 0.95); }
    }
  }
  if (o.status) {
    ctx.globalAlpha = a * (o.statusA ?? 1);
    ctx.font = M.font(size * (o.statusSize ?? 0.5), 600, UIF); ctx.fillStyle = o.statusColor ?? 'rgba(120,110,100,0.9)';
    ctx.textAlign = me ? 'right' : 'left';
    ctx.fillText(o.status, me ? 0 : 0, size * 0.75);
  }
  ctx.restore();
  return { w: bw * sc, h: bh * sc };
}

// ---------------------------------------------------------------- the lit "3-D" dots (the one physical object)
export function litDots(ctx, x, y, r, t, { a = 1, gap = 2.9, stutter = null, warm = 1 } = {}) {
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 0.95 - i * 0.2) % 1 + 1) % 1;
    let k = 0.55 + 0.45 * Math.sin(clamp(ph / 0.5) * Math.PI);
    if (stutter) k *= stutter(i);
    if (k <= 0.01) continue;
    const cx = x + (i - 1) * r * gap, cy = y - (k - 0.55) * r * 0.5;
    const rr = r * (0.9 + 0.1 * k);
    glow(ctx, cx, cy + rr * 0.3, rr * 4.5, warm > 0.5 ? 'rgba(255,214,150,0.5)' : 'rgba(200,220,240,0.45)', a * k * 0.6);
    ctx.save(); ctx.globalAlpha = a * clamp(k * 1.2);
    // soft contact shadow below: a thing in space
    const sh = ctx.createRadialGradient(cx, cy + rr * 2.2, 0, cx, cy + rr * 2.2, rr * 1.4);
    sh.addColorStop(0, 'rgba(40,20,10,0.18)'); sh.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = sh; ctx.fillRect(cx - rr * 2, cy + rr, rr * 4, rr * 2.6);
    const g = ctx.createRadialGradient(cx - rr * 0.35, cy - rr * 0.4, rr * 0.05, cx, cy, rr);
    if (warm > 0.5) { g.addColorStop(0, '#FFFDF6'); g.addColorStop(0.35, '#FBE7BF'); g.addColorStop(0.8, '#D8A869'); g.addColorStop(1, '#9C6B3C'); }
    else { g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.35, '#E5ECF2'); g.addColorStop(0.8, '#9FB0C0'); g.addColorStop(1, '#5E6E80'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.fill();
    // specular + rim: it is lit, unlike everything painted around it
    ctx.globalAlpha = a * clamp(k * 1.2) * 0.9;
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(cx - rr * 0.38, cy - rr * 0.42, rr * 0.22, rr * 0.14, -0.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,215,0.55)'; ctx.lineWidth = rr * 0.08;
    ctx.beginPath(); ctx.arc(cx, cy, rr * 0.93, 0.2, 1.4); ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- particles that live in 3-D (projected by hand)
// letters drifting in a sunbeam: positions in a box, projected through a pinhole that moves with the camera
const MOTE_CH = 'goodmorninglovesunrisetextbrownjacketskyheart';
export function motes(ctx, t, o = {}) {
  const n = o.n ?? 90, seed = o.seed ?? 11, a = o.a ?? 1;
  const camX = o.camX ?? 0, camY = o.camY ?? 0, camZ = o.camZ ?? 0;
  const box = o.box ?? [W * 0.15, H * 0.05, W * 0.85, H * 0.8];
  const tint = o.color ?? '255,232,180';
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < n; i++) {
    const r = mulberry32(seed * 1000 + i);
    const z = 0.6 + r() * 2.2;                    // depth (1 = the plate plane)
    const x0 = lerp(box[0], box[2], r()), y0 = lerp(box[1], box[3], r());
    const sp = 6 + r() * 10, ph = r() * TAU;
    const x = x0 + Math.sin(t * 0.21 + ph) * 22 + t * sp * 0.6;
    const y = y0 + Math.cos(t * 0.17 + ph * 1.3) * 16 - t * sp * 0.35;
    const zz = z - camZ;
    if (zz < 0.2) continue;
    const px = W / 2 + (((x - W / 2) - camX * W) / zz), py = H / 2 + (((y - H / 2) - camY * H) / zz);
    const wx = ((px % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1;
    const wy = ((py % (H * 1.1)) + H * 1.1) % (H * 1.1) - H * 0.05;
    const sz = (o.size ?? 15) / zz;
    const tw = 0.55 + 0.45 * Math.sin(t * (1.1 + r() * 1.7) + ph);
    const al = a * tw * clamp(1.6 - zz * 0.45) * (o.mask ? o.mask(wx, wy) : 1);
    if (al <= 0.01) continue;
    glow(ctx, wx, wy, sz * 2.2, `rgba(${tint},0.5)`, al * 0.5);
    ctx.globalAlpha = clamp(al);
    ctx.fillStyle = `rgb(${tint})`;
    ctx.font = M.font(sz, 700, UIF);
    ctx.fillText(MOTE_CH[Math.floor(r() * MOTE_CH.length)], wx, wy + sz * 0.35);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- weather (seeded, wraps forever)
export function rain(ctx, t, o = {}) {
  const n = o.n ?? 220, a = o.a ?? 0.35, ang = o.angle ?? 0.12, len = o.len ?? 60, speed = o.speed ?? 1900;
  const clip = o.clip;
  ctx.save();
  if (clip) { ctx.beginPath(); clip(ctx); ctx.clip(); }
  ctx.strokeStyle = o.color ?? 'rgba(220,230,240,1)'; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const r = mulberry32(777 + i * 13 + (o.seed ?? 0));
    const depth = 0.4 + r() * 0.6;
    const x0 = r() * (W + 400) - 200, y0 = r() * H;
    const y = ((y0 + t * speed * depth) % (H + len * 2)) - len;
    const x = x0 + (y - y0) * ang;
    ctx.globalAlpha = a * depth; ctx.lineWidth = 1.2 + depth * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ang * len * depth, y + len * depth); ctx.stroke();
  }
  ctx.restore();
}
export function snow(ctx, t, o = {}) {
  const n = o.n ?? 160, a = o.a ?? 0.8;
  ctx.save();
  if (o.clip) { ctx.beginPath(); o.clip(ctx); ctx.clip(); }
  ctx.fillStyle = o.color ?? '#F4F7FA';
  for (let i = 0; i < n; i++) {
    const r = mulberry32(555 + i * 7);
    const depth = 0.3 + r() * 0.7, ph = r() * TAU;
    const y = ((r() * H + t * (40 + 70 * depth)) % (H + 40)) - 20;
    const x = r() * W + Math.sin(t * 0.8 + ph) * 30 * depth;
    ctx.globalAlpha = a * depth;
    ctx.beginPath(); ctx.arc(x, y, 1.5 + depth * 4, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
export function petals(ctx, t, o = {}) {
  const n = o.n ?? 40, a = o.a ?? 0.9;
  ctx.save();
  if (o.clip) { ctx.beginPath(); o.clip(ctx); ctx.clip(); }
  for (let i = 0; i < n; i++) {
    const r = mulberry32((o.seed ?? 99) + i * 31);
    const depth = 0.4 + r() * 0.6, ph = r() * TAU;
    const x = ((r() * W + t * (90 + 60 * depth)) % (W + 80)) - 40;
    const y = ((r() * H + t * (35 + 30 * depth)) % (H + 80)) - 40 + Math.sin(t * 1.3 + ph) * 18;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + r()) + ph);
    ctx.globalAlpha = a * depth; ctx.fillStyle = o.color ?? '#F6C9D0';
    ctx.beginPath(); ctx.ellipse(0, 0, 7 * depth + 3, 4 * depth + 2, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- perspective warp of a 2-D canvas onto a quad
// (bilinear grid of affine triangles: close enough to a projective map for a phone screen)
export function warpQuad(ctx, src, quad, n = 10) {
  const [p0, p1, p2, p3] = quad;   // tl, tr, br, bl
  const sw = src.width, sh = src.height;
  const P = (u, v) => [
    lerp(lerp(p0[0], p1[0], u), lerp(p3[0], p2[0], u), v),
    lerp(lerp(p0[1], p1[1], u), lerp(p3[1], p2[1], u), v),
  ];
  const tri = (s0, s1, s2, d0, d1, d2) => {
    ctx.save();
    ctx.beginPath(); ctx.moveTo(d0[0], d0[1]); ctx.lineTo(d1[0], d1[1]); ctx.lineTo(d2[0], d2[1]); ctx.closePath();
    // expand the clip a hair to hide seams
    ctx.lineWidth = 1.2; ctx.clip();
    const [x0, y0] = s0, [x1, y1] = s1, [x2, y2] = s2;
    const den = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
    const a = (d0[0] * (y1 - y2) + d1[0] * (y2 - y0) + d2[0] * (y0 - y1)) / den;
    const b = (d0[1] * (y1 - y2) + d1[1] * (y2 - y0) + d2[1] * (y0 - y1)) / den;
    const c = (d0[0] * (x2 - x1) + d1[0] * (x0 - x2) + d2[0] * (x1 - x0)) / den;
    const d = (d0[1] * (x2 - x1) + d1[1] * (x0 - x2) + d2[1] * (x1 - x0)) / den;
    const e = (d0[0] * (x1 * y2 - x2 * y1) + d1[0] * (x2 * y0 - x0 * y2) + d2[0] * (x0 * y1 - x1 * y0)) / den;
    const f = (d0[1] * (x1 * y2 - x2 * y1) + d1[1] * (x2 * y0 - x0 * y2) + d2[1] * (x0 * y1 - x1 * y0)) / den;
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(src, 0, 0);
    ctx.restore();
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
    const s00 = [u0 * sw, v0 * sh], s10 = [u1 * sw, v0 * sh], s11 = [u1 * sw, v1 * sh], s01 = [u0 * sw, v1 * sh];
    const d00 = P(u0, v0), d10 = P(u1, v0), d11 = P(u1, v1), d01 = P(u0, v1);
    tri(s00, s10, s11, d00, d10, d11);
    tri(s00, s11, s01, d00, d11, d01);
  }
}

// an offscreen canvas, created once per key
const OFF = new Map();
export function off(key, w, h) {
  let c = OFF.get(key);
  if (!c || c.width !== w || c.height !== h) { c = document.createElement('canvas'); c.width = w; c.height = h; OFF.set(key, c); }
  return c;
}

// memory frame: warm, soft, edges bleeding like wet paper
export function memoryEdges(ctx, a = 1, color = '251,241,225') {
  if (a <= 0) return;
  ctx.save();
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.55);
  g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(0.7, `rgba(${color},0.55)`); g.addColorStop(1, `rgba(${color},0.95)`);
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// a flat canvas onto a phone screen with ONE affine transform (no triangle mesh, so no seams).
// quad = [tl, tr, br, bl]; the screens in this film are parallelograms to within a few pixels.
export function affineQuad(ctx, src, quad) {
  const [p0, p1, , p3] = quad, w = src.width, h = src.height;
  ctx.save();
  ctx.transform((p1[0] - p0[0]) / w, (p1[1] - p0[1]) / w, (p3[0] - p0[0]) / h, (p3[1] - p0[1]) / h, p0[0], p0[1]);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0);
  ctx.restore();
}
