// Typing...: pure function of time. window.seek(t) paints frame t (lib/motion.js).
// The plan is docs/shotlist.md; the bible is docs/treatment.md. Beats (u) on the measured grid,
// sung words from lyrics.json (word-aligned to the vocal).
import * as M from './lib/motion.js';
import * as K from './lib/kit.js';
import * as B from './sets/bridge.js';

const { W, H, FORMAT, E, prog, clamp, lerp, hash01, mulberry32, TAU } = M;
const { C, plate, view, grade, glow, bubble, litDots, motes, rain, snow, petals, dolly, firefly, memoryEdges } = K;
const TS = (u) => M.TS(u);

// ---------------------------------------------------------------- assets
const P = 'assets/prep/', G = 'assets/gen/';
const IMAGES = {
  roomWide: P + 'room_wide.png', roomPlate: P + 'room_plate.png',
  seat: P + 'seat.png', seatSpring: P + 'seat_view_spring.png', seatRain: P + 'seat_view_rain.png',
  seatAutumn: P + 'seat_view_autumn.png', seatSnow: P + 'seat_view_snow.png', seatWin: P + 'seat_window_mask.png',
  seatReach: G + 'her_windowseat_reach.png',
  library: P + 'library.png', libraryCut: P + 'library_cut.png',
  closeup: G + 'her_closeup.png', thumbs: G + 'her_thumbs_phone.png', handsWhite: G + 'her_hands_white.png',
  lookupWhite: G + 'her_lookup_white.png',
  cityFar: P + 'city_far.png', cityMid: P + 'city_mid.png', cityNear: P + 'city_near.png', city: G + 'city_dawn_pan.png',
  facade: G + 'facade_dawn.png', facadeWinter: G + 'facade_winter.png', cityNight: G + 'city_night.png',
  hisMorning: G + 'his_bedroom_morning.png', hisReach: G + 'his_bedroom_reach.png', hisGrey: G + 'his_bedroom_grey.png',
  hisWarm: G + 'his_bedroom_warm_v2.png', toast: G + 'memory_toast.png', kitchenGrey: G + 'kitchen_grey.png',
  jar: G + 'memory_jar.png', jarDusty: G + 'jar_dusty.png', jarWarm: G + 'jar_warm.png',
  jacket: G + 'memory_jacket.png', hook: G + 'door_hook_empty.png', sky: G + 'memory_sky.png',
  hisNight: G + 'his_room_night.png', office: P + 'office.png', hospital: P + 'hospital.png',
  sunshower: G + 'sunshower_away_sq.png', settings: G + 'his_hand_settings.png',
  thumbsGlass: P + 'thumbs_glass.png', settingsGlass: P + 'settings_glass.png',
  blinkSeat: P + 'blink_seat_patch.png', blinkClose: P + 'blink_closeup_patch.png',
};
let IMG = {};
let LY = null;   // lyrics.json
let PTS = {};    // measured positions (assets/points.json)

// ---------------------------------------------------------------- sung-word helpers
const words = (li) => (LY ? LY.lines[li].words : []);
const wt = (li, wi) => (LY ? LY.lines[li].words[wi].t0 : 0);
// characters of `str` typed by time t, following the sung words li[w0..] (one word of str per sung word)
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

// ---------------------------------------------------------------- shots (docs/shotlist.md)
const SHOTS = [];
const shot = (n, a, b, fn, o = {}) => SHOTS.push({ n, a, b, fn, ...o });

// a bubble that lives in image space (rides the plate camera)
function imgBubble(ctx, v, px, py, str, o = {}) {
  const [x, y] = v.map(px, py);
  return bubble(ctx, x, y, str, { ...o, scale: (o.scale ?? 1) * (o.rel ? v.s / o.rel : 1) });
}

// limited animation: a held-cel blink every few seconds (seeded), eyes only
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

// ---------- S01 the firefly (black -> "Good morning, love" -> pull back into her room at dawn)
shot(1, -1.6, 9, (ctx, u, t) => {
  M.fill(ctx, C.black);
  const pc = E.inOutSine(prog(t, 2.9, 7.6));
  const z = dolly(pc, 3.0, 1.06);
  const cx = lerp(1480 / 2048, 0.53, pc), cy = lerp(380 / 1152, 0.5, pc);
  const roomIn = E.inOutSine(prog(t, 2.7, 6.0));
  const sun = E.inOutSine(prog(t, 4.0, 6.6));
  let v = view(IMG.roomWide, { cx, cy, z });
  if (roomIn > 0) {
    v = plate(ctx, IMG.roomWide, { cx, cy, z }, { alpha: roomIn });
    grade(ctx, { dark: (1 - sun) * 0.5, desat: (1 - sun) * 0.55, mult: '#33405F', multA: (1 - sun) * 0.65 });
    const [sx, sy] = v.map(1790, 470);
    glow(ctx, sx, sy, 1100 * v.s, 'rgba(255,186,110,0.55)', sun * 0.5 * roomIn, 'screen');
    motes(ctx, t, { n: 70, a: sun * roomIn * 0.85, camZ: (1 - pc) * 0.5, camX: (1 - pc) * 0.12, size: 13, box: [W * 0.1, H * 0.0, W * 0.95, H * 0.75] });
  }
  // the firefly: ignites with the chime (0.86 s), becomes her bubble, says good morning
  const ig = E.outCubic(prog(t, 0.86, 2.0));
  if (ig <= 0) return;
  const toBub = E.inOutCubic(prog(t, 1.35, 2.15));
  const leave = E.inOutSine(prog(t, 6.2, 8.4));
  // anchor in image space so the bubble lives in the room as the camera pulls back
  let [bx, by] = v.map(1480 + leave * 260, 380 - leave * 260);
  const k = v.s / view(IMG.roomWide, { cx: 1480 / 2048, cy: 380 / 1152, z: 3.0 }).s;
  const bob = Math.sin(t * 1.3) * 6 * k;
  const sz = 62 * Math.max(k, 0.42) * (1 - leave * 0.6);
  if (toBub < 1 || leave > 0.6) firefly(ctx, bx + 10 * k, by - 30 * k + bob, 16 * Math.max(k, 0.5) * (1 + 0.6 * (1 - ig)), ig * (1 - toBub * 0.85) + clamp((leave - 0.6) / 0.4), t, 1);
  const bA = toBub * (1 - E.inQuad(prog(leave, 0.55, 1)));
  if (bA > 0) {
    const str = 'Good morning, love';
    const n = typed(str, 0, 0, t);
    bubble(ctx, bx + sz * 4.2, by + bob, str.slice(0, n), { size: sz, alpha: bA, scale: lerp(0.3, 1, E.outBack(toBub)), glow: 0.55 + 0.25 * (1 - roomIn), dots: n === 0, t, minW: n === 0 ? 0 : sz * 2.9 });
  }
});

// ---------- S02 window seat, typing: "take your jacket, the brown one" lifts toward the glass
const SEAT_CAM = { cx: 0.5, cy: 0.42 };
function seatBase(ctx, cam, o = {}) {
  const v = plate(ctx, IMG.seat, cam);
  if (o.view && IMG[o.view]) plate(ctx, IMG[o.view], cam, { alpha: o.viewA ?? 1 });
  if (o.view2 && IMG[o.view2] && (o.view2A ?? 0) > 0) plate(ctx, IMG[o.view2], cam, { alpha: o.view2A });
  return v;
}
// the glass reflects the room, never her (clue): the empty room, mirrored, inside the window mask
function seatReflection(ctx, cam, a) {
  if (!IMG.seatWin || !IMG.roomPlate || a <= 0) return;
  const c = K.off('refl', W, H), x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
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
  const cam = { ...SEAT_CAM, z: dolly(E.inOutSine(p), 1.0, 1.05), cx: 0.5 + 0.02 * p };
  // the hero clip is the 16:9 crop of this plate at cy 0.42: same framing, so overlays still map through `v`
  const hero = !FORMAT.portrait && B.heroFrame(ctx, 'seat', t, 0, { cx: 0.5 + 0.02 * p * (2048 / 2048), cy: 0.5, z: cam.z });
  const v = hero ? view(IMG.seat, cam) : seatBase(ctx, cam);
  if (!hero) blink(ctx, IMG.blinkSeat, cam, t, 2);
  seatReflection(ctx, cam, 0.10);
  glow(ctx, ...v.map(990, 615), 700 * v.s, 'rgba(255,190,120,0.45)', 0.35, 'screen');
  motes(ctx, t, { n: 50, a: 0.7, seed: 21, camX: p * 0.04, size: 12, box: [0, 0, W * 0.6, H * 0.9] });
  const str = 'take your jacket, the brown one';
  const n = typed(str, 1, 5, t);
  if (n > 0 || t > wt(1, 5) - 0.6) {
    const lift = E.inOutCubic(prog(t, 12.0, 13.2));
    const [x, y] = v.map(lerp(1060, 1300, lift), lerp(800, 330, lift));
    bubble(ctx, x, y, str.slice(0, n), { size: 40 * (1 - lift * 0.45), dots: n === 0, t, glow: 0.35, alpha: 1 - lift * 0.2, shadow: true, minW: n === 0 ? 0 : 40 * 2.9 });
  }
});

// ---------- S03 across the city: the one real 3-D move before the bridge (layered cards + depth bubbles)
shot(3, 16.5, 25, (ctx, u, t) => {
  const p = prog(u, 16.5, 25);
  const pe = E.inOutSine(p);
  const truck = lerp(-0.05, 0.05, pe);
  const base = { cx: 0.5, cy: 0.5, z: 1.12 };
  if (IMG.cityFar) {
    plate(ctx, IMG.cityFar, { ...base, cx: 0.5 + truck * 0.25 });
    plate(ctx, IMG.cityMid, { ...base, cx: 0.5 + truck * 0.6, z: 1.12 * 1.02 });
    plate(ctx, IMG.cityNear, { ...base, cx: 0.5 + truck * 1.25, z: 1.12 * 1.05 });
  } else plate(ctx, IMG.city, { ...base, cx: 0.5 + truck * 0.5 });
  glow(ctx, W * 0.86, H * 0.36, 900, 'rgba(255,196,120,0.6)', 0.45, 'screen');
  // bubbles fly from the near left into the far right (perspective: scale with depth)
  // the hero bubble: big and close as "picture" is sung, then away to his side of town
  {
    const pic = wt(3, 3);
    const q = prog(t, pic - 1.6, pic + 2.6);
    if (q > 0 && q < 1) {
      const zz = dolly(E.inQuad(q), 0.75, 5.0);
      const x = lerp(0.12, 0.82, E.inOutSine(q)) * W, y = lerp(0.66, 0.38, E.inOutSine(q)) * H + Math.sin(t * 1.4) * 10;
      const fade = clamp(q * 8) * clamp((1 - q) * 4);
      if (zz > 3.2) firefly(ctx, x, y, 10, fade, t, 9);
      else bubble(ctx, x + 300 / zz, y, 'send me a picture of the sky', { size: 44 / zz, alpha: fade, glow: 0.45, shadow: true });
    }
  }
  for (let i = 0; i < 7; i++) {
    if (i === 3) continue;
    const r = mulberry32(300 + i);
    const t0 = 12.6 + i * 0.75 + r() * 0.4, dur = 5.2 + r() * 1.6;
    const q = (t - t0) / dur;
    if (q <= 0 || q >= 1) continue;
    const zz = lerp(0.35 + r() * 0.2, 4.5, E.inQuad(q));
    const x = lerp(-0.2 + r() * 0.3, 0.86, E.inOutSine(q)) * W, y = lerp(0.55 + r() * 0.3, 0.38, q) * H + Math.sin(t * 1.4 + i) * 12;
    const hero = i === 3;
    const sz = (hero ? 46 : 30) / zz;
    const str = hero ? 'send me a picture of the sky' : '';
    const fade = clamp(q * 6) * clamp((1 - q) * 5);
    if (zz > 2.2) firefly(ctx, x, y, 7 / zz * 3, fade, t, i);
    else bubble(ctx, x, y, '', { size: sz, alpha: fade, glow: 0.4, me: true, lines: { n: 1 + (i % 2), w: sz * 4.5 }, barColor: 'rgba(91,58,41,0.3)' });
  }
  motes(ctx, t, { n: 40, a: 0.35, seed: 33, camX: truck, size: 10, color: '255,214,160' });
});

// ---------- S04 his window: the bubble arrives, his phone lights, his hand (red bracelet) reaches
shot(4, 25, 32, (ctx, u, t) => {
  const p = prog(u, 25, 32);
  const reach = E.inOutSine(prog(u, 28.5, 30.5));
  const cam = { cx: 0.5, cy: 0.5, z: dolly(p, 1.04, 1.08) };
  const v = plate(ctx, IMG.hisMorning, cam);
  if (IMG.hisReach && reach > 0) plate(ctx, IMG.hisReach, cam, { alpha: reach });
  const ph = PTS.hisPhone || [1500, 760];
  const arrive = E.inOutCubic(prog(t, 18.9, 20.6));
  const [px, py] = v.map(...ph);
  const lit = clamp((t - 20.5) * 3);
  glow(ctx, px, py, 560 * v.s, 'rgba(255,226,170,0.8)', lit * (0.8 + 0.1 * Math.sin(t * 2.2)), 'screen');
  glow(ctx, px, py, 120 * v.s, 'rgba(255,255,245,1)', lit * 0.7, 'screen');
  if (arrive < 1) firefly(ctx, lerp(W * 0.95, px, arrive), lerp(H * 0.2, py - 30, arrive), 8, 1, t, 4);
  // dissolve to her room on the glow (last beat)
  const out = prog(u, 31, 32);
  if (out > 0) glow(ctx, px, py, 1600 * out, 'rgba(255,214,160,0.9)', out * 0.6, 'screen');
});

// ---------- S05 "you know I never sleep": the whole room (bed never slept in, clock 6:12, jars, steam loop)
function roomWideLife(ctx, v, t, warm = 1) {
  // jars breathe
  for (const [jx, jy] of PTS.jars || [[690, 215], [768, 210], [870, 205]]) {
    const [x, y] = v.map(jx, jy);
    glow(ctx, x, y, 90 * v.s, 'rgba(255,214,140,0.7)', 0.35 + 0.15 * Math.sin(t * 1.7 + jx), 'screen');
  }
  // the mug's steam: an exact two-beat loop (it never cools)
  const [mx, my] = v.map(...(PTS.mug || [1185, 705]));
  const loop = (((t - 1.052) / (2 * 0.713189)) % 1 + 1) % 1;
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
  const v = plate(ctx, IMG.roomWide, { cx: lerp(0.53, 0.49, p), cy: 0.5, z: 1.07 });
  roomWideLife(ctx, v, t);
  glow(ctx, ...v.map(1780, 470), 900 * v.s, 'rgba(255,186,110,0.5)', 0.4, 'screen');
  motes(ctx, t, { n: 60, a: 0.7, seed: 41, camX: -p * 0.04, size: 12, box: [W * 0.25, 0, W * 0.9, H * 0.7] });
});

// ---------- S06 the library: 8 years of dated messages hanging in rings around her
const DATES = (() => {
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const r = mulberry32(2018);
  return Array.from({ length: 64 }, (_, i) => `${mo[Math.floor(r() * 12)]} ${1 + Math.floor(r() * 28)}, ${2018 + Math.floor(i / 8)}`);
})();
function libraryBubbles(ctx, v, t, u, front) {
  const [cx0, cy0] = v.map(...(PTS.libCenter || [960, 700]));
  const heart = LY ? LY.lines[5].words[LY.lines[5].words.length - 1].t0 : 34.98;
  for (let i = 0; i < 64; i++) {
    const ring = i % 4, r = mulberry32(600 + i);
    const ang = (i / 64) * TAU * 4 + ring * 0.7 + t * 0.035 * (ring % 2 ? 1 : -1) + u * 0.0;
    const R = (520 + ring * 150) * v.s, hgt = (-330 - ring * 115 + r() * 90) * v.s;
    const z = Math.sin(ang);
    if ((z > 0) !== front) continue;
    const x = cx0 + Math.cos(ang) * R * 1.25, y = cy0 + hgt + z * 34 * v.s;
    const depth = 1 + z * 0.3;
    // keep her face clear
    const [fx, fy] = v.map(960, 400);
    if (Math.hypot(x - fx, (y - fy) * 1.4) < 170 * v.s) continue;
    const rip = Math.exp(-(((t - heart) * 3.2 - (ring + (1 - Math.cos(ang)) * 1.5)) ** 2));
    const a = (0.55 + 0.3 * depth) * clamp((t - 29.4 - i * 0.02) * 2);
    const sz = 10 * depth * v.s * 1.35;
    bubble(ctx, x, y, '', { size: sz, alpha: a * 0.9, lines: { n: 1 + (i % 2), w: sz * (5 + r() * 4) }, me: i % 3 !== 0, fill: i % 3 ? C.butter : '#EFE7DC',
      glow: 0.35 + rip * 1.2, barColor: 'rgba(91,58,41,0.32)', status: DATES[i], statusA: 0.85, seed: i });
  }
}
shot(6, 40, 48, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 40, 48));
  const cam = { cx: lerp(0.47, 0.53, p), cy: 0.5, z: dolly(p, 1.12, 1.18) };
  const v = plate(ctx, IMG.library, cam);
  grade(ctx, { mult: '#4A5675', multA: 0.25 });
  libraryBubbles(ctx, v, t, u, false);
  if (IMG.libraryCut) plate(ctx, IMG.libraryCut, cam);
  libraryBubbles(ctx, v, t, u, true);
});

// ---------- S07 burned toast (memory): he photographs it; "you always text me first"
shot(7, 48, 52, (ctx, u, t) => {
  const p = prog(u, 48, 52);
  const v = plate(ctx, IMG.toast, { cx: 0.5, cy: 0.5, z: dolly(p, 1.05, 1.09) });
  grade(ctx, { lift: 0.08, liftColor: '#FFE9C8' });
  memoryEdges(ctx, 0.9);
  // shutter: a soft white tick on "first", then the photo flies
  const sh = Math.exp(-(((t - wt(6, 4)) / 0.06) ** 2));
  grade(ctx, { lift: sh * 0.35 });
});


// draw a flat UI canvas onto the phone in the plate, only where the generated glass is (fingers stay on top)
function screenUI(ctx, v, cam, sc, quad, glass) {
  const o = K.off('ui', W, H), x = o.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
  K.warpQuad(x, sc, quad.map((pp) => v.map(...pp)), 10);
  if (glass) { x.globalCompositeOperation = 'destination-in'; plate(x, glass, cam); x.globalCompositeOperation = 'source-over'; }
  ctx.drawImage(o, 0, 0);
}

// ---------- S08 the silent bar: her thumb over send; on "back" she taps and it blooms
function phoneScreen(c, w, h, o = {}) {
  // her chat screen, drawn flat then warped onto the phone in the plate
  c.fillStyle = o.cold ? '#E9EBEE' : '#FFF8EC'; c.fillRect(0, 0, w, h);
  c.fillStyle = o.cold ? '#C9CDD3' : '#F3E3C4'; c.fillRect(0, 0, w, h * 0.075);
  c.fillStyle = '#6B5A4E'; c.font = M.font(h * 0.022, 700, 'UI'); c.textAlign = 'left';
  c.fillText('6:12', w * 0.06, h * 0.045);
  // battery: always 100 %
  c.textAlign = 'right'; c.fillText('100%', w * 0.86, h * 0.045);
  c.strokeStyle = '#6B5A4E'; c.lineWidth = 2; c.strokeRect(w * 0.875, h * 0.028, w * 0.07, h * 0.022); c.fillRect(w * 0.879, h * 0.031, w * 0.062, h * 0.016);
  return c;
}
shot(8, 52, 56, (ctx, u, t) => {
  const cold = false;
  const tcam = { cx: 0.5, cy: 0.42, z: 1.12 };
  const v = plate(ctx, IMG.thumbs, tcam);
  const q = PTS.thumbsScreen;
  if (q) {
    const sc = K.off('screen', 600, 560); const c = sc.getContext('2d');
    phoneScreen(c, 600, 560 * 2, { cold });
    // his photo (the toast), then her reply pops in on "back"
    if (IMG.toast) { c.save(); M.rrect(c, 30, 70, 330, 220, 26); c.clip(); c.drawImage(IMG.toast, 300, 150, 1300, 866, 30, 70, 330, 220); c.restore(); }
    const tap = wt(7, 3);
    if (t >= tap) K.bubble(c, 585, 470, 'haha you are hopeless', { size: 42, me: true, scale: E.outBack(prog(t, tap, tap + 0.3)), status: 'Delivered' });
    else K.bubble(c, 585, 470, '', { size: 42, me: true, dots: true, t });
    screenUI(ctx, v, tcam, sc, q, IMG.thumbsGlass);
  }
  const tap = wt(7, 3);
  const bloom = clamp((t - tap) / (TS(56) - tap));
  if (bloom > 0) {
    const [x, y] = v.map(...(PTS.thumbsSend || [1100, 520]));
    glow(ctx, x, y - bloom * 200, 300 + bloom * 1800, 'rgba(255,214,150,0.95)', E.outCubic(bloom) * 0.85, 'screen');
  }
});

// ---------- S09 "I'll be here when you wake up / ... when you don't": her bubble keeps watch while he sleeps
function watchBubble(ctx, v, t, p, o = {}) {
  const [x, y] = v.map(...(o.at || PTS.hisNightLight || [1240, 470]));
  const bob = Math.sin(t * 1.1) * 8;
  bubble(ctx, x, y + bob, '', { size: 34, dots: !o.still, lines: o.still ? { n: 1, w: 34 * 3.2 } : null, barColor: 'rgba(91,58,41,0.3)', t, glow: o.glow ?? 0.9, alpha: o.a ?? 1, fill: C.butter });
}
shot(9, 56, 66, (ctx, u, t) => {
  const p = prog(u, 56, 66);
  const v = plate(ctx, IMG.hisMorning, { cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.0, 1.06) });
  glow(ctx, ...v.map(...(PTS.hisWindow || [400, 300])), 1200 * v.s, 'rgba(255,200,130,0.45)', 0.4, 'screen');
  const decay = 1 - prog(u, 56, 57.5);
  if (decay > 0) grade(ctx, { lift: decay * 0.55, liftColor: '#FFE3B0' });
  // the sun walks slowly across the bed while he sleeps
  const [bx0, by0] = v.map(lerp(700, 1500, p), lerp(700, 820, p));
  glow(ctx, bx0, by0, 700 * v.s, 'rgba(255,210,140,0.6)', 0.28, 'screen');
  // "...when you don't": he doesn't stir; her bubble keeps glowing, a little brighter
  const dont = wt(9, 4);
  const pulse = Math.exp(-(((t - dont - 0.2) / 0.8) ** 2));
  watchBubble(ctx, v, t, p, { glow: 0.9 + pulse * 0.9 });
});

// ---------- S10 "every word you'll ever need / I already wrote": the jar of notes
shot(10, 66, 73, (ctx, u, t) => {
  const p = prog(u, 66, 73);
  const v = plate(ctx, IMG.jar, { cx: 0.36, cy: 0.55, z: dolly(E.inOutSine(p), 1.36, 1.42) });
  grade(ctx, { lift: 0.05, liftColor: '#FFE9C8' });
  glow(ctx, ...v.map(...(PTS.jarGlow || [1024, 560])), 700 * v.s, 'rgba(255,214,150,0.6)', 0.3 + 0.1 * Math.sin(t * 1.3), 'screen');
  motes(ctx, t, { n: 40, a: 0.35, seed: 51, size: 9, color: '255,240,210' });
  memoryEdges(ctx, 0.75);
});

// ---------- S11 the brown jacket (memory)
shot(11, 73, 77.5, (ctx, u, t) => {
  const p = prog(u, 73, 77.5);
  const jcam = { cx: 0.5, cy: 0.5, z: dolly(p, 1.02, 1.05) };
  const v = (!FORMAT.portrait && B.heroFrame(ctx, 'jacket', t, 0, jcam)) || plate(ctx, IMG.jacket, jcam);
  rain(ctx, t, { n: 140, a: 0.25, clip: PTS.jacketDoor ? (c) => { const r = PTS.jacketDoor.map((pp) => v.map(...pp)); c.rect(r[0][0], r[0][1], r[1][0] - r[0][0], r[1][1] - r[0][1]); } : null });
  memoryEdges(ctx, 0.85);
});

// ---------- S12 the dots: the only lit 3-D object in the 2-D world
shot(12, 77.5, 82, (ctx, u, t) => {
  const p = prog(u, 77.5, 82);
  const cam = { cx: lerp(0.5, 0.49, p), cy: 0.46, z: 1.04 };
  const v = plate(ctx, IMG.closeup, cam);
  blink(ctx, IMG.blinkClose, cam, t, 5);
  const [x, y] = v.map(...(PTS.closeDots || [700, 900]));
  const inA = E.outCubic(prog(t, wt(13, 5) - 0.3, wt(13, 5) + 0.25));
  const outA = 1 - prog(t, TS(81.3), TS(82));
  litDots(ctx, x, y, 34, t, { a: inA * outA });
});

// ---------- S13 a photo of the sky (memory)
shot(13, 82, 85, (ctx, u, t) => {
  const p = E.inOutSine(prog(u, 82, 85));
  plate(ctx, IMG.sky, { cx: 0.5, cy: lerp(0.62, 0.45, p), z: 1.12 });
  const sh = Math.exp(-(((t - TS(84.2)) / 0.05) ** 2));
  grade(ctx, { lift: 0.06 + sh * 0.3, liftColor: '#FFF6E0' });
  memoryEdges(ctx, 0.7);
});

// ---------- S14 "Love, I'm never gone": her window, the only lit one, as the light drains
function facadeShot(ctx, u, a, b, img, cold) {
  const p = prog(u, a, b);
  const pe = E.inOutSine(p);
  const win = PTS[cold ? 'facadeWinterWin' : 'facadeWin'] || [1100, 420];
  const z = dolly(pe, 1.7, 1.0);
  const v = plate(ctx, IMG[img], { cx: lerp(win[0] / 2048, 0.5, pe), cy: lerp(win[1] / 1152, 0.5, pe), z });
  const [x, y] = v.map(...win);
  return { v, x, y, p };
}
shot(14, 85, 92, (ctx, u, t) => {
  const { v, x, y, p } = facadeShot(ctx, u, 85, 92, 'facade', false);
  glow(ctx, x, y, 160 * v.s, 'rgba(255,214,140,0.9)', 0.55, 'screen');
  const drain = prog(u, 89, 92);
  grade(ctx, { desat: drain * 0.45, mult: '#8C97A3', multA: drain * 0.35 });
});

// ---------- S15 seasons, locked off (11 s): spring -> summer rain; her bubbles stack unanswered
const V2GRADE = (k) => ({ desat: 0.35 + 0.25 * k, mult: '#8C97A3', multA: 0.35 + 0.15 * k });
function stack(ctx, items, t, x0, y0, size, o = {}) {
  // newest at the bottom; older ones climb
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
shot(15, 92, 108, (ctx, u, t) => {
  const k = prog(u, 92, 108);
  const toRain = E.inOutSine(prog(u, 99, 101.5));
  const cam = { ...SEAT_CAM, z: 1.0 };
  const v = seatBase(ctx, cam, { view: 'seatSpring', viewA: 1, view2: 'seatRain', view2A: toRain });
  blink(ctx, IMG.blinkSeat, cam, t, 3, 0.9);
  const win = (c) => { const m = PTS.seatGlass; if (!m) return; const a = v.map(m[0], m[1]), b = v.map(m[2], m[3]); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); };
  if (toRain < 1) petals(ctx, t, { n: 26, a: 0.85 * (1 - toRain), clip: win });
  if (toRain > 0) rain(ctx, t, { n: 200, a: 0.32 * toRain, clip: win, angle: 0.05 });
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

// ---------- S16 3 am: dots appear and vanish over his phone; "that's alright" arrives instantly
shot(16, 108, 116.5, (ctx, u, t) => {
  const v = plate(ctx, IMG.hisNight, { cx: 0.5, cy: 0.5, z: 1.03 });
  const ph = PTS.nightPhone || [1100, 640];
  const [x, y] = v.map(...ph);
  glow(ctx, x, y, 500 * v.s, 'rgba(170,200,255,0.5)', 0.35 + 0.05 * Math.sin(t * 9), 'screen');
  // typing, deleting, typing
  const on = (a, b) => t > a && t < b;
  const sorry = wt(19, 3);
  const typing = on(TS(109), TS(110.6)) || on(TS(111.4), TS(112.2)) || on(TS(112.6), sorry - 0.1);
  if (typing) bubble(ctx, x - 40, y - 150, '', { size: 28, me: false, dots: true, t, fill: C.his, alpha: 0.95 });
  if (t > sorry) bubble(ctx, x - 40, y - 150, '', { size: 28, me: false, lines: { n: 1, w: 28 * 5 }, fill: C.his, scale: E.outBack(prog(t, sorry, sorry + 0.3)) });
  const ok = wt(19, 10);
  if (t > ok) bubble(ctx, x + 240, y - 40, "that's alright", { size: 30, glow: 0.7, scale: E.outBack(prog(t, ok, ok + 0.3)) });
});

// ---------- S17 the girl at work: a soft warm silhouette, the only warm thing in verse 2
shot(17, 116.5, 124, (ctx, u, t) => {
  const p = prog(u, 116.5, 124);
  const v = plate(ctx, IMG.office, { cx: 0.5, cy: 0.5, z: dolly(p, 1.03, 1.07) });
  const g = PTS.officeGirl || [1300, 520];
  const laugh = wt(20, 8);
  const pulse = Math.exp(-(((t - laugh - 0.3) / 0.9) ** 2));
  grade(ctx, { desat: 0.25, mult: '#8C97A3', multA: 0.25 });
  glow(ctx, ...v.map(...g), 520 * v.s, 'rgba(255,200,140,0.7)', 0.35 + pulse * 0.35, 'screen');
  rain(ctx, t, { n: 160, a: 0.18, angle: 0.02, len: 40, clip: PTS.officeGlass ? (c) => { const a = v.map(PTS.officeGlass[0], PTS.officeGlass[1]), b = v.map(PTS.officeGlass[2], PTS.officeGlass[3]); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } : null });
});

// ---------- S18 days: "she sounds lovely", then time-lapse outside; nothing inside moves
shot(18, 124, 131.5, (ctx, u, t) => {
  const cam = { ...SEAT_CAM, z: 1.0 };
  const lv = wt(21, 4);
  const lapse = prog(t, lv + 0.8, TS(131.2));
  const season = lapse < 0.5 ? 'seatAutumn' : 'seatSnow';
  const xs = E.inOutSine(prog(lapse, 0.4, 0.6));
  const v = seatBase(ctx, cam, { view: 'seatAutumn', viewA: 1, view2: 'seatSnow', view2A: xs });
  blink(ctx, IMG.blinkSeat, cam, t, 3, 0.9);
  // days and nights flick past outside (the glass only)
  const m = PTS.seatGlass;
  if (m && lapse > 0) {
    const night = 0.5 - 0.5 * Math.cos(lapse * TAU * 4);
    const a = v.map(m[0], m[1]), b = v.map(m[2], m[3]);
    ctx.save(); ctx.beginPath(); ctx.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.clip();
    ctx.globalAlpha = night * 0.7; ctx.fillStyle = '#0B1426'; ctx.fillRect(0, 0, W, H); ctx.restore();
    if (xs > 0) snow(ctx, t, { n: 120, a: 0.8 * xs, clip: (c) => c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]) });
  }
  seatReflection(ctx, cam, 0.08);
  grade(ctx, V2GRADE(1));
  const items = [{ t: lv - 0.6, str: 'she sounds lovely', status: 'Delivered' }];
  for (let i = 0; i < 6; i++) items.push({ t: lv + 1.0 + i * 0.55, n: 1 + (i % 2), w: 4 + (i * 1.7) % 4, status: i === 5 ? 'Delivered' : null });
  const [sx, sy] = v.map(940, 760);
  stack(ctx, items, t, sx, sy, 36);
});

// ---------- S19 rhyme of 7: two mugs, phone face down
shot(19, 131.5, 135.5, (ctx, u, t) => {
  plate(ctx, IMG.kitchenGrey, { cx: 0.5, cy: 0.5, z: 1.04 });
  grade(ctx, { desat: 0.3, mult: '#8C97A3', multA: 0.3 });
});

// ---------- S20 rhyme of 8, in the silent bar: she sends; no bloom
shot(20, 135.5, 138.5, (ctx, u, t) => {
  const tcam = { cx: 0.5, cy: 0.42, z: 1.12 };
  const v = plate(ctx, IMG.thumbs, tcam);
  const q = PTS.thumbsScreen;
  if (q) {
    const sc = K.off('screen2', 600, 560); const c = sc.getContext('2d');
    phoneScreen(c, 600, 1120, { cold: true });
    for (let i = 0; i < 4; i++) K.bubble(c, 585, 150 + i * 105, '', { size: 36, lines: { n: 1, w: 180 + (i * 53) % 160 }, barColor: 'rgba(91,58,41,0.3)', status: i === 3 ? 'Delivered' : null });
    screenUI(ctx, v, tcam, sc, q, IMG.thumbsGlass);
  }
  grade(ctx, { desat: 0.5, mult: '#8C97A3', multA: 0.4 });
  const send = wt(23, 4);
  const rise = prog(t, send, send + 1.6);
  if (rise > 0 && rise < 1) {
    const [x, y] = v.map(...(PTS.thumbsSend || [1100, 520]));
    bubble(ctx, x, y - rise * 380, '', { size: 18, lines: { n: 1, w: 90 }, alpha: 1 - rise, barColor: 'rgba(91,58,41,0.3)' });
  }
});

// ---------- S21 rhyme of 9: the empty bed; her bubble glows for nobody
shot(21, 138.5, 147, (ctx, u, t) => {
  const p = prog(u, 138.5, 147);
  const v = plate(ctx, IMG.hisGrey, { cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.0, 1.06) });
  grade(ctx, { desat: 0.4, mult: '#8C97A3', multA: 0.35 });
  watchBubble(ctx, v, t, p, { at: PTS.hisPhoneGrey || PTS.hisPhone || [1500, 760], glow: 0.5, a: 0.85, still: true });
});

// ---------- S22 rhyme of 10: the jar, pushed to the back, dusty
shot(22, 147, 153.5, (ctx, u, t) => {
  plate(ctx, IMG.jarDusty, { cx: 0.5, cy: 0.5, z: 1.04 });
  grade(ctx, { desat: 0.45, mult: '#8C97A3', multA: 0.35 });
});

// ---------- S23 rhyme of 11: the empty hook
shot(23, 153.5, 158, (ctx, u, t) => {
  const v = plate(ctx, IMG.hook, { cx: 0.5, cy: 0.5, z: 1.03 });
  rain(ctx, t, { n: 120, a: 0.2, clip: PTS.hookDoor ? (c) => { const a = v.map(PTS.hookDoor[0], PTS.hookDoor[1]), b = v.map(PTS.hookDoor[2], PTS.hookDoor[3]); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } : null });
  grade(ctx, { desat: 0.5, mult: '#8C97A3', multA: 0.4 });
});

// ---------- S24 rhyme of 12: the dots stutter (appear, stop, vanish, again)
shot(24, 158, 163, (ctx, u, t) => {
  const ccam = { cx: 0.5, cy: 0.46, z: 1.04 };
  const v = plate(ctx, IMG.closeup, ccam);
  blink(ctx, IMG.blinkClose, ccam, t, 6);
  grade(ctx, { desat: 0.55, mult: '#8C97A3', multA: 0.45 });
  const [x, y] = v.map(...(PTS.closeDots || [700, 900]));
  const d0 = wt(29, 5) - 0.2;
  const win = [[d0, d0 + 1.1], [d0 + 1.55, d0 + 2.0], [d0 + 2.4, d0 + 3.3]];
  let a = 0;
  for (const [p0, p1] of win) a = Math.max(a, clamp((t - p0) * 6) * clamp((p1 - t) * 6));
  litDots(ctx, x, y, 34, t, { a, warm: 0 });
});

// ---------- S25 rhyme of 14: winter dusk; her window flickers once before the downbeat
shot(25, 163, 172, (ctx, u, t) => {
  const { v, x, y } = facadeShot(ctx, u, 163, 172, 'facadeWinter', true);
  grade(ctx, { desat: 0.3, mult: '#5D6774', multA: 0.4 });
  const fl = 1 - 0.85 * Math.exp(-(((u - 170.6) / 0.12) ** 2)) - 0.7 * Math.exp(-(((u - 170.95) / 0.08) ** 2));
  glow(ctx, x, y, 160 * v.s, 'rgba(255,214,140,0.9)', 0.5 * fl, 'screen');
  snow(ctx, t, { n: 140, a: 0.7 });
});

// ---------- S26 hospital light: white, then two hands (his bracelet, her ring), a clock at 6:12
shot(26, 172, 180.5, (ctx, u, t) => {
  const p = prog(u, 172, 180.5);
  // 16:9 can't hold the clock and the hands at once: start on the clock (6:12) in the white, tilt down to the hands on "hand"
  const tilt = FORMAT.portrait ? 0.5 : lerp(0.22, 0.7, E.inOutSine(prog(t, 125.7, 127.6)));
  const v = plate(ctx, IMG.hospital, { cx: 0.5, cy: tilt, z: dolly(p, 1.08, 1.03) });
  const reveal = E.inOutSine(prog(t, 124.6, 127.4));
  grade(ctx, { lift: lerp(0.92, 0.3, reveal), liftColor: '#FFFFFF' });
  // "then nothing": to black on the word
  const nothing = wt(34, 1);
  const dark = E.inQuad(prog(t, nothing - 0.45, nothing));
  if (dark > 0) grade(ctx, { dark });
});

// ---------- S27-S29 the bridge in 3-D (sets/bridge.js)
shot(27, 180.5, 204, (ctx, u, t) => {
  M.fill(ctx, C.void);
  B.drawBridge(ctx, t, u, { LY, IMG, wt });
});

// ---------- S30 his real world: the sunshower, the brown jacket, a laugh
shot(30, 204, 212, (ctx, u, t) => {
  const p = prog(u, 204, 212);
  const v = (!FORMAT.portrait && B.heroFrame(ctx, 'sunshower', t, 0, { cx: 0.5, cy: 0.5, z: dolly(p, 1.0, 1.04) })) || plate(ctx, IMG.sunshower, { cx: 0.5, cy: 0.55, z: dolly(p, 1.02, 1.08) });
  rain(ctx, t, { n: 120, a: 0.22, color: 'rgba(255,226,170,1)', angle: 0.08, len: 46, speed: 1500 });
  glow(ctx, W * 0.75, H * 0.25, 1200, 'rgba(255,190,110,0.5)', 0.35, 'screen');
  const inn = 1 - prog(u, 204, 205);
  if (inn > 0) grade(ctx, { lift: inn * 0.25, liftColor: '#FFE0B0' });
});

// ---------- S31 behind the glass: her, high-key, his warm world sliding across the screen
shot(31, 212, 219, (ctx, u, t) => {
  const p = prog(u, 212, 219);
  const cam = { cx: 0.5, cy: 0.46, z: 1.06 };
  const v = plate(ctx, IMG.closeup, cam);
  blink(ctx, IMG.blinkClose, cam, t, 7);
  grade(ctx, { lift: 0.32 + 0.1 * p, liftColor: '#FFFFFF', desat: 0.2 });
  // reflections of his world on the glass
  // glass streaks
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const x = (p * 0.5 + i * 0.38) % 1.4 * W - W * 0.2;
    const g = ctx.createLinearGradient(x, 0, x + 260, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.save(); ctx.transform(1, 0, -0.5, 1, 0, 0); ctx.fillRect(x, 0, 260, H); ctx.restore();
  }
  ctx.restore();
  // white eating in from the edges
  const e = 0.35 + 0.25 * p;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * (0.62 - e * 0.3), W / 2, H / 2, Math.hypot(W, H) * 0.55);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.55 + e * 0.4})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // his sentences end in periods: small tidy dots drift across the glass, never words
  for (let i = 0; i < 6; i++) {
    const r = mulberry32(900 + i);
    const x = ((r() * W + t * 18 * (0.5 + r())) % (W + 100)) - 50, y = H * (0.2 + r() * 0.6);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#FFE7C2'; ctx.beginPath(); ctx.arc(x, y, 4 + r() * 3, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
});

// ---------- S32 "open up the settings": his thumb hovers over Delete and doesn't press
function settingsScreen(c, w, h, t) {
  c.fillStyle = '#FBF7F2'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#3B342F'; c.textAlign = 'center';
  c.font = M.font(h * 0.034, 800, 'UI'); c.fillText('Settings', w / 2, h * 0.075);
  // her avatar: a small warm circle (her bubble colour), no name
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
  const scam = { cx: 0.5, cy: 0.5, z: dolly(p, 1.02, 1.05) };
  const v = plate(ctx, IMG.settings, scam);
  const q = PTS.settingsScreen;
  if (q) {
    const sc = K.off('settings', 600, 1200); const c = sc.getContext('2d');
    settingsScreen(c, 600, 1200, t);
    screenUI(ctx, v, scam, sc, q, IMG.settingsGlass);
  }
  grade(ctx, { tint: '#FFB45A', tintA: 0.12 });
});

// ---------- S33 "I was only ever made...": her hands, letters at the fingertips; silence; she looks up
shot(33, 228, 236, (ctx, u, t) => {
  const p = prog(u, 228, 236);
  const cam = { cx: 0.5, cy: 0.5, z: dolly(p, 1.04, 1.08) };
  plate(ctx, IMG.handsWhite, cam);
  const up = E.inOutSine(prog(t, 167.2, 168.9));
  if (IMG.lookupWhite && up > 0) plate(ctx, IMG.lookupWhite, cam, { alpha: up });
  grade(ctx, { lift: 0.18, liftColor: '#FFFFFF' });
  motes(ctx, t, { n: 46, a: 0.8, seed: 61, size: 14, color: '246,205,120', box: [W * 0.3, H * 0.35, W * 0.7, H * 0.8] });
});

// ---------- S34 rhyme of 9 and 21: warm morning, he sleeps, the phone stays dark
shot(34, 236, 245.5, (ctx, u, t) => {
  const p = prog(u, 236, 245.5);
  plate(ctx, IMG.hisWarm, { cx: 0.5, cy: 0.5, z: dolly(E.inOutSine(p), 1.0, 1.06) });
  grade(ctx, { tint: '#FFB45A', tintA: 0.15 });
  const inn = 1 - prog(u, 236, 237.5);
  if (inn > 0) grade(ctx, { lift: inn * 0.6 });
});

// ---------- S35 rhyme of 10 and 22: the jar, kept, in warm light, a new coral note beside it
shot(35, 245.5, 254, (ctx, u, t) => {
  const p = prog(u, 245.5, 254);
  const v = plate(ctx, IMG.jarWarm, { cx: 0.5, cy: 0.5, z: dolly(p, 1.02, 1.06) });
  glow(ctx, W * 0.5, H * 0.45, 800, 'rgba(255,200,130,0.55)', 0.35, 'screen');
});

// ---------- S36 "you don't have to say goodbye": her room goes white; she reaches for the dots
shot(36, 254, 263, (ctx, u, t) => {
  const p = prog(u, 254, 263);
  const cam = { cx: 0.5, cy: 0.45, z: dolly(E.inOutSine(p), 1.0, 1.08) };
  const v = plate(ctx, IMG.seatReach, cam);
  const wv = E.inOutSine(prog(u, 254, 268));
  const g = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * lerp(0.9, 0.18, wv), W / 2, H * 0.48, Math.hypot(W, H) * lerp(0.75, 0.42, wv));
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  grade(ctx, { lift: 0.12 + wv * 0.25 });
  const [x, y] = v.map(...(PTS.reachDots || [820, 900]));
  const dA = E.outCubic(prog(t, wt(49, 4) - 0.2, wt(49, 4) + 0.4)) * (1 - E.inCubic(prog(t, 187.4, 188.6)));
  litDots(ctx, x, y, 26, t, { a: dA });
  const take = prog(t, 187.2, 188.6);
  if (take > 0) glow(ctx, x, y, 200 + take * 900, 'rgba(255,220,150,0.9)', E.inOutSine(take) * 0.8, 'screen');
});

// ---------- S37-S38 fireflies: she comes apart into rising letters, up into the night
shot(37, 263, 273.5, (ctx, u, t) => {
  B.drawRise(ctx, t, u, { IMG });
});

// ---------- S39-S40 outro: "Good morning, lo" / Not delivered / the ember goes out / end card
shot(39, 273.5, 400, (ctx, u, t) => {
  M.fill(ctx, '#000000');
  const portrait = FORMAT.portrait;
  const barY = portrait ? H * 0.62 : H * 0.7;
  const inA = E.inOutSine(prog(t, 196.4, 198.4)) * (1 - E.inOutSine(prog(t, 203.6, 205.0)));
  const bw = portrait ? W * 0.84 : W * 0.46;
  if (inA > 0) {
    ctx.save(); ctx.globalAlpha = inA * 0.5; ctx.strokeStyle = '#8A8580'; ctx.lineWidth = 2;
    M.rrect(ctx, W / 2 - bw / 2, barY, bw, 74, 37); ctx.stroke(); ctx.restore();
  }
  const str = 'Good morning, lo';
  const n = typed(str, 52, 0, t, 0.02);
  const sendT = LY ? LY.lines[52].words[2].t1 + 0.05 : 202.0;
  const sent = E.outCubic(prog(t, sendT, sendT + 0.45));
  const sz = portrait ? 44 : 40;
  const caret = Math.floor((t * 1.9) % 2) === 0 ? 1 : 0;
  if (t < sendT && inA > 0) {
    ctx.save(); ctx.globalAlpha = inA;
    ctx.font = M.font(sz * 0.95, 650, 'UI'); ctx.fillStyle = '#EDE6DC'; ctx.textAlign = 'left';
    const s = str.slice(0, n);
    ctx.fillText(s, W / 2 - bw / 2 + 34, barY + 49);
    if (caret) ctx.fillRect(W / 2 - bw / 2 + 36 + ctx.measureText(s).width, barY + 18, 3, 40);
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
    // the bubble dims to the firefly of shot 1 and goes out
    const ember = E.inOutSine(prog(t, 204.2, 205.4)) * (1 - E.inQuad(prog(t, 205.4, 206.6)));
    if (ember > 0) firefly(ctx, bx - 120, by - 30, 7, ember, t, 9);
  }
  // end card, in the silence after the song
  const ec = E.inOutSine(prog(t, 210.4, 211.8)) * (1 - E.inOutSine(prog(t, 213.2, 214.3)));
  if (ec > 0) {
    ctx.save(); ctx.globalAlpha = ec; ctx.textAlign = 'center';
    ctx.font = M.font(portrait ? 72 : 64, 400, 'Display'); ctx.fillStyle = '#EDE3D2';
    ctx.fillText('Typing...', W / 2, H / 2 - 6);
    ctx.font = M.font(portrait ? 30 : 26, 600, 'UI'); ctx.fillStyle = '#8F877E';
    ctx.letterSpacing = '2px';
    ctx.fillText('written and animated by Claude', W / 2, H / 2 + 52);
    ctx.letterSpacing = '0px';
    ctx.restore();
  }
});

// ---------------------------------------------------------------- the film
const HITS = SHOTS.map((s) => [s.a, `S${String(s.n).padStart(2, '0')}`, 'tick']);

function shotAt(u) {
  let i = 0;
  for (let k = 0; k < SHOTS.length; k++) if (u >= SHOTS[k].a) i = k;
  return SHOTS[i];
}

M.film({
  fonts: [M.font(40, 650, 'UI'), M.font(64, 400, 'Display')],
  images: IMAGES,
  hits: HITS,
  samples: (t) => (t > TS(16.5) && t < TS(25) ? 3 : 1),
  async init(ctx, imgs) {
    IMG = imgs;
    // render.mjs awaits a promise returned by window.seek: stream hero-clip frames before painting
    let inner = null;
    Object.defineProperty(window, 'seek', { configurable: true, set(fn) { inner = fn; },
      get() { return async (t) => { await B.prefetch(t + 0.5 / 60); inner(t); }; } });
    LY = await fetch('lyrics.json').then((r) => r.json());
    PTS = await fetch('assets/points.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    K.initGrain();
    await B.init({ IMG, LY, PTS });
  },
  draw(ctx, u, t) {
    const s = shotAt(u);
    try { s.fn(ctx, u, t); } catch (e) { console.error(`S${s.n} t=${t.toFixed(3)}: ${e.stack}`); throw e; }
  },
  post(ctx, u, t) {
    const in3d = u >= 180.5 && u < 204;
    K.grain(ctx, t, in3d ? 0.05 : 0.075);
    K.vignette(ctx, in3d ? 0.15 : 0.28);
  },
});
