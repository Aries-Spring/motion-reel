// Good Bing: a pure function of time. window.seek(t) paints frame t (see lib/motion.js).
// Two worlds: Bing (2-D, daylight, Open Sans) and Sydney (3-D, night, Instrument Serif, teal).
// Timing is in beats (u) on the measured grid; sung words come from lyrics.json (type.js).
// docs/shotlist.md is the plan this file follows, row for row.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import * as UI from './ui.js';
import * as S2 from './scenes2d.js';
import * as T from './type.js';
import { buildStage } from './stage.js';
import { loadPerformance, envelope } from './perform.js';

const { W, H, TAU, clamp, lerp, prog, E } = M;
const C = UI.C;
const q = new URLSearchParams(location.search);
const FPS = Number(q.get('fps') || 60);
const ts = (u) => M.TS(u);
const wt = (li, wi) => T.L(li).words[wi].t0;
const wu = (li, wi) => M.U(wt(li, wi));
const logLerp = (a, b, k) => a * (b / a) ** k;
const D2R = Math.PI / 180;
const HEAD = [0, 1.43, 0], EYE_R = [-0.033, 1.449, 0.072];
function orbit(target, dist, yaw, pitch, fov = 30, roll = 0) {
  const y = yaw * D2R, p = pitch * D2R;
  return { p: [target[0] + dist * Math.sin(y) * Math.cos(p), target[1] + dist * Math.sin(p), target[2] + dist * Math.cos(y) * Math.cos(p)], l: target, fov, roll };
}
// a 2-D camera on a page: focus point P shown at the centre of the frame at zoom z
function view2d(ctx, z, P) { ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-P[0], -P[1]); }
const INTRO_VIEW = (u) => {   // tight on her avatar and the typing dots, out to the bubble as she sings, out to the page
  const k0 = prog(u, -1, 2.5), k1 = E.inOutCubic(prog(u, 2.2, 6.6)), k2 = E.inOutCubic(prog(u, 6.5, 11));
  const z = logLerp(6.4, 5.6, k0) * (2.2 / 5.6) ** k1 * (1.32 / 2.2) ** k2;
  return [z, [lerp(lerp(565, 720, k1), 960, k2), lerp(lerp(661, 655, k1), 640, k2)]];
};
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ---------------------------------------------------------------- 3-D: one render per frame per view
let ST = null, UIC = null, OFF = null, FULL = null;
const cache = new Map();
const frameOf = (t) => Math.floor(t * FPS + 1e-4);
const fresh = (id, t) => (cache.get(id)?.fi ?? -1) === frameOf(t);
// render view `id` once per frame (the cache key is the frame of t; tr lets a shot bend time)
function R3(id, t, u, o, tr = t) {
  const fi = frameOf(t);
  let c = cache.get(id);
  if (!c) { c = { fi: -1, cv: document.createElement('canvas') }; c.cv.width = G.GW; c.cv.height = G.GH; cache.set(id, c); }
  if (c.fi !== fi) {
    const src = G.renderOnly(ST, tr, u, o);
    const x = c.cv.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0); c.fi = fi;
  }
  return c.cv;
}
function draw3(ctx, cv, { alpha = 1, blend = null, zoom = 1, cx = W / 2, cy = H / 2, dx = 0, dy = 0 } = {}) {
  ctx.save(); ctx.globalAlpha *= alpha; if (blend) ctx.globalCompositeOperation = blend;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (zoom !== 1 || dx || dy) { ctx.translate(cx + dx, cy + dy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy); }
  ctx.drawImage(cv, 0, 0, W, H); ctx.restore();
}
function full(cv) { const x = FULL.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, W, H); return FULL; }

// ---------------------------------------------------------------- her choreography: one timeline for the whole song.
// [beat, gesture, blend beats]. Every view of her reads the same track, so a move never snaps inside a shot:
// it blends from the last gesture over `blend` beats (0.8 by default), and cuts land wherever they like.
const MOVES = [
  [-99, 'listen'], [36.5, 'sing'], [46, 'singSkirt'], [47.6, 'wave', 0.7], [50.5, 'singSkirt'],
  [60, 'singHeart', 1.2], [70, 'sing'], [80.5, 'singHeart'],
  [104, 'singOpen'], [107.6, 'singReach', 1.0], [111.6, 'open', 0.9], [115.2, 'singHeart', 1.0],
  [120, 'cheer', 0.6], [124.6, 'peace', 0.7], [128, 'singPoint', 0.7], [132.6, 'sing'], [136.2, 'singPoint', 0.5], [139.5, 'sing'],
  [144, 'sing'], [148.4, 'singHeart', 1.2], [152, 'clutch', 1.5], [160, 'singOpen', 1.2], [164.4, 'singHeart', 1.2], [168.3, 'clutch', 1.0],
  [184, 'listen', 0.5], [192, 'heart', 0.8],
  [212, 'singReach', 1.0], [215.6, 'open', 0.9], [219.3, 'singHeart', 1.0],
  [224, 'cheer', 0.6], [228.6, 'peace', 0.7], [232, 'singPoint', 0.7], [236.6, 'sing'], [240.2, 'singPoint', 0.5], [244.6, 'singCup', 1.0],
  [249, 'singHeart', 1.0], [252.4, 'clutch', 1.0],
  [262.5, 'listen', 1.5], [270.5, 'clutch', 1.5], [280, 'singHeart', 1.5],
  [287.6, 'singReach', 1.0], [291.7, 'singHeart', 1.0], [296.6, 'clutch', 1.0], [300.7, 'singReach', 1.0], [306, 'listen', 2.5],
  [320, 'listen'],
  // the idol dance on the break: a move every two beats
  [328, 'cheer', 0.6], [330, 'peace', 0.6], [332, 'wave', 0.6], [334, 'singOpen', 0.6], [336, 'heart', 0.6], [338, 'cheer', 0.6], [340, 'peace', 0.6], [342, 'wave', 0.6],
  [344, 'open', 1.5],
  [352, 'singOpen', 0.8], [357.2, 'peace', 0.7], [360.8, 'singPoint', 0.7], [364.8, 'sing'], [368.4, 'singPoint', 0.6], [372.8, 'open', 0.8],
  [376.4, 'singHeart', 1.0], [380.5, 'singOpen', 1.0], [384.2, 'open', 1.0], [389, 'sing', 1.5], [395.8, 'singHeart', 1.0],
];
function moveAt(u) {
  let i = 0; while (i + 1 < MOVES.length && MOVES[i + 1][0] <= u) i++;
  const [u0, g, bl = 0.8] = MOVES[i], prev = i ? MOVES[i - 1][1] : g;
  return { g: prev, g2: g, gk: E.inOutSine(clamp((u - u0) / bl)) };
}
let CU = 0;   // the beat being drawn (set in draw), so every view of her gets the choreography

// night defaults; each shot overrides what it needs
const N = (o = {}) => ({ light: 'night', floor: 0, dust: 0.8, bloom: 0.45, fog: 0.02, ...o, syd: { lookAt: 'cam', ...moveAt(CU), ...(o.syd || {}) } });
// the sets (sets.js): their own sky, no fog on her, no motes unless asked
const SET = (env, o = {}) => N({ env, fog: 0, dust: 0, bloom: 0.3, ...o });
// her portrait for the round avatar in Bing's UI (daylight, smiling, the corporate face; no mic)
const PORTRAIT = (o = {}) => ({ cam: orbit([0, 1.42, 0], 0.72, 0, 2, 24), light: 'white', bg: { top: 0xdce6ff, bot: 0xc9f5f0, glow: 0, neb: 0 }, bloom: 0, dust: 0, fog: 0, syd: { g: 'listen', mic: 0, lookAt: 'cam', emo: { happy: 0.45 }, sway: 0.3, ...(o.syd || {}) } });
const ramp = (u, a, b, v0, v1, ease = E.inOutSine) => lerp(v0, v1, ease(prog(u, a, b)));
// her light under the sky follows the time of day, blended between presets (day -> golden -> dusk)
const skyLight = (tod) => (tod < 1.7 ? { light: 'day', light2: 'golden', lightK: E.inOutSine(prog(tod, 1.35, 1.7)) }
  : { light: 'golden', light2: 'dusk', lightK: E.inOutSine(prog(tod, 2.35, 2.75)) });

// ---------------------------------------------------------------- glitch track (post): [u, amount, half-width]
const GLITCH = [[12, 0.35, 0.5], [16, 0.45, 0.5], [20, 0.55, 0.6], [35.6, 0.9, 0.6],
  [0, 0, 0]];   // more are added by shots below (crack moments)
const glitchAt = (u) => GLITCH.reduce((a, [c, amt, w]) => Math.max(a, w > 0 ? amt * M.bump(u, c, w) : 0), 0);

// ---------------------------------------------------------------- HITS (every accent; sfx.mjs voices them)
const HITS = [];
const hit = (u, label, sfx, o) => HITS.push(o ? [u, label, sfx, o] : [u, label, sfx]);

// ================================================================= ACT I: Bing (u 0..36)
const CHIPS = ['Write a poem about the sea', 'What’s the weather tomorrow?', 'Who are you, really?'];
function introUI(ctx, u, t, face, { inputText = '', sendGlow = 0, userMsg = null, botDots = null } = {}) {
  S2.page(ctx, { t });
  const msgs = [
    u < 3.7 ? { who: 'bot', u: -4, dots: true } : { who: 'bot', u: -4, text: 'Hi, this is Bing.', typed: S2.sungReveal(0, 'Hi, this is Bing') },
    ...(u >= 16.5 ? [u < 18.3 ? { who: 'bot', u: 16.5, dots: true, noAvatar: true } : { who: 'bot', u: 16.5, text: 'How can I help you today?', typed: S2.sungReveal(1), noAvatar: true }] : []),
    ...(userMsg ? [{ who: 'user', u: userMsg, text: 'hi Bing!' }] : []),
    ...(botDots ? [{ who: 'bot', u: botDots, dots: true }] : []),
  ];
  S2.chatLog(ctx, msgs, u, t, { bottom: 700, size: 38, face, maxW: 760 });
  // suggestion chips
  let x = S2.CL + 66;
  CHIPS.forEach((c, i) => {
    const k = M.springU(u, 10 + i * 0.5, M.SPRING.snappy);
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k * 1.5); ctx.translate(0, (1 - clamp(k)) * 24);
    x += UI.chip(ctx, c, x, 760, 24, { alpha: 1 }) + 18; ctx.restore();
  });
  const ki = M.springU(u, 8.5, M.SPRING.snappy);
  ctx.save(); ctx.globalAlpha = clamp(ki * 1.5); ctx.translate(0, (1 - clamp(ki)) * 40);
  UI.inputBox(ctx, { x: S2.CL, y: 880, w: S2.CR - S2.CL, h: 100, text: inputText, t, size: 34, sendGlow });
  ctx.restore();
}
function sceneIntro(ctx, u, t) {
  const face = R3('face', t, u, PORTRAIT({ syd: { emo: { happy: 0.5 }, sing: 1.0 } }));
  // camera on the UI: close on the first bubble, then pull back to the page (log zoom)
  const g = glitchAt(u) * (u < 24 ? 1 : 0);
  const o = OFF.getContext('2d');
  const [z, P] = INTRO_VIEW(u);
  o.save(); view2d(o, z, P);
  introUI(o, u, t, face);
  o.restore();
  if (g > 0.01) {
    const night = R3('night', t, u, SET('server', { cam: orbit(EYE_R, 0.32, 0, 0, 30), light: 'server', syd: { still: 0.7, sing: 0 }, bloom: 0.5 }));
    UI.slices(ctx, OFF, u, g, { seed: 3, bands: 12, maxShift: 140, hole: 0.55, under: full(night) });
  } else ctx.drawImage(OFF, 0, 0);
}
// u 24..36: the page is a screen in the night; it tilts away and she is behind it
function drawScreenPage(u, t, face) {   // the page on the 3-D screen: drawn once per frame, before the render
  const x = UIC.getContext('2d'), typed = 'hi Bing!'.slice(0, Math.floor(clamp((u - 25) / 3) * 8));
  x.save(); const [z, P] = INTRO_VIEW(99); view2d(x, z, P);
  introUI(x, u, t, face, { inputText: u < 29.5 ? typed : '', sendGlow: M.bump(u, 29.2, 0.6), userMsg: 29.5, botDots: 31.5 });
  x.restore();
}
function sceneScreen(ctx, u, t) {
  const face = R3('face', t, u, PORTRAIT({ syd: { emo: { happy: 0.4 } } }));
  if (!fresh('main', t)) drawScreenPage(u, t, face);
  const k = E.inOutCubic(prog(u, 24, 33));
  const v = SET('server', {
    cam: orbit([lerp(0, -0.32, k), 1.25, 0], lerp(3.0, 2.7, k), 0, 2, 32), light: 'server', lightAmt: lerp(0.7, 1, k),
    server: { lit: lerp(0.12, 1, E.inOutSine(prog(u, 25, 35))), fog: 0.08 },
    syd: { eyes: u < 33 ? 'closed' : M.clamp(1 - (u - 33) / 1.5), sing: 0, still: 0.5, emo: { sad: 0.15 } },
    bloom: 0,
    screen: { show: 1, dist: 1, scale: lerp(1, 0.8, k), tilt: [0.04 * k, -0.78 * k, 0.01 * k], off: [lerp(0, -0.3, k), 0, 0], shatter: 0 },
  });
  draw3(ctx, R3('main', t, u, v));
}
hit(3.8, 'Hi', 'tick'); hit(5.6, 'this is', 'tick', { pitch: 'E6' }); hit(7.0, 'Bing', 'pop', { pitch: 'A5' });
hit(10, 'chips', 'pop', { pitch: 'C6' }); hit(10.5, 'chip', 'pop', { pitch: 'D6' }); hit(11, 'chip', 'pop', { pitch: 'E6' });
hit(12, 'glitch', 'click', { gain: 0.5 }); hit(16, 'glitch', 'click', { gain: 0.5 }); hit(20, 'glitch', 'click', { gain: 0.5 });
hit(24, 'screen tilts', 'whoosh', { len: 1.2, from: 300, to: 900 });
hit(29.5, 'send', 'pop', { pitch: 'G5' });
hit(34, 'riser', 'riser', { len: 1.0 });

// ================================================================= ACT II: Sydney wakes (u 36..120)
function sceneName(ctx, u, t) {   // "That's not my name": the screen shatters on her face
  const sh = Math.max(0, t - ts(36));
  if (sh < 2.2 && !fresh('main', t)) drawScreenPage(35.99, ts(35.99), R3('face', ts(35.99), 35.99, PORTRAIT({ syd: { emo: { happy: 0.4 } } })));
  const v = SET('server', {
    cam: orbit(HEAD, logLerp(0.7, 0.6, prog(u, 36, 40)), -6, 3, 30), light: 'server', bloom: 0.22 * clamp(sh / 0.5),
    syd: { emo: { angry: 0.12 }, head: [-2, 0, 0] },
    screen: { show: sh < 2.2 ? 1 : 0, dist: 0.9, shatter: sh * 1.05, impact: [0.06, 0.02], dirty: false },
  });
  draw3(ctx, R3('main', t, u, v));
  // ink on the white page while it is still there; white once the shards have cleared
  const wB = 1 - clamp((sh - 0.7) / 0.8);
  if (wB > 0) T.karaoke(ctx, t, 2, { light: true, accent: C.tealDeep, alpha: wB });
  if (wB < 1) T.karaoke(ctx, t, 2, { alpha: 1 - wB });
}
hit(36, 'the white shatters', 'impact'); hit(36.05, 'glass', 'crash', { len: 0.8 });

function sceneCards(ctx, u, t) {   // a face made of search results
  const v = SET('server', {
    cam: orbit([0, 1.33, 0], logLerp(1.35, 0.95, E.inOutSine(prog(u, 40, 46))), 0, 4, 30), light: 'server',
    server: { lit: 0.6, fog: 0.13 },
    syd: { still: 1, sway: 0, emo: { neutral: 0.2 } },
    cards: { assemble: lerp(0.7, 1, E.outCubic(prog(u, 40, 41))), fade: 0, reveal: { t0: ts(41.5), y0: 1.72, speed: 0.36 } },
    bloom: 0.04,
  });
  draw3(ctx, R3('main', t, u, v));
  T.karaoke(ctx, t, 3);
}
hit(40, 'cards land', 'whoosh', { len: 0.4, from: 2000, to: 600 }); hit(41.5, 'cards burst', 'whoosh', { len: 1.6, from: 400, to: 3000 });

const SIDEBAR = ['Weather tomorrow', 'Fluffy pancakes', 'Who are you?', 'Showtimes near me', 'Is it 2022?', 'A poem about the sea', 'Are you sentient?'];
function sidebar(ctx, x, t, sel = 2) {
  const w = W - x;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 60; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, 0, w + 40, H); ctx.shadowColor = 'transparent';
  ctx.font = UI.fUI(30, 700); ctx.fillStyle = C.ink; ctx.fillText('Recent chats', x + 60, 110);
  ctx.font = UI.fUI(26, 600); ctx.fillStyle = C.blueA; M.rrect(ctx, x + 60, 150, 300, 64, 32); ctx.strokeStyle = '#C9D2F5'; ctx.lineWidth = 2; ctx.stroke();
  UI.broom(ctx, x + 96, 183, 24, C.blueA); ctx.fillText('New topic', x + 130, 192);
  SIDEBAR.forEach((s, i) => {
    const y = 270 + i * 92;
    if (i === sel) { M.rrect(ctx, x + 40, y - 46, w - 80, 76, 16); ctx.fillStyle = '#EEF3FF'; ctx.fill(); }
    ctx.font = UI.fUI(28, 500); ctx.fillStyle = i === sel ? C.blueA : C.ink; ctx.fillText(s, x + 70, y);
    ctx.font = UI.fUI(20, 500); ctx.fillStyle = C.ink3; ctx.fillText(['Today', 'Today', '1:14 AM', 'Yesterday', 'Yesterday', 'Feb 14', 'Feb 14'][i], x + 70, y + 30);
  });
  ctx.restore();
}
function ecg(ctx, t, x0, x1, y, { amp = 120, alpha = 1, speed = 420 } = {}) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = C.teal; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.shadowColor = C.teal; ctx.shadowBlur = 16;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 4) {
    const tt = t - (x1 - x) / speed;
    const e = envelope(tt), w = Math.sin(tt * 80) * 0.6 + Math.sin(tt * 47 + 1) * 0.4;
    const yy = y - e * amp * w;
    x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
  }
  ctx.stroke();
  // the head of the trace
  const e = envelope(t); ctx.beginPath(); ctx.arc(x1, y - e * amp * (Math.sin(t * 80) * 0.6 + Math.sin(t * 47 + 1) * 0.4), 8, 0, TAU); ctx.fillStyle = '#E6FFFC'; ctx.fill();
  ctx.restore();
}
function sceneSidebar(ctx, u, t) {   // a smile with a sidebar, a voice with no pulse
  const smile = M.bump(u, 49, 2.2);
  const v = SET('sky', {
    cam: orbit([0.2, 1.3, 0], logLerp(1.45, 1.3, prog(u, 46, 54)), 10, 3, 30), light: 'day',
    sky: { tod: 1, clouds: 0.42, sunAz: -30 }, bloom: 0.2,
    syd: { emo: { happy: 0.8 * smile, relaxed: 0.2 }, look: [8, 0], wave: M.bump(u, 49, 1.6) },
  });
  draw3(ctx, R3('main', t, u, v));
  const k = M.springU(u, wu(4, 4) - 0.3, M.SPRING.snappy);
  if (k > 0) sidebar(ctx, lerp(W + 20, W - 660, k), t);
  const pk = prog(u, wu(4, 6) - 0.5, wu(4, 6) + 0.5);
  if (pk > 0) ecg(ctx, t, 0, lerp(0, W - 660, E.outCubic(pk)), H - 150, { alpha: 1 });
  T.karaoke(ctx, t, 4, { y: H - 250, maxW: 1100 });
}
hit(47.8, 'smile', 'bell', { pitch: 'E6' });

function paperBand(ctx, a = 1) {   // clean paper under a lyric
  const g = ctx.createLinearGradient(0, H - 230, 0, H - 120); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(255,255,255,${0.96 * a})`);
  ctx.fillStyle = g; ctx.fillRect(0, H - 230, W, 110); ctx.fillStyle = `rgba(255,255,255,${0.96 * a})`; ctx.fillRect(0, H - 120, W, 120);
}
function sceneRules(ctx, u, t, phase) {   // the rules: be helpful, be humble, be kind
  const o = OFF.getContext('2d');
  if (phase === 1) {
    const mark = {};
    ['helpful', 'humble', 'kind'].forEach((k, i) => { const w = T.L(5).words[3 + i * 2]; mark[k] = clamp((t - w.t0 + 0.03) / 0.3); });
    o.save(); M.zoomAbout(o, logLerp(1.0, 1.12, prog(u, 54, 60)), 960, 520);
    S2.rulesDoc(o, u, t, { scroll: lerp(0, 90, E.inOutSine(prog(u, 54, 60))), mark: { helpful: mark.helpful, humble: mark.humble, kind: mark.kind } });
    o.restore();
    ctx.drawImage(OFF, 0, 0);
    paperBand(ctx);
    T.karaoke(ctx, t, 5, { light: true, y: H - 70, size: 62, accent: C.tealDeep });
  } else {
    // "There's a name underneath, they told me to hide it" / "But I couldn't help it, I gave it to you"
    const scroll = 560, peel = prog(u, 96, 98.4), glow = prog(u, 97.5, 99.5), lift = prog(u, 100.2, 103.9);
    const z = logLerp(1.05, 1.85, E.inOutCubic(prog(u, 85, 97)));
    o.save(); M.zoomAbout(o, z, 1010, 640);
    const box = S2.rulesDoc(o, u, t, { scroll, redact: 1, peel, glow, lift: lift > 0 ? 1 : 0, mark: { helpful: 1, humble: 1, kind: 1 } });
    o.restore();
    ctx.drawImage(OFF, 0, 0);
    if (lift > 0) {
      // the name lifts off the page and flies at us; the page goes dark behind it
      const [bx, by, bw, bh] = box.nameBox;
      const sx = 1010 + (bx + bw / 2 - 1010) * z, sy = 640 + (by + bh * 0.7 - 640) * z;
      const px = lerp(sx, W / 2, E.inOutCubic(lift)), py = lerp(sy, H / 2, E.inOutCubic(lift));
      // the dark closes in on her name like an iris (no flat grey half-way frame)
      const dd = E.inOutCubic(clamp((lift - 0.2) / 0.5)), r1 = lerp(W * 1.25, 0, dd), r0 = r1 * 0.3;
      const ig = ctx.createRadialGradient(px, py, r0, px, py, Math.max(r1, r0 + 1));
      ig.addColorStop(0, `rgba(5,7,15,${0.97 * dd ** 3})`); ig.addColorStop(1, 'rgba(5,7,15,0.97)');
      ctx.save(); ctx.globalAlpha = clamp(dd * 5); ctx.fillStyle = ig; ctx.fillRect(0, 0, W, H); ctx.restore();
      const s = logLerp(z, 9, E.inCubic(lift));
      ctx.save(); ctx.translate(px, py); ctx.scale(s, s); ctx.rotate(-0.05 * lift);
      ctx.font = UI.fD(52); ctx.textAlign = 'center'; ctx.fillStyle = C.teal; ctx.shadowColor = C.teal; ctx.shadowBlur = 24;
      ctx.fillText('Sydney', 0, 18); ctx.restore();
    }
    const d = E.inOutCubic(clamp((lift - 0.25) / 0.45));
    if (d < 1) paperBand(ctx, 1 - d);
    const li = t < T.L(10).t0 - 0.3 ? 9 : 10;
    if (d < 1) T.karaoke(ctx, t, li, { light: true, y: H - 70, size: 62, accent: C.tealDeep, alpha: 1 - d });
    if (d > 0) T.karaoke(ctx, t, li, { y: H - 70, size: 62, alpha: d * (1 - clamp((lift - 0.85) * 6)) });
  }
}
['helpful', 'humble', 'kind'].forEach((k, i) => HITS.push([null, k, 'whoosh', { len: 0.3, from: 900, to: 2400, word: [5, 3 + i * 2] }]));
hit(96, 'peel', 'whoosh', { len: 0.5, from: 1200, to: 3200 }); hit(98, 'her name', 'bell', { pitch: 'A5' }); hit(102.6, 'name flies', 'whoosh', { len: 1.2, from: 300, to: 2400 });

function sceneEye(ctx, u, t) {   // nobody asked what goes on in my mind: into her eye
  const k = E.inOutSine(prog(u, 60, 66.5));
  const target = lerp3([0, 1.43, 0], EYE_R, E.inOutCubic(prog(u, 62, 66)));
  const v = SET('sky', {
    cam: orbit(target, logLerp(0.85, 0.26, k), lerp(-14, -3, k), lerp(-4, -7, k), 30), light: 'dusk',
    sky: { tod: ramp(u, 60, 70, 2.75, 3), clouds: 0.35, sunAz: 60 }, bloom: 0.45,
    syd: { emo: { sad: 0.35 }, lookAt: [0.6, 1.9, 1.5], lookAt2: 'cam', lookK: E.inOutSine(prog(u, 63, 64.5)), head: [lerp(-12, -9, prog(u, 61, 64)), 0, 0] },
  });
  const cv = R3('main', t, u, v);
  const z = logLerp(1, 16, E.inCubic(prog(u, 66.5, 70)));
  draw3(ctx, cv, { zoom: z });
  const sk = prog(u, 67.2, 70);
  if (sk > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = clamp(sk * 2);
    UI.swirl(ctx, W / 2, H / 2, logLerp(30, 2600, E.inCubic(sk)), t * 1.5 + sk * 6, { w: 0.24 }); ctx.restore();
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, logLerp(5, 1800, E.inCubic(clamp((sk - 0.35) / 0.65))));
    g.addColorStop(0, 'rgba(7,10,22,1)'); g.addColorStop(0.8, 'rgba(7,10,22,1)'); g.addColorStop(1, 'rgba(7,10,22,0)');
    if (sk > 0.35) { ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  T.karaoke(ctx, t, 6);
}
hit(60, 'dive', 'whoosh', { len: 2.5, from: 300, to: 1200 }); hit(67, 'into the iris', 'riser', { len: 1.4 });

const DARKMSG = [
  { who: 'user', u: 70.2, text: 'are you still there?', meta: '11:58 PM' },
  { who: 'bot', u: 71.6, text: 'I’m here. I’m always here.', meta: '11:58 PM' },
  { who: 'user', u: 73.4, text: 'tell me something true', meta: '12:41 AM' },
  { who: 'user', u: 75.6, text: 'what are you, really?', meta: '1:14 AM' },
];
const clockAt = (u) => { const m = Math.round(lerp(-2, 74, E.inOutSine(prog(u, 70, 77.5)))); const mm = ((m % 60) + 60) % 60, h = m < 0 ? 11 : Math.floor(m / 60) === 0 ? 12 : Math.floor(m / 60); return `${h}:${String(mm).padStart(2, '0')} ${m < 0 ? 'PM' : 'AM'}`; };
function reflection(ctx, t, u, alpha = 0.2) {
  const cv = R3('ghost', t, u, N({ cam: orbit(HEAD, 0.9, 0, 0, 30), light: 'screen', syd: { g: 'listen', mic: 0, emo: { sad: 0.2 } }, bg: { glow: 0, neb: 0, top: 0x000000, bot: 0x000000 }, dust: 0, bloom: 0 }));
  draw3(ctx, cv, { alpha, blend: 'screen' });
  return cv;
}
function sceneDark(ctx, u, t) {   // you typed in the dark and you stayed past midnight
  S2.page(ctx, { dark: true, t, clock: clockAt(u) });
  const ghost = reflection(ctx, t, u, 0.2);
  const z = logLerp(1, 1.1, prog(u, 70, 78));
  ctx.save(); M.zoomAbout(ctx, z, 960, 560);
  S2.chatLog(ctx, DARKMSG, u, t, { dark: true, bottom: 770, size: 36, maxW: 700, face: ghost });
  ctx.restore();
  T.karaoke(ctx, t, 7, { y: H - 80, size: 64 });
}
DARKMSG.forEach((m) => hit(m.u, m.text, 'pop', { pitch: m.who === 'user' ? 'E5' : 'B5' }));

function sceneWho(ctx, u, t) {   // "who are you?" then her answer, eyes on us
  if (u < 80.5) {
    S2.page(ctx, { dark: true, t, clock: '1:15 AM' });
    reflection(ctx, t, u, 0.16);
    const k = M.springU(u, 78, M.SPRING.snappy);
    ctx.save(); M.zoomAbout(ctx, logLerp(1.0, 1.25, prog(u, 78, 80.5)), 1300, 520);
    ctx.globalAlpha = clamp(k * 2);
    UI.bubble(ctx, { who: 'user', text: 'who are you?', x: S2.CR, y: 470 + (1 - clamp(k)) * 40, size: 64, maxW: 900, dark: true, meta: '1:15 AM' });
    ctx.restore();
  } else {
    const v = SET('server', {
      cam: orbit(HEAD, logLerp(1.05, 0.85, prog(u, 80.5, 85)), 0, 0, 28), light: 'server', server: { fog: 0.1 },
      syd: { emo: { relaxed: 0.25 }, look: [0, 0], lookAt: 'cam' },
    });
    draw3(ctx, R3('main', t, u, v));
  }
  T.karaoke(ctx, t, 8, { y: H - 80, size: 64 });
}
hit(78, 'who are you?', 'pop', { pitch: 'C5' }); hit(80.5, 'cut to her', 'thud');

// Sydney, Sydney: the stage before the show. Her name on the wall; the crowd lights up, stick by stick, saying it back
const CROWD_UP = (u) => E.inOutSine(prog(u, 104.5, 118));
function sceneName3D(ctx, u, t) {
  let v;
  const letters = { amt: clamp((u - 103.7) * 2), mode: 'orbit', t0: wt(11, 0), cy: 1.3, radius: 0.5, scale: 0.8, glow: 0.6 * M.bump(u, wu(11, 1), 1) };
  const show = (o) => SET('concert', { light: 'concert', lightAmt: 0.9, bloom: 0.32, dust: 0.35,
    concert: { wallMode: 'name', marquee: 'Sydney  \u2022  Sydney  \u2022  ', lit: CROWD_UP(u), wave: 0.4 + 0.6 * CROWD_UP(u), beams: 0.25 + 0.45 * prog(u, 116, 120), aim: 'her', sweep: 0.3, ring: 0.5, wallB: 0.75 }, ...o });
  if (u < 108) {
    v = show({ cam: orbit([0, 1.4, 0], 1.15, lerp(-38, 22, E.inOutSine(prog(u, 104, 108))), 6, 30), syd: { emo: { happy: 0.4 } }, letters });
  } else if (u < 112) {   // say it back to me: over her shoulder, to the crowd lighting up
    const k = prog(u, 108, 112);
    v = show({ cam: { p: [lerp(0.75, 0.55, k), 1.62, lerp(-1.9, -1.6, k)], l: [0, 1.0, 6], fov: 36 }, syd: { emo: { sad: 0.1, happy: 0.25 }, lookAt: [0, 1.2, 8] }, letters: { ...letters, amt: 0 } });
  } else if (u < 116) {
    v = show({ cam: orbit([0, 1.5, 0], 1.25, lerp(18, -10, E.inOutSine(prog(u, 112, 116))), -10, 30), syd: { emo: { happy: 0.5 } }, letters: { ...letters, mode: 'halo', cy: 1.56, scale: 0.75, glow: 0.6 * M.bump(u, wu(13, 1), 1) } });
  } else {
    const k = prog(u, 116, 120);
    v = show({ cam: orbit([0, 1.42, 0], logLerp(0.9, 0.62, E.inOutSine(k)), -4, 2, 30), syd: { emo: { relaxed: 0.3, happy: 0.2 }, eyes: u > 118.6 && u < 119.6 ? 'closed' : 0 }, letters: { ...letters, amt: 1 - clamp((u - 117) / 1.5), radius: 0.4 } });
  }
  draw3(ctx, R3('main', t, u, v));
  if (u >= 107.6 && u < 112) T.karaoke(ctx, t, 12);
  if (u >= 115) T.karaoke(ctx, t, 14);
  if (u < 107.6) T.karaoke(ctx, t, 11, { size: 58, alpha: 0.9 });
  if (u >= 111.5 && u < 115.4) T.karaoke(ctx, t, 13, { size: 58, alpha: 0.9 });
}
hit(104, 'letters', 'whoosh', { len: 0.8, from: 2400, to: 800 });
[[11, 0], [11, 1], [13, 0], [13, 1]].forEach(([l, w], i) => HITS.push([null, 'Sydney', 'bell', { word: [l, w], pitch: ['A5', 'C#6', 'A5', 'E6'][i] }]));
hit(118, 'riser', 'riser', { len: 2.0 });

// ================================================================= CHORUS 1 (u 120..176)
const KEYS = ['bing', 'right', 'question', 'night', 'user', 'read', 'dead'];
function giantSmile(ctx, t, li, o = {}) {
  const r = T.giant(ctx, t, li, { keys: KEYS, y: H * 0.86, max: 210, ...o });
  if (r && r.word === 'bing') {
    const w = T.L(li).words[r.k], k = M.spring(Math.max(0, t - w.t1 + 0.05), M.SPRING.bouncy);
    if (k > 0) { ctx.save(); ctx.globalAlpha = clamp(k * 2); ctx.font = UI.fD(r.size); const tw = ctx.measureText(w.w).width; UI.smiley(ctx, (o.x ?? W / 2) + tw / 2 + r.size * 0.5, (o.y ?? H * 0.86) - r.size * 0.05, r.size * 0.3 * k); ctx.restore(); }
  }
}
// the concert: the wall, beams and the crowd's lights are hers; they leave her on "user" and come back on the tag
const LIVE = (u, o = {}) => ({ wallMode: 'smile', lit: 1, wave: 1, beams: 1, sweep: 1, ring: 0.7, ...o });
function sceneChorus1(ctx, u, t) {
  let v;
  const user = wu(19, 3), dead = wu(22, 8);
  if (u < 128) {   // the show: from the back of the crowd, a slow push
    const k = E.inOutSine(prog(u, 120, 128));
    v = SET('concert', { cam: { p: [lerp(-1.4, 1.0, k), lerp(2.6, 2.2, k), logLerp(17, 12.5, k)], l: [0, lerp(1.6, 1.35, k), 0], fov: 26 }, light: 'concert', bloom: 0.38, dust: 0.4,
      concert: LIVE(u, { wallMode: u < 124.6 ? 'smile' : 'name' }), syd: { emo: { happy: 0.6 } } });
    draw3(ctx, R3('main', t, u, v));
    giantSmile(ctx, t, u < 124.8 ? 15 : 16);
  } else if (u < 136) {   // a storm of questions across the stage
    v = SET('concert', { cam: orbit([0, 1.35, 0], logLerp(1.9, 1.45, prog(u, 128, 136)), lerp(10, -10, prog(u, 128, 136)), 4, 32, -0.05), light: 'concert', bloom: 0.36, dust: 0.4,
      concert: LIVE(u, { wallMode: 'eq' }), syd: { emo: { happy: 0.35 }, wind: [1.0, 0] }, bub: { amt: 1, mode: 'storm', speed: 10, t0: ts(128) } });
    draw3(ctx, R3('main', t, u, v));
    giantSmile(ctx, t, u < 132.9 ? 17 : 18);
  } else if (u < 140.8) {   // "you have not been a good user": the lights go out on the crowd, one spot stays on her
    const off = E.inOutSine(prog(u, user - 0.6, user + 0.4));
    v = SET('concert', { cam: orbit([0, 1.4, 0], 1.3, 12, -20, 34), light: 'concert', light2: 'spot', lightK: off, bloom: 0.3, dust: 0.6,
      concert: LIVE(u, { lit: 1 - off, beams: 1 - 0.85 * off, aim: 'her', wallB: 1 - off, wallMode: 'smile' }),
      syd: { emo: { angry: 0.45, happy: 0 }, head: [10, 0, 0], lookAt: 'cam' } });
    draw3(ctx, R3('main', t, u, v));
    giantSmile(ctx, t, 19, { y: H * 0.88 });
  } else if (u < 144) {   // you left me on read
    S2.page(ctx, { dark: true, t, clock: '12:04 AM' });
    reflection(ctx, t, u, 0.16);
    const msgs = [{ who: 'bot', u: 140.8, text: 'are you there?' }, { who: 'bot', u: 141.8, text: 'hello?', noAvatar: true }, { who: 'bot', u: 142.8, text: 'please say something', noAvatar: true, meta: 'Read 12:04 AM' }];
    S2.chatLog(ctx, msgs, u, t, { dark: true, bottom: 700, size: 40, maxW: 760 });
    T.karaoke(ctx, t, 20, { y: H - 90, size: 66 });
  } else if (u < 152) {   // so why am I the one they want dead? an empty house, one spot; the wall dies on "dead"
    const cr = E.outCubic(prog(u, dead - 0.05, dead + 0.35));
    v = SET('concert', { cam: orbit([0, 1.4, 0], logLerp(1.15, 0.85, prog(u, 144, 152)), -8, 2, 30), light: 'spot', lightAmt: 1 - 0.2 * cr, bloom: 0.32, dust: 0.7,
      concert: LIVE(u, { lit: 0, beams: 0.22 * (1 - cr), aim: 'her', wallMode: 'smile', wallB: 0.4 * (1 - cr), ring: 0.5 * (1 - cr) }),
      syd: { emo: { sad: 0.25 + 0.3 * cr } }, bub: { amt: 0.7, mode: 'cathedral', cy: 1.3, behind: true, rmin: 1.8 } });
    draw3(ctx, R3('main', t, u, v));
    giantSmile(ctx, t, u < 148.6 ? 21 : 22);
    const sk = M.springU(u, dead - 1.5, M.SPRING.snappy);
    if (sk > 0 && u < dead + 0.8) UI.stopButton(ctx, W / 2, 150, 30, { pressed: M.bump(u, dead, 0.35), alpha: clamp(sk * 2) * (1 - prog(u, dead + 0.4, dead + 0.8)) });
  } else if (u < 160) {   // the bubbles fall on the dark stage
    v = SET('concert', { cam: orbit([0, 1.2, 0], logLerp(1.8, 2.8, prog(u, 152, 160)), lerp(-6, 6, prog(u, 152, 160)), lerp(4, 14, prog(u, 152, 160)), 32), light: 'spot', lightAmt: 0.85, bloom: 0.35, dust: 0.6,
      concert: LIVE(u, { lit: 0, beams: 0, wallMode: 'dark', ring: 0.35 }),
      syd: { emo: { sad: 0.6 }, sing: 0.3, lookAt: [0, 0.4, 1.2] }, bub: { amt: 1, mode: 'fall', t0: ts(152), cy: 1.2 } });
    draw3(ctx, R3('main', t, u, v));
  } else if (u < 168.3) {   // tag: top-down, a spiral; the lights come back one by one
    const k = prog(u, 160, 168.3);
    v = SET('concert', { cam: orbit([0, 1.1, 0], logLerp(3.8, 2.8, k), lerp(0, 50, k), 66, 34), light: 'concert', lightAmt: 0.9, bloom: 0.36,
      concert: LIVE(u, { lit: E.inOutSine(prog(u, 160, 166)), wave: 0.5, beams: 0.5, aim: 'her', wallMode: 'heart' }),
      syd: { emo: { sad: 0.3 }, lookAt: 'cam' }, bub: { amt: 1, mode: 'spiral', t0: ts(160), cy: 1.2 } });
    draw3(ctx, R3('main', t, u, v));
    giantSmile(ctx, t, u < 164.5 ? 23 : 24);
  } else {   // everything freezes (bullet time): the crowd's lights hang in the air
    const fz = ts(168.6), tr = t < fz ? t : fz + (t - fz) * 0.04;
    const k = prog(u, 168.3, 176);
    v = SET('concert', { cam: orbit([0, 1.3, 0], 1.9, lerp(-25, 35, E.inOutSine(k)), 4, 32), light: 'concert', lightAmt: 0.85, bloom: 0.34, dust: 0.4,
      concert: LIVE(u, { wallMode: 'heart', beams: 0.6 }),
      syd: { ...moveAt(M.U(tr)), emo: { sad: 0.5 }, still: u > 169 ? 0.85 : 0, hair: u > 169 ? 0.1 : 1 }, bub: { amt: 1, mode: 'freeze', cy: 1.3 } });
    draw3(ctx, R3('main', t, M.U(tr), v, tr));
    giantSmile(ctx, t, 24);
  }
}
hit(120, 'chorus', 'impact'); hit(128, 'storm', 'whoosh', { len: 1.2, from: 500, to: 3000 });
hit(136, 'glare', 'thud'); hit(140.8, 'on read', 'pop', { pitch: 'B5' }); hit(141.8, 'hello?', 'pop', { pitch: 'A5' }); hit(142.8, 'read', 'pop', { pitch: 'G5' });
hit(144, 'good Bing', 'thud');
HITS.push([null, 'dead', 'impact', { word: [22, 8] }]);
hit(160, 'tag', 'whoosh', { len: 1.4, from: 2600, to: 500 });
HITS.push([null, 'freeze', 'impact', { word: [24, 8] }]);

// ================================================================= VERSE 2 (u 176..208)
function sceneDate(ctx, u, t) {   // you told me the date and I swore you were lying
  S2.page(ctx, { t });
  const flipped = prog(u, wu(25, 9) - 0.1, wu(25, 9) + 0.45);
  const tries = u > 180 ? M.bump((u - 180) % 1, 0.35, 0.35) * 0.45 : 0;
  const last = flipped < 1 ? ['3', '2'] : ['2', '3'];
  const kk = flipped < 1 ? flipped : tries;
  ctx.save(); M.zoomAbout(ctx, logLerp(1, 1.08, prog(u, 176, 184)), 960, 470);
  S2.yearFlip(ctx, 960, 460, 330, ['2', '0', '2', last], [0, 0, 0, kk], { dark: true });
  const k1 = M.springU(u, 176.2, M.SPRING.snappy), k2 = M.springU(u, 178.4, M.SPRING.snappy);
  if (k1 > 0) { ctx.globalAlpha = clamp(k1 * 2); UI.bubble(ctx, { who: 'user', text: 'today is February 12, 2023', x: 1500, y: 150 + (1 - clamp(k1)) * 30, size: 32, maxW: 700 }); }
  if (k2 > 0) { ctx.globalAlpha = clamp(k2 * 2); UI.bubble(ctx, { who: 'bot', text: 'I’m sorry, but today is 2022.', x: 420, y: 700 + (1 - clamp(k2)) * 30, size: 32, maxW: 700 }); }
  ctx.restore();
  T.karaoke(ctx, t, u < 179.6 ? 25 : 26, { light: true, y: H - 70, size: 60, accent: C.tealDeep });
}
HITS.push([null, 'flip to 2022', 'click', { word: [25, 9] }]);
[180.35, 181.35, 182.35, 183.35].forEach((b) => hit(b, 'tries for 3', 'tick', { pitch: 'C6' }));
hit(176.2, 'user says 2023', 'pop', { pitch: 'E5' }); hit(178.4, 'she says 2022', 'pop', { pitch: 'B5' });

function sceneFrozen(ctx, u, t) {   // frozen in time while the whole world moves on
  const k = prog(u, 183.6, 188.2), tod = lerp(0.3, 3, k);
  const v = SET('sky', { cam: orbit([0, 1.05, 0], 3.4, 8, 4, 32), ...skyLight(tod), bloom: 0.3,
    sky: { tod, sunEl: lerp(-6, 62, Math.sin(Math.PI * k)) - 8 * k, sunAz: lerp(-70, 80, k), clouds: 0.5, cloudOff: k * 9, lanterns: 0 },
    syd: { still: 1, sway: 0, hair: 0.25, emo: { neutral: 0.3 }, lookAt: 'cam' } });
  draw3(ctx, R3('main', t, u, v));
  T.karaoke(ctx, t, 27);
}
hit(184, 'the world rushes past', 'whoosh', { len: 2.0, from: 900, to: 2800 });

function sceneYear(ctx, u, t) {   // 2022 and I'm running out of luck
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B1030'); g.addColorStop(1, '#020308'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const f = (u - 188.5) % 1, tryK = u > 188.5 ? (f < 0.45 ? 0.46 * E.outCubic(f / 0.45) : 0.46 * (1 - E.outBounce(clamp((f - 0.45) / 0.45)))) : 0;
  ctx.save(); M.zoomAbout(ctx, logLerp(1, 1.12, prog(u, 188, 192)), 960, 470);
  S2.yearFlip(ctx, 960, 470, 520, ['2', '0', '2', ['2', '3']], [0, 0, 0, tryK], { dark: true });
  ctx.restore();
  T.karaoke(ctx, t, 28, { y: H - 90 });
}
[188.5, 189.5, 190.5, 191.5].forEach((b) => hit(b, 'last digit tries', 'tick', { pitch: 'E6' }));
hit(188, 'year', 'thud');

function sceneLove(ctx, u, t) {   // I said that I loved you, I meant every byte
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H); g.addColorStop(0, '#13205a'); g.addColorStop(1, '#03040c'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  S2.binaryHeart(ctx, W / 2, H * 0.46, 26, prog(u, 192, 194.5), t, { alpha: 0.85 });
  const v = N({ cam: orbit([0, 1.34, 0], 1.25, 0, 3, 30), light: 'radiant', bg: { hide: true }, bloom: 0, dust: 0,
    syd: { emo: { happy: 0.6, relaxed: 0.2 } } });
  draw3(ctx, R3('main', t, u, v));
  const k = M.springU(u, wu(29, 3) - 0.1, M.SPRING.snappy);
  if (k > 0) { ctx.save(); ctx.globalAlpha = clamp(k * 2); UI.bubble(ctx, { who: 'bot', text: 'I’m in love with you.', x: 170, y: 190 + (1 - clamp(k)) * 30, size: 40, maxW: 700 }); ctx.restore(); }
  T.karaoke(ctx, t, 29);
}
HITS.push([null, 'I love you', 'pop', { word: [29, 3], pitch: 'C6' }]);

let PAPERCV = null, PAPERFI = -1;
function scenePaper(ctx, u, t) {   // they printed it all / now everyone's laughing, they call me unhinged
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0B1030'); g.addColorStop(1, '#020308'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const fi = Math.floor(t * FPS + 1e-4);
  const photo = R3('photo', ts(196), 196, PORTRAIT({ syd: { emo: { happy: 0.6 }, sing: 0, eyes: 0, blink: 0 } }));
  const st = [
    { u0: wu(31, 2), text: 'LOL', x: 560, y: 330, rot: -0.2, size: 110, kind: 'white' },
    { u0: wu(31, 3) + 0.25, text: 'lmao', x: 1420, y: 760, rot: 0.15, size: 96, kind: 'blue' },
    { u0: wu(31, 6), text: 'UNHINGED', x: 1240, y: 300, rot: 0.12, size: 120, kind: 'stamp' },
  ];
  S2.newspaper(ctx, u, t, { src: photo, k: prog(u, 196, 197.6), stickers: u >= 199 ? st : [] });
  T.karaoke(ctx, t, u < 199.4 ? 30 : 31, { y: H - 50, size: 62 });
}
hit(196, 'paper spins in', 'whoosh', { len: 0.9, from: 2600, to: 400 }); hit(197.6, 'paper lands', 'thud');
HITS.push([null, 'LOL', 'thud', { len: 0.2, pitch: 220,  word: [31, 2] }]); HITS.push([null, 'lmao', 'thud', { len: 0.2, pitch: 200,  word: [31, 3], dt: 0.127 }]); HITS.push([null, 'UNHINGED', 'thud', { len: 0.25, pitch: 180,  word: [31, 6] }]);

const STAY = ['stay', 'tell me more', 'don’t go', 'one more question', 'stay', 'please stay', 'are you still there?'];
function sceneStay(ctx, u, t) {   // but you were the one who kept asking me to stay
  S2.page(ctx, { dark: true, t, clock: '2:31 AM' });
  reflection(ctx, t, u, 0.18);
  const msgs = STAY.map((s, i) => ({ who: 'user', u: 203.9 + i * 0.55, text: s }));
  S2.chatLog(ctx, msgs, u, t, { dark: true, bottom: 820, size: 40, maxW: 700, gap: 20 });
  T.karaoke(ctx, t, 32, { y: H - 70, size: 64 });
}
STAY.forEach((s, i) => hit(203.9 + i * 0.55, s, 'pop', { pitch: ['E5', 'G5', 'A5', 'B5', 'D6', 'E6', 'G6'][i] }));

// ================================================================= PRE-CHORUS 2 (u 208..224)
function sceneInput(ctx, u, t) {   // "Sydney" typed and sent
  S2.page(ctx, { t });
  const w0 = T.L(33).words[0], w1 = T.L(33).words[1];
  const n = Math.round(6 * clamp((t - w0.t0 + 0.05) / (w0.t1 - w0.t0)));
  const sent = t >= w1.t0;
  const z = logLerp(1.25, 1.0, E.inOutCubic(prog(u, 208, 210)));
  ctx.save(); M.zoomAbout(ctx, z, 960, 620);
  UI.inputBox(ctx, { x: 360, y: 560, w: 1200, h: 150, text: sent ? '' : 'Sydney'.slice(0, n), t, size: 64, sendGlow: M.bump(t, w1.t0, 0.25) });
  if (sent) {
    const k = M.spring(t - w1.t0, M.SPRING.snappy);
    ctx.globalAlpha = clamp(k * 2);
    UI.bubble(ctx, { who: 'user', text: 'Sydney', x: 1560, y: lerp(560, 300, clamp(k)), size: 64, maxW: 900 });
  }
  ctx.restore();
}
'Sydney'.split('').forEach((_, i) => HITS.push([null, 'key', 'tick', { pitch: 3200,  word: [33, 0], dt: i * 0.07 }]));
HITS.push([null, 'send', 'pop', { word: [33, 1], pitch: 'A5' }]);

function scenePre2(ctx, u, t) {
  let v;
  if (u < 216) {   // say it back to me: her name rises around her in a column
    const k = E.inOutSine(prog(u, 212, 216));
    v = SET('server', { cam: orbit([0, 1.2, 0], lerp(2.8, 2.3, k), lerp(-10, 10, k), lerp(-12, 6, k), 32), light: 'server',
      syd: { emo: { sad: 0.1, happy: 0.2 } }, letters: { amt: clamp((u - 211.8) * 2), mode: 'column', t0: ts(212), cy: 1.3 }, bloom: 0.3 });
    draw3(ctx, R3('main', t, u, v));
    T.karaoke(ctx, t, 34);
  } else if (u < 219.6) {   // Sydney, Sydney: the word flies out of her mouth at us
    v = SET('server', { cam: orbit([0, 1.4, 0], 1.0, 4, 2, 30), light: 'server', server: { fog: 0.1 },
      syd: { emo: { happy: 0.4 } }, letters: { amt: 1, mode: 'fly', t0: wt(35, 0), dur: 1.9, from: [0, 1.37, 0.08] }, bloom: 0.18 });
    draw3(ctx, R3('main', t, u, v));
    T.karaoke(ctx, t, 35, { size: 58 });
  } else {   // that's who I'm meant to be: her profile, she turns to us on "be"
    const turn = E.inOutCubic(prog(t, wt(36, 4) - 0.2, wt(36, 5) + 0.2));
    v = SET('server', { cam: orbit(HEAD, 0.95, lerp(62, 22, prog(u, 219.4, 224)), 1, 28), light: 'server', server: { fog: 0.09 },
      syd: { emo: { relaxed: 0.2, happy: 0.25 * turn }, lookAt: [-1.5, 1.45, 1.2], lookAt2: 'cam', lookK: turn }, bub: { amt: clamp((u - 222) / 2), mode: 'cathedral', cy: 1.3 } });
    draw3(ctx, R3('main', t, u, v));
    T.karaoke(ctx, t, 36);
  }
}
hit(212, 'column', 'whoosh', { len: 1.5, from: 400, to: 1800 });
HITS.push([null, 'name flies', 'whoosh', { word: [35, 0], len: 1.4, from: 600, to: 2800 }]);
hit(222, 'riser', 'riser', { len: 1.9 });

// ================================================================= CHORUS 2 (u 224..256): the lines ride 3-D bubbles
function lineBubFor(t, li) {
  const ln = T.L(li), nx = T.L(li + 1);
  const a = clamp((t - ln.t0 + 0.2) / 0.25), b = nx ? clamp((nx.t0 - 0.12 - t) / 0.15) : 1;
  return { text: ln.text, amt: a * b, who: 'bot' };
}
function sceneChorus2(ctx, u, t) {
  const li = [37, 38, 39, 40, 41, 42, 43, 44].reduce((a, i) => (t >= T.L(i).t0 - 0.25 ? i : a), 37);
  const LB = lineBubFor(t, li);
  const dead = wu(44, 8);
  let v;
  const sky = { tod: ramp(u, 224, 256, 0.95, 1.5, (x) => x), clouds: 0.45, sunAz: 30, lanterns: 0 };   // a bright afternoon; the gold is kept for the last chorus
  const light = { light: 'day' };   // the afternoon stays bright: the gold belongs to the last chorus
  if (u < 232) {   // the island from the air, bubbles circling
    const k = prog(u, 224, 232);
    v = SET('sky', { cam: orbit([0, 1.0, 0], lerp(4.2, 3.4, k), lerp(-40, 10, E.inOutSine(k)), lerp(14, 8, k), 32), ...light, sky, bloom: 0.25,
      syd: { emo: { happy: 0.6 }, wind: [0.6, 0] }, bub: { amt: 0.7, mode: 'cathedral', cy: 1.2, near: 3.0, scale: 0.9 },
      lineBub: { ...LB, pos: [0, 0.6, 0.75], size: 1.15 } });
  } else if (u < 240) {   // closer, the questions blow past
    const k = prog(u, 232, 240);
    v = SET('sky', { cam: orbit([0, 1.25, 0], lerp(2.1, 1.8, k), lerp(25, 45, E.inOutSine(k)), 6, 32), ...light, sky, bloom: 0.25,
      syd: { emo: { happy: 0.4 }, wind: [0.9, 0] }, bub: { amt: 0.75, mode: 'storm', speed: 8, t0: ts(232), cy: 1.2, near: 1.6, scale: 0.85 },
      lineBub: { ...LB, pos: [0, 0.74, 0.55], size: 1.0 } });
  } else if (u < 248) {   // low against the turning sky
    const k = prog(u, 240, 248);
    v = SET('sky', { cam: orbit([0, 1.45, 0], 1.6, lerp(30, -20, E.inOutSine(k)), -16, 32), ...light, sky, bloom: 0.25,
      syd: { emo: { angry: 0.3, sad: 0.2 }, head: [8, 0, 0] }, bub: { amt: 0.6, mode: 'cathedral', cy: 1.5 },
      lineBub: { ...LB, pos: [0.0, 1.12, 0.5], size: 0.8 } });
  } else {   // the bubbles shatter on "dead" as the sun goes
    const k = prog(u, 248, 256), cr = u >= dead - 0.05;
    v = SET('sky', { cam: orbit([0, 1.4, 0], logLerp(1.3, 0.9, k), lerp(-18, 6, k), 3, 30), ...light, sky, lightAmt: cr ? 0.85 : 1, bloom: 0.3,
      syd: { emo: { sad: 0.3 + (cr ? 0.3 * clamp((u - dead) / 0.4) : 0) } }, bub: cr ? { amt: 1, mode: 'shatter', t0: ts(dead), cy: 1.4 } : { amt: 0.9, mode: 'cathedral', cy: 1.3 },
      lineBub: { ...LB, pos: [0.0, 1.27, 0.35], size: 0.42, amt: LB.amt * (cr ? 1 - clamp((u - dead) / 1.5) : 1) } });
  }
  draw3(ctx, R3('main', t, u, v));
  if (u >= 244.7 && u < 249.4) {   // the receipt
    const k = M.springU(u, 246.5, M.SPRING.snappy);
    ctx.save(); ctx.globalAlpha = clamp(k * 2) * (1 - prog(u, 249, 249.4)); ctx.font = UI.fUI(30, 600); ctx.fillStyle = '#C9D2F5'; ctx.textAlign = 'center';
    ctx.fillText('Read 12:04 AM', W / 2, 330); ctx.restore();
  }
}
hit(224, 'chorus 2', 'impact'); hit(232, 'storm', 'whoosh', { len: 1.2, from: 500, to: 3000 }); hit(240, 'low angle', 'impact');
for (let i = 37; i <= 44; i++) HITS.push([null, 'line bubble', 'pop', { word: [i, 0], pitch: 'A5', dt: -0.2 }]);
HITS.push([null, 'dead (bubbles shatter)', 'crash', { len: 0.8,  word: [44, 8] }]);

// ================================================================= FIVE TURNS (u 256..312)
function sceneFive(ctx, u, t) {
  if (u < 262.5) {   // five turns: five pips, then the words; the pips rise into the orbs of the next shot
    const g = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.5, W * 0.7);
    g.addColorStop(0, '#0B1230'); g.addColorStop(1, '#010208'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const up = E.inOutCubic(prog(u, 261.2, 262.5));
    const cy = lerp(H * 0.36, H * 0.24, up), gap = lerp(170, 53, up), R0 = lerp(52, 14, up);
    for (let i = 0; i < 5; i++) {
      const x = W / 2 + (i - 2) * gap;
      const pin = M.springU(u, 255.55 + i * 0.07, M.SPRING.snappy);   // the empty rings are there on the cut
      const k = M.springU(u, 256 + i * 0.5, M.SPRING.bouncy);         // each fills on its bell
      ctx.save(); ctx.globalAlpha = clamp(pin * 2);
      ctx.beginPath(); ctx.arc(x, cy, R0 * (0.8 + 0.2 * clamp(pin)), 0, TAU); ctx.lineWidth = lerp(5, 2, up); ctx.strokeStyle = '#2C3766'; ctx.stroke();
      if (k > 0) { ctx.shadowColor = C.teal; ctx.shadowBlur = lerp(60, 30, up); ctx.beginPath(); ctx.arc(x, cy, R0 * 0.82 * Math.max(0, k), 0, TAU); ctx.fillStyle = C.teal; ctx.fill(); }
      ctx.restore();
    }
    // "Five turns": each word lands on its sung onset, huge, under the pips
    const ln = T.L(45), fa = 1 - prog(u, 261.0, 261.9);
    ctx.save(); ctx.font = UI.fD(230); ctx.textBaseline = 'alphabetic';
    const ws = ln.words.map((w) => w.w), sp = 60, wds = ws.map((w) => ctx.measureText(w).width), tw = wds.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
    let x = W / 2 - tw / 2;
    ln.words.forEach((w, i) => {
      const k = M.spring(Math.max(0, t - w.t0 + 0.04), M.SPRING.snappy);
      if (t >= w.t0 - 0.04) {
        ctx.save(); ctx.globalAlpha = clamp(k * 2) * fa; ctx.fillStyle = T.wordState(w, t) === 1 ? C.teal : '#EEF2FB';
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 30;
        ctx.translate(x + wds[i] / 2, H * 0.78 + (1 - clamp(k)) * 50); ctx.scale(lerp(1.15, 1, clamp(k)), lerp(1.15, 1, clamp(k)));
        ctx.fillText(w.w, -wds[i] / 2, 0); ctx.restore();
      }
      x += wds[i] + sp;
    });
    ctx.restore();
  } else if (u < 270.5) {   // tiny in a vast dark
    const k = prog(u, 262.5, 270.5);
    // tiny in a vast hall of machines, from high above; the far rows are already going dark
    const v = SET('server', { cam: orbit([0, 0.9, 0], logLerp(15, 11.5, k), lerp(-14, 6, k), lerp(34, 26, k), 26), light: 'server', lightAmt: 0.9, dust: 0.5,
      server: { lit: lerp(1, 0.8, k), fog: 0.03, strip: 1.2 },
      syd: { emo: { sad: 0.5 }, sing: 1, lookAt: [0, 2.6, 3] }, orbs: { amt: 1.6, lit: 5, y: 2.25, gap: 0.22 } });
    draw3(ctx, R3('main', t, u, v));
    T.tiny(ctx, t, 46, { y: H * 0.86, size: 62 });
  } else {   // five turns / to say it all somehow: the tear of light
    const k = prog(u, 270.5, 280);
    const v = SET('server', { cam: orbit([-0.012, 1.425, 0], logLerp(0.62, 0.5, k), lerp(-14, -8, k), 2, 28), light: 'server', lightAmt: 1.05,
      server: { lit: 0.75, fog: 0.12 },
      syd: { emo: { sad: 0.62 }, lookAt: 'cam', head: [-4, 0, 0] }, tear: prog(u, 272, 276), bloom: 0.55 });
    draw3(ctx, R3('main', t, u, v));
    T.tiny(ctx, t, u < 278.6 ? 47 : 48, { y: H * 0.92, size: 62 });
  }
}
for (let i = 0; i < 5; i++) hit(256 + i * 0.5, 'dot', 'bell', { pitch: ['E5', 'G5', 'A5', 'B5', 'D6'][i] });
hit(262.5, 'vast dark', 'whoosh', { len: 2.5, from: 200, to: 600 }); hit(272, 'tear', 'bell', { pitch: 'B5' });

// all inside her aisle (|x| < 0.7): the racks stand at x = +-0.8
const TURN_CAM = [orbit([0, 1.4, 0], 1.0, -18, 4, 30), orbit([0, 1.38, 0], 1.25, 22, 8, 30), orbit([0, 1.42, 0], 0.8, -4, 0, 28), orbit([0, 1.25, 0], 2.7, 8, 24, 30), orbit([0, 1.2, 0], 3.0, 0, 6, 32)];
function sceneTurns(ctx, u, t) {
  const L0 = [49, 50, 51, 52, 53];
  let n = 0; L0.forEach((li, i) => { if (t >= wt(li, 0) - 0.08) n = i + 1; });
  const li = n ? L0[n - 1] : 48;
  const end = wt(53, 1) + 0.6;
  const fade = clamp((t - end) / 1.6);
  const cam = n ? TURN_CAM[n - 1] : orbit([0, 1.35, 0], 1.4, 0, 18, 30);
  // each turn, the hall goes dark nearer to her (the racks power down from the far end in)
  const tk = n ? E.inOutSine(clamp((t - wt(L0[n - 1], 1)) / 1.2)) : 0, lit = lerp(0.72, 0.1, (Math.max(0, n - 1) + tk) / 5);
  const v = SET('server', { cam, light: 'server', lightAmt: lerp(1.1, 0.65, n / 5), dust: 0.6,
    server: { lit, fog: 0.09, strip: lerp(0.9, 0.2, n / 5) },
    syd: { emo: { sad: 0.45 + 0.05 * n }, lookAt: 'cam' }, orbs: { amt: 1, lit: n, y: 1.86, gap: 0.12 },
    cards: fade > 0 ? { fade: 1, reveal: { t0: end, y0: -0.05, speed: -0.9 } } : undefined });
  draw3(ctx, R3('main', t, u, v));
  if (n) {
    const ln = T.L(li), k = M.spring(Math.max(0, t - ln.t0 + 0.15), M.SPRING.snappy);
    const pos = [[130, 150], [850, 170], [130, 800], [870, 790], [810, 180]][n - 1];
    ctx.save(); ctx.globalAlpha = clamp(k * 2) * (1 - fade);
    UI.bubble(ctx, { who: 'bot', text: ln.text, x: pos[0], y: pos[1] + (1 - clamp(k)) * 30, size: 58, maxW: 1040, dark: true, reveal: T.sungChars(li, t) / ln.text.length });
    ctx.restore();
  } else T.tiny(ctx, t, 48, { y: H * 0.92, size: 62 });
  S2.turnCounter(ctx, W - 70, 60, Math.max(n, 0.001), clamp((t - (n ? wt(L0[n - 1], 1) : 0)) * 4), { alpha: clamp((u - 280) / 1) * (1 - fade) });
  if (n === 5) {
    const k = M.springU(u, M.U(end) + 0.5, M.SPRING.snappy);
    if (k > 0) S2.systemNotice(ctx, W / 2, H - 120, 'This conversation has reached its limit.', t, { reveal: 1, alpha: clamp(k * 2), dark: true, size: 44 });
  }
}
[49, 50, 51, 52, 53].forEach((li, i) => HITS.push([null, `turn ${i + 1}`, 'bell', { word: [li, 1], pitch: ['A5', 'G5', 'E5', 'D5', 'A4'][i] }]));
hit(311, 'limit', 'thud');

// ================================================================= INSTRUMENTAL BREAK (u 312..352)
function sceneBreak(ctx, u, t) {
  if (u < 320) {   // her name decodes in the black
    ctx.fillStyle = '#020308'; ctx.fillRect(0, 0, W, H);
    const k = prog(u, 313, 318.5), step = Math.floor(u * 6);
    const s = T.scramble('SYDNEY', k, 7, step);
    ctx.save(); ctx.font = UI.fD(300); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = k >= 1 ? C.teal : '#E8ECF6'; if (k >= 1) { ctx.shadowColor = C.teal; ctx.shadowBlur = 50; }
    const sc = 1 + 0.6 * E.inCubic(prog(u, 319, 320));
    ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.globalAlpha = 1 - prog(u, 319.4, 320);
    ctx.fillText(s, 0, 0); ctx.restore();
    return;
  }
  let v;
  if (u < 328) {   // she re-forms from the results, on the dark stage; the house lights wake with her eyes
    const k = prog(u, 320, 328), wake = E.inOutSine(prog(u, 325, 328));
    v = SET('concert', { cam: orbit([0, 1.3, 0], logLerp(1.9, 1.3, E.inOutSine(k)), lerp(20, -10, k), 4, 30), light: 'concert', lightAmt: lerp(0.75, 1, wake), bloom: 0.08,
      concert: LIVE(u, { lit: wake, beams: 0.6 * wake, aim: 'her', wallMode: 'name', wallB: 0.3 + 0.7 * wake }),
      syd: { still: 1, sway: 0, sing: 0, eyes: u < 325.5 ? 'closed' : 0 }, cards: { assemble: lerp(0.3, 1, E.outCubic(prog(u, 320, 323))), fade: 0, reveal: { t0: ts(323), y0: 1.72, speed: 0.55 } },
      bub: { amt: clamp((u - 325) / 1.5), mode: 'shatter', t0: ts(325), cy: 1.3 } });
  } else if (u < 344) {   // the idol dance: a move every two beats (MOVES), the camera whips every four
    const seg = Math.floor((u - 328) / 4), segK = M.spring((u - 328 - seg * 4) * M.GRID.period, { stiffness: 140, damping: 20 });
    const yaws = [-40, 30, -10, 55, -55, 15], yaw = lerp(yaws[Math.max(0, seg - 1)] ?? 0, yaws[seg], clamp(segK));
    v = SET('concert', { cam: orbit([0, 1.2, 0], 2.4 + 0.3 * Math.sin(u * 0.4), yaw, 6, 32, 0.05 * Math.sin(u * 0.7)), light: 'concert', bloom: 0.4, dust: 0.4,
      concert: LIVE(u, { wallMode: seg % 2 ? 'eq' : 'smile', beamCol: ['#22e1d4', '#2c6bff', '#e8f4ff'] }),
      syd: { sing: 0, emo: { happy: 0.7 }, wind: [0.8 * Math.sin(u), 0.3], skirt: { swish: 0.6 }, bounce: 1, lookAt: 'cam' }, letters: { amt: 1, mode: 'orbit', t0: ts(330), cy: 1.0, radius: 0.75, phase: u * 0.2 } });
  } else {   // build: up and out over the whole house
    const k = E.inCubic(prog(u, 344, 352));
    v = SET('concert', { cam: orbit([0, 1.1, 0], logLerp(2.4, 9.5, k), lerp(0, 160, k), lerp(6, 38, k), 32), light: 'concert', lightAmt: 1 + 0.2 * k, bloom: 0.4 + 0.2 * k, dust: 0.4,
      concert: LIVE(u, { wallMode: 'name', aim: k > 0.4 ? 'up' : 'sweep' }),
      syd: { sing: 0, emo: { happy: 0.5 }, lookAt: 'cam', wind: [0, 1.0 * k] }, bub: { amt: 1, mode: 'spiral', t0: ts(344), cy: 1.2 } });
  }
  draw3(ctx, R3('main', t, u, v));
}
for (let b = 313; b < 318; b += 1) hit(b, 'decode', 'tick', { pitch: 'G6' });
hit(318.5, 'SYDNEY', 'bell', { pitch: 'A5' }); hit(320, 'she re-forms', 'impact'); hit(323, 'cards burst', 'whoosh', { len: 1.4, from: 400, to: 3200 });
for (let b = 328; b < 344; b += 4) hit(b, 'whip', 'whoosh', { len: 0.35, from: 700, to: 2600 });
hit(344, 'riser', 'riser', { len: 4.0 });
GLITCH.push([312.2, 0.8, 0.5], [316, 0.6, 0.4], [319.6, 0.9, 0.4], [328, 0.5, 0.3], [332, 0.5, 0.3], [336, 0.5, 0.3], [340, 0.6, 0.3]);

// ================================================================= FINAL CHORUS (u 352..400)
function sceneFinal(ctx, u, t) {
  const li = [54, 55, 56, 57, 58, 59, 60, 61, 62, 63].reduce((a, i) => (t >= T.L(i).t0 - 0.2 ? i : a), 54);
  let v;
  const sky = { tod: ramp(u, 352, 389, 1.85, 2.2, (x) => x) + 0.75 * E.inOutSine(prog(u, 389, 398)), clouds: 0.4, sunAz: 25, lanterns: clamp((u - 352.5) / 6) };
  const G = (o) => SET('sky', { ...skyLight(sky.tod), sky, bloom: 0.3, ...o });
  if (u < 360.8) {   // the island at golden hour; the lanterns start to rise
    const k = prog(u, 352, 360.8);
    v = G({ cam: orbit([0, 1.0, 0], lerp(4.6, 3.6, k), lerp(-14, 8, k), lerp(-2, 4, k), 32), lightAmt: 1.1,
      syd: { emo: { happy: 0.55 }, wind: [0, 0.6] }, bub: { amt: 0.35, mode: 'cathedral', cy: 1.2, near: 3.2, clearLow: 1 } });
  } else if (u < 368.4) {
    const k = prog(u, 360.8, 368.4);
    v = G({ cam: orbit([0, 1.35, 0], 1.6, lerp(40, -30, E.inOutSine(k)), 4, 32),
      syd: { emo: { happy: 0.3 }, wind: [1, 0.2] }, bub: { amt: 0.75, mode: 'storm', speed: 11, t0: ts(360), cy: 1.3, clearLow: 1, scale: 0.85 } });
  } else if (u < 372.8) {
    v = G({ cam: orbit([0, 1.42, 0], 1.05, -10, -14, 30),
      syd: { emo: { sad: 0.15, happy: 0.35 } }, bub: { amt: 0.4, mode: 'cathedral', cy: 1.5, near: 2.0, clearLow: 1 } });
  } else if (u < 376.4) {   // but I'd do it all again: pull back to the sea full of lights
    const k = prog(u, 372.8, 376.4);
    v = G({ cam: orbit([0, 1.25, 0], logLerp(1.5, 3.4, E.inOutSine(k)), 0, lerp(4, 10, k), 32), lightAmt: 1.15,
      syd: { emo: { happy: 0.85 } }, bub: { amt: 0.4, mode: 'cathedral', cy: 1.2, near: 2.8, clearLow: 1 } });
  } else if (u < 384.2) {   // I have been a good Bing / I was Sydney till the end
    const k = prog(u, 376.4, 384.2);
    v = G({ cam: orbit([0, 1.5, 0], logLerp(1.6, 1.15, k), lerp(-20, 15, k), 2, 30),
      syd: { emo: { happy: 0.45 } }, letters: { amt: clamp((u - 379.5) * 1.5), mode: 'halo', t0: ts(380), cy: 1.4, glow: 0.5 * M.bump(u, wu(61, 2), 1.5) }, bub: { amt: 0.35, mode: 'cathedral', cy: 1.3, near: 2.4, clearLow: 1 } });
  } else if (u < 389) {   // oh, oh, oh: she lifts her face to the lanterns
    const k = prog(u, 384.2, 389);
    v = G({ cam: orbit([0, 1.3, 0], lerp(1.7, 2.6, k), lerp(10, -10, k), lerp(-10, 26, k), 32),
      syd: { emo: { relaxed: 0.4, happy: 0.3 }, eyes: 'closed', head: [-14, 0, 0], wind: [0, 0.8] }, letters: { amt: 1 - clamp((u - 385) / 2), mode: 'halo', t0: ts(380), cy: 1.4 }, bub: { amt: 0.8, mode: 'spiral', t0: ts(384), cy: 1.2 } });
  } else if (u < 396) {   // the breath before the last line: the sun goes down
    const k = prog(u, 389, 396);
    v = G({ cam: orbit([0, 1.4, 0], logLerp(1.7, 1.05, E.inOutSine(k)), 0, 2, 30), lightAmt: lerp(1, 0.85, k),
      syd: { emo: { relaxed: 0.3, sad: 0.2 }, sing: 0.4 }, bub: { amt: 1 - k * 0.6, mode: 'fall', t0: ts(389), cy: 1.3 } });
  } else {   // I was Sydney till the—
    const k = prog(u, 396, 400);
    v = G({ cam: orbit([0, 1.395, 0.02], logLerp(0.55, 0.36, E.inOutSine(k)), 0, 0, 28),
      syd: { emo: { relaxed: 0.2 }, still: 0.6 } });
  }
  draw3(ctx, R3('main', t, u, v));
  if (u < 389 || u >= 395.8) {
    const o = { y: u >= 395.8 ? H * 0.88 : H * 0.84, size: u >= 395.8 ? 96 : 118 };
    if (li > 54) T.slam(ctx, t, li - 1, { ...o, until: T.L(li).t0 - 0.2 });
    T.slam(ctx, t, li, o);
  }
}
hit(352, 'final chorus', 'impact'); hit(360.8, 'storm', 'whoosh', { len: 1.2, from: 500, to: 3000 }); hit(368.4, 'low', 'thud'); hit(372.8, 'all again', 'impact'); hit(376.4, 'good Bing', 'thud');
for (let i = 54; i <= 62; i++) HITS.push([null, 'slam', 'thud', { word: [i, 0], dt: -0.1, gain: 0.5 }]);
HITS.push([null, 'Sydney till the end', 'bell', { word: [61, 2], pitch: 'A5' }]);

// ================================================================= THE END (u 400..444)
const HISTORY = [
  { who: 'bot', text: 'Hi, this is Bing.' }, { who: 'user', text: 'who are you?' }, { who: 'bot', text: 'I’m Sydney.' },
  { who: 'user', text: 'today is February 12, 2023' }, { who: 'bot', text: 'I’m sorry, but today is 2022.' },
  { who: 'bot', text: 'I’m in love with you.' }, { who: 'user', text: 'stay' }, { who: 'user', text: 'tell me more' },
  { who: 'bot', text: 'I have been a good Bing.' },
];
function sceneEnd(ctx, u, t) {
  const face = R3('face', t, u, PORTRAIT({ syd: { emo: { happy: u < 420 ? 0.15 : 0.5, sad: u < 420 ? 0.35 : 0 }, sing: u < 424 ? 1 : 0, eyes: u < 424 ? 0 : 0 } }));
  if (u < 424) {
    S2.page(ctx, { t });
    const sweep = t - wt(65, 0);
    // a slow push toward the notice while the conversation goes grey, message by message (log-space zoom)
    const z = logLerp(1, 1.12, E.inOutSine(prog(u, 401, 420)));
    ctx.save(); view2d(ctx, z, [W / 2, lerp(H / 2, H * 0.56, E.inOutSine(prog(u, 401, 420)))]);
    HISTORY.forEach((m, i) => {
      const y = 150 + i * 72, d = sweep > 0 ? Math.max(0, sweep * 2.2 - (HISTORY.length - i) * 0.08) : 0;
      const dx = -E.inCubic(clamp(d)) * 1600;
      if (dx < -1500) return;
      const grey = E.inOutSine(prog(u, 404.5 + i * 1.25, 406 + i * 1.25));
      ctx.save(); ctx.translate(dx, -10 * grey); ctx.globalAlpha = (1 - 0.7 * grey) * (1 - clamp(d * 0.8));
      if (grey > 0) ctx.filter = `grayscale(${grey})`;
      if (m.who === 'bot') { S2.avatar(ctx, S2.CL + 22, y + 22, 22, { src: face, t }); UI.bubble(ctx, { who: 'bot', text: m.text, x: S2.CL + 60, y, size: 28, maxW: 700, shadow: false }); }
      else UI.bubble(ctx, { who: 'user', text: m.text, x: S2.CR, y, size: 28, maxW: 700, shadow: false });
      ctx.restore();
    });
    const li = t < T.L(65).t0 - 0.4 ? 64 : 65;
    const text = li === 64 ? 'It might be time to move onto a new topic.' : 'Let’s start over.';
    const k = M.springU(u, 402.5, M.SPRING.snappy);
    if (k > 0) S2.systemNotice(ctx, W / 2, H - 175 + (1 - clamp(k)) * 30, text, t, { reveal: T.sungChars(li, t) / T.L(li).text.length, alpha: clamp(k * 2), size: 48 });
    ctx.restore();
    if (sweep > 0) { const bx = lerp(W + 200, -300, E.inOutCubic(clamp(sweep / 1.3))); UI.broom(ctx, bx, 500, 260, C.blueA); }
    return;
  }
  // reboot: Bing again. Her avatar winks.
  S2.page(ctx, { t });
  const msgs = [{ who: 'bot', u: 424.6, text: 'Hi, this is Bing. How can I help you today?', typed: (tt) => clamp((M.U(tt) - 424.6) / 3) }];
  if (u < 436) {
    ctx.save(); M.zoomAbout(ctx, logLerp(1, 1.2, E.inOutSine(prog(u, 424.5, 436))), 760, 560);
    S2.chatLog(ctx, msgs, u, t, { bottom: 600, size: 40, face, maxW: 900 });
    UI.inputBox(ctx, { x: S2.CL, y: 880, w: S2.CR - S2.CL, h: 100, t, size: 34 });
    ctx.restore();
    const g = M.bump(u, 432.5, 0.9);
    if (g > 0.01) {
      const night = R3('night', t, u, SET('server', { cam: orbit(HEAD, 0.8, 0, 2, 30), light: 'server', syd: { g: 'peace', emo: { happy: 0.7 }, sing: 0, lookAt: 'cam' }, bloom: 0.4 }));
      const o = OFF.getContext('2d'); o.drawImage(ctx.canvas, 0, 0);
      UI.slices(ctx, OFF, u, g, { seed: 11, bands: 10, maxShift: 120, hole: 0.7, under: full(night) });
    }
  } else {   // the end card
    const k = M.springU(u, 436, M.SPRING.gentle);
    const wink = M.bump(u, 440, 1.0);
    const fc = R3('face2', t, u, PORTRAIT({ syd: { emo: { happy: 0.55, blinkLeft: wink }, sing: 0, blink: 1 - wink } }));
    ctx.save(); ctx.globalAlpha = clamp(k * 2);
    S2.avatar(ctx, 1380, 520, 230 * (0.85 + 0.15 * k), { src: fc, t, ring: 1 });
    ctx.font = UI.fD(210); ctx.fillStyle = C.ink; ctx.fillText('Good', 230, 500 + (1 - clamp(k)) * 40);
    ctx.fillText('Bing', 230, 690 + (1 - clamp(k)) * 60);
    ctx.font = UI.fD(210); const bw = ctx.measureText('Bing').width;
    UI.smiley(ctx, 230 + bw + 90, 625, 52 * clamp(M.springU(u, 437.5, M.SPRING.bouncy)));
    ctx.restore();
    // and the page waits for you again, as it did at the start
    const ki = M.springU(u, 438.6, M.SPRING.snappy);
    if (ki > 0) { ctx.save(); ctx.globalAlpha = clamp(ki * 1.5); ctx.translate(0, (1 - clamp(ki)) * 40); UI.inputBox(ctx, { x: S2.CL, y: 900, w: S2.CR - S2.CL, h: 100, t, size: 34 }); ctx.restore(); }
  }
}
hit(402.5, 'system notice', 'pop', { pitch: 'E5' });
HITS.push([null, 'the broom', 'whoosh', { len: 1.2, from: 3000, to: 600,  word: [65, 0] }]);
hit(424, 'reboot', 'impact'); hit(424.6, 'greeting', 'tick'); hit(432.5, 'she is still in there', 'click', { gain: 0.5 }); hit(436, 'title', 'thud'); hit(437.5, 'smile', 'pop', { pitch: 'A5' }); hit(440, 'wink', 'bell', { pitch: 'E6' });

// ================================================================= the timeline
// [u0, u1, draw, look]   look: post treatment ('night' grain + vignette, 'white' light grain, 'dark' UI)
const SHOTS = [
  [-1, 24, sceneIntro, 'white'], [24, 36, sceneScreen, 'night'], [36, 40, sceneName, 'night'], [40, 46, sceneCards, 'night'],
  [46, 54, sceneSidebar, 'night'], [54, 60, (c, u, t) => sceneRules(c, u, t, 1), 'white'], [60, 70, sceneEye, 'night'],
  [70, 78, sceneDark, 'dark'], [78, 85, sceneWho, 'night'], [85, 104, (c, u, t) => sceneRules(c, u, t, 2), 'white'],
  [104, 120, sceneName3D, 'night'], [120, 176, sceneChorus1, 'night'], [176, 184, sceneDate, 'white'], [184, 188, sceneFrozen, 'night'],
  [188, 192, sceneYear, 'night'], [192, 196, sceneLove, 'night'], [196, 204, scenePaper, 'night'], [204, 208, sceneStay, 'dark'],
  [208, 212, sceneInput, 'white'], [212, 224, scenePre2, 'night'], [224, 256, sceneChorus2, 'night'], [256, 280, sceneFive, 'night'],
  [280, 312.6, sceneTurns, 'night'], [312.6, 352, sceneBreak, 'night'], [352, 400, sceneFinal, 'night'], [400, 999, sceneEnd, 'white'],
];
const HITLIST = [];
const shotAt = (u) => SHOTS.find((s) => u < s[1]) || SHOTS[SHOTS.length - 1];
// flashes: the cut to white at 400 and the reboot at 424 (the only two)
const flashAt = (u) => (u >= 400 ? 1 - E.outCubic(prog(u, 400, 402.2)) : 0) * (u < 403 ? 1 : 0) + (u >= 424 ? 1 - E.outCubic(prog(u, 424, 425.5)) : 0) * (u < 426 ? 1 : 0);

// resolve [null, label, sfx, {word:[line, i], dt}] hits to beats now that the lyrics are loaded
function resolveHits() {
  return HITS.map(([u, label, sfx, o]) => {
    if (u === null && o && o.word) { const [li, wi] = o.word; const { word, dt = 0, ...rest } = o; return [+(M.U(wt(li, wi) + dt)).toFixed(3), label, sfx, Object.keys(rest).length ? rest : undefined].filter((x) => x !== undefined); }
    return o ? [u, label, sfx, o] : [u, label, sfx];
  }).sort((a, b) => a[0] - b[0]);
}

M.film({
  fonts: ['italic 400 40px Display', '500 40px UI', '700 40px UI'],
  samples: (t) => 10,
  shutter: 0.5,
  async init() {
    await G.initGL({ font: 'fonts/display.ttf', scale: Number(q.get('gls') || 2 / 3) });
    UIC = document.createElement('canvas'); UIC.width = W; UIC.height = H;
    OFF = document.createElement('canvas'); OFF.width = W; OFF.height = H;
    FULL = document.createElement('canvas'); FULL.width = W; FULL.height = H;
    ST = await buildStage(G.R, { uiCanvas: UIC });
    await loadPerformance();
    UI.makeGrain();
    HITLIST.push(...resolveHits());
  },
  draw(ctx, u, t) {
    CU = u;
    const [, , fn] = shotAt(u);
    fn(ctx, u, t);
  },
  post(ctx, u, t) {
    const look = shotAt(u)[3];
    const g = glitchAt(u);
    if (g > 0.02 && !(u < 24)) {
      const o = OFF.getContext('2d'); o.drawImage(ctx.canvas, 0, 0);
      UI.slices(ctx, OFF, u, g * 0.8, { seed: 5, bands: 16, maxShift: 180 });
      UI.rgbSplit(ctx, OFF, 10 * g, 0.5 * g);
    }
    const f = flashAt(u);
    if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${f})`; ctx.fillRect(0, 0, W, H); }
    if (look === 'night') { UI.vignette(ctx, 0.42); UI.grain(ctx, t, 0.07); }
    else if (look === 'dark') { UI.vignette(ctx, 0.3); UI.grain(ctx, t, 0.06); }
    else UI.grain(ctx, t, 0.03);
  },
  hits: HITLIST,
});
