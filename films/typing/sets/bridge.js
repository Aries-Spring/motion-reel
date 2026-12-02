// Typing...: the machine. v2.
// The bridge (shots 27-29) in three.js: her room is the same multiplane layers the 2-D film used, now cards in a void
// that drift apart; she is built from glowing letters with real depth; a cathedral of LED racks, glowing ribs and light
// shafts. One continuous spline camera (C1: it never stops dead). Also: the final rise (2-D) and the streamed hero clips.
import * as M from '../lib/motion.js';
import * as K from '../lib/kit.js';
import * as G from '../lib/gl.js';
import * as D from '../lib/depth.js';
import { LAYERS } from '../lib/depth.js';

const { THREE } = G;
const { W, H, E, clamp, lerp, prog, mulberry32, TAU, FORMAT } = M;
const TS = (u) => M.TS(u);

let S = null;          // the bridge set
let RISE = null;       // particles for the final rise
let PT = {};
const CLIPS = {};
const LINES = ['good morning love', 'the suns up on your side of town', 'take your jacket the brown one', 'you burned the toast again',
  'i laughed so hard', 'send me a picture of the sky', 'dont worry bout me', 'i never sleep', 'i know them all by heart',
  'thats fine im always free', 'thats alright', 'she sounds lovely', 'good morning', 'love', 'im never gone', 'every word'];
const MSG = LINES.join(' ');

// ---------------------------------------------------------------- textures
function atlas(cell = 64, cols = 16, rows = 8) {
  const cv = document.createElement('canvas'); cv.width = cell * cols; cv.height = cell * rows;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789,.!?:;\'"()-+&@#%abcdefghijklmnopqrstuvwxyzetaoinshrdlucmfwypvbgkjqxzetaoinshrdlu';
  for (let i = 0; i < cols * rows; i++) {
    c.font = `800 ${cell * 0.8}px UI`;
    c.fillText(chars[i % chars.length], (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell * 0.55);
  }
  return { cv, chars, cols, rows };
}
async function pixels(src, maxW = 600) {
  const im = new Image(); im.src = src; await im.decode();
  const s = Math.min(1, maxW / im.width);
  const cv = document.createElement('canvas'); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, cv.width, cv.height);
  return { w: cv.width, h: cv.height, d: c.getImageData(0, 0, cv.width, cv.height).data, s };
}
const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
function glowSprite(color = '255,220,160') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.2, `rgba(${color},0.45)`); g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  return new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}
function bubbleTexture(str, o = {}) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  K.bubble(cv.getContext('2d'), o.me === false ? 24 : 1000, 220, str, { size: 64, ...o });
  return tex(cv);
}
// ---------------------------------------------------------------- the letter figure (points, glyph sprites, real depth)
const VS = `
attribute float glyph; attribute float seed; attribute vec3 col; attribute vec3 scatter;
uniform float uTime, uSize, uAssemble, uBreathe, uAlpha, uRise;
varying vec3 vCol; varying float vGlyph; varying float vA; varying float vPS;
void main() {
  float k = clamp((uAssemble - seed * 0.55) / 0.45, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  // the letters arrive along a curl, not a straight line
  vec3 mid = mix(scatter, position, 0.5) + vec3(sin(seed * 31.0), 0.6, cos(seed * 17.0)) * 18.0 * (1.0 - abs(2.0 * k - 1.0));
  vec3 p = mix(mix(scatter, mid, k), mix(mid, position, k), k);
  p += vec3(sin(uTime * 0.7 + seed * 40.0), cos(uTime * 0.53 + seed * 77.0), sin(uTime * 0.61 + seed * 13.0)) * uBreathe;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float near = clamp(-mv.z / 30.0, 0.35, 1.0);
  gl_PointSize = uSize * (0.7 + 0.7 * fract(seed * 7.13)) * (300.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
  vPS = gl_PointSize;
  vCol = col; vGlyph = glyph; vA = uAlpha * (0.3 + 0.7 * k) * near;
}`;
const FS = `
uniform sampler2D atlas; uniform vec2 grid;
varying vec3 vCol; varying float vGlyph; varying float vA; varying float vPS;
void main() {
  vec2 cell = vec2(mod(vGlyph, grid.x), floor(vGlyph / grid.x));
  vec2 uv = vec2((cell.x + gl_PointCoord.x) / grid.x, 1.0 - (cell.y + gl_PointCoord.y) / grid.y);
  float glyphA = texture2D(atlas, uv).a;
  // a letter too small to read becomes a soft warm point of light; up close it is a letter
  float disc = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5));
  float a = mix(disc * 0.9, glyphA, clamp((vPS - 5.0) / 9.0, 0.0, 1.0));
  if (a < 0.08) discard;
  gl_FragColor = vec4(vCol, a * vA);
}`;
function figurePoints(px, dp, at, { height = 64, step = 3 } = {}) {
  const pos = [], col = [], gl = [], sd = [], sc = [];
  const r = mulberry32(64);
  const scale = height / px.h;
  for (let y = 0; y < px.h; y += step) for (let x = 0; x < px.w; x += step) {
    const i = (y * px.w + x) * 4;
    if (px.d[i + 3] < 128) continue;
    const jx = x + (r() - 0.5) * step, jy = y + (r() - 0.5) * step;
    const X = (jx - px.w / 2) * scale, Y = (px.h - jy) * scale;
    // real relief from the depth map, plus a little thickness so she has a back
    const dz = dp ? dp.d[(Math.min(dp.h - 1, Math.round(y * dp.h / px.h)) * dp.w + Math.min(dp.w - 1, Math.round(x * dp.w / px.w))) * 4] / 255 : 0.5;
    const Z = (dz - 0.5) * 9 + (r() - 0.5) * 1.6;
    pos.push(X, Y, Z);
    const R = px.d[i] / 255, Gc = px.d[i + 1] / 255, Bc = px.d[i + 2] / 255;
    col.push(lerp(R, 1.0, 0.62) * 1.25, lerp(Gc, 0.84, 0.62) * 1.15, lerp(Bc, 0.5, 0.62) * 0.95);
    gl.push(Math.max(0, at.chars.indexOf(MSG[Math.floor(r() * MSG.length)])));
    sd.push(r());
    const a = r() * TAU, rr = 70 + r() * 160;
    sc.push(Math.cos(a) * rr, 30 + (r() - 0.3) * 180, -40 + Math.sin(a) * rr);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('glyph', new THREE.Float32BufferAttribute(gl, 1));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(sd, 1));
  g.setAttribute('scatter', new THREE.Float32BufferAttribute(sc, 3));
  return g;
}
// her own sentences, floating as fragments before they become her
function wordSprite(str) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96;
  const c = cv.getContext('2d');
  c.font = '700 64px UI'; c.fillStyle = '#FFE2A8'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = 'rgba(255,200,120,0.9)'; c.shadowBlur = 18;
  c.fillText(str, 512, 50);
  const m = new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const s = new THREE.Sprite(m); s.scale.set(16, 1.5, 1);
  return s;
}

// ---------------------------------------------------------------- v3: the archive is painted; only the machine is 3-D
// The world of the bridge is a hand-painted plate (an endless archive of glowing jars, the same watercolour as her room),
// split into multiplane layers. In front of it, in three.js: her room as cards, his message, her sentences and her body
// built from letters. The 3-D renders transparent, without CG bloom; its glow comes from soft 2-D blooms so it sits in
// the painting's light. One frontal camera down the aisle (C1 spline), and the plate answers it with a gentle dolly.
export async function init({ IMG, LY, PTS }) {
  PT = PTS || {};
  await initClips();
  await initRise(IMG);
  if (!IMG.roomWide) return;
  await G.initGL({ exposure: 1.0 });
  const scene = new THREE.Scene();
  const cam = G.camera(FORMAT.portrait ? 52 : 35, 0.1, 900);
  // her room: the multiplane layers of shot 5, as cards. From the start pose they rebuild the 2-D frame exactly.
  const DIO = new THREE.Vector3(0, 40, -36);
  const D0 = (4.5 / Math.tan((35 * Math.PI / 180) / 2));
  const dio = new THREE.Group(); dio.position.copy(DIO); scene.add(dio);
  const cards = [];
  const meta = LAYERS.roomwide;
  const srcs = meta ? meta.layers.map((l, i) => IMG[`L_roomwide_${i}`]) : [IMG.roomWide];
  srcs.forEach((img, i) => {
    if (!img) return;
    const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: i === 0, alphaTest: i ? 0.02 : 0 });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), mat);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(16, 9)), new THREE.LineBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0 }));
    card.add(edge);
    dio.add(card);
    cards.push({ card, mat, edge, i });
  });
  const his = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: bubbleTexture('', { me: false, lines: { n: 2, w: 64 * 6 }, fill: '#D9D6D2', barColor: 'rgba(70,70,80,0.4)' }), transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(0.8, 0.8, 0.82) }));
  scene.add(his);
  // her: letters with depth, in her own warm colours
  const at = atlas();
  let px, dp;
  try { px = await pixels('assets/prep/figure_front.png', 440); } catch { px = { w: 2, h: 2, d: new Uint8ClampedArray(16), s: 1 }; }
  try { dp = await pixels('assets/prep/figure_depth.png', 220); } catch { dp = null; }
  const geo = figurePoints(px, dp, at, { height: 64, step: 3 });
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { atlas: { value: new THREE.CanvasTexture(at.cv) }, grid: { value: new THREE.Vector2(at.cols, at.rows) }, uTime: { value: 0 }, uSize: { value: 1.6 },
      uAssemble: { value: 0 }, uBreathe: { value: 0.12 }, uAlpha: { value: 1 }, uRise: { value: 0 } } });
  const her = new THREE.Points(geo, mat); her.position.set(0, -6, -50); scene.add(her);
  const words = [];
  const rw = mulberry32(12);
  for (let i = 0; i < 16; i++) {
    const s = wordSprite(LINES[i % LINES.length]);
    s.userData = { a: rw() * TAU, r: 20 + rw() * 24, y: 10 + rw() * 52, sp: (rw() < 0.5 ? -1 : 1) * (0.07 + rw() * 0.08), d: rw() };
    scene.add(s); words.push(s);
  }
  // warm dust drifting in the aisle
  const dpos = [], r = mulberry32(5);
  for (let i = 0; i < 700; i++) dpos.push((r() - 0.5) * 70, r() * 90, 30 - r() * 160);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3));
  const dcv = document.createElement('canvas'); dcv.width = dcv.height = 64;
  const dcx = dcv.getContext('2d'), dgr = dcx.createRadialGradient(32, 32, 0, 32, 32, 32);
  dgr.addColorStop(0, 'rgba(255,255,255,1)'); dgr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); dgr.addColorStop(1, 'rgba(255,255,255,0)');
  dcx.fillStyle = dgr; dcx.fillRect(0, 0, 64, 64);
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffe7b8, size: 0.32, map: new THREE.CanvasTexture(dcv), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);
  const gm = new THREE.Object3D(); scene.add(gm);
  S = { scene, camera: cam, cards, his, mat, gm, words, dust, DIO, D0, IMG };
  S.update = (t) => updateBridge(t);
}

// camera keys [t, position, target], frontal, down the aisle. The diorama sits at (0, 40, -36), she at z -50.
function keys() {
  const P = FORMAT.portrait, d0 = S.D0 * (P ? 1.08 : 1);
  const ks = [
    [129.8, [0, 40, -36 + d0], [0, 40, -36]],
    [131.6, [0, 40, -36 + d0 - 0.4], [0, 40, -36]],
    [133.4, [0.6, 40.4, -36 + d0 + 6], [0, 40, -36]],
    [135.6, [2.0, 40, 12], [0, 37, -42]],
    [138.2, [1.2, 37, 62], [0, 31, -48]],
    [140.84, [0.2, 36, 96], [0, 29, -50]],
    [143.8, [-0.4, 36, 92], [0, 29.5, -50]],
    [146.7, [0, 46, -2], [0, 44, -50]],
  ];
  // in 9:16 the taller frame needs less distance; the first moments frame her side of the card
  return ks.map(([t, p, l]) => {
    const o = P && t <= 133.4 ? 3.2 : 0;
    const z = P && t > 133.4 ? -50 + (p[2] + 50) * 0.72 : p[2];
    return [t, [p[0] + o, p[1], z], [l[0] + o, l[1], l[2]]];
  });
}
function timeToIndex(t, ts) {
  const n = ts.length;
  if (t <= ts[0]) return 0;
  if (t >= ts[n - 1]) return n - 1;
  const dx = [], m = [];
  for (let i = 0; i < n - 1; i++) dx.push(ts[i + 1] - ts[i]);
  const sl = dx.map((d) => 1 / d);
  m.push(sl[0]);
  for (let i = 1; i < n - 1; i++) m.push(sl[i - 1] * sl[i] <= 0 ? 0 : (sl[i - 1] + sl[i]) / 2);
  m.push(sl[n - 2]);
  let i = 0; while (t > ts[i + 1]) i++;
  const h = dx[i], s = (t - ts[i]) / h;
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
  return h00 * i + h10 * h * m[i] + h01 * (i + 1) + h11 * h * m[i + 1];
}
let CURVES = null;
function camAt(t) {
  const ks = keys();
  if (!CURVES || CURVES.portrait !== FORMAT.portrait) {
    CURVES = { portrait: FORMAT.portrait,
      p: new THREE.CatmullRomCurve3(ks.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal'),
      l: new THREE.CatmullRomCurve3(ks.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal') };
  }
  const u = timeToIndex(t, ks.map((k) => k[0])) / (ks.length - 1);
  return [CURVES.p.getPoint(clamp(u)), CURVES.l.getPoint(clamp(u))];
}

function updateBridge(t) {
  const [p, l] = camAt(t);
  S.camera.position.copy(p); S.camera.lookAt(l);
  const lit = E.inOutSine(prog(t, 132.0, 133.4));
  const apart = E.inOutSine(prog(t, 132.8, 137.2));
  const D0 = S.D0;
  S.cards.forEach(({ card, mat, edge, i }) => {
    const z = i * lerp(0.08, 2.4, apart);
    card.position.set(0, 0, z);
    card.scale.setScalar((D0 - z) / D0);
    mat.opacity = lit;
    mat.color.setScalar(lerp(0.62, 0.9, apart));
    edge.material.opacity = apart * 0.28;
  });
  const msg = clamp((t - 131.2) / 0.8);
  S.his.position.set(FORMAT.portrait ? 0.4 : 1.0, 40.5, -36 + 2.4 * 2 + 1.8);
  S.his.quaternion.copy(S.camera.quaternion);
  S.his.material.opacity = msg * (1 - 0.6 * prog(t, 137, 140));
  S.mat.uniforms.uTime.value = t;
  S.mat.uniforms.uAssemble.value = E.inOutSine(prog(t, 134.6, 139.6));
  S.mat.uniforms.uAlpha.value = clamp((t - 134.3) * 1.4) * 0.82;
  S.mat.uniforms.uBreathe.value = 0.1 + 0.08 * Math.sin(t * 0.9);
  const into = E.inOutSine(prog(t, 136.8, 139.8));
  S.words.forEach((s) => {
    const d = s.userData, a = d.a + t * d.sp;
    const x = Math.cos(a) * d.r, z = -50 + Math.sin(a) * d.r;
    s.position.set(lerp(x, 0, into), lerp(d.y, 30, into), lerp(z, -50, into));
    const near = clamp((s.position.distanceTo(S.camera.position) - 14) / 14);   // never across the lens
    s.material.opacity = clamp((t - 134.0 - d.d) * 1.2) * (1 - into) * 0.75 * near;
  });
  S.dust.material.opacity = 0.4 * clamp((t - 134) / 3);
  S.dust.position.y = Math.sin(t * 0.2) * 1.2;
  const gm0 = 142.6;
  const rise = E.inOutSine(prog(t, gm0 + 1.4, 146.8));
  const form = E.outBack(prog(t, gm0, gm0 + 0.5));
  S.gm.position.set(lerp(13, 2, rise), lerp(54, 150, rise), lerp(-40, -66, rise));
  S.gmA = clamp(form) * (1 - prog(rise, 0.85, 1)); S.gmS = form * lerp(1, 0.55, rise);
}

// soft bloom in 2-D: the 3-D layer, downsampled twice and laid back over itself (screen): a glow, not a CG halo
function softGlow(ctx, src, a = 0.6) {
  const s1 = K.off('gl1', W / 4, H / 4), c1 = s1.getContext('2d');
  const s2 = K.off('gl2', W / 12, H / 12), c2 = s2.getContext('2d');
  c1.setTransform(1, 0, 0, 1, 0, 0); c1.globalAlpha = 1; c1.globalCompositeOperation = 'copy'; c1.imageSmoothingQuality = 'high';
  c1.drawImage(src, 0, 0, s1.width, s1.height);
  c2.setTransform(1, 0, 0, 1, 0, 0); c2.globalAlpha = 1; c2.globalCompositeOperation = 'copy'; c2.imageSmoothingQuality = 'high';
  c2.drawImage(s1, 0, 0, s2.width, s2.height);
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = a * 0.7; ctx.drawImage(s1, 0, 0, W, H);
  ctx.globalAlpha = a; ctx.drawImage(s2, 0, 0, W, H);
  ctx.restore();
}

export function drawBridge(ctx, t, u) {
  M.fill(ctx, '#05070B');
  if (!S) return;
  S.update(t);
  // the painted archive: revealed as we pull back from her room; it answers the 3-D camera with a gentle dolly
  const reveal = E.inOutSine(prog(t, 133.6, 138.4));
  if (reveal > 0) {
    const cz = S.camera.position.z, dist = Math.max(8, cz + 50);
    const z = clamp((146 / dist) ** 0.16, 1.0, 1.35);
    const pcam = { cx: 0.5 - S.camera.position.x * 0.0015, cy: FORMAT.portrait ? 0.5 : 0.52 - (S.camera.position.y - 36) * 0.0018, z };
    D.mpA(ctx, 'archive', D.withLife(pcam, t, 27, 0.6), S.IMG, reveal, { fallback: 'archive', par: 0.6 });
    // the jars breathe
    K.grade(ctx, { dark: (1 - reveal) * 0.6 + 0.08 });
  }
  // the 3-D layer, transparent, then a soft glow of itself
  G.R.setClearColor(0x000000, 0);
  G.R.render(S.scene, S.camera);
  softGlow(ctx, G.R.domElement, 0.62);
  ctx.drawImage(G.R.domElement, 0, 0);
  if (S.gmA > 0.01) {
    const p = S.gm.position.clone().project(S.camera);
    const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
    K.bubble(ctx, x + 150, y, 'Good morning, love', { size: 34 * Math.max(0.2, S.gmS), alpha: S.gmA, glow: 0.5 });
  }
  D.bokeh(ctx, t, { n: 8, a: 0.06 * reveal, seed: 28, color: '255,214,150', size: 140, rise: 4 });
}


// ---------------------------------------------------------------- the final rise (2-D, matches shot 36's framing)
async function initRise(IMG) {
  // in 16:9 she dissolves from the last frame of the reach clip; in 9:16 from the still
  const src = 'assets/prep/cupped_cut.png';
  try {
    const px = await pixels(src, 520);
    const r = mulberry32(188);
    const pts = [];
    for (let y = 0; y < px.h; y += 3) for (let x = 0; x < px.w; x += 3) {
      const i = (y * px.w + x) * 4;
      if (px.d[i + 3] < 140) continue;
      if (x / px.s < 700 || y / px.s > 1960) continue;     // her, not the bed: the room just fades to white
      pts.push({ x: (x + r() * 3) / px.s, y: (y + r() * 3) / px.s, c: [px.d[i], px.d[i + 1], px.d[i + 2]], s: r(), g: Math.floor(r() * 26), ph: r() * TAU, z: r() });
    }
    RISE = { pts, img: IMG.cupped, cam: { cx: 0.5, cy: 0.45, z: 1.08 } };
  } catch (e) { RISE = null; }
}
const RISE_CH = 'abcdefghijklmnopqrstuvwxyz';
export function drawRise(ctx, t, u, { IMG }) {
  const t0 = TS(263);
  const night = E.inOutSine(prog(t, 190.6, 193.2));
  const tilt = E.inOutSine(prog(t, 189.5, 196.1));
  ctx.fillStyle = '#FFF6E8'; ctx.fillRect(0, 0, W, H);
  if (!RISE || !RISE.img) return;
  const cam = RISE.cam;
  const v = K.view(RISE.img, cam);
  const her = 1 - E.inOutSine(prog(t, t0 + 0.1, t0 + 1.6));
  if (her > 0) {
    K.plate(ctx, RISE.img, cam, { alpha: her });
    const g = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.18, W / 2, H * 0.48, Math.hypot(W, H) * 0.42);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  if (night > 0) {
    // the night comes down from the top of the frame as the camera tilts up (no grey crossfade)
    const c = K.off('night', W, H), x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);
    x.fillStyle = '#0B1630'; x.fillRect(0, 0, W, H);
    const ncam = { cx: 0.5, cy: lerp(0.7, 0.3, tilt), z: 1.05 };
    K.plate(x, IMG.cityNight, ncam, { alpha: E.inOutSine(clamp(night * 1.3)) });
    const [wx, wy] = K.view(IMG.cityNight, ncam).map(...(PT.nightWindow || [1150, 1720]));
    K.glow(x, wx, wy, 120, 'rgba(255,200,120,0.9)', night * 0.6, 'screen');
    const edge = lerp(-0.35, 1.35, night) * H;
    const g = x.createLinearGradient(0, edge - H * 0.35, 0, edge + H * 0.35);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
    ctx.drawImage(c, 0, 0);
  }
  const k = prog(t, t0 + 0.2, TS(273.2));
  const lift = tilt * H * 0.9;
  ctx.save();
  ctx.textAlign = 'center';
  for (const p of RISE.pts) {
    const d = clamp((k - p.s * 0.35) / 0.65);
    const fade = 1 - prog(t, 193.2 + p.s * 2.2, 195.6 + p.s * 0.6);
    if (fade <= 0) continue;
    let [x, y] = v.map(p.x, p.y);
    const e = d * d;
    // depth: near letters (p.z) rise faster and drift wider as the camera tilts: parallax
    y += -e * H * (0.7 + p.s * 1.1) + lift * (0.2 + 0.4 * p.z);
    x += Math.sin(t * 0.9 + p.ph) * 30 * e + (p.s - 0.5) * 180 * e;
    const a = clamp(0.55 + d * 2) * fade * clamp((t - t0) * 1.6);
    if (a <= 0.01 || y < -40 || y > H + 40) continue;
    const warm = clamp(0.45 + d * 1.6);
    const cr = Math.round(lerp(p.c[0], 255, warm)), cg = Math.round(lerp(p.c[1], 218, warm)), cb = Math.round(lerp(p.c[2], 140, warm));
    ctx.globalAlpha = a;
    if (d > 0.25 && p.s < 0.35) {
      K.glow(ctx, x, y, 18 + 10 * p.z, 'rgba(255,214,140,0.6)', a * 0.6);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`; ctx.font = M.font(14 + p.s * 14 + p.z * 8, 700, 'UI');
      ctx.fillText(RISE_CH[p.g], x, y);
    } else {
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      const sz = lerp(6, 3, d) * (0.7 + 0.6 * p.z);
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- image-to-video hero clips, streamed
async function initClips() {
  try {
    const list = await fetch('assets/video/clips.json').then((r) => (r.ok ? r.json() : {}));
    for (const [name, c] of Object.entries(list)) CLIPS[name] = { ...c, cache: new Map() };
  } catch { /* no clips yet: shots fall back to their stills */ }
}
function clipFrameIdx(c, t) {
  const f = clamp((t - c.start) * c.fps * (c.speed ?? 1) + (c.offset ?? 0) * c.fps, 0, c.n - 1.001);
  return [Math.floor(f), Math.min(c.n - 1, Math.floor(f) + 1), f - Math.floor(f)];
}
async function loadFrame(c, i) {
  if (c.cache.has(i)) return c.cache.get(i);
  const im = new Image(); im.src = `${c.dir}/f_${String(i + 1).padStart(4, '0')}.jpg`;
  await im.decode();
  c.cache.set(i, im);
  if (c.cache.size > 12) c.cache.delete(c.cache.keys().next().value);
  return im;
}
// the film's seek awaits this before painting (render.mjs awaits a promise returned by window.seek)
export async function prefetch(t) {
  for (const c of Object.values(CLIPS)) {
    if (t < c.start - 0.05 || t > c.start + c.dur + 0.05) continue;
    const [a, b] = clipFrameIdx(c, t);
    await Promise.all([loadFrame(c, a), loadFrame(c, b)]);
  }
}
export function heroFrame(ctx, name, t, _unused, cam = { cx: 0.5, cy: 0.5, z: 1 }, alpha = 1) {
  const c = CLIPS[name];
  if (!c) return null;
  const [a, b, f] = clipFrameIdx(c, t);
  const A = c.cache.get(a), Bf = c.cache.get(b);
  if (!A) return null;
  const v = K.plate(ctx, A, cam, { alpha });
  if (Bf && f > 0.02) K.plate(ctx, Bf, cam, { alpha: alpha * f });
  return v;
}
export const hasClip = (name) => !!CLIPS[name];
