// Typing...: depth for the 2-D world. Multiplane plates (depth-sliced layers that slide past each other),
// a camera that is never quite still, bokeh in front of the lens, light shafts that breathe.
// Every function is a pure function of its arguments (seeded noise only).
import * as M from './motion.js';
import * as K from './kit.js';

const { W, H, clamp, lerp, mulberry32, TAU } = M;

export let LAYERS = {};          // name -> { w, h, layers: [{ src, depth }] }
export function setLayers(L) { LAYERS = L; }
export const layerImages = (L) => {
  const o = {};
  for (const [name, m] of Object.entries(L)) m.layers.forEach((l, i) => { o[`L_${name}_${i}`] = l.src; });
  return o;
};

// a slow, seeded drift: the camera breathes like a hand-held long lens on a tripod head
export function life(t, seed = 1, amt = 1) {
  const r = mulberry32(seed * 7919);
  const f = [0.07 + r() * 0.05, 0.11 + r() * 0.07, 0.17 + r() * 0.08];
  const ph = [r() * TAU, r() * TAU, r() * TAU, r() * TAU, r() * TAU, r() * TAU];
  const n = (k, a) => Math.sin(t * TAU * f[0] + ph[k]) * 0.6 + Math.sin(t * TAU * f[1] + ph[k + 1]) * 0.3 + Math.sin(t * TAU * f[2] + ph[(k + 2) % 6]) * 0.1;
  return { dx: n(0) * 0.0035 * amt, dy: n(2) * 0.0028 * amt, dz: n(4) * 0.006 * amt, rot: n(1) * 0.0018 * amt };
}
export function withLife(cam, t, seed, amt = 1) {
  const l = life(t, seed, amt);
  return { ...cam, cx: (cam.cx ?? 0.5) + l.dx, cy: (cam.cy ?? 0.5) + l.dy, z: (cam.z ?? 1) * (1 + l.dz), rot: (cam.rot ?? 0) + l.rot };
}

// The multiplane camera. cam = { cx, cy, z, rot, tx, ty }: cx/cy/z as for K.plate (on the far layer);
// tx/ty truck the camera sideways/up (image fractions): nearer layers travel further, so depth reads.
// Returns the view of the layer named by `o.anchor` (default: the nearest) for overlays.
export function mp(ctx, name, cam, IMG, o = {}) {
  const m = LAYERS[name];
  if (!m) return K.plate(ctx, IMG[o.fallback], cam);
  const par = o.par ?? 1, d0 = m.layers[0].depth;
  const rest = o.rest ?? { cx: 0.5, cy: 0.5 };
  const views = [];
  m.layers.forEach((L, i) => {
    const img = IMG[`L_${name}_${i}`];
    if (!img) return;
    const k = par * Math.max(0, L.depth - d0);
    // a dolly scales near layers more than far ones: z_i = z^(1 + 0.9 k), with 3.5 % overscan for the drift
    const z = 1.035 * (cam.z ?? 1) ** (1 + 0.9 * k);
    const c = {
      cx: rest.cx + ((cam.cx ?? 0.5) - rest.cx) * (1 + 0.6 * k) + (cam.tx ?? 0) * (0.25 + 1.6 * k),
      cy: rest.cy + ((cam.cy ?? 0.5) - rest.cy) * (1 + 0.6 * k) + (cam.ty ?? 0) * (0.25 + 1.6 * k),
      z, rot: (cam.rot ?? 0) * (1 + 0.4 * k), free: i > 0,
    };
    views.push(K.plate(ctx, img, c, { alpha: o.alpha ?? 1 }));
  });
  return views[o.anchor ?? views.length - 1] || views[0];
}

// soft out-of-focus discs between the lens and the scene: the strongest cheap depth cue there is
export function bokeh(ctx, t, o = {}) {
  const n = o.n ?? 14, a = o.a ?? 0.12, seed = o.seed ?? 5;
  const tint = o.color ?? '255,214,160';
  const px = o.px ?? 0, py = o.py ?? 0;     // camera travel (image fractions) -> they move ~2x the nearest layer
  ctx.save();
  ctx.globalCompositeOperation = o.mode ?? 'screen';
  for (let i = 0; i < n; i++) {
    const r = mulberry32(seed * 131 + i * 17);
    const depth = 0.6 + r() * 0.8;
    const R = (o.size ?? 90) * (0.5 + r() * 1.1) * depth;
    const x = ((r() * 1.4 - 0.2) * W + Math.sin(t * (0.05 + r() * 0.08) + i) * 60 * depth - px * W * 2.2 * depth + W * 1.6) % (W * 1.4) - W * 0.2;
    const y = ((r() * 1.2 - 0.1) * H + Math.cos(t * (0.04 + r() * 0.07) + i * 2) * 40 * depth - t * (o.rise ?? 6) * depth - py * H * 2.2 * depth + H * 2.2) % (H * 1.2) - H * 0.1;
    const al = a * (0.4 + 0.6 * r()) * (0.7 + 0.3 * Math.sin(t * 0.6 + i));
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(${tint},${al * 0.55})`); g.addColorStop(0.72, `rgba(${tint},${al})`); g.addColorStop(0.86, `rgba(${tint},${al * 0.6})`); g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// god rays from a window: long soft wedges that sway and shimmer (screen blend)
export function shafts(ctx, t, x, y, o = {}) {
  const n = o.n ?? 5, a = o.a ?? 0.16, ang = o.angle ?? 2.45, len = o.len ?? Math.hypot(W, H) * 1.1;
  const tint = o.color ?? '255,214,150';
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < n; i++) {
    const r = mulberry32((o.seed ?? 9) * 101 + i * 37);
    const th = ang + (r() - 0.5) * (o.spread ?? 0.5) + Math.sin(t * (0.08 + r() * 0.06) + i) * 0.025;
    const wdt = (o.width ?? 140) * (0.5 + r());
    const al = a * (0.5 + 0.5 * r()) * (0.65 + 0.35 * Math.sin(t * (0.3 + r() * 0.4) + i * 1.7));
    const ex = x + Math.cos(th) * len, ey = y + Math.sin(th) * len;
    const nx = -Math.sin(th), ny = Math.cos(th);
    const g = ctx.createLinearGradient(x, y, ex, ey);
    g.addColorStop(0, `rgba(${tint},${al})`); g.addColorStop(0.5, `rgba(${tint},${al * 0.45})`); g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + nx * wdt * 0.15, y + ny * wdt * 0.15);
    ctx.lineTo(ex + nx * wdt * 1.6, ey + ny * wdt * 1.6);
    ctx.lineTo(ex - nx * wdt * 1.6, ey - ny * wdt * 1.6);
    ctx.lineTo(x - nx * wdt * 0.15, y - ny * wdt * 0.15);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// rain that has depth: far streaks thin and slow, near ones thick, soft and fast
export function rainDepth(ctx, t, o = {}) {
  K.rain(ctx, t, { ...o, n: Math.round((o.n ?? 200) * 0.6), a: (o.a ?? 0.3) * 0.7, len: (o.len ?? 50) * 0.7, speed: (o.speed ?? 1800) * 0.7, seed: 1 });
  K.rain(ctx, t, { ...o, n: Math.round((o.n ?? 200) * 0.25), a: (o.a ?? 0.3) * 1.0, len: (o.len ?? 50) * 1.8, speed: (o.speed ?? 1800) * 1.5, seed: 7 });
}

// a light leak: warm soft blooms drifting in from an edge (memories)
export function leak(ctx, t, a = 0.2, seed = 3, color = '255,170,110') {
  if (a <= 0) return;
  const r = mulberry32(seed * 911);
  const x = (r() < 0.5 ? -0.1 : 1.1) * W + Math.sin(t * 0.21 + r() * 6) * W * 0.06;
  const y = (0.2 + r() * 0.6) * H + Math.cos(t * 0.17 + r() * 6) * H * 0.08;
  K.glow(ctx, x, y, Math.max(W, H) * 0.6, `rgba(${color},0.9)`, a, 'screen');
}

// a multiplane plate at partial opacity: drawn whole offscreen, then faded as one picture
export function mpA(ctx, name, cam, IMG, alpha, o = {}) {
  if (alpha >= 0.999) return mp(ctx, name, cam, IMG, o);
  const c = K.off('mpA', W, H), x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  const v = mp(x, name, cam, IMG, o);
  if (alpha > 0.001) { ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(c, 0, 0); ctx.restore(); }
  return v;
}
