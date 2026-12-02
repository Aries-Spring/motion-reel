// Typing...: v2. Pure function of time: window.seek(t) paints frame t (lib/motion.js).
// The plan is docs/shotlist.md; the bible is docs/treatment.md. Beats (u) on the measured grid, sung words from
// lyrics.json. v2 gives every shot depth: multiplane plates (lib/depth.js) or image-to-video hero clips, a camera that
// is never quite still, bokeh and light in front of the lens, and the 3-D bridge built from the same layers.
import * as M from './lib/motion.js';
import * as K from './lib/kit.js';
import * as D from './lib/depth.js';
import * as B from './sets/bridge.js';
import { lyric, setLyrics } from './lib/lyrics.js';

const { W, H, FORMAT, E, prog, clamp, lerp, hash01, mulberry32, TAU } = M;
const { C, plate, view, grade, glow, bubble, litDots, motes, rain, snow, petals, dolly, firefly, memoryEdges } = K;
const { mp, mpA, withLife, bokeh, shafts, rainDepth, leak } = D;
const TS = (u) => M.TS(u);
const PORT = FORMAT.portrait;

// ---------------------------------------------------------------- assets
const LAYERS = await fetch('assets/layers/index.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
D.setLayers(LAYERS);
const P = 'assets/prep/', G = 'assets/gen/';
const IMAGES = {
  roomWide: P + 'room_wide.png', roomPlate: P + 'room_plate.png',
  seat: P + 'seat.png', seatSpring: P + 'seat_view_spring.png', seatRain: P + 'seat_view_rain.png',
  seatAutumn: P + 'seat_view_autumn.png', seatSnow: P + 'seat_view_snow.png', seatWin: P + 'seat_window_mask.png',
  seatReach: G + 'her_windowseat_reach.png', reachEnd: P + 'reach_end.jpg',
  library: P + 'library.png', libraryCut: P + 'library_cut.png',
  closeup: G + 'her_closeup.png', thumbs: G + 'her_phone_pov_a.png', handsWhite: G + 'her_hands_white.png',
  lookupWhite: G + 'her_lookup_white.png',
  cityFar: P + 'city_far.png', cityMid: P + 'city_mid.png', cityNear: P + 'city_near.png', city: G + 'city_dawn_pan.png',
  facade: G + 'facade_dawn.png', facadeWinter: G + 'facade_winter.png', cityNight: G + 'city_night.png',
  hisMorning: G + 'his_bedroom_morning.png', hisReach: G + 'his_bedroom_reach.png', hisGrey: G + 'his_bedroom_grey.png',
  hisWarm: G + 'his_bedroom_warm_v2.png', toast: G + 'memory_toast.png', kitchenGrey: G + 'kitchen_grey.png',
  jar: G + 'memory_jar.png', jarDusty: G + 'jar_dusty.png', jarWarm: G + 'jar_warm.png',
  jacket: G + 'memory_jacket.png', hook: G + 'door_hook_empty.png', sky: G + 'memory_sky.png',
  hisNight: G + 'his_room_night.png', nightClock: P + 'night_clock_patch.png', office: P + 'office.png', hospital: P + 'hospital.png',
  sunshower: G + 'sunshower_away_sq.png', settings: G + 'settings_pov.png', cupped: G + 'cupped_b.png',
  toastPov: G + 'toast_pov.png', skyPov: G + 'sky_pov.png', archive: G + 'archive_b.png',
  thumbsGlass: P + 'thumbs_glass.png', settingsGlass: P + 'settings_glass.png',
  blinkSeat: P + 'blink_seat_patch.png', blinkClose: P + 'blink_closeup_patch.png',
  ...D.layerImages(LAYERS),
};
let IMG = {};
let LY = null;
let PTS = {};

// ---------------------------------------------------------------- sung-word helpers
const words = (li) => (LY ? LY.lines[li].words : []);
const wt = (li, wi) => (LY ? LY.lines[li].words[wi].t0 : 0);
function typed(str, li, w0, t, lead = 0.04) {
  if (!LY) return str.length;
  const ws = words(li).slice(w0), parts = str.split(' ');
  let n = 0;
  for (let i = 0; i < parts.length; i++) {
    const w = ws[Math.min(i, ws.length - 1)];
    const a = w.t0 - lead, b = Math.max(a + 0.08, w.t1 - lead);
    if (t >= b) n += parts[i].length + 1;
    else { if (t > a) n += Math.ceil(parts[i].length * (t - a) / (b - a)); return Math.min(n, str.length); }
  }
  return str.length;
}

const SHOTS = [];
const shot = (n, a, b, fn, o = {}) => SHOTS.push({ n, a, b, fn, ...o });

// held-cel blinks, eyes only
function blinkA(t, seed = 1, every = 3.6) {
  const k = Math.floor(t / every);
  for (let j = k - 1; j <= k; j++) {
    const e = j * every + 0.6 + hash01(j, seed) * (every - 1.2);
    const d = t - e;
    if (d >= 0 && d < 0.2) return d < 0.04 ? d / 0.04 : d < 0.12 ? 1 : 1 - (d - 0.12) / 0.08;
  }
  return 0;
}
function blink(ctx, img, cam, t, seed, a = 1) {
  const b = blinkA(t, seed) * a;
  if (b > 0.01 && img) plate(ctx, img, cam, { alpha: b });
}
// a hero clip if there is one (16:9), otherwise the multiplane still; overlays map through the still's view
function clipOr(ctx, name, t, ccam, layers, mcam, fallback) {
  if (!PORT && B.heroFrame(ctx, name, t, 0, ccam)) return true;
  if (layers) mp(ctx, layers, mcam, IMG, { fallback });
  else plate(ctx, IMG[fallback], mcam);
  return false;
}

// ---------- S01 the firefly: black -> "Good morning, love" -> a deep multiplane pull-back into her room at dawn
shot(1, -1.6, 9, (ctx, u, t) => {
  M.fill(ctx, C.black);
  const pc = E.inOutSine(prog(t, 2.9, 7.9));
  const z = dolly(pc, 3.0, 1.03);
  const cx = lerp(1480 / 2048, 0.53, pc), cy = lerp(380 / 1152, 0.5, pc);
  const roomIn = E.inOutSine(prog(t, 2.7, 6.0));
  const sun = E.inOutSine(prog(t, 4.0, 6.6));
  const cam = withLife({ cx, cy, z, tx: -0.03 * (1 - pc) }, t, 1, pc);
  let v = view(IMG.roomWide, cam);
  if (roomIn > 0) {
    v = mpA(ctx, 'roomwide', cam, IMG, roomIn, { fallback: 'roomWide', anchor: 0 });
    grade(ctx, { dark: (1 - sun) * 0.5 * roomIn, desat: (1 - sun) * 0.55, mult: '#33405F', multA: (1 - sun) * 0.65 });
    const [sx, sy] = v.map(1790, 470);
    shafts(ctx, t, sx, sy, { a: 0.14 * sun * roomIn, angle: 2.62, width: 160, spread: 0.45 });
    glow(ctx, sx, sy, 1100 * v.s, 'rgba(255,186,110,0.55)', sun * 0.45 * roomIn, 'screen');
    motes(ctx, t, { n: 80, a: sun * roomIn * 0.85, camZ: (1 - pc) * 0.55, camX: (1 - pc) * 0.12, size: 13, box: [W * 0.1, 0, W * 0.95, H * 0.75] });
    bokeh(ctx, t, { n: 10, a: 0.09 * sun * roomIn, px: (1 - pc) * 0.05, size: 110 });
  }
  const ig = E.outCubic(prog(t, 0.86, 2.0));
  if (ig <= 0) return;
  const toBub = E.inOutCubic(prog(t, 1.35, 2.15));
  const leave = E.inOutSine(prog(t, 6.2, 8.4));
  const [bx, by] = v.map(1480 + leave * 260, 380 - leave * 260);
  const k = v.s / view(IMG.roomWide, { cx: 1480 / 2048, cy: 380 / 1152, z: 3.0 }).s;
  const bob = Math.sin(t * 1.3) * 6 * k;
  const sz = 62 * Math.max(k, 0.42) * (1 - leave * 0.6);
  if (toBub < 1 || leave > 0.6) firefly(ctx, bx + 10 * k, by - 30 * k + bob, 16 * Math.max(k, 0.5) * (1 + 0.6 * (1 - ig)), ig * (1 - toBub * 0.85) + clamp((leave - 0.6) / 0.4), t, 1);
  const bA = toBub * (1 - E.inQuad(prog(leave, 0.55, 1)));
  if (bA > 0) {
    const str = 'Good morning, love';
    const n = typed(str, 0, 0, t);
    bubble(ctx, bx + sz * 9.5, by + bob, str.slice(0, n), { size: sz, alpha: bA, scale: lerp(0.3, 1, E.outBack(toBub)), glow: 0.55 + 0.25 * (1 - roomIn), dots: n === 0, t, minW: n === 0 ? 0 : sz * 2.9, full: str });
    const s2 = "the sun's up on your side of town", n2 = typed(s2, 0, 3, t);
    if (n2 > 0) bubble(ctx, bx + sz * 9.5, by + bob + sz * 2.05, s2.slice(0, n2), { size: sz, alpha: bA, glow: 0.4, minW: sz * 2.9, full: s2 });
  }
});

// ---------- S02 window seat, typing (hero clip). In its last beat the camera pushes through the glass after the bubble.
const SEAT_CAM = { cx: 0.5, cy: 0.42 };
function seatBase(ctx, cam, o = {}) {
  const v = plate(ctx, IMG.seat, cam);
  if (o.view && IMG[o.view]) plate(ctx, IMG[o.view], cam, { alpha: o.viewA ?? 1 });
  if (o.view2 && IMG[o.view2] && (o.view2A ?? 0) > 0) plate(ctx, IMG[o.view2], cam, { alpha: o.view2A });
  return v;
}
function seatReflection(ctx, cam, a) {
  if (!IMG.seatWin || !IMG.roomPlate || a <= 0) return;
  const c = K.off('refl', W, H), x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  x.save(); x.translate(W, 0); x.scale(-1, 1);
  plate(x, IMG.roomPlate, { cx: 0.3, cy: 0.55, z: 1.15 });
  x.restore();
  x.globalCompositeOperation = 'destination-in';
  plate(x, IMG.seatWin, cam);
  x.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'screen'; ctx.drawImage(c, 0, 0); ctx.restore();
}
shot(2, 9, 16.5, (ctx, u, t) => {
  const p = prog(u, 9, 16.5);
  const push = E.inCubic(prog(u, 15.6, 16.5));                // through the glass, after the bubble
  const z = dolly(E.inOutSine(p), 1.0, 1.05) * dolly(push, 1, 2.6);
  const cxp = lerp(0.5 + 0.02 * p, 0.47, push), cyp = lerp(0.42, 0.345, push);
  const cam = withLife({ ...SEAT_CAM, z, cx: cxp, cy: cyp }, t, 2, 0.8);
  const hero = !PORT && B.heroFrame(ctx, 'seat', t, 0, { cx: cam.cx, cy: 0.5 + (cam.cy - 0.42) * (2048 / 1152), z: cam.z, rot: cam.rot });
  const v = hero ? view(IMG.seat, cam) : seatBase(ctx, cam);
  if (!hero) blink(ctx, IMG.blinkSeat, cam, t, 2);
  seatReflection(ctx, cam, 0.10);
  const [sx, sy] = v.map(990, 615);
  shafts(ctx, t, sx, sy, { a: 0.12, angle: 2.55, width: 120, seed: 4 });
  glow(ctx, sx, sy, 700 * v.s, 'rgba(255,190,120,0.45)', 0.35 + push * 0.6, 'screen');
  motes(ctx, t, { n: 50, a: 0.7, seed: 21, camX: p * 0.04, size: 12, box: [0, 0, W * 0.6, H * 0.9] });
  bokeh(ctx, t, { n: 8, a: 0.08, seed: 7, size: 120, px: p * 0.03 });
  const str = 'take your jacket, the brown one';
  const n = typed(str, 1, 5, t);
  if (n > 0 || t > wt(1, 0) - 0.3) {
    // sent: it lifts off her phone and drifts into the sun, ahead of the camera
    const lift = E.inOutCubic(prog(t, 11.95, 12.75));
    const [x, y] = v.map(lerp(960, 900, lift), lerp(800, 690, lift));
    const sz = 40 * (1 - lift * 0.55);
    const sa = "I saw there's rain coming,", na = typed(sa, 1, 0, t);
    if (na > 0) bubble(ctx, x + sz * 15, y - sz * 2.05, sa.slice(0, na), { size: sz, t, glow: 0.3 + lift * 0.6, alpha: 1 - E.inQuad(prog(lift, 0.55, 1)), shadow: true, minW: sz * 2.9, full: sa });
    bubble(ctx, x + sz * 15, y, str.slice(0, n), { size: sz, dots: n === 0, t, glow: 0.35 + lift * 0.6, alpha: 1 - E.inQuad(prog(lift, 0.55, 1)), shadow: true, minW: n === 0 ? 0 : sz * 2.9, full: str });
    if (lift > 0.5) firefly(ctx, x + sz * 6, y - sz, 8, clamp((lift - 0.5) * 3), t, 22);
  }
  if (push > 0) grade(ctx, { lift: push * 0.35, liftColor: '#FFE7C0' });
});

// ---------- S03 across the city: depth-sliced cards, bubbles flying into the distance
shot(3, 16.5, 25, (ctx, u, t) => {
  const p = prog(u, 16.5, 25);
  const pe = E.inOutSine(p);
  const arrive = E.outCubic(prog(u, 16.5, 18));               // the push from the window continues and settles
  const truck = lerp(-0.05, 0.05, pe);
  const zb = 1.12 * dolly(1 - arrive, 1, 1.5);
  const l = D.life(t, 3, 0.7);
  if (IMG.cityFar) {
    plate(ctx, IMG.cityFar, { cx: 0.5 + truck * 0.25 + l.dx, cy: 0.5 + l.dy, z: zb });
    plate(ctx, IMG.cityMid, { cx: 0.5 + truck * 0.6 + l.dx * 1.4, cy: 0.5 + l.dy * 1.4, z: zb * 1.02, free: true });
    plate(ctx, IMG.cityNear, { cx: 0.5 + truck * 1.25 + l.dx * 2, cy: 0.5 + l.dy * 2, z: zb * 1.05, free: true });
  } else plate(ctx, IMG.city, { cx: 0.5 + truck * 0.5, z: zb });
  glow(ctx, W * 0.86, H * 0.36, 900, 'rgba(255,196,120,0.6)', 0.45, 'screen');
  shafts(ctx, t, W * 0.86, H * 0.3, { a: 0.06, angle: 2.9, width: 220, spread: 0.8, seed: 31 });
  // her texts: each types on the sung words where we can read it, then flies off to his side of town
  for (const [str, li, w0, hx, hy, fly0] of [
    ['You said you burned the toast again,', 2, 0, 0.60, 0.30, 15.35],
    ['I laughed so hard', 2, 7, 0.60, 0.44, 17.15],
    ['Send me a picture of the sky', 3, 0, 0.60, 0.58, 99],
  ]) {
    const n = typed(str, li, w0, t);
    if (n <= 0 && t < wt(li, w0) - 0.3) continue;
    const q = E.inOutSine(prog(t, fly0, fly0 + 1.9));
    if (q >= 1) continue;
    const zz = dolly(q, 1, 0.12);
    const x = lerp(hx, 0.84, q) * W, y = lerp(hy, 0.37, q) * H + Math.sin(t * 1.3 + hy * 9) * 6;
    if (zz < 0.3) firefly(ctx, x - 20, y - 10, 9, 1 - prog(q, 0.85, 1), t, li + w0);
    else bubble(ctx, x, y, str.slice(0, Math.max(n, 0)), { size: 40 * zz, alpha: 1, glow: 0.45, shadow: true, dots: n <= 0, t, minW: n > 0 ? 40 * zz * 2.9 : 0, full: str });
  }
  for (let i = 0; i < 9; i++) {
    if (i === 3) continue;
    const r = mulberry32(300 + i);
    const t0 = 12.6 + i * 0.65 + r() * 0.4, dur = 5.2 + r() * 1.6;
    const q = (t - t0) / dur;
    if (q <= 0 || q >= 1) continue;
    const zz = lerp(0.35 + r() * 0.2, 4.5, E.inQuad(q));
    const x = lerp(-0.2 + r() * 0.3, 0.86, E.inOutSine(q)) * W, y = lerp(0.55 + r() * 0.3, 0.38, q) * H + Math.sin(t * 1.4 + i) * 12;
    const sz = 30 / zz;
    const fade = clamp(q * 6) * clamp((1 - q) * 5);
    if (zz > 2.2) firefly(ctx, x, y, 7 / zz * 3, fade, t, i);
    else bubble(ctx, x, y, '', { size: sz, alpha: fade, glow: 0.4, me: true, lines: { n: 1 + (i % 2), w: sz * 4.5 }, barColor: 'rgba(91,58,41,0.3)' });
  }
  motes(ctx, t, { n: 40, a: 0.35, seed: 33, camX: truck, size: 10, color: '255,214,160' });
  bokeh(ctx, t, { n: 9, a: 0.07, seed: 3, px: truck, size: 140 });
  if (arrive < 1) grade(ctx, { lift: (1 - arrive) * 0.35, liftColor: '#FFE7C0' });
});

// ---------- S04 his window: a firefly arrives, his phone lights, he reaches for it (hero clip)
shot(4, 25, 32, (ctx, u, t) => {
  const p = prog(u, 25, 32);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(p, 1.03, 1.08) }, t, 4);
  if (!B.heroFrame(ctx, 'his_reach', t, 0, cam)) plate(ctx, IMG.hisMorning, cam);
  const v = view(IMG.hisMorning, cam);
  const [px, py] = v.map(...(PTS.hisPhone || [470, 455]));
  const msg = 'Send me a picture of the sky when you get to work';
  const sink = E.inOutCubic(prog(t, 21.0, 21.9));
  const n = typed(msg, 3, 0, t);
  const [mx, my] = [lerp(0.86 * W, px + 40, sink), lerp(0.2 * H, py - 30, sink)];
  if (sink < 0.6) bubble(ctx, mx, my, msg.slice(0, n), { size: 40 * (1 - sink), glow: 0.5, shadow: true, alpha: 1 - prog(sink, 0.35, 0.6), maxW: 560, minW: 40 * 2.9 });
  if (sink > 0.3 && sink < 1) firefly(ctx, mx - 30, my - 20, 9, 1, t, 4);
  const lit = clamp((t - 21.8) * 3) * (1 - prog(t, 22.6, 23.6));
  glow(ctx, px, py, 520 * v.s, 'rgba(255,226,170,0.8)', lit * 0.7, 'screen');
  shafts(ctx, t, ...v.map(760, 120), { a: 0.09, angle: 2.0, width: 150, seed: 14 });
  bokeh(ctx, t, { n: 7, a: 0.07, seed: 14, size: 120 });
  const out = prog(u, 31, 32);
  if (out > 0) glow(ctx, px, py, 1600 * out, 'rgba(255,214,160,0.9)', out * 0.6, 'screen');
});

// ---------- S05 "you know I never sleep": the whole room, alive (hero clip); clues in plain sight
function roomWideLife(ctx, v, t, warm = 1) {
  for (const [jx, jy] of PTS.jars || [[690, 215], [768, 210], [870, 205]]) {
    const [x, y] = v.map(jx, jy);
    glow(ctx, x, y, 90 * v.s, 'rgba(255,214,140,0.7)', 0.35 + 0.15 * Math.sin(t * 1.7 + jx), 'screen');
  }
  const [mx, my] = v.map(...(PTS.mug || [1185, 705]));
  const loop = (((t - 1.052) / (2 * 0.713189)) % 1 + 1) % 1;   // the steam loops exactly: it never cools
  ctx.save(); ctx.strokeStyle = 'rgba(255,250,240,1)'; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const q = (loop + i / 3) % 1;
    ctx.globalAlpha = 0.28 * Math.sin(q * Math.PI) * warm;
    ctx.lineWidth = (4 + 6 * q) * v.s;
    ctx.beginPath();
    for (let k = 0; k <= 12; k++) {
      const s = k / 12, yy = my - (20 + 140 * q) * v.s - s * 60 * v.s;
      const xx = mx + Math.sin(s * 5 + q * 6 + i) * 10 * v.s * (0.5 + q);
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}
shot(5, 32, 40, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 32, 40));
  const cam = withLife({ cx: lerp(0.53, 0.49, p), cy: 0.5, z: 1.05, tx: lerp(0.02, -0.02, p) }, t, 5);
  let v;
  if (!PORT && B.heroFrame(ctx, 'roomwide', t, 0, cam)) v = view(IMG.roomWide, cam);
  else v = mp(ctx, 'roomwide', cam, IMG, { fallback: 'roomWide', anchor: 0 });
  roomWideLife(ctx, v, t);
  const [sx, sy] = v.map(1780, 470);
  shafts(ctx, t, sx, sy, { a: 0.12, angle: 2.62, width: 170, spread: 0.45, seed: 5 });
  glow(ctx, sx, sy, 900 * v.s, 'rgba(255,186,110,0.5)', 0.35, 'screen');
  motes(ctx, t, { n: 60, a: 0.7, seed: 41, camX: -p * 0.04, size: 12, box: [W * 0.25, 0, W * 0.9, H * 0.7] });
  bokeh(ctx, t, { n: 10, a: 0.08, seed: 15, size: 130, px: -p * 0.04 });
});

// ---------- S06 the library: 8 years of dated messages circling her (hero clip: she reaches up)
const DATES = (() => {
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const r = mulberry32(2018);
  return Array.from({ length: 64 }, (_, i) => `${mo[Math.floor(r() * 12)]} ${1 + Math.floor(r() * 28)}, ${2018 + Math.floor(i / 8)}`);
})();
function libraryBubbles(ctx, v, t, front, avoid) {
  const [cx0, cy0] = v.map(...(PTS.libCenter || [960, 700]));
  const heart = LY ? LY.lines[5].words[LY.lines[5].words.length - 1].t0 : 34.98;
  for (let i = 0; i < 64; i++) {
    const ring = i % 4, r = mulberry32(600 + i);
    const ang = (i / 64) * TAU * 4 + ring * 0.7 + r() * 0.4 + t * (0.03 + 0.015 * r()) * (ring % 2 ? 1 : -1);
    const R = (500 + ring * 150 + r() * 80) * v.s, hgt = (-330 - ring * 115 + r() * 120) * v.s;
    const z = Math.sin(ang);
    if ((z > 0) !== front) continue;
    const x = cx0 + Math.cos(ang) * R * 1.25, y = cy0 + hgt + z * 34 * v.s + Math.sin(t * 0.7 + i) * 6;
    const depth = 1 + z * 0.3;
    const [fx, fy] = v.map(960, 400);
    if (Math.hypot(x - fx, (y - fy) * 1.4) < 170 * v.s) continue;
    if (avoid && avoid(x, y)) continue;
    const rip = Math.exp(-(((t - heart) * 3.2 - (ring + (1 - Math.cos(ang)) * 1.5)) ** 2));
    const a = (0.55 + 0.3 * depth) * clamp((t - 29.4 - i * 0.02) * 2) * (front ? 1 : 0.65);
    const sz = 10 * depth * v.s * 1.35;
    bubble(ctx, x, y, '', { size: sz, alpha: a * 0.9, lines: { n: 1 + (i % 2), w: sz * (5 + r() * 4) }, me: i % 3 !== 0, fill: i % 3 ? C.butter : '#EFE7DC',
      glow: 0.35 + rip * 1.2, barColor: 'rgba(91,58,41,0.32)', status: DATES[i], statusA: 0.85, seed: i });
  }
}
shot(6, 40, 48, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 40, 48));
  const cam = withLife({ cx: lerp(0.47, 0.53, p), cy: 0.5, z: dolly(p, 1.1, 1.17), tx: lerp(-0.02, 0.02, p) }, t, 6);
  const hero = !PORT && B.heroFrame(ctx, 'library', t, 0, cam);
  const v = hero ? view(IMG.library, cam) : mp(ctx, 'library', cam, IMG, { fallback: 'library', anchor: 0 });
  grade(ctx, { mult: '#4A5675', multA: 0.22 });
  libraryBubbles(ctx, v, t, false, (x, y) => {                     // back ring: hidden where she is (her still matte)
    const [hx, hy] = v.map(960, 640);
    return Math.abs(x - hx) < 260 * v.s && y > hy - 330 * v.s;
  });
  libraryBubbles(ctx, v, t, true);
  bokeh(ctx, t, { n: 8, a: 0.07, seed: 16, color: '200,215,255', size: 120, px: p * 0.04 });
});

// ---------- S07 burned toast (memory, hero clip): it pops on "text me", the shutter on "first"
shot(7, 48, 52, (ctx, u, t) => {
  const p = prog(u, 48, 52);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.04, 1.1), tx: lerp(0.012, -0.012, p) }, t, 7);
  const v = mp(ctx, 'toastpov', cam, IMG, { fallback: 'toastPov', anchor: 0 });
  // a thin curl of smoke off the burnt toast
  const [sx, sy] = v.map(330, 240);
  ctx.save(); ctx.strokeStyle = 'rgba(250,248,244,1)'; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const q = ((t * 0.32 + i / 4) % 1);
    ctx.globalAlpha = 0.32 * Math.sin(q * Math.PI);
    ctx.lineWidth = (3 + 7 * q) * v.s * 1.4;
    ctx.beginPath();
    for (let k = 0; k <= 14; k++) {
      const s = k / 14, yy = sy - (q * 260 + s * 90) * v.s;
      const xx = sx + Math.sin(s * 4 + q * 5 + i * 1.7 + t * 0.6) * 16 * v.s * (0.4 + q);
      if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  shafts(ctx, t, ...v.map(560, 0), { a: 0.08, angle: 1.9, width: 150, seed: 7 });
  grade(ctx, { lift: 0.08, liftColor: '#FFE9C8' });
  leak(ctx, t, 0.18, 7);
  memoryEdges(ctx, 0.9);
  const sh = Math.exp(-(((t - wt(6, 4)) / 0.06) ** 2));
  grade(ctx, { lift: sh * 0.3 });
});

// ---------- S08 the silent bar: her thumb over send; on "back" she taps and it blooms
function screenUI(ctx, v, cam, sc, quad, glass) {
  const o = K.off('ui', W, H), x = o.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, W, H);
  K.affineQuad(x, sc, quad.map((pp) => v.map(...pp)));
  if (glass) { x.globalCompositeOperation = 'destination-in'; plate(x, glass, cam); x.globalCompositeOperation = 'source-over'; }
  ctx.drawImage(o, 0, 0);
}
function phoneScreen(c, w, h, o = {}) {
  c.fillStyle = o.cold ? '#E9EBEE' : '#FFF8EC'; c.fillRect(0, 0, w, h);
  c.fillStyle = o.cold ? '#C9CDD3' : '#F3E3C4'; c.fillRect(0, 0, w, h * 0.075);
  c.fillStyle = '#6B5A4E'; c.font = M.font(h * 0.022, 700, 'UI'); c.textAlign = 'left';
  c.fillText('6:12', w * 0.06, h * 0.045);
  c.textAlign = 'right'; c.fillText('100%', w * 0.86, h * 0.045);    // the battery is always full
  c.strokeStyle = '#6B5A4E'; c.lineWidth = 2; c.strokeRect(w * 0.875, h * 0.028, w * 0.07, h * 0.022); c.fillRect(w * 0.879, h * 0.031, w * 0.062, h * 0.016);
  return c;
}
const TCAM = { cx: 0.51, cy: 0.43, z: 1.14 };
function thumbsShot(ctx, u, t, cold) {
  const p = prog(u, cold ? 135.5 : 52, cold ? 138.5 : 56);
  const cam = withLife({ ...TCAM, z: dolly(p, 1.12, 1.2) }, t, cold ? 20 : 8, 0.7);
  const v = plate(ctx, IMG.thumbs, cam);
  const q = PTS.thumbsScreen;
  if (q) {
    const sc = K.off(cold ? 'screen2' : 'screen', 600, 1340); const c = sc.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    phoneScreen(c, 600, 1340, { cold });
    const tap = wt(cold ? 23 : 7, cold ? 4 : 3);
    if (!cold) {
      // his photo: just the burnt toast
      if (IMG.toastPov) {
        c.save(); M.rrect(c, 28, 140, 380, 253, 26); c.clip();
        c.drawImage(IMG.toastPov, 230, 280, 660, 440, 28, 140, 380, 253); c.restore();
      }
      K.bubble(c, 28, 470, '', { size: 30, me: false, lines: { n: 1, w: 30 * 3.6 }, fill: '#E4E1DC', barColor: 'rgba(70,70,80,0.35)' });
      if (t >= tap) K.bubble(c, 572, 640, 'haha you are hopeless', { size: 34, me: true, maxW: 400, scale: E.outBack(prog(t, tap, tap + 0.3)), status: 'Delivered', statusSize: 0.6 });
    } else {
      for (let i = 0; i < 5; i++) K.bubble(c, 572, 200 + i * 112, '', { size: 32, lines: { n: 1, w: 170 + (i * 53) % 150 }, barColor: 'rgba(91,58,41,0.3)', status: i === 4 ? 'Delivered' : null, statusSize: 0.6 });
      if (t >= tap) K.bubble(c, 572, 200 + 5 * 112, '', { size: 32, lines: { n: 1, w: 120 }, barColor: 'rgba(91,58,41,0.3)', scale: E.outBack(prog(t, tap, tap + 0.3)) });
    }
    // the input bar: her reply waiting until she taps send
    c.fillStyle = '#FFFFFF'; M.rrect(c, 24, 1214, 470, 78, 39); c.fill();
    c.strokeStyle = 'rgba(120,100,80,0.25)'; c.lineWidth = 2; M.rrect(c, 24, 1214, 470, 78, 39); c.stroke();
    if (t < tap) { c.fillStyle = C.brown; c.font = M.font(30, 650, 'UI'); c.textAlign = 'left'; c.fillText(cold ? 'ok' : 'haha you are hopeless', 52, 1264); }
    c.fillStyle = cold ? '#B7BCC4' : C.honey; c.beginPath(); c.arc(540, 1253, 36, 0, TAU); c.fill();
    screenUI(ctx, v, cam, sc, q, IMG.thumbsGlass);
  }
  return { v, cam };
}
shot(8, 52, 56, (ctx, u, t) => {
  const { v } = thumbsShot(ctx, u, t, false);
  bokeh(ctx, t, { n: 7, a: 0.07, seed: 18, size: 150 });
  const tap = wt(7, 3);
  const bloom = clamp((t - tap) / (TS(56) - tap));
  if (bloom > 0) {
    const [x, y] = v.map(...(PTS.thumbsSend || [1000, 420]));
    glow(ctx, x, y - bloom * 200, 300 + bloom * 1800, 'rgba(255,214,150,0.95)', E.outCubic(bloom) * 0.85, 'screen');
  }
});

// ---------- S09 "I'll be here when you wake up / ... when you don't" (hero clip: he breathes in his sleep)
function watchTexts(ctx, v, t, la, lb, at, gl, a) {
  const [x, y] = v.map(...at);
  const bob = Math.sin(t * 1.1) * 6;
  const A = "I'll be here when you wake up", Bs = "I'll be here when you don't";
  const na = typed(A, la, 0, t), nb = typed(Bs, lb, 0, t);
  glow(ctx, x - 160, y + bob - 40, 300, 'rgba(255,214,140,0.6)', gl * 0.3, 'screen');
  if (na > 0 || t > wt(la, 0) - 0.3) bubble(ctx, x, y + bob - (nb > 0 ? 34 * 2.05 : 0), A.slice(0, na), { size: 34, dots: na === 0, t, glow: gl, alpha: a, minW: 34 * 2.9, full: A });
  if (nb > 0) bubble(ctx, x, y + bob, Bs.slice(0, nb), { size: 34, glow: gl, alpha: a, minW: 34 * 2.9, full: Bs });
}
function watchBubble(ctx, v, t, o = {}) {
  const [x, y] = v.map(...(o.at || PTS.hisNightLight || [1240, 470]));
  const bob = Math.sin(t * 1.1) * 8;
  glow(ctx, x - 40, y + bob - 20, 260, 'rgba(255,214,140,0.6)', (o.glow ?? 0.9) * 0.35, 'screen');
  bubble(ctx, x, y + bob, '', { size: 34, dots: !o.still, lines: o.still ? { n: 1, w: 34 * 3.2 } : null, barColor: 'rgba(91,58,41,0.3)', t, glow: o.glow ?? 0.9, alpha: o.a ?? 1, fill: C.butter });
}
shot(9, 56, 66, (ctx, u, t) => {
  const p = prog(u, 56, 66);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.0, 1.06) }, t, 9);
  if (PORT || !B.heroFrame(ctx, 'his_sleep', t, 0, cam)) mp(ctx, 'hismorning', cam, IMG, { fallback: 'hisMorning' });
  const v = view(IMG.hisMorning, cam);
  shafts(ctx, t, ...v.map(760, 80), { a: 0.11, angle: 1.95, width: 170, spread: 0.6, seed: 19 });
  const decay = 1 - prog(u, 56, 57.5);
  if (decay > 0) grade(ctx, { lift: decay * 0.55, liftColor: '#FFE3B0' });
  const [bx0, by0] = v.map(lerp(700, 1500, p), lerp(700, 820, p));
  glow(ctx, bx0, by0, 700 * v.s, 'rgba(255,210,140,0.6)', 0.25, 'screen');
  const dont = wt(9, 4);
  const pulse = Math.exp(-(((t - dont - 0.2) / 0.8) ** 2));
  watchTexts(ctx, v, t, 8, 9, PTS.hisNightLight || [1240, 470], 0.9 + pulse * 0.9, 1);
  motes(ctx, t, { n: 40, a: 0.5, seed: 29, size: 9, color: '255,236,200', box: [W * 0.2, 0, W * 0.8, H * 0.6] });
});

// ---------- S10 the jar of notes (multiplane; his face stays out of frame)
shot(10, 66, 73, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 66, 73));
  const cam = withLife({ cx: 0.36, cy: 0.55, z: dolly(p, 1.34, 1.42), tx: lerp(0.015, -0.015, p) }, t, 10);
  const v = mp(ctx, 'jar', cam, IMG, { fallback: 'jar' });
  grade(ctx, { lift: 0.05, liftColor: '#FFE9C8' });
  glow(ctx, ...v.map(...(PTS.jarGlow || [824, 547])), 700 * v.s, 'rgba(255,214,150,0.6)', 0.3 + 0.1 * Math.sin(t * 1.3), 'screen');
  shafts(ctx, t, ...v.map(600, -50), { a: 0.1, angle: 1.35, width: 160, seed: 23 });
  motes(ctx, t, { n: 40, a: 0.35, seed: 51, size: 9, color: '255,240,210' });
  leak(ctx, t, 0.14, 10);
  memoryEdges(ctx, 0.75);
});

// ---------- S11 the brown jacket (memory, hero clip)
shot(11, 73, 77.5, (ctx, u, t) => {
  const p = prog(u, 73, 77.5);
  const jcam = withLife({ cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.03, 1.07), tx: lerp(-0.012, 0.012, p) }, t, 11);
  const v = mp(ctx, 'jacket', jcam, IMG, { fallback: 'jacket', anchor: 0 });
  rainDepth(ctx, t, { n: 160, a: 0.22, angle: 0.06, clip: (c) => { const a = v.map(560, 40), b = v.map(1120, 1000); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } });
  leak(ctx, t, 0.16, 11);
  memoryEdges(ctx, 0.85);
});

// ---------- S12 the dots, in front of her (hero clip): the one lit 3-D object in the 2-D world
function closeShot(ctx, u, t, a, b, name, seed) {
  const p = prog(u, a, b);
  const cam = withLife({ cx: lerp(0.5, 0.49, p), cy: 0.46, z: dolly(p, 1.03, 1.07) }, t, seed);
  const hero = !PORT && B.heroFrame(ctx, name, t, 0, { ...cam, cy: 0.5 });
  const v = hero ? view(IMG.closeup, cam) : mp(ctx, 'closeup', cam, IMG, { fallback: 'closeup', anchor: 0 });
  if (!hero) blink(ctx, IMG.blinkClose, cam, t, seed);
  return { v, p };
}
shot(12, 77.5, 82, (ctx, u, t) => {
  const { v } = closeShot(ctx, u, t, 77.5, 82, 'closeup', 12);
  const [x, y] = v.map(...(PTS.closeDots || [486, 815]));
  const inA = E.outCubic(prog(t, wt(13, 5) - 0.3, wt(13, 5) + 0.25));
  const outA = 1 - prog(t, TS(81.3), TS(82));
  litDots(ctx, x, y, 34, t, { a: inA * outA });
  bokeh(ctx, t, { n: 9, a: 0.1, seed: 12, size: 140 });
});

// ---------- S13 a photo of the sky (memory, multiplane tilt)
shot(13, 82, 85, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 82, 85));
  const cam = withLife({ cx: 0.5, cy: lerp(0.62, 0.45, p), z: 1.12, ty: lerp(0.02, -0.02, p) }, t, 13);
  mp(ctx, 'skypov', cam, IMG, { fallback: 'skyPov' });
  const sh = Math.exp(-(((t - TS(84.2)) / 0.05) ** 2));
  grade(ctx, { lift: 0.06 + sh * 0.3, liftColor: '#FFF6E0' });
  leak(ctx, t, 0.12, 13);
  memoryEdges(ctx, 0.7);
});

// ---------- S14 "Love, I'm never gone": her window, the only lit one (multiplane pull-back) as the light drains
function facadeShot(ctx, u, a, b, layers, img, cold, t) {
  const p = prog(u, a, b);
  const pe = E.inOutSine(p);
  const win = PTS[cold ? 'facadeWinterWin' : 'facadeWin'] || [1020, 286];
  const z = dolly(pe, 1.7, 1.0);
  const cam = withLife({ cx: lerp(win[0] / 2048, 0.5, pe), cy: lerp(win[1] / 1152, 0.5, pe), z, ty: lerp(-0.01, 0.02, pe) }, t, cold ? 25 : 14);
  const v = mp(ctx, layers, cam, IMG, { fallback: img, anchor: 1, par: 0.3 });
  const [x, y] = v.map(...win);
  return { v, x, y, p };
}
shot(14, 85, 92, (ctx, u, t) => {
  const { v, x, y } = facadeShot(ctx, u, 85, 92, 'facade', 'facade', false, t);
  glow(ctx, x, y, 160 * v.s, 'rgba(255,214,140,0.9)', 0.55, 'screen');
  const drain = prog(u, 89, 92);
  grade(ctx, { desat: drain * 0.45, mult: '#8C97A3', multA: drain * 0.35 });
  bokeh(ctx, t, { n: 6, a: 0.06 * (1 - drain), seed: 24, size: 160 });
});

// ---------- S15 seasons, locked off (11 s): the camera never moves; outside, spring turns to rain
const V2GRADE = (k) => ({ desat: 0.35 + 0.25 * k, mult: '#8C97A3', multA: 0.35 + 0.15 * k });
function stack(ctx, items, t, x0, y0, size, o = {}) {
  let y = y0;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (t < it.t) continue;
    const pop = E.outBack(prog(t, it.t, it.t + 0.35), 1.3);
    const r = bubble(ctx, it.me === false ? x0 - size * 9 : x0, y, it.str || '', { size, me: it.me !== false, scale: pop, alpha: (o.a ?? 1) * (it.a ?? 1),
      lines: it.str ? null : { n: it.n ?? 1, w: size * (it.w ?? 6) }, status: it.status, statusA: 0.8, barColor: 'rgba(91,58,41,0.32)', glow: 0.15, seed: i });
    y -= (r ? r.h : size * 2) + size * 0.85;
  }
}
function windowFX(ctx, cam, fn) {
  const c = K.off('wfx', W, H), x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  fn(x);
  x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1;
  plate(x, IMG.seatWin, cam);
  x.globalCompositeOperation = 'source-over';
  ctx.drawImage(c, 0, 0);
}
function glassDrops(ctx, t, rect, a = 0.5) {
  // drops that bead and slide on the glass
  ctx.save(); ctx.beginPath(); ctx.rect(...rect); ctx.clip();
  for (let i = 0; i < 46; i++) {
    const r = mulberry32(4400 + i);
    const x = rect[0] + r() * rect[2], sp = 20 + r() * 120;
    const y = rect[1] + ((r() * rect[3] + t * sp * (r() < 0.3 ? 1 : 0.15)) % rect[3]);
    const s = 2 + r() * 4;
    ctx.globalAlpha = a * (0.4 + 0.6 * r());
    ctx.fillStyle = 'rgba(230,238,245,1)'; ctx.beginPath(); ctx.ellipse(x, y, s * 0.8, s, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha *= 0.5; ctx.fillRect(x - 0.6, y - s * 6, 1.2, s * 5);
  }
  ctx.restore();
}
shot(15, 92, 108, (ctx, u, t) => {
  const k = prog(u, 92, 108);
  const toRain = E.inOutSine(prog(u, 99, 101.5));
  const cam = { ...SEAT_CAM, z: 1.0 };
  const v = seatBase(ctx, cam, { view: 'seatSpring', viewA: 1, view2: 'seatRain', view2A: toRain });
  blink(ctx, IMG.blinkSeat, cam, t, 3, 0.9);
  const m = PTS.seatGlass;
  const a = v.map(m[0], m[1]), b = v.map(m[2], m[3]);
  windowFX(ctx, cam, (x) => {
    if (toRain < 1) petals(x, t, { n: 30, a: 0.85 * (1 - toRain) });
    if (toRain > 0) { rain(x, t, { n: 220, a: 0.3 * toRain, angle: 0.05 }); glassDrops(x, t, [a[0], a[1], b[0] - a[0], b[1] - a[1]], 0.45 * toRain); }
  });
  seatReflection(ctx, cam, 0.08);
  grade(ctx, V2GRADE(k));
  const items = [
    { t: wt(16, 7), str: "that's fine, I'm always free", status: 'Delivered' },
    { t: wt(17, 1), me: false, n: 1, w: 7 },
    { t: wt(17, 5) + 0.2, n: 1, w: 5 },
    { t: wt(17, 9), n: 2, w: 7 },
    { t: wt(17, 12), n: 1, w: 4, status: 'Delivered' },
  ];
  const [sx, sy] = v.map(940, 760);
  stack(ctx, items, t, sx, sy, 38);
});

// ---------- S16 3 am (hero clip): his dots appear and fade, again; "that's alright" arrives instantly
shot(16, 108, 116.5, (ctx, u, t) => {
  const p = prog(u, 108, 116.5);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(p, 1.03, 1.06) }, t, 16, 0.6);
  const hero = !PORT && B.heroFrame(ctx, 'his_night', t, 0, cam);
  if (!hero) mp(ctx, 'hisnight', cam, IMG, { fallback: 'hisNight' });
  else plate(ctx, IMG.nightClock, cam);                    // the clock stays 3:07 (the clip's digits wander)
  const v = view(IMG.hisNight, cam);
  const [x, y] = v.map(...(PTS.nightPhone || [600, 780]));
  glow(ctx, x, y, 500 * v.s, 'rgba(170,200,255,0.5)', 0.3 + 0.05 * Math.sin(t * 9), 'screen');
  // typing, deleting, typing: each run fades in and out (no popping)
  const sorry = wt(19, 3);
  const win = [[TS(109), TS(110.6)], [TS(111.4), TS(112.2)], [TS(112.6), sorry - 0.1]];
  let ta = 0;
  for (const [a, b] of win) ta = Math.max(ta, clamp((t - a) / 0.18) * clamp((b - t) / 0.18));
  if (ta > 0) bubble(ctx, x + 60, y - 170, '', { size: 30, me: false, dots: true, t, fill: C.his, alpha: 0.95 * ta, scale: 0.85 + 0.15 * ta });
  if (t > sorry) bubble(ctx, x + 60, y - 170, '', { size: 30, me: false, lines: { n: 1, w: 30 * 5 }, fill: C.his, scale: E.outBack(prog(t, sorry, sorry + 0.3)) });
  const ok = wt(19, 10);
  if (t > ok) bubble(ctx, x + 420, y - 60, "that's alright", { size: 34, glow: 0.7, scale: E.outBack(prog(t, ok, ok + 0.3)) });
  bokeh(ctx, t, { n: 6, a: 0.06, seed: 26, color: '170,200,255', size: 140 });
});

// ---------- S17 the girl at work: a soft warm silhouette behind rain (multiplane)
shot(17, 116.5, 124, (ctx, u, t) => {
  const p = prog(u, 116.5, 124);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(p, 1.03, 1.08), tx: lerp(-0.015, 0.015, p) }, t, 17);
  const v = mp(ctx, 'office', cam, IMG, { fallback: 'office', anchor: 0 });
  const laugh = wt(20, 8);
  const pulse = Math.exp(-(((t - laugh - 0.3) / 0.9) ** 2));
  grade(ctx, { desat: 0.25, mult: '#8C97A3', multA: 0.25 });
  glow(ctx, ...v.map(...(PTS.officeGirl || [1150, 470])), 520 * v.s, 'rgba(255,200,140,0.7)', 0.35 + pulse * 0.35, 'screen');
  rainDepth(ctx, t, { n: 200, a: 0.2, angle: 0.02, len: 40, clip: (c) => { const a = v.map(0, 0), b = v.map(2048, 560); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } });
  bokeh(ctx, t, { n: 8, a: 0.07, seed: 27, color: '255,210,160', size: 150, px: p * 0.03 });
});

// ---------- S18 days: "she sounds lovely", then the days pass outside (smoothly); nothing inside moves
shot(18, 124, 131.5, (ctx, u, t) => {
  const cam = { ...SEAT_CAM, z: 1.0 };
  const lv = wt(21, 4);
  const lapse = E.inOutSine(prog(t, lv + 0.6, TS(131.2)));
  const xs = E.inOutSine(prog(lapse, 0.35, 0.75));
  const v = seatBase(ctx, cam, { view: 'seatAutumn', viewA: 1, view2: 'seatSnow', view2A: xs });
  blink(ctx, IMG.blinkSeat, cam, t, 3, 0.9);
  const m = PTS.seatGlass;
  const a = v.map(m[0], m[1]), b = v.map(m[2], m[3]);
  if (lapse > 0) windowFX(ctx, cam, (x) => {
    // the light outside drifts from grey day to blue dusk and back once: slow, never a strobe
    x.globalAlpha = 0.28 * Math.sin(lapse * Math.PI); x.fillStyle = '#1C2A44'; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    for (let i = 0; i < 7; i++) {           // clouds racing past
      const r = mulberry32(870 + i);
      const cx = ((r() * 1.4 + lapse * (1.2 + r())) % 1.4 - 0.2) * W, cy = a[1] + (0.1 + r() * 0.5) * (b[1] - a[1]);
      glow(x, cx, cy, (180 + r() * 220), 'rgba(235,238,242,0.55)', 0.35 * Math.sin(lapse * Math.PI) + 0.1, 'source-over');
    }
    petals(x, t, { n: 26, a: 0.9 * (1 - xs), color: '#D98A4A', seed: 41 });
    if (xs > 0) snow(x, t, { n: 140, a: 0.85 * xs });
  });
  seatReflection(ctx, cam, 0.08);
  grade(ctx, V2GRADE(1));
  const items = [{ t: lv - 0.6, str: 'she sounds lovely', status: 'Delivered' }];
  for (let i = 0; i < 6; i++) items.push({ t: lv + 1.0 + i * 0.55, n: 1 + (i % 2), w: 4 + (i * 1.7) % 4, status: i === 5 ? 'Delivered' : null });
  const [sx, sy] = v.map(940, 760);
  stack(ctx, items, t, sx, sy, 36);
});

// ---------- S19-S23: chorus 2's rhymes, emptier and colder (multiplane, slow)
function coldPlate(ctx, u, t, a, b, layers, img, seed, o = {}) {
  const p = E.inOutSine(prog(u, a, b));
  const cam = withLife({ cx: 0.5 + (o.cx ?? 0), cy: 0.5, z: dolly(p, o.z0 ?? 1.03, o.z1 ?? 1.07), tx: lerp(-(o.tx ?? 0.012), o.tx ?? 0.012, p) }, t, seed, 0.8);
  const v = mp(ctx, layers, cam, IMG, { fallback: img, anchor: o.anchor });
  grade(ctx, { desat: o.desat ?? 0.4, mult: '#8C97A3', multA: o.mult ?? 0.35 });
  return { v, p };
}
shot(19, 131.5, 135.5, (ctx, u, t) => {
  coldPlate(ctx, u, t, 131.5, 135.5, 'kitchen', 'kitchenGrey', 19, { desat: 0.3, mult: 0.3 });
  motes(ctx, t, { n: 24, a: 0.25, seed: 61, size: 7, color: '220,226,235' });
});
shot(20, 135.5, 138.5, (ctx, u, t) => {
  const { v } = thumbsShot(ctx, u, t, true);
  grade(ctx, { desat: 0.5, mult: '#8C97A3', multA: 0.4 });
  const send = wt(23, 4);
  const rise = prog(t, send, send + 1.6);
  if (rise > 0 && rise < 1) {
    const [x, y] = v.map(...(PTS.thumbsSend || [1000, 420]));
    bubble(ctx, x, y - rise * 380, '', { size: 18, lines: { n: 1, w: 90 }, alpha: 1 - rise, barColor: 'rgba(91,58,41,0.3)' });
  }
});
shot(21, 138.5, 147, (ctx, u, t) => {
  const { v } = coldPlate(ctx, u, t, 138.5, 147, 'hisgrey', 'hisGrey', 21, { z0: 1.0, z1: 1.06 });
  watchTexts(ctx, v, t, 24, 25, [760, 380], 0.5, 0.85);
  shafts(ctx, t, ...v.map(760, 60), { a: 0.05, angle: 1.95, width: 160, color: '210,220,235', seed: 21 });
});
shot(22, 147, 153.5, (ctx, u, t) => {
  coldPlate(ctx, u, t, 147, 153.5, 'jardusty', 'jarDusty', 22, { desat: 0.45 });
  motes(ctx, t, { n: 50, a: 0.35, seed: 62, size: 6, color: '210,214,220' });
});
shot(23, 153.5, 158, (ctx, u, t) => {
  const { v } = coldPlate(ctx, u, t, 153.5, 158, 'hook', 'hook', 23, { desat: 0.5, mult: 0.4 });
  rainDepth(ctx, t, { n: 180, a: 0.22, clip: (c) => { const a = v.map(180, 40), b = v.map(1240, 1130); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } });
});

// ---------- S24 rhyme of 12 (hero clip, cold): the dots stutter (appear, stop, vanish, again)
shot(24, 158, 163, (ctx, u, t) => {
  const { v } = closeShot(ctx, u, t, 158, 163, 'closeup_cold', 24);
  grade(ctx, { desat: 0.55, mult: '#8C97A3', multA: 0.45 });
  const [x, y] = v.map(...(PTS.closeDots || [486, 815]));
  const d0 = wt(29, 5) - 0.2;
  const win = [[d0, d0 + 1.1], [d0 + 1.55, d0 + 2.0], [d0 + 2.4, d0 + 3.3]];
  let a = 0;
  for (const [p0, p1] of win) a = Math.max(a, clamp((t - p0) * 6) * clamp((p1 - t) * 6));
  litDots(ctx, x, y, 34, t, { a, warm: 0 });
  bokeh(ctx, t, { n: 8, a: 0.07, seed: 34, color: '190,205,225', size: 140 });
});

// ---------- S25 rhyme of 14: winter dusk; snow in depth; her window flickers once before the downbeat
shot(25, 163, 172, (ctx, u, t) => {
  const { v, x, y } = facadeShot(ctx, u, 163, 172, 'facadew', 'facadeWinter', true, t);
  grade(ctx, { desat: 0.3, mult: '#5D6774', multA: 0.4 });
  const fl = 1 - 0.85 * Math.exp(-(((u - 170.6) / 0.12) ** 2)) - 0.7 * Math.exp(-(((u - 170.95) / 0.08) ** 2));
  glow(ctx, x, y, 160 * v.s, 'rgba(255,214,140,0.9)', 0.5 * fl, 'screen');
  snow(ctx, t, { n: 110, a: 0.6 });
  snow(ctx, t * 1.6, { n: 26, a: 0.35, color: '#FFFFFF' });
  bokeh(ctx, t, { n: 10, a: 0.08, seed: 35, color: '235,240,250', size: 90, rise: -20 });
});

// ---------- S26 hospital light: white; the clock at 6:12; tilt down to two hands (hero clip of the squeeze)
shot(26, 172, 180.5, (ctx, u, t) => {
  const p = prog(u, 172, 180.5);
  const tilt = PORT ? 0.5 : lerp(0.22, 0.7, E.inOutSine(prog(t, 125.7, 127.6)));
  const cam = withLife({ cx: 0.5, cy: tilt, z: dolly(p, 1.08, 1.03) }, t, 26, 0.6);
  mp(ctx, 'hospital', cam, IMG, { fallback: 'hospital' });
  const hx = E.inOutSine(prog(t, 127.0, 127.6));
  if (!PORT && hx > 0) {
    B.heroFrame(ctx, 'hands', t, 0, { cx: cam.cx, cy: 0.5 + (cam.cy - 0.7) * (2048 / 1152), z: cam.z, rot: cam.rot }, hx);
  }
  const reveal = E.inOutSine(prog(t, 124.6, 127.4));
  grade(ctx, { lift: lerp(0.92, 0.3, reveal), liftColor: '#FFFFFF' });
  const nothing = wt(34, 1);
  const dark = E.inQuad(prog(t, nothing - 0.45, nothing));
  if (dark > 0) grade(ctx, { dark });
});

// ---------- S27-S29 the bridge in 3-D (sets/bridge.js)
shot(27, 180.5, 204, (ctx, u, t) => {
  M.fill(ctx, C.void);
  B.drawBridge(ctx, t, u);
});

// ---------- S30 his real world (hero clip): the sunshower, the brown jacket, a laugh
shot(30, 204, 212, (ctx, u, t) => {
  const p = prog(u, 204, 212);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(p, 1.0, 1.04) }, t, 30);
  if (PORT || !B.heroFrame(ctx, 'sunshower', t, 0, cam)) mp(ctx, 'sunsq', withLife({ cx: 0.5, cy: 0.55, z: dolly(p, 1.02, 1.08), ty: lerp(0.01, -0.01, p) }, t, 30), IMG, { fallback: 'sunshower' });
  rainDepth(ctx, t, { n: 140, a: 0.22, color: 'rgba(255,226,170,1)', angle: 0.08, len: 46, speed: 1500 });
  glow(ctx, W * 0.75, H * 0.25, 1200, 'rgba(255,190,110,0.5)', 0.35, 'screen');
  bokeh(ctx, t, { n: 12, a: 0.11, seed: 36, color: '255,210,140', size: 120, rise: 3 });
  const inn = 1 - prog(u, 204, 205);
  if (inn > 0) grade(ctx, { lift: inn * 0.25, liftColor: '#FFE0B0' });
});

// ---------- S31 behind the glass (hero clip): her, high-key, the glass between us
shot(31, 212, 219, (ctx, u, t) => {
  const { p } = closeShot(ctx, u, t, 212, 219, 'closeup_glass', 31);
  grade(ctx, { lift: 0.32 + 0.1 * p, liftColor: '#FFFFFF', desat: 0.2 });
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const x = (p * 0.5 + i * 0.38) % 1.4 * W - W * 0.2;
    const g = ctx.createLinearGradient(x, 0, x + 260, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.save(); ctx.transform(1, 0, -0.5, 1, 0, 0); ctx.fillRect(x, 0, 260, H); ctx.restore();
  }
  ctx.restore();
  const e = 0.35 + 0.25 * p;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * (0.62 - e * 0.3), W / 2, H / 2, Math.hypot(W, H) * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.55 + e * 0.4})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    const r = mulberry32(900 + i);
    const x = ((r() * W + t * 18 * (0.5 + r())) % (W + 100)) - 50, y = H * (0.2 + r() * 0.6);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#FFE7C2'; ctx.beginPath(); ctx.arc(x, y, 4 + r() * 3, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  bokeh(ctx, t, { n: 8, a: 0.1, seed: 37, color: '255,236,210', size: 150 });
});

// ---------- S32 "open up the settings": his thumb hovers over Delete and doesn't press
function settingsScreen(c, w, h, t) {
  c.fillStyle = '#FBF7F2'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#3B342F'; c.textAlign = 'center';
  c.font = M.font(h * 0.034, 800, 'UI'); c.fillText('Settings', w / 2, h * 0.075);
  c.fillStyle = C.butter; c.beginPath(); c.arc(w / 2, h * 0.19, w * 0.13, 0, TAU); c.fill();
  if (IMG.closeup) { c.save(); c.beginPath(); c.arc(w / 2, h * 0.19, w * 0.12, 0, TAU); c.clip(); c.drawImage(IMG.closeup, 1050, 300, 900, 900, w / 2 - w * 0.12, h * 0.19 - w * 0.12, w * 0.24, w * 0.24); c.restore(); }
  const rows = [['Notifications', null], ['Morning messages', 'toggle'], ['Memories', '8 years'], ['Delete', 'red']];
  c.textAlign = 'left';
  const hes = LY ? clamp(1 - Math.abs(t - (wt(42, 9) + 0.25)) / 0.6) : 0;
  rows.forEach(([lab, kind], i) => {
    const y = h * (0.34 + i * 0.105);
    c.fillStyle = kind === 'red' && hes > 0 ? `rgba(226,120,110,${0.08 + hes * 0.14})` : '#FFFFFF';
    M.rrect(c, w * 0.06, y - h * 0.045, w * 0.88, h * 0.085, 26); c.fill();
    c.fillStyle = kind === 'red' ? '#C9584C' : '#3B342F'; c.font = M.font(h * 0.034, 700, 'UI');
    c.fillText(lab, w * 0.12, y + h * 0.008);
    if (kind === 'toggle') { c.fillStyle = '#8BC48A'; M.rrect(c, w * 0.72, y - h * 0.02, w * 0.16, h * 0.04, h * 0.02); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.84, y, h * 0.016, 0, TAU); c.fill(); }
    if (kind === '8 years') { c.fillStyle = '#9A8F86'; c.textAlign = 'right'; c.fillText('8 years', w * 0.88, y + h * 0.008); c.textAlign = 'left'; }
  });
}
shot(32, 219, 228, (ctx, u, t) => {
  const p = prog(u, 219, 228);
  const scam = withLife({ cx: 0.5, cy: PORT ? 0.5 : 0.455, z: dolly(E.inOutSine(p), 1.02, 1.06) }, t, 32, 0.5);
  const v = plate(ctx, IMG.settings, scam);
  const q = PTS.settingsScreen;
  if (q) {
    const sc = K.off('settings', 600, 1200); const c = sc.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    settingsScreen(c, 600, 1200, t);
    screenUI(ctx, v, scam, sc, q, IMG.settingsGlass);
  }
  grade(ctx, { tint: '#FFB45A', tintA: 0.12 });
  shafts(ctx, t, ...v.map(300, 200), { a: 0.07, angle: 0.6, width: 200, seed: 32, color: '255,200,140' });
  bokeh(ctx, t, { n: 9, a: 0.08, seed: 38, color: '255,200,140', size: 150 });
});

// ---------- S33 "I was only ever made...": her hands; silence; she looks up (hero clip in 16:9)
shot(33, 228, 236, (ctx, u, t) => {
  const p = prog(u, 228, 236);
  const cam = withLife({ cx: 0.5, cy: 0.45, z: dolly(p, 1.03, 1.07) }, t, 33);
  if (PORT || !B.heroFrame(ctx, 'handswhite', t, 0, { ...cam, cy: 0.5 })) {
    mp(ctx, 'handswhite', cam, IMG, { fallback: 'handsWhite' });
    const up = E.inOutSine(prog(t, 167.2, 168.9));
    if (up > 0) mpA(ctx, 'lookup', cam, IMG, up, { fallback: 'lookupWhite' });
  }
  grade(ctx, { lift: 0.18, liftColor: '#FFFFFF' });
  motes(ctx, t, { n: 50, a: 0.8, seed: 61, size: 14, color: '246,205,120', box: [W * 0.3, H * 0.35, W * 0.7, H * 0.8] });
  bokeh(ctx, t, { n: 8, a: 0.08, seed: 39, color: '255,230,190', size: 140 });
});

// ---------- S34 rhyme of 9 and 21: warm morning, he sleeps, the phone stays dark (multiplane)
shot(34, 236, 245.5, (ctx, u, t) => {
  const p = prog(u, 236, 245.5);
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.0, 1.06), tx: lerp(-0.012, 0.012, p) }, t, 34);
  const v = mp(ctx, 'hiswarm', cam, IMG, { fallback: 'hisWarm' });
  grade(ctx, { tint: '#FFB45A', tintA: 0.15 });
  shafts(ctx, t, W * 0.55, -40, { a: 0.12, angle: 1.85, width: 180, spread: 0.6, seed: 34 });
  motes(ctx, t, { n: 40, a: 0.5, seed: 64, size: 9, color: '255,226,180' });
  const inn = 1 - prog(u, 236, 237.5);
  if (inn > 0) grade(ctx, { lift: inn * 0.6 });
});

// ---------- S35 rhyme of 10 and 22: the jar, kept, in warm light, a new coral note beside it
shot(35, 245.5, 254, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 245.5, 254));
  const cam = withLife({ cx: 0.5, cy: 0.5, z: dolly(p, 1.02, 1.07), tx: lerp(0.012, -0.012, p) }, t, 35);
  mp(ctx, 'jarwarm', cam, IMG, { fallback: 'jarWarm' });
  glow(ctx, W * 0.5, H * 0.45, 800, 'rgba(255,200,130,0.55)', 0.35, 'screen');
  shafts(ctx, t, W * 0.8, -60, { a: 0.1, angle: 2.1, width: 170, seed: 35 });
  bokeh(ctx, t, { n: 9, a: 0.09, seed: 40, size: 140 });
});

// ---------- S36 "you don't have to say goodbye" (hero clip in 16:9): her room goes white; she reaches for the dots
shot(36, 254, 263, (ctx, u, t) => {
  const p = prog(u, 254, 263);
  const cam = withLife({ cx: 0.5, cy: 0.45, z: dolly(E.inOutSine(p), 1.0, 1.08) }, t, 36, 0.6);
  const v = mp(ctx, 'cupped', cam, IMG, { fallback: 'cupped', anchor: 0 });
  const wv = E.inOutSine(prog(u, 254, 268));
  const g = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * lerp(0.9, 0.18, wv), W / 2, H * 0.48, Math.hypot(W, H) * lerp(0.75, 0.42, wv));
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  grade(ctx, { lift: 0.12 + wv * 0.25 });
  const [x, y] = v.map(...(PTS.reachDots || [820, 900]));
  const dA = E.outCubic(prog(t, wt(49, 4) - 0.2, wt(49, 4) + 0.4)) * (1 - E.inCubic(prog(t, 187.4, 188.6)));
  litDots(ctx, x, y, 22, t, { a: dA });
  const take = prog(t, 187.2, 188.6);
  if (take > 0) glow(ctx, x, y, 200 + take * 900, 'rgba(255,220,150,0.9)', E.inOutSine(take) * 0.8, 'screen');
  bokeh(ctx, t, { n: 10, a: 0.08 * (1 - wv), seed: 41, size: 140, rise: 10 });
});

// ---------- S37-S38 fireflies: she comes apart into rising letters, up into the night
shot(37, 263, 273.5, (ctx, u, t) => {
  B.drawRise(ctx, t, u, { IMG });
});

// ---------- S39-S40 outro: "Good morning, lo" / Not delivered / the ember goes out / end card
shot(39, 273.5, 400, (ctx, u, t) => {
  M.fill(ctx, '#000000');
  const barY = PORT ? H * 0.62 : H * 0.7;
  const inA = E.inOutSine(prog(t, 196.4, 198.4)) * (1 - E.inOutSine(prog(t, 203.6, 205.0)));
  const bw = PORT ? W * 0.84 : W * 0.46;
  if (inA > 0) {
    ctx.save(); ctx.globalAlpha = inA * 0.5; ctx.strokeStyle = '#8A8580'; ctx.lineWidth = 2;
    M.rrect(ctx, W / 2 - bw / 2, barY, bw, 74, 37); ctx.stroke(); ctx.restore();
  }
  const str = 'Good morning, lo';
  const n = typed(str, 52, 0, t, 0.02);
  const sendT = LY ? LY.lines[52].words[2].t1 + 0.05 : 202.0;
  const sent = E.outCubic(prog(t, sendT, sendT + 0.45));
  const sz = PORT ? 44 : 40;
  const caret = 0.5 + 0.5 * Math.cos(t * TAU * 0.95);         // the cursor breathes rather than blinks
  if (t < sendT && inA > 0) {
    ctx.save(); ctx.globalAlpha = inA;
    ctx.font = M.font(sz * 0.95, 650, 'UI'); ctx.fillStyle = '#EDE6DC'; ctx.textAlign = 'left';
    const s = str.slice(0, n);
    ctx.fillText(s, W / 2 - bw / 2 + 34, barY + 49);
    ctx.globalAlpha = inA * caret;
    ctx.fillRect(W / 2 - bw / 2 + 36 + ctx.measureText(s).width, barY + 18, 3, 40);
    ctx.restore();
  }
  if (t >= sendT) {
    const fade = 1 - E.inOutSine(prog(t, 203.8, 205.6));
    const bx = W / 2 + bw / 2 - 10, by = lerp(barY + 60, barY - 120, sent);
    const nd = prog(t, sendT + 0.7, sendT + 1.0);
    if (fade > 0.02) {
      bubble(ctx, bx, by, str, { size: sz, alpha: fade, glow: 0.25 * fade, statusSize: 0.72, status: nd > 0 ? 'Not delivered' : null, statusA: nd, statusColor: 'rgba(214,120,108,0.95)' });
      if (nd > 0) {
        ctx.save(); ctx.globalAlpha = nd * fade; ctx.strokeStyle = 'rgba(214,120,108,0.95)'; ctx.lineWidth = 2;
        const ix = bx + 22, iy = by + sz * 0.6;
        ctx.beginPath(); ctx.arc(ix, iy, 11, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(214,120,108,0.95)'; ctx.font = M.font(16, 800, 'UI'); ctx.textAlign = 'center'; ctx.fillText('!', ix, iy + 6);
        ctx.restore();
      }
    }
    const ember = E.inOutSine(prog(t, 204.2, 205.4)) * (1 - E.inQuad(prog(t, 205.4, 206.6)));
    if (ember > 0) firefly(ctx, bx - 120, by - 30, 7, ember, t, 9);
  }
  const ec = E.inOutSine(prog(t, 210.4, 211.8)) * (1 - E.inOutSine(prog(t, 213.2, 214.3)));
  if (ec > 0) {
    ctx.save(); ctx.globalAlpha = ec; ctx.textAlign = 'center';
    ctx.font = M.font(PORT ? 72 : 64, 400, 'Display'); ctx.fillStyle = '#EDE3D2';
    ctx.fillText('Typing...', W / 2, H / 2 - 6);
    ctx.font = M.font(PORT ? 30 : 26, 600, 'UI'); ctx.fillStyle = '#8F877E';
    ctx.letterSpacing = '2px';
    ctx.fillText('written and animated by Claude', W / 2, H / 2 + 52);
    ctx.letterSpacing = '0px';
    ctx.restore();
  }
});

// ---------------------------------------------------------------- lyrics: every line, in the material of its scene
// [line, shot, style, x, y, opts]   x/y = frame fractions (o.p9 = [x, y] for 9:16). Lines 0-3, 8-9, 24-25 and 52 live
// in their shots as her texts (chat bubbles); 19 and 21 also keep their bubbles; 38's "good morning" is the bubble.
const LYR = [
  [4, 5, 'light', 0.21, 0.37, { breaks: [5], size: 50 }],
  [5, 6, 'light', 0.05, 0.80, { breaks: [7], size: 48 }],
  [6, 7, 'ink', 0.05, 0.14, { size: 54 }],
  [7, 8, 'ink', 0.05, 0.42, { size: 54 }],
  [10, 10, 'note', 0.06, 0.30, { rot: -0.04, from: [0.56, 0.12], size: 48 }],
  [11, 10, 'note', 0.11, 0.52, { rot: 0.05, from: [0.56, 0.12], size: 48 }],
  [12, 11, 'light', 0.04, 0.92, { size: 48 }],
  [13, 12, 'light', 0.05, 0.60, { breaks: [5], size: 52 }],
  [14, 13, 'cloud', 0.17, 0.13, { breaks: [3], size: 54, align: 'center' }],
  [15, 14, 'light', 0.5, 0.16, { size: 56, align: 'center', rise: 6 }],
  [16, 15, 'fog', 0.785, 0.12, { breaks: [3, 6, 8], size: 40, out: 71.0, exit: 0.3 }],
  [17, 15, 'fog', 0.785, 0.12, { breaks: [3, 6, 9, 12], size: 40 }],
  [18, 16, 'stars', 0.05, 0.12, { breaks: [7], size: 50, outNext: true }],
  [19, 16, 'stars', 0.05, 0.29, { breaks: [7], size: 50 }],
  [20, 17, 'rain', 0.5, 0.12, { breaks: [8], size: 52, align: 'center' }],
  [21, 18, 'fog', 0.785, 0.12, { breaks: [2, 5, 8], size: 40 }],
  [22, 19, 'inkc', 0.05, 0.14, { size: 54 }],
  [23, 20, 'inkc', 0.05, 0.42, { size: 54 }],
  [26, 22, 'notec', 0.60, 0.26, { rot: 0.04, from: [0.42, 0.40], size: 46 }],
  [27, 22, 'notec', 0.64, 0.46, { rot: -0.03, from: [0.42, 0.40], size: 46 }],
  [28, 23, 'fog', 0.05, 0.14, { size: 50 }],
  [29, 24, 'lightc', 0.05, 0.60, { breaks: [5], size: 52 }],
  [30, 25, 'snow', 0.5, 0.14, { size: 54, align: 'center', outNext: true }],
  [31, 25, 'snow', 0.5, 0.25, { size: 58, align: 'center' }],
  [32, 26, 'white', 0.5, 0.85, { size: 52, align: 'center', p9: [0.5, 0.83], outNext: true }],
  [33, 26, 'white', 0.5, 0.94, { size: 52, align: 'center', p9: [0.5, 0.91] }],
  [34, 27, 'glow', 0.5, 0.84, { size: 52, align: 'center', p9: [0.5, 0.82], scrim: true, outNext: true }],
  [35, 27, 'glow', 0.5, 0.93, { size: 52, align: 'center', p9: [0.5, 0.91], scrim: true, outNext: true }],
  [36, 27, 'glow', 0.5, 0.84, { size: 52, align: 'center', p9: [0.5, 0.82], scrim: true, outNext: true }],
  [37, 27, 'glow', 0.5, 0.93, { size: 52, align: 'center', p9: [0.5, 0.91], scrim: true, outNext: true }],
  [38, 27, 'glow', 0.5, 0.84, { size: 52, align: 'center', p9: [0.5, 0.82], scrim: true, w1: 6, outNext: true }],
  [39, 27, 'glow', 0.5, 0.93, { size: 52, align: 'center', p9: [0.5, 0.91], scrim: true }],
  [40, 30, 'sun', 0.05, 0.13, { breaks: [4], size: 54, p9: [0.07, 0.78] }],
  [41, 31, 'ink', 0.05, 0.34, { breaks: [4, 7], size: 50, p9: [0.07, 0.70] }],
  [42, 32, 'ink', 0.04, 0.24, { breaks: [5, 8], size: 50, p9: [0.07, 0.07] }],
  [43, 33, 'white', 0.05, 0.40, { breaks: [5, 8], size: 50, p9: [0.5, 0.885], align9: 'center' }],
  [44, 34, 'sun', 0.05, 0.13, { size: 54, breaks9: [3], p9: [0.07, 0.40], out: 173.1 }],
  [45, 34, 'sun', 0.05, 0.13, { size: 54, breaks9: [4], p9: [0.07, 0.40] }],
  [46, 35, 'note', 0.55, 0.16, { rot: -0.035, from: [0.32, 0.42], size: 48, p9: [0.30, 0.14] }],
  [47, 35, 'note', 0.58, 0.34, { rot: 0.04, from: [0.32, 0.42], size: 48, p9: [0.34, 0.26] }],
  [48, 36, 'white', 0.05, 0.22, { breaks: [5], size: 52, p9: [0.07, 0.10], outNext: true }],
  [49, 36, 'white', 0.05, 0.42, { breaks: [4], size: 52, p9: [0.07, 0.24] }],
  [50, 37, 'white', 0.5, 0.28, { size: 56, align: 'center', rise: 14, over: { fill: '#8A6A4F', halo: 'rgba(255,250,240,0.95)' } }],
  [51, 37, 'stars', 0.5, 0.20, { size: 62, align: 'center', out: 195.7 }],
];
const shotRange = (n) => { const i = SHOTS.findIndex((s) => s.n === n); return [TS(SHOTS[i].a), TS(SHOTS[i + 1] ? SHOTS[i + 1].a : 400)]; };
function drawLyrics(ctx, t) {
  for (let i = 0; i < LYR.length; i++) {
    const [li, sn, style, x, y, o] = LYR[i];
    const [a, b] = shotRange(sn);
    if (t < a || t >= b) continue;
    const p9 = PORT && o.p9;
    const next = LYR[i + 1];
    const end = LY.lines[li].words[LY.lines[li].words.length - 1].t1;
    const out = o.out ?? (o.outNext && next ? Math.max(end + 0.25, LY.lines[next[0]].words[0].t0 + 0.3) : undefined);
    lyric(ctx, t, li, { style, x: (p9 ? o.p9[0] : x) * W, y: (p9 ? o.p9[1] : y) * H, size: o.size && PORT ? o.size * 1.08 : o.size,
      breaks: PORT && o.breaks9 ? o.breaks9 : o.breaks, align: PORT && o.align9 ? o.align9 : o.align, w0: o.w0, w1: o.w1, out, rise: o.rise, rot: o.rot,
      exitDur: o.exit, scrim: o.scrim, over: o.over,
      from: o.from && [(PORT && o.p9 ? o.from[0] * 0.8 : o.from[0]) * W, o.from[1] * H] });
  }
}

// ---------------------------------------------------------------- the film
const HITS = SHOTS.map((s) => [s.a, `S${String(s.n).padStart(2, '0')}`, 'tick']);
function shotAt(u) {
  let i = 0;
  for (let k = 0; k < SHOTS.length; k++) if (u >= SHOTS[k].a) i = k;
  return SHOTS[i];
}

M.film({
  fonts: [M.font(40, 650, 'UI'), M.font(64, 400, 'Display'), M.font(52, 500, 'Display'), M.font(52, 450, 'Display')],
  images: IMAGES,
  hits: HITS,
  // motion blur only where things move fast: the push through the glass, the city flight
  samples: (t) => ((t > TS(15.6) && t < TS(25)) ? 3 : (t > 144.2 && t < 146.54) || (t > 125.6 && t < 127.7) ? 2 : 1),
  async init(ctx, imgs) {
    IMG = imgs;
    let inner = null;
    Object.defineProperty(window, 'seek', { configurable: true, set(fn) { inner = fn; },
      get() { return async (t) => { await B.prefetch(t + 0.5 / 60); inner(t); }; } });
    LY = await fetch('lyrics.json').then((r) => r.json());
    setLyrics(LY);
    PTS = await fetch('assets/points.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    K.initGrain();
    await B.init({ IMG, LY, PTS });
  },
  draw(ctx, u, t) {
    const s = shotAt(u);
    try { s.fn(ctx, u, t); drawLyrics(ctx, t); } catch (e) { console.error(`S${s.n} t=${t.toFixed(3)}: ${e.stack}`); throw e; }
  },
  post(ctx, u, t) {
    const in3d = u >= 180.5 && u < 204;
    K.grain(ctx, t, in3d ? 0.05 : 0.075);
    K.vignette(ctx, in3d ? 0.15 : 0.28);
  },
});
