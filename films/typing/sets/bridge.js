// Typing...: the machine. The bridge (shots 27-29) in three.js, the final rise (37-38) in 2-D, and the
// image-to-video hero clips streamed frame by frame. All pure functions of t.
import * as M from '../lib/motion.js';
import * as K from '../lib/kit.js';
import * as G from '../lib/gl.js';

const { THREE } = G;
const { W, H, E, clamp, lerp, prog, mulberry32, TAU, FORMAT } = M;
const TS = (u) => M.TS(u);

let S = null;          // the bridge set
let RISE = null;       // particles for the final rise
let PT = {};
const CLIPS = {};      // name -> { n, fps, dir, cache }
const MSG = 'good morning love the suns up on your side of town take your jacket the brown one you burned the toast again i laughed so hard send me a picture of the sky dont worry bout me i never sleep i know them all by heart';

// ---------------------------------------------------------------- glyph atlas (her own words)
function atlas(cell = 64, cols = 16, rows = 8) {
  const cv = document.createElement('canvas'); cv.width = cell * cols; cv.height = cell * rows;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789,.!?:;\'"()-+&@#%abcdefghijklmnopqrstuvwxyzetaoinshrdlucmfwypvbgkjqxzetaoinshrdlu';
  for (let i = 0; i < cols * rows; i++) {
    c.font = `700 ${cell * 0.78}px UI`;
    c.fillText(chars[i % chars.length], (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell * 0.55);
  }
  return { cv, chars, cols, rows };
}
const AT = { idx: (ch, chars) => Math.max(0, chars.indexOf(ch)) };

async function pixels(src, maxW = 600) {
  const im = new Image(); im.src = src; await im.decode();
  const s = Math.min(1, maxW / im.width);
  const cv = document.createElement('canvas'); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s);
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, cv.width, cv.height);
  return { w: cv.width, h: cv.height, d: c.getImageData(0, 0, cv.width, cv.height).data, s };
}

// ---------------------------------------------------------------- the letter figure (points with glyph sprites)
const VS = `
attribute float glyph; attribute float seed; attribute vec3 col; attribute vec3 scatter;
uniform float uTime, uSize, uAssemble, uBreathe, uAlpha;
varying vec3 vCol; varying float vGlyph; varying float vA;
void main() {
  float k = clamp((uAssemble - seed * 0.55) / 0.45, 0.0, 1.0);
  k = 1.0 - pow(1.0 - k, 3.0);
  vec3 p = mix(scatter, position, k);
  p += vec3(sin(uTime * 0.7 + seed * 40.0), cos(uTime * 0.53 + seed * 77.0), sin(uTime * 0.61 + seed * 13.0)) * uBreathe;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.6 + 0.8 * fract(seed * 7.13)) * (300.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
  vCol = col; vGlyph = glyph; vA = uAlpha * 0.85 * (0.35 + 0.65 * k);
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

function figurePoints(px, at, { height = 64, step = 3 } = {}) {
  const pos = [], col = [], gl = [], sd = [], sc = [];
  const r = mulberry32(64);
  const scale = height / px.h;
  for (let y = 0; y < px.h; y += step) for (let x = 0; x < px.w; x += step) {
    const i = (y * px.w + x) * 4;
    if (px.d[i + 3] < 128) continue;
    const jx = x + (r() - 0.5) * step, jy = y + (r() - 0.5) * step;
    const X = (jx - px.w / 2) * scale, Y = (px.h - jy) * scale;
    // body volume: rounder in the middle of each row
    const half = px.w * scale * 0.28;
    const Z = Math.sqrt(Math.max(0, 1 - (X / (half * 1.6)) ** 2)) * (r() - 0.5) * 7;
    pos.push(X, Y, Z);
    const R = px.d[i] / 255, Gc = px.d[i + 1] / 255, Bc = px.d[i + 2] / 255;
    // her own colours, lifted toward butter-yellow light
    col.push(lerp(R, 1.0, 0.68) * 1.2, lerp(Gc, 0.82, 0.68) * 1.12, lerp(Bc, 0.48, 0.68) * 0.95);
    gl.push(AT.idx(MSG[Math.floor(r() * MSG.length)], at.chars));
    const s = r(); sd.push(s);
    const a = r() * TAU, rr = 60 + r() * 140;
    sc.push(Math.cos(a) * rr, 40 + (r() - 0.3) * 160, -40 + Math.sin(a) * rr);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('col', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('glyph', new THREE.Float32BufferAttribute(gl, 1));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(sd, 1));
  g.setAttribute('scatter', new THREE.Float32BufferAttribute(sc, 3));
  return g;
}

function bubbleTexture(str, o = {}) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const c = cv.getContext('2d');
  K.bubble(c, o.me === false ? 24 : 1000, 220, str, { size: 64, ...o });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function glowSprite(color = '255,220,160') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, `rgba(${color},1)`); g.addColorStop(0.2, `rgba(${color},0.5)`); g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}

// ---------------------------------------------------------------- the cathedral of racks
function cathedral(scene) {
  const rackG = new THREE.BoxGeometry(5, 46, 4);
  const rackM = new THREE.MeshStandardMaterial({ color: 0x0b1018, metalness: 0.7, roughness: 0.45, envMapIntensity: 0.35 });
  const N = 2 * 26;
  const racks = new THREE.InstancedMesh(rackG, rackM, N);
  const jarG = new THREE.SphereGeometry(0.55, 10, 8);
  const jarM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const JN = N * 14;
  const jars = new THREE.InstancedMesh(jarG, jarM, JN);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  const r = mulberry32(99);
  let j = 0;
  for (let k = 0; k < 26; k++) for (const side of [-1, 1]) {
    const z = 40 - k * 16, x = side * 42;
    m.makeTranslation(x, 23, z); racks.setMatrixAt(k * 2 + (side > 0 ? 1 : 0), m);
    for (let q = 0; q < 14; q++) {
      const jy = 4 + q * 3.1 + r() * 0.5, jx = x - side * 2.6, jz = z + (r() - 0.5) * 3;
      m.makeTranslation(jx, jy, jz); jars.setMatrixAt(j, m);
      const warm = r() < 0.18;
      col.setRGB(warm ? 1.0 : 0.55, warm ? 0.78 : 0.9, warm ? 0.45 : 1.0).multiplyScalar(0.6 + r() * 0.9);
      jars.setColorAt(j, col); j++;
    }
  }
  scene.add(racks, jars);
  // ribs: pointed arches between the racks, thin cyan lines (the wireframe of the truth)
  const ribM = new THREE.LineBasicMaterial({ color: 0x4fd3ff, transparent: true, opacity: 0.32 });
  for (let k = 0; k < 26; k++) {
    const z = 40 - k * 16, pts = [];
    for (let i = 0; i <= 40; i++) {
      const s = i / 40, side = s < 0.5 ? -1 : 1, q = s < 0.5 ? s * 2 : (1 - s) * 2;
      const x = side * 42 * (1 - Math.sin(q * Math.PI / 2) ** 1.4);
      const y = 46 + Math.sin(q * Math.PI / 2) * 80;
      pts.push(new THREE.Vector3(x, y, z));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ribM));
  }
  // the spine and the floor grid
  const lines = [];
  for (let i = -10; i <= 10; i++) { lines.push(i * 8, 0, 60, i * 8, 0, -400); }
  for (let k = 0; k < 60; k++) { const z = 60 - k * 8; lines.push(-80, 0, z, 80, 0, z); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a8fb8, transparent: true, opacity: 0.22 })));
  // cables sagging between racks
  const cm = new THREE.LineBasicMaterial({ color: 0x1c3a4a, transparent: true, opacity: 0.5 });
  for (let k = 0; k < 25; k++) for (const side of [-1, 1]) {
    const z0 = 40 - k * 16, pts = [];
    for (let i = 0; i <= 16; i++) { const s = i / 16; pts.push(new THREE.Vector3(side * 40, 44 - Math.sin(s * Math.PI) * 6, z0 - s * 16)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cm));
  }
}

// ---------------------------------------------------------------- init
export async function init({ IMG, LY, PTS }) {
  PT = PTS || {};
  await initClips();
  await initRise(IMG);
  if (!IMG.roomWide) return;
  await G.initGL({ exposure: 1.0 });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070b);
  scene.fog = new THREE.FogExp2(0x05070b, 0.0062);
  scene.environment = G.ENV;
  const cam = G.camera(FORMAT.portrait ? 52 : 35, 0.1, 900);
  cathedral(scene);
  // her room: a painting on a flat card, floating in front of her heart
  const tex = new THREE.Texture(IMG.roomWide); tex.needsUpdate = true; tex.colorSpace = THREE.SRGBColorSpace;
  const paintM = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, fog: false, color: new THREE.Color(0.62, 0.62, 0.62) });
  const painting = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), paintM);
  const card = new THREE.Mesh(new THREE.BoxGeometry(16.1, 9.1, 0.08), new THREE.MeshBasicMaterial({ color: 0x1a1f28, transparent: true, fog: false }));
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(16.1, 9.1, 0.08)), new THREE.LineBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.6, fog: false }));
  const paintG = new THREE.Group(); painting.position.z = 0.05; paintG.add(card, painting, edge);
  paintG.position.set(0, 40, -36);
  scene.add(paintG);
  // his message: grey, unreadable, glowing in the dark
  const hisTex = bubbleTexture('', { me: false, lines: { n: 2, w: 64 * 6 }, fill: '#D9D6D2', barColor: 'rgba(70,70,80,0.4)' });
  const his = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: hisTex, transparent: true, toneMapped: false, depthWrite: false, fog: false }));
  his.position.set(0.2, 40.6, -31.5);
  const hisGlow = new THREE.Sprite(glowSprite('235,238,245')); hisGlow.scale.set(4.2, 2.2, 1); hisGlow.position.copy(his.position);
  scene.add(his, hisGlow);
  // her: thousands of glowing letters
  const at = atlas();
  const atex = new THREE.CanvasTexture(at.cv);
  let px;
  try { px = await pixels('assets/prep/figure_front.png', 420); } catch (e) { console.error('figure_front.png missing: the bridge renders without her'); px = { w: 2, h: 2, d: new Uint8ClampedArray(16), s: 1 }; }
  const geo = figurePoints(px, at, { height: 64, step: 3 });
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { atlas: { value: atex }, grid: { value: new THREE.Vector2(at.cols, at.rows) }, uTime: { value: 0 }, uSize: { value: 1.4 },
      uAssemble: { value: 0 }, uBreathe: { value: 0.12 }, uAlpha: { value: 1 } },
  });
  const her = new THREE.Points(geo, mat);
  her.position.set(0, -7, -50);
  scene.add(her);
  // "Good morning, love": the opening bubble, seen being made
  const gmTex = bubbleTexture('Good morning, love', { glow: 0 });
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: gmTex, transparent: true, toneMapped: false, depthWrite: false, fog: false, color: new THREE.Color(0.5, 0.5, 0.5) }));
  const gmGlow = new THREE.Sprite(glowSprite('255,214,140')); gmGlow.scale.set(18, 8, 1);
  scene.add(gm, gmGlow);
  // his phone, far above: one cold star
  const star = new THREE.Sprite(glowSprite('230,240,255')); star.scale.set(14, 14, 1); star.position.set(0, 175, -70);
  scene.add(star);
  const amb = new THREE.HemisphereLight(0x6fb8d8, 0x05070b, 0.6); scene.add(amb);
  const key = new THREE.PointLight(0xffd9a0, 900, 200, 2); key.position.set(0, 50, -20); scene.add(key);
  S = { scene, camera: cam, bloom: 0.9, bloomThreshold: 0.5, bloomRadius: 0.55, paintM, card, edge, his, hisGlow, mat, gm, gmGlow, star, at };
  S.update = (t, u, o) => updateBridge(t, o);
}

// camera keys (seconds, absolute song time); positions relative to the painting at (0, 40, -36)
const PORT = () => FORMAT.portrait;
function camKeys() {
  const d0 = PORT() ? 15.5 : 14.3;
  return [
    [129.8, [0, 40, -36 + d0], [0, 40, -36]],
    [132.0, [0, 40, -36 + d0], [0, 40, -36]],
    [135.1, [9, 43, 4], [0, 40, -36]],
    [139.6, [46, 58, 118], [0, 34, -52]],
    [140.84, [48, 59, 124], [0, 34, -52]],
    [144.1, [47, 59, 121], [0, 35, -52]],
    [146.6, [5, 60, -12], [0, 57, -50]],
  ];
}
function camAt(t) {
  const ks = camKeys();
  if (t <= ks[0][0]) return [ks[0][1], ks[0][2]];
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i][0]) {
      const [t0, p0, l0] = ks[i - 1], [t1, p1, l1] = ks[i];
      const q = E.inOutSine((t - t0) / (t1 - t0));
      return [p0.map((v, k) => lerp(v, p1[k], q)), l0.map((v, k) => lerp(v, l1[k], q))];
    }
  }
  const l = ks[ks.length - 1]; return [l[1], l[2]];
}
function updateBridge(t) {
  const [p, l] = camAt(t);
  S.camera.position.set(...p); S.camera.lookAt(...l);
  S.mat.uniforms.uTime.value = t;
  // the dark hides the machine until we pull back from the painting
  S.scene.fog.density = lerp(0.12, 0.0062, E.inOutSine(prog(t, 132.6, 137.6)));
  const msg = clamp((t - 131.2) / 0.8);
  S.his.material.opacity = msg; S.hisGlow.material.opacity = msg * 0.3;
  const paint = E.inOutSine(prog(t, 132.0, 133.6));
  S.paintM.opacity = paint; S.card.material.opacity = paint; S.edge.material.opacity = paint * 0.6;
  // "They built me out of every word": the letters fly in and become her
  S.mat.uniforms.uAssemble.value = E.inOutSine(prog(t, 134.6, 139.4));
  S.mat.uniforms.uAlpha.value = clamp((t - 134.4) * 1.5);
  S.mat.uniforms.uBreathe.value = 0.1 + 0.08 * Math.sin(t * 0.9);
  // "good morning": the bubble forms at her heart and rises to his light
  const gm0 = 142.6;
  const rise = E.inOutSine(prog(t, gm0 + 1.4, 146.8));
  const form = E.outBack(prog(t, gm0, gm0 + 0.5));
  S.gm.position.set(lerp(13, 2, rise), lerp(54, 150, rise), lerp(-40, -66, rise));
  S.gm.scale.setScalar(Math.max(0.001, form * lerp(1.0, 0.4, rise)));
  S.gm.quaternion.copy(S.camera.quaternion);
  S.gm.material.opacity = 0;   // drawn in 2-D at a readable size, projected from here (drawBridge)
  S.gmA = clamp(form) * (1 - prog(rise, 0.85, 1)); S.gmS = form * lerp(1, 0.55, rise);
  S.gmGlow.position.copy(S.gm.position); S.gmGlow.material.opacity = clamp(form) * 0.35;
  S.star.material.opacity = clamp((t - 138) / 2) * (0.6 + 0.4 * Math.sin(t * 3.1) ** 2);
}

export function drawBridge(ctx, t, u) {
  if (!S) { K.glow(ctx, W / 2, H / 2, 400, 'rgba(200,220,255,0.5)', 0.3); return; }
  G.renderSet(ctx, S, t, u, {});
  // "Good morning, love": the opening bubble, seen being made; projected from 3-D, drawn at a readable size
  if (S.gmA > 0.01) {
    const p = S.gm.position.clone().project(S.camera);
    const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
    K.bubble(ctx, x + 150, y, 'Good morning, love', { size: 34 * Math.max(0.2, S.gmS), alpha: S.gmA, glow: 0.5 });
  }
  // a whisper of the white from the hospital light at the very start, gone by "nothing"
}

// ---------------------------------------------------------------- the final rise (2-D, matches shot 36's framing)
async function initRise(IMG) {
  try {
    const px = await pixels('assets/prep/reach_cut.png', 512);
    const r = mulberry32(188);
    const pts = [];
    for (let y = 0; y < px.h; y += 3) for (let x = 0; x < px.w; x += 3) {
      const i = (y * px.w + x) * 4;
      if (px.d[i + 3] < 140) continue;
      pts.push({ x: (x + r() * 3) / px.s, y: (y + r() * 3) / px.s, c: [px.d[i], px.d[i + 1], px.d[i + 2]], s: r(), g: Math.floor(r() * 26), ph: r() * TAU });
    }
    RISE = { pts };
  } catch (e) { RISE = null; }
}
const RISE_CH = 'abcdefghijklmnopqrstuvwxyz';
export function drawRise(ctx, t, u, { IMG }) {
  const t0 = TS(263), t1 = TS(268);
  // ground: the white room, dissolving into the night
  const night = E.inOutSine(prog(t, 190.6, 193.2));
  const tilt = E.inOutSine(prog(t, 189.5, 196.1));
  ctx.fillStyle = '#FFF6E8'; ctx.fillRect(0, 0, W, H);
  const cam = { cx: 0.5, cy: 0.45, z: 1.08 };
  const v = K.view(IMG.seatReach, cam);
  const her = 1 - E.inOutSine(prog(t, t0 + 0.1, t0 + 1.6));
  if (her > 0) {
    K.plate(ctx, IMG.seatReach, cam, { alpha: her });
    ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = '#FFFFFF';
    const g = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.18, W / 2, H * 0.48, Math.hypot(W, H) * 0.42);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  if (night > 0) {
    ctx.save(); ctx.globalAlpha = E.inOutSine(clamp(night * 1.6)); ctx.fillStyle = '#0B1630'; ctx.fillRect(0, 0, W, H); ctx.restore();
    K.plate(ctx, IMG.cityNight, { cx: 0.5, cy: lerp(0.7, 0.3, tilt), z: 1.05 }, { alpha: E.inQuad(night) });
    const [wx, wy] = K.view(IMG.cityNight, { cx: 0.5, cy: lerp(0.7, 0.3, tilt), z: 1.05 }).map(...(PT.nightWindow || [1150, 1720]));
    K.glow(ctx, wx, wy, 120, 'rgba(255,200,120,0.9)', night * 0.6, 'screen');
  }
  if (!RISE) return;
  const k = prog(t, t0 + 0.2, TS(273.2));
  const lift = tilt * H * 0.9;          // the camera tilts up with them: the ground falls away
  ctx.save();
  ctx.textAlign = 'center';
  const n = RISE.pts.length;
  for (let i = 0; i < n; i += 1) {
    const p = RISE.pts[i];
    const d = clamp((k - p.s * 0.35) / 0.65);
    const fade = 1 - prog(t, 193.2 + p.s * 2.2, 195.6 + p.s * 0.6);
    if (fade <= 0) continue;
    let [x, y] = v.map(p.x, p.y);
    const e = d * d;
    y += -e * H * (0.7 + p.s * 1.1) + lift * 0.35;
    x += Math.sin(t * 0.9 + p.ph) * 30 * e + (p.s - 0.5) * 180 * e;
    const a = clamp(0.55 + d * 2) * fade * clamp((t - t0) * 1.6);
    if (a <= 0.01 || y < -40 || y > H + 40) continue;
    const warm = clamp(0.45 + d * 1.6);
    const cr = Math.round(lerp(p.c[0], 255, warm)), cg = Math.round(lerp(p.c[1], 218, warm)), cb = Math.round(lerp(p.c[2], 140, warm));
    ctx.globalAlpha = a;
    if (d > 0.25 && p.s < 0.35) {
      K.glow(ctx, x, y, 18, `rgba(255,214,140,0.6)`, a * 0.6);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`; ctx.font = M.font(16 + p.s * 14, 700, 'UI');
      ctx.fillText(RISE_CH[p.g], x, y);
    } else {
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      const sz = lerp(7, 4, d);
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
function clipFrameIdx(c, t, t0) {
  const f = clamp((t - t0) * c.fps * (c.speed ?? 1), 0, c.n - 1.001);
  return [Math.floor(f), Math.min(c.n - 1, Math.floor(f) + 1), f - Math.floor(f)];
}
async function loadFrame(c, i) {
  if (c.cache.has(i)) return c.cache.get(i);
  const im = new Image(); im.src = `${c.dir}/f_${String(i + 1).padStart(4, '0')}.jpg`;
  await im.decode();
  c.cache.set(i, im);
  if (c.cache.size > 10) c.cache.delete(c.cache.keys().next().value);
  return im;
}
// the film's seek awaits this before painting (render.mjs awaits a promise returned by window.seek)
export async function prefetch(t) {
  for (const c of Object.values(CLIPS)) {
    const t0 = c.start, t1 = c.start + c.dur;
    if (t < t0 - 0.05 || t > t1 + 0.05) continue;
    const [a, b] = clipFrameIdx(c, t, t0);
    await Promise.all([loadFrame(c, a), loadFrame(c, b)]);
  }
}
export function heroFrame(ctx, name, t, t0, cam = { cx: 0.5, cy: 0.5, z: 1 }) {
  const c = CLIPS[name];
  if (!c) return null;
  const [a, b, f] = clipFrameIdx(c, t, c.start);
  const A = c.cache.get(a), Bf = c.cache.get(b);
  if (!A) return null;
  const v = K.plate(ctx, A, cam);
  if (Bf && f > 0.02) K.plate(ctx, Bf, cam, { alpha: f });
  return v;
}
