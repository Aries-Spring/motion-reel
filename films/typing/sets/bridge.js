// Typing...: the machine. v2.
// The bridge (shots 27-29) in three.js: her room is the same multiplane layers the 2-D film used, now cards in a void
// that drift apart; she is built from glowing letters with real depth; a cathedral of LED racks, glowing ribs and light
// shafts. One continuous spline camera (C1: it never stops dead). Also: the final rise (2-D) and the streamed hero clips.
import * as M from '../lib/motion.js';
import * as K from '../lib/kit.js';
import * as G from '../lib/gl.js';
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
// the rack front: a dark panel of tiny LEDs, mostly cold white, a few of her yellow
function rackTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 1024;
  const c = cv.getContext('2d'); const r = mulberry32(77);
  c.fillStyle = '#05080d'; c.fillRect(0, 0, 256, 1024);
  for (let y = 0; y < 1024; y += 32) {
    c.fillStyle = '#0b1119'; c.fillRect(10, y + 3, 236, 26);
    c.strokeStyle = '#18222e'; c.lineWidth = 1; c.strokeRect(10.5, y + 3.5, 235, 25);
    for (let x = 22; x < 236; x += 14) {
      if (r() < 0.45) continue;
      const warm = r() < 0.1;
      c.fillStyle = warm ? 'rgba(255,205,120,1)' : `rgba(${150 + r() * 60},${210 + r() * 40},255,${0.5 + r() * 0.5})`;
      c.fillRect(x, y + 13, 5, 4);
    }
  }
  const t = tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- the letter figure (points, glyph sprites, real depth)
const VS = `
attribute float glyph; attribute float seed; attribute vec3 col; attribute vec3 scatter;
uniform float uTime, uSize, uAssemble, uBreathe, uAlpha, uRise;
varying vec3 vCol; varying float vGlyph; varying float vA;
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
  vCol = col; vGlyph = glyph; vA = uAlpha * (0.3 + 0.7 * k) * near;
}`;
const FS = `
uniform sampler2D atlas; uniform vec2 grid;
varying vec3 vCol; varying float vGlyph; varying float vA;
void main() {
  vec2 cell = vec2(mod(vGlyph, grid.x), floor(vGlyph / grid.x));
  vec2 uv = vec2((cell.x + gl_PointCoord.x) / grid.x, 1.0 - (cell.y + gl_PointCoord.y) / grid.y);
  float a = texture2D(atlas, uv).a;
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

// ---------------------------------------------------------------- the cathedral
function cathedral(scene) {
  const N = 2 * 22;
  const front = rackTexture();
  const rackM = new THREE.MeshStandardMaterial({ color: 0x0b1018, metalness: 0.75, roughness: 0.4, envMapIntensity: 0.5,
    emissive: 0xffffff, emissiveMap: front, emissiveIntensity: 1.3, map: front });
  const racks = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 46, 4), rackM, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (let k = 0; k < 22; k++) for (const side of [-1, 1]) {
    const z = 40 - k * 17, x = side * 40;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * Math.PI / 2);   // LED faces turn to the nave
    m.compose(new THREE.Vector3(x, 23, z), q, sc); racks.setMatrixAt(n++, m);
  }
  scene.add(racks);
  // ribs: pointed arches as glowing tubes (no aliased one-pixel lines)
  const ribM = new THREE.MeshBasicMaterial({ color: 0x3fb6e0, transparent: true, opacity: 0.55 });
  for (let k = 0; k < 22; k++) {
    const z = 40 - k * 17, pts = [];
    for (let i = 0; i <= 24; i++) {
      const s = i / 24, side = s < 0.5 ? -1 : 1, qq = s < 0.5 ? s * 2 : (1 - s) * 2;
      pts.push(new THREE.Vector3(side * 40 * (1 - Math.sin(qq * Math.PI / 2) ** 1.4), 46 + Math.sin(qq * Math.PI / 2) * 78, z));
    }
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.22, 5, false), ribM));
  }
  // the spine of the vault
  const spine = [];
  for (let k = 0; k < 22; k++) spine.push(new THREE.Vector3(0, 124, 40 - k * 17));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine), 64, 0.3, 5, false), ribM));
  // a dark, glossy floor and a faint grid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 600), new THREE.MeshStandardMaterial({ color: 0x04070b, metalness: 0.9, roughness: 0.28, envMapIntensity: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -150; scene.add(floor);
  const lines = [];
  for (let i = -10; i <= 10; i++) lines.push(i * 8, 0.05, 60, i * 8, 0.05, -380);
  for (let k = 0; k < 56; k++) { const z = 60 - k * 8; lines.push(-80, 0.05, z, 80, 0.05, z); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a8fb8, transparent: true, opacity: 0.14 })));
  // clerestory light: tall soft shafts falling into the nave
  const shaftM = [];
  for (let k = 0; k < 7; k++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 11, 130, 18, 1, true), mat);
    cone.position.set((k % 2 ? 1 : -1) * 14, 62, 20 - k * 38); cone.rotation.z = (k % 2 ? -1 : 1) * 0.18;
    scene.add(cone); shaftM.push(mat);
  }
  // data motes drifting in the air
  const mp = [], r = mulberry32(5);
  for (let i = 0; i < 2600; i++) mp.push((r() - 0.5) * 80, r() * 120, 50 - r() * 380);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0x9fe3ff, size: 0.35, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(motes);
  return { racks, front, shaftM, motes };
}

// ---------------------------------------------------------------- init
export async function init({ IMG, LY, PTS }) {
  PT = PTS || {};
  await initClips();
  await initRise(IMG);
  if (!IMG.roomWide) return;
  await G.initGL({ exposure: 1.0 });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060a);
  scene.fog = new THREE.FogExp2(0x04060a, 0.006);
  scene.environment = G.ENV;
  const cam = G.camera(FORMAT.portrait ? 52 : 35, 0.1, 900);
  const cat = cathedral(scene);

  // her room: the multiplane layers of shot 5, as cards. Seen from the start pose they rebuild the 2-D frame exactly.
  const DIO = new THREE.Vector3(0, 40, -36);
  const D0 = (4.5 / Math.tan((35 * Math.PI / 180) / 2));          // distance at which a 16x9 card fills a 35-degree frame
  const dio = new THREE.Group(); dio.position.copy(DIO); scene.add(dio);
  const cards = [];
  const meta = LAYERS.roomwide;
  const srcs = meta ? meta.layers.map((l, i) => IMG[`L_roomwide_${i}`]) : [IMG.roomWide];
  srcs.forEach((img, i) => {
    if (!img) return;
    const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, fog: false, depthWrite: i === 0, alphaTest: i ? 0.02 : 0, color: new THREE.Color(0.54, 0.54, 0.54) });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), mat);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(16, 9)), new THREE.LineBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0, fog: false }));
    card.add(edge);
    dio.add(card);
    cards.push({ card, mat, edge, i });
  });
  // his message
  const his = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: bubbleTexture('', { me: false, lines: { n: 2, w: 64 * 6 }, fill: '#D9D6D2', barColor: 'rgba(70,70,80,0.4)' }), transparent: true, toneMapped: false, depthWrite: false, fog: false, color: new THREE.Color(0.62, 0.62, 0.64) }));
  const hisGlow = new THREE.Sprite(glowSprite('235,238,245')); hisGlow.scale.set(4.2, 2.2, 1);
  scene.add(his, hisGlow);
  // her: thousands of glowing letters with depth
  const at = atlas();
  let px, dp;
  try { px = await pixels('assets/prep/figure_front.png', 440); } catch { px = { w: 2, h: 2, d: new Uint8ClampedArray(16), s: 1 }; }
  try { dp = await pixels('assets/prep/figure_depth.png', 220); } catch { dp = null; }
  const geo = figurePoints(px, dp, at, { height: 64, step: 3 });
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { atlas: { value: new THREE.CanvasTexture(at.cv) }, grid: { value: new THREE.Vector2(at.cols, at.rows) }, uTime: { value: 0 }, uSize: { value: 1.45 },
      uAssemble: { value: 0 }, uBreathe: { value: 0.12 }, uAlpha: { value: 1 }, uRise: { value: 0 } } });
  const her = new THREE.Points(geo, mat); her.position.set(0, -6, -50); scene.add(her);
  // her sentences, orbiting before they become her
  const words = [];
  const rw = mulberry32(12);
  for (let i = 0; i < 26; i++) {
    const s = wordSprite(LINES[i % LINES.length]);
    s.userData = { a: rw() * TAU, r: 18 + rw() * 26, y: 8 + rw() * 60, sp: (rw() < 0.5 ? -1 : 1) * (0.08 + rw() * 0.1), d: rw() };
    scene.add(s); words.push(s);
  }
  const gm = new THREE.Object3D(); scene.add(gm);
  const gmGlow = new THREE.Sprite(glowSprite('255,214,140')); gmGlow.scale.set(18, 8, 1); scene.add(gmGlow);
  const star = new THREE.Sprite(glowSprite('230,240,255')); star.scale.set(14, 14, 1); star.position.set(0, 175, -70); scene.add(star);
  scene.add(new THREE.HemisphereLight(0x6fb8d8, 0x04060a, 0.55));
  const key = new THREE.PointLight(0xffd9a0, 900, 200, 2); key.position.set(0, 50, -20); scene.add(key);
  S = { scene, camera: cam, bloom: 0.85, bloomThreshold: 0.55, bloomRadius: 0.55, cards, his, hisGlow, mat, gm, gmGlow, star, words, cat, DIO, D0 };
  S.update = (t) => updateBridge(t);
}

// ---------------------------------------------------------------- the camera: one C1 spline through the bridge
// keys: [t, position, target]. Positions are absolute; the diorama sits at (0, 40, -36).
function keys() {
  const P = FORMAT.portrait, d0 = S.D0 * (P ? 1.08 : 1);
  const X = (x) => (P ? x * 0.45 : x);
  const ks = [
    [129.8, [0, 40, -36 + d0], [0, 40, -36]],
    [131.6, [0, 40, -36 + d0 - 0.4], [0, 40, -36]],
    [133.4, [3.5, 41, -36 + d0 + 5], [0, 40, -36]],
    [135.4, [16, 44, 6], [0, 40, -38]],
    [137.6, [34, 52, 52], [0, 36, -46]],
    [139.8, [44, 58, 104], [0, 34, -52]],
    [141.6, [46, 59, 118], [0, 34, -52]],
    [143.8, [45, 59, 116], [0, 35, -52]],
    [146.7, [6, 58, -8], [0, 56, -50]],
  ];
  // in 9:16 the first moments frame her side of the card (she sits at its right edge)
  return ks.map(([t, p, l]) => { const o = P && t <= 133.4 ? 3.2 : 0; return [t, [X(p[0]) + o, p[1], p[2]], [l[0] + o, l[1], l[2]]]; });
}
// monotone cubic (Fritsch-Carlson) time -> key index, so the camera eases without ever stopping dead
function timeToIndex(t, ts) {
  const n = ts.length;
  if (t <= ts[0]) return 0;
  if (t >= ts[n - 1]) return n - 1;
  const ys = ts.map((_, i) => i), dx = [], m = [];
  for (let i = 0; i < n - 1; i++) dx.push(ts[i + 1] - ts[i]);
  const sl = dx.map((d) => 1 / d);
  m.push(sl[0]);
  for (let i = 1; i < n - 1; i++) m.push(sl[i - 1] * sl[i] <= 0 ? 0 : (sl[i - 1] + sl[i]) / 2);
  m.push(sl[n - 2]);
  let i = 0; while (t > ts[i + 1]) i++;
  const h = dx[i], s = (t - ts[i]) / h;
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
  return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1];
}
let CURVES = null;
function camAt(t) {
  const ks = keys();
  if (!CURVES || CURVES.portrait !== FORMAT.portrait) {
    CURVES = { portrait: FORMAT.portrait,
      p: new THREE.CatmullRomCurve3(ks.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal'),
      l: new THREE.CatmullRomCurve3(ks.map((k) => new THREE.Vector3(...k[2])), false, 'centripetal') };
  }
  // ease the time-warp itself so the first and last keys are approached softly
  const u = timeToIndex(t, ks.map((k) => k[0])) / (ks.length - 1);
  return [CURVES.p.getPoint(clamp(u)), CURVES.l.getPoint(clamp(u))];
}

function updateBridge(t) {
  const [p, l] = camAt(t);
  S.camera.position.copy(p); S.camera.lookAt(l);
  // the dark hides the machine until we pull back from the painting
  S.scene.fog.density = lerp(0.12, 0.0058, E.inOutSine(prog(t, 132.8, 138.0)));
  // the diorama: lit by his message, then its cards drift apart and their edges show: it was always flat
  const lit = E.inOutSine(prog(t, 132.0, 133.4));
  const apart = E.inOutSine(prog(t, 132.8, 137.2));
  const D0 = S.D0;
  S.cards.forEach(({ card, mat, edge, i }) => {
    // each card sits at its own depth; scaled so that from the start pose all three rebuild the 2-D frame
    const z = i * lerp(0.08, 2.6, apart);
    card.position.set(0, 0, z);
    card.scale.setScalar((D0 - z) / D0);
    mat.opacity = lit;
    edge.material.opacity = apart * 0.65;
  });
  const msg = clamp((t - 131.2) / 0.8);
  S.his.position.set(FORMAT.portrait ? 0.4 : 1.0, 40.5, -36 + 2.6 * 2 + 1.8);
  S.his.quaternion.copy(S.camera.quaternion);
  S.his.material.opacity = msg; S.hisGlow.position.copy(S.his.position); S.hisGlow.material.opacity = 0;
  // "They built me out of every word": the letters fly in along curls and become her
  S.mat.uniforms.uTime.value = t;
  S.mat.uniforms.uAssemble.value = E.inOutSine(prog(t, 134.6, 139.6));
  S.mat.uniforms.uAlpha.value = clamp((t - 134.3) * 1.4);
  S.mat.uniforms.uBreathe.value = 0.1 + 0.08 * Math.sin(t * 0.9);
  // her sentences orbit, then fall into her
  const into = E.inOutSine(prog(t, 136.8, 139.8));
  S.words.forEach((s) => {
    const d = s.userData, a = d.a + t * d.sp;
    const x = Math.cos(a) * d.r, z = -50 + Math.sin(a) * d.r;
    s.position.set(lerp(x, 0, into), lerp(d.y, 30, into), lerp(z, -50, into));
    s.material.opacity = clamp((t - 134.0 - d.d) * 1.2) * (1 - into);
  });
  // the machine: LEDs stream upward, the light shafts breathe
  S.cat.front.offset.y = t * 0.035;
  S.cat.shaftM.forEach((m, k) => { m.opacity = (0.02 + 0.014 * Math.sin(t * 0.7 + k)) * clamp((t - 134) / 3); });
  S.cat.motes.position.y = Math.sin(t * 0.2) * 1.5;
  // "good morning": formed beside her head, held, then rising to his light (drawn in 2-D at a readable size)
  const gm0 = 142.6;
  const rise = E.inOutSine(prog(t, gm0 + 1.4, 146.8));
  const form = E.outBack(prog(t, gm0, gm0 + 0.5));
  S.gm.position.set(lerp(13, 2, rise), lerp(54, 150, rise), lerp(-40, -66, rise));
  S.gmA = clamp(form) * (1 - prog(rise, 0.85, 1)); S.gmS = form * lerp(1, 0.55, rise);
  S.gmGlow.position.copy(S.gm.position); S.gmGlow.material.opacity = clamp(form) * 0.35;
  S.star.material.opacity = clamp((t - 138) / 2) * (0.6 + 0.4 * Math.sin(t * 3.1) ** 2);
}

export function drawBridge(ctx, t, u) {
  if (!S) { K.glow(ctx, W / 2, H / 2, 400, 'rgba(200,220,255,0.5)', 0.3); return; }
  G.renderSet(ctx, S, t, u, {});
  if (S.gmA > 0.01) {
    const p = S.gm.position.clone().project(S.camera);
    const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
    K.bubble(ctx, x + 150, y, 'Good morning, love', { size: 34 * Math.max(0.2, S.gmS), alpha: S.gmA, glow: 0.5 });
  }
}

// ---------------------------------------------------------------- the final rise (2-D, matches shot 36's framing)
async function initRise(IMG) {
  // in 16:9 she dissolves from the last frame of the reach clip; in 9:16 from the still
  const src = FORMAT.portrait ? 'assets/prep/reach_cut.png' : 'assets/prep/reach_end_cut.png';
  try {
    const px = await pixels(src, 520);
    const r = mulberry32(188);
    const pts = [];
    for (let y = 0; y < px.h; y += 3) for (let x = 0; x < px.w; x += 3) {
      const i = (y * px.w + x) * 4;
      if (px.d[i + 3] < 140) continue;
      pts.push({ x: (x + r() * 3) / px.s, y: (y + r() * 3) / px.s, c: [px.d[i], px.d[i + 1], px.d[i + 2]], s: r(), g: Math.floor(r() * 26), ph: r() * TAU, z: r() });
    }
    RISE = { pts, img: FORMAT.portrait ? IMG.seatReach : IMG.reachEnd, cam: FORMAT.portrait ? { cx: 0.5, cy: 0.45, z: 1.08 } : { cx: 0.5, cy: 0.5, z: 1.08 } };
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
