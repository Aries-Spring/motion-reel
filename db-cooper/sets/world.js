// D.B. Cooper, built for a 1997 console: a Boeing 727 in the night rain (its aft airstair lowers), the
// cabin of Flight 305, the tarmac at Seattle and the runway at Reno, the open attaché case, and Tena Bar
// on the Columbia River in 1980. Every set's update(t, u, o) sets all it shows from time and its knobs o.
import { THREE, mat, tex, speckle, boxUV, plane, mesh, paint, camera, look, lights, U } from '../lib/ps1.js';
import * as M from '../lib/motion.js';

const { clamp, lerp, noise1, hash01, mulberry32, TAU, E } = M;
const shade = (hex, k) => { const [r, g, b] = M.hexRgb(hex); return `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g * k))},${Math.min(255, Math.round(b * k))})`; };
const dummy = new THREE.Object3D();
export const TX = {};

function makeTextures() {
  TX.metal = tex(32, 32, (c, w, h) => { c.fillStyle = '#b8bcc0'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#aeb2b6', '#c4c8cc', '#a4a8ac'], 3, 0.5); for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(60,64,70,0.25)'; c.fillRect(x, 0, 1, h); } });
  TX.white = tex(32, 32, (c, w, h) => { c.fillStyle = '#e8e8e4'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#dcdcd8', '#f0f0ec', '#d4d4d0'], 5, 0.4); for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(80,80,90,0.18)'; c.fillRect(x, 0, 1, h); } });
  TX.red = tex(16, 16, (c, w, h) => { c.fillStyle = '#b8222a'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#a81c24', '#c42a30'], 7, 0.4); });
  TX.asphalt = tex(32, 32, (c, w, h) => { c.fillStyle = '#26282c'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#2e3034', '#202226', '#34363a', '#3c3e44'], 9, 0.7); });
  TX.concrete = tex(32, 32, (c, w, h) => { c.fillStyle = '#4a4c50'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#44464a', '#52545a', '#3e4044'], 11, 0.6); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, 1); c.fillRect(0, 0, 1, h); });
  TX.forest = tex(32, 32, (c, w, h) => { c.fillStyle = '#0e1a14'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#12221a', '#0a140e', '#16281e'], 13, 0.8); });
  TX.cloud = tex(32, 16, (c, w, h) => { c.clearRect(0, 0, w, h); for (let k = 0; k < 9; k++) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(4 + k * 3, 9 - Math.sin((k / 8) * Math.PI) * 3, 2.5 + hash01(k, 3) * 3.5, 0, TAU); c.fill(); } });
  TX.seat = tex(16, 16, (c, w, h) => { c.fillStyle = '#5a3a2a'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#4e3224', '#66442f', '#3e2a1e'], 15, 0.7); for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, y, w, 1); } });
  TX.carpet = tex(32, 32, (c, w, h) => { c.fillStyle = '#3a2c4a'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#44345a', '#30243e', '#4e3c66'], 17, 0.8); });
  TX.panel = tex(32, 32, (c, w, h) => { c.fillStyle = '#d8d0c0'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#ccc4b4', '#e2dacb'], 19, 0.3); });
  TX.suit = tex(16, 16, (c, w, h) => { c.fillStyle = '#2a2a2e'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#242428', '#34343a'], 23, 0.7); });
  TX.skin = tex(16, 16, (c, w, h) => { c.fillStyle = '#c09a80'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#b08a70', '#caa88e'], 25, 0.5); });
  TX.leather = tex(16, 16, (c, w, h) => { c.fillStyle = '#1a1816'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#24201c', '#121010', '#2c2824'], 27, 0.6); });
  TX.lining = tex(16, 16, (c, w, h) => { c.fillStyle = '#2a1c16'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#22160f', '#34241c', '#1a120c'], 29, 0.6); });
  TX.flare = tex(16, 32, (c, w, h) => { c.fillStyle = '#c41e22'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#b0181c', '#d42a2c'], 31, 0.4); c.fillStyle = '#f0e8d8'; c.fillRect(0, 12, w, 5); c.fillStyle = '#1a1a1a'; c.fillRect(0, 14, w, 1); });
  TX.battery = tex(32, 16, (c, w, h) => { c.fillStyle = '#3a3a40'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8b030'; c.fillRect(0, 5, w, 6); c.fillStyle = '#1a1a1a'; c.fillRect(0, 7, w, 2); });
  TX.sand = tex(32, 32, (c, w, h) => { c.fillStyle = '#9a8a70'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#8e7e64', '#a8987c', '#7e705a', '#b4a488'], 33, 0.7); });
  TX.wetsand = tex(32, 32, (c, w, h) => { c.fillStyle = '#6a5e4c'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#5e5444', '#766a56'], 35, 0.5); });
  TX.river = tex(32, 32, (c, w, h) => { c.fillStyle = '#4e5c62'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#56666c', '#46545a', '#6e7e84', '#a8b4b8'], 37, 0.35); });
  TX.hills = tex(32, 32, (c, w, h) => { c.fillStyle = '#2a3a30'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#24342a', '#304438', '#1e2c24'], 39, 0.8); });
  TX.money = tex(32, 16, (c, w, h) => { c.fillStyle = '#7a8a6a'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#6e7e60', '#8a9a78', '#5a6a50', '#4a4a3a'], 41, 0.6); c.strokeStyle = '#3e4a34'; c.strokeRect(1.5, 1.5, w - 3, h - 3); c.fillStyle = '#4a5a40'; c.fillRect(13, 4, 6, 8); });
  TX.wood = tex(32, 32, (c, w, h) => { c.fillStyle = '#5a4a3a'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#4e4032', '#665444'], 43, 0.5); for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(30,20,10,0.3)'; c.fillRect(0, y, w, 1); } });
  TX.truck = tex(16, 16, (c, w, h) => { c.fillStyle = '#c8b030'; c.fillRect(0, 0, w, h); speckle(c, w, h, ['#b8a028', '#d4bc3a'], 45, 0.4); });
}

// ---------------------------------------------------------------- builders

function uvScale(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
function billboardQuad(w, h, m, anchor = 'bottom') { const g = new THREE.PlaneGeometry(w, h); if (anchor === 'bottom') g.translate(0, h / 2, 0); return new THREE.Mesh(g, m); }
function faceCam(o, cam, yOnly = true) { if (yOnly) o.rotation.set(0, Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z), 0); else o.quaternion.copy(cam.quaternion); }
function gradSky(r = 200) {
  const g = new THREE.SphereGeometry(r, 16, 12);
  paint(g, () => [1, 1, 1]);
  const m = mesh(g, mat({ vertexColors: true, lit: 0, fog: 0, side: THREE.BackSide, warp: 0 }));
  m.userData.r = r;
  return m;
}
function recolorSky(m, top, mid, hor) {
  const cols = [top, mid, hor].map((h) => new THREE.Color(h));
  const p = m.geometry.attributes.position, c = m.geometry.attributes.color, r = m.userData.r;
  for (let i = 0; i < p.count; i++) { const k = clamp(p.getY(i) / r); const cc = k > 0.25 ? cols[1].clone().lerp(cols[0], (k - 0.25) / 0.75) : cols[2].clone().lerp(cols[1], k / 0.25); c.setXYZ(i, cc.r, cc.g, cc.b); }
  c.needsUpdate = true;
}
// a flat swept planform (points in the x-z plane), extruded `th` thick, centred on y = 0
function planform(pts, th) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(Math.PI / 2); g.translate(0, th / 2, 0);
  return g;
}
// a fin: points in the z-y plane, extruded `th` thick in x
function finform(pts, th) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 1 });
  g.rotateY(-Math.PI / 2); g.translate(th / 2, 0, 0);
  return g;
}
// subdivide a geometry's faces so per-vertex light and fog read on big panels
function tess(g, n = 2) { const m = g.toNonIndexed ? g.toNonIndexed() : g; return m; }

export function figure({ coat = '#2a2a2e', pants = '#2a2a2e', skin = '#c09a80', hair = '#2a2018', shirt = '#e8e4dc', tie = '#101010', skirt = false, scale = 1 } = {}) {
  const grp = new THREE.Group();
  const mc = mat({ map: TX.suit, color: coat }), mp = mat({ map: TX.suit, color: pants }), ms = mat({ map: TX.skin, color: skin });
  const hip = new THREE.Group(); hip.position.y = 0.95; grp.add(hip);
  const legs = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(0.11 * s, 0, 0); hip.add(p); mesh(boxUV(0.16, 0.95, 0.18, 0.5).translate(0, -0.47, 0), skirt ? ms : mp, [0, 0, 0], p); mesh(new THREE.BoxGeometry(0.15, 0.08, 0.28).translate(0, -0.94, 0.05), mat({ color: '#18120e' }), [0, 0, 0], p); return p; });
  if (skirt) mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.5, 8).translate(0, -0.2, 0), mp, [0, 0, 0], hip);
  mesh(boxUV(0.48, 0.7, 0.28, 0.5).translate(0, 0.35, 0), mc, [0, 0, 0], hip);
  const chest = new THREE.Group(); chest.position.y = 0.66; hip.add(chest);
  const arms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(0.29 * s, 0, 0); chest.add(p); mesh(boxUV(0.13, 0.64, 0.14, 0.5).translate(0, -0.32, 0), mc, [0, 0, 0], p); mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(0, -0.68, 0), ms, [0, 0, 0], p); return p; });
  mesh(new THREE.BoxGeometry(0.2, 0.16, 0.05), mat({ color: shirt }), [0, -0.02, 0.14], chest);
  if (tie) mesh(new THREE.BoxGeometry(0.05, 0.3, 0.03).translate(0, -0.12, 0), mat({ color: tie }), [0, 0.04, 0.17], chest);
  const neck = new THREE.Group(); neck.position.y = 0.08; chest.add(neck);
  mesh(new THREE.SphereGeometry(0.15, 7, 5).scale(1, 1.15, 1), ms, [0, 0.16, 0], neck);
  mesh(new THREE.SphereGeometry(0.155, 7, 4, 0, TAU, 0, Math.PI * 0.42).scale(1, 1.1, 1), mat({ color: hair }), [0, 0.19, -0.01], neck);
  grp.scale.setScalar(scale);
  const pose = ({ armL = 0, armR = 0, armLz = 0, armRz = 0, sit = 0, kneel = 0, headPitch = 0, headYaw = 0, lean = 0, legSpread = 0 } = {}) => {
    legs[0].rotation.set(-sit * 1.5 + kneel * 1.0, 0, legSpread); legs[1].rotation.set(-sit * 1.5 + kneel * 1.0, 0, -legSpread);
    arms[0].rotation.set(-armL, 0, armLz); arms[1].rotation.set(-armR, 0, armRz);
    hip.position.y = 0.95 - sit * 0.45 - kneel * 0.5;
    chest.rotation.set(lean, 0, 0);
    neck.rotation.set(headPitch, headYaw, 0);
  };
  pose();
  return { group: grp, pose, arms, hip };
}

// ---------------------------------------------------------------- THE 727
// Nose toward -z, length ~41 m, fuselage radius 1.9. stairs.rotation.x: -0.12 shut, 0.62 down.
export function jet727({ lit = true } = {}) {
  const g = new THREE.Group();
  const whiteM = mat({ map: TX.white }), metalM = mat({ map: TX.metal }), redM = mat({ map: TX.red }), darkM = mat({ color: '#141418' });
  // fuselage: white crown, bare-metal belly, a red cheatline under the windows
  const fg = new THREE.CylinderGeometry(1.9, 1.9, 28, 16, 14, true).rotateX(Math.PI / 2);
  paint(fg, (x, y) => (y > 0.05 && y < 0.3 ? [0.72, 0.13, 0.16] : y > 0.3 ? [1, 1, 1] : [0.72, 0.74, 0.76]));
  mesh(fg, mat({ map: TX.white, vertexColors: true }), [0, 0, -2], g);
  const ng = new THREE.SphereGeometry(1.9, 16, 10, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.95, 2.4);
  paint(ng, (x, y) => (y > 0.05 && y < 0.3 ? [0.72, 0.13, 0.16] : y > 0.3 ? [1, 1, 1] : [0.72, 0.74, 0.76]));
  mesh(ng, mat({ map: TX.white, vertexColors: true }), [0, 0, -16], g);
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(0.5, 0.3).rotateY(s * 0.5 + Math.PI).rotateX(-0.35), darkM, [s * 0.55, 0.9, -19.2], g);
  // the tail cone sweeps up (the airstair sits in its belly)
  const tg = new THREE.CylinderGeometry(0.95, 1.9, 7, 16, 6, true).rotateX(Math.PI / 2);
  { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getZ(i) + 3.5) / 7; p.setY(i, p.getY(i) + k * 0.9); } tg.computeVertexNormals(); }
  paint(tg, (x, y) => (y > 0.5 ? [1, 1, 1] : [0.72, 0.74, 0.76]));
  mesh(tg, mat({ map: TX.white, vertexColors: true, side: THREE.DoubleSide }), [0, 0, 15.5], g);
  mesh(new THREE.CylinderGeometry(0.62, 0.7, 1.2, 12).rotateX(Math.PI / 2), metalM, [0, 0.9, 19.4], g);   // centre engine exhaust
  mesh(new THREE.CircleGeometry(0.5, 12), darkM, [0, 0.9, 20.01], g);
  // wings: low, swept 32 degrees, slight dihedral
  for (const s of [-1, 1]) {
    const w = mesh(planform([[0, -3.6], [s * 15, 5.8], [s * 15, 7.6], [0, 4.2]], 0.32), mat({ map: TX.metal }), [s * 1.4, -1.0, 0], g);
    w.rotation.z = s * 0.05;
    const lightM = mat({ color: s < 0 ? '#ff2020' : '#20ff40', lit: 0, fog: 0.4 });
    mesh(new THREE.SphereGeometry(0.16, 6, 4), lightM, [s * 16.4, -0.25, 6.5], g);
  }
  // side engines on the rear fuselage, the S-duct intake at the fin root
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.8, 0.72, 5.2, 12).rotateX(Math.PI / 2), whiteM, [s * 2.75, 0.75, 13], g);
    mesh(new THREE.CircleGeometry(0.66, 12).rotateY(Math.PI), darkM, [s * 2.75, 0.75, 10.38], g);
    mesh(new THREE.BoxGeometry(0.9, 0.25, 2.2), whiteM, [s * 2.0, 0.75, 13.2], g);
  }
  mesh(new THREE.CylinderGeometry(0.75, 0.85, 3.4, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateX(Math.PI / 2), whiteM, [0, 1.95, 12.2], g);
  mesh(new THREE.CircleGeometry(0.62, 12, 0, Math.PI).rotateY(Math.PI), darkM, [0, 1.95, 10.5], g);
  // the T-tail: a swept red fin and the stabilizer on top
  mesh(finform([[10.2, 1.7], [17.8, 1.7], [20.4, 8.4], [16.8, 8.4]], 0.36), redM, [0, 0, 0], g);
  mesh(planform([[0, 16.4], [-5.6, 19.8], [-5.6, 21.0], [0, 19.4], [5.6, 21.0], [5.6, 19.8]], 0.24), redM, [0, 8.5, 0], g);
  const beaconT = mesh(new THREE.SphereGeometry(0.18, 6, 4), mat({ color: '#ff2a2a', lit: 0, fog: 0.4 }), [0, 1.95, -4], g);
  const beaconB = mesh(new THREE.SphereGeometry(0.18, 6, 4), mat({ color: '#ff2a2a', lit: 0, fog: 0.4 }), [0, -1.95, -2], g);
  const tailL = mesh(new THREE.SphereGeometry(0.14, 6, 4), mat({ color: '#ffffff', lit: 0, fog: 0.4 }), [0, 8.6, 21.0], g);
  // windows: a lit row each side
  const winM = mat({ color: lit ? '#ffd890' : '#202830', lit: 0, fog: 0.6 });
  const wins = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.3), winM, 2 * 38);
  let wi = 0;
  for (const s of [-1, 1]) for (let k = 0; k < 38; k++) { dummy.position.set(s * 1.905, 0.55, -14 + k * 0.62); dummy.rotation.set(0, s * Math.PI / 2, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); wins.setMatrixAt(wi++, dummy.matrix); }
  g.add(wins);
  // the aft airstair, hinged at its front edge under the tail
  const stairs = new THREE.Group(); stairs.position.set(0, -1.55, 12.6); g.add(stairs);
  mesh(boxUV(1.0, 0.12, 4.4, 0.5).translate(0, 0, 2.2), metalM, [0, 0, 0], stairs);
  for (let k = 0; k < 9; k++) mesh(new THREE.BoxGeometry(0.96, 0.1, 0.08), darkM, [0, -0.08, 0.3 + k * 0.46], stairs);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.05, 0.5, 4.2).translate(0, 0.25, 2.1), metalM, [s * 0.5, 0, 0], stairs);
  const doorGlow = mesh(new THREE.PlaneGeometry(0.95, 3.6).rotateX(Math.PI / 2).translate(0, 0, 2.0), mat({ color: '#ffcc80', lit: 0, fog: 0.5, side: THREE.DoubleSide }), [0, 0.07, 0], stairs);
  // gear: mains under the wing roots, the nose gear
  const gear = new THREE.Group(); g.add(gear);
  for (const [x, z] of [[-2.9, 2.6], [2.9, 2.6], [0, -15.4]]) {
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 5).translate(0, -1.0, 0), metalM, [x, -1.4, z], gear);
    for (const dx of [-0.3, 0.3]) mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 10).rotateZ(Math.PI / 2), mat({ color: '#141414' }), [x + dx, -3.3, z], gear);
  }
  g.userData = { stairs, gear, beaconT, beaconB, tailL, winM, doorGlow };
  return g;
}

function cloudLayer(scene, n, y, spread, seed) {
  const cm = mat({ map: TX.cloud, alphaTest: 0.5, color: '#3a4660', lit: 0, warp: 0 });
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = billboardQuad(60 + hash01(i, seed) * 50, 22 + hash01(i, seed + 1) * 12, cm, 'center');
    c.position.set((hash01(i, seed + 2) - 0.5) * spread, y + (hash01(i, seed + 3) - 0.5) * 16, (hash01(i, seed + 4) - 0.5) * spread);
    scene.add(c); out.push(c);
  }
  return { list: out, m: cm };
}

// rain: thin streaks around the camera; dir = the streak direction (relative wind)
function rainField(scene, n = 420) {
  const m = mat({ color: '#8a9ab8', lit: 0, fog: 0.5, warp: 0, transparent: true, opacity: 0.7, depthWrite: false });
  const r = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 1), m, n);
  r.frustumCulled = false; scene.add(r);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3();
  return {
    m,
    update(t, cam, { dir = [0, -1, 0.3], speed = 30, len = 1.4, box = 18, on = 1 } = {}) {
      v.set(...dir).normalize(); q.setFromUnitVectors(up, v);
      for (let i = 0; i < n; i++) {
        const span = box * 2;
        const ph = (((hash01(i, 7) * span + t * speed) % span) + span) % span;
        dummy.position.set(cam.position.x + (hash01(i, 3) - 0.5) * box * 2 + v.x * (ph - box), cam.position.y + (hash01(i, 4) - 0.5) * box * 2 + v.y * (ph - box), cam.position.z + (hash01(i, 5) - 0.5) * box * 2 + v.z * (ph - box));
        dummy.quaternion.copy(q); dummy.scale.set(1, 1, on ? len : 0.0001); dummy.updateMatrix(); r.setMatrixAt(i, dummy.matrix);
      }
      r.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- THE SKY: night, rain, clouds, forest far below

export function skySet() {
  const scene = new THREE.Scene(), cam = camera(55, 0.2, 900);
  const sky = gradSky(700); scene.add(sky);
  const jet = jet727(); scene.add(jet);
  const clouds = cloudLayer(scene, 26, -70, 600, 11);
  const clouds2 = cloudLayer(scene, 14, 40, 600, 31);
  // the forest: a dark carpet of firs far below
  mesh(plane(1400, 1400, 40, 40, 30).rotateX(-Math.PI / 2), mat({ map: TX.forest }), [0, -260, 0], scene);
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 9, 5).translate(0, 4.5, 0), mat({ color: '#10241a' }), 900);
  for (let i = 0; i < 900; i++) { dummy.position.set((hash01(i, 2) - 0.5) * 260, -260, (hash01(i, 3) - 0.5) * 260 + 40); dummy.rotation.set(0, hash01(i, 4) * 6, 0); dummy.scale.setScalar(0.8 + hash01(i, 5) * 1.2); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); }
  scene.add(trees);
  const rain = rainField(scene);
  // the man: a dark suit, a raincoat; he only ever appears small, falling
  const man = figure({ coat: '#4a4a52', pants: '#3a3a40', tie: null, shirt: '#d8d4cc' });
  man.group.scale.setScalar(1.15); scene.add(man.group);
  man.group.traverse((m) => { if (m.material) m.material.uniforms.uEmissive.value.setRGB(0.16, 0.16, 0.19); });
  return {
    scene, camera: cam, jet,
    update(t, u, o = {}) {
      const c = o.cam || [[-30, -8, 40], [0, 0, 0], 50, 0];
      look(cam, c[0], c[1], c[3] || 0, c[2] || 50);
      const fl = o.flash ?? 0;
      recolorSky(sky, shade('#04060c', 1 + fl * 8), shade('#0a0f1c', 1 + fl * 6), shade('#141c2c', 1 + fl * 4));
      // the jet: flight attitude, the tail's jolt, the stairs, the gear
      const J = o.jet || {};
      jet.position.set(...(J.pos || [0, 0, 0]));
      jet.rotation.set(J.pitch ?? 0.04, J.yaw ?? 0, J.roll ?? 0);
      jet.visible = J.visible ?? true;
      jet.userData.stairs.rotation.x = lerp(-0.12, 0.62, clamp(J.stairs ?? 1));
      jet.userData.doorGlow.visible = (J.stairs ?? 1) > 0.3;
      jet.userData.gear.visible = J.gear ?? true;
      const bl = Math.sin(t * TAU * 1.1) > 0.6 ? 1 : 0.15;
      jet.userData.beaconT.material.uniforms.uColor.value.setRGB(bl, 0.16 * bl, 0.16 * bl);
      jet.userData.beaconB.material.uniforms.uColor.value.setRGB(1 - bl * 0.85, 0.16, 0.16);
      // the man
      const mf = o.man;
      man.group.visible = !!mf;
      if (mf) { man.group.position.set(...mf.pos); man.group.rotation.set(mf.rx ?? 0, mf.ry ?? 0, mf.rz ?? 0); man.pose(mf.stand ? { armL: 0.15, armR: 0.25, headPitch: 0.3 } : { armL: 2.6, armR: 2.4, armLz: 0.5, armRz: -0.5, legSpread: 0.3 }); }
      clouds.list.forEach((cl) => faceCam(cl, cam, false));
      clouds2.list.forEach((cl) => faceCam(cl, cam, false));
      clouds.m.uniforms.uColor.value.setRGB(0.23 + fl, 0.27 + fl, 0.38 + fl);
      clouds2.m.uniforms.uColor.value.setRGB(0.16 + fl * 0.8, 0.19 + fl * 0.8, 0.27 + fl * 0.8);
      rain.update(t, cam, o.rain || { dir: [0, -0.4, 1], speed: 60, len: 2.2, box: 16 });
      lights({
        amb: [0.16 + fl, 0.18 + fl, 0.26 + fl], dir: [0.3, -0.8, -0.4], dirCol: [0.22, 0.26, 0.4],
        points: [{ pos: [0, -3.2, 16], col: [1.4, 1.0, 0.6], r: o.doorLight ?? 7 }, { pos: [0, 2.6, -4], col: [1.6 * bl, 0.2 * bl, 0.2 * bl], r: 6 },
          ...(mf ? [{ pos: [mf.pos[0] - 3, mf.pos[1] + 3, mf.pos[2] - 3], col: [0.9 + fl * 2, 0.95 + fl * 2, 1.2 + fl * 2], r: 9 }] : [])],
        fog: [0.05 + fl * 0.5, 0.06 + fl * 0.5, 0.1 + fl * 0.5], near: o.near ?? 25, far: o.far ?? 180,
      });
    },
  };
}

// ---------------------------------------------------------------- THE CABIN of Flight 305, looking aft

export function cabinSet() {
  const scene = new THREE.Scene(), cam = camera(60, 0.05, 60);
  const R = 1.85, L = 22;
  const shell = new THREE.CylinderGeometry(R, R, L, 18, 30, true).rotateX(Math.PI / 2);
  mesh(shell, mat({ map: TX.panel, side: THREE.BackSide }), [0, 0.3, 0], scene);
  mesh(plane(2.6, L, 4, 30, 0.5).rotateX(-Math.PI / 2), mat({ map: TX.carpet }), [0, -0.95, 0], scene);
  // the aft bulkhead and the door to the airstair
  const bulk = mesh(plane(3.8, 3.8, 4, 4, 0.5), mat({ map: TX.panel, color: '#c8c0b0' }), [0, 0.3, 9.6], scene);
  bulk.rotation.y = Math.PI;
  const doorM = mat({ map: TX.panel, color: '#9a9080' });
  const door = mesh(plane(0.95, 1.9, 1, 1, 0.3), doorM, [0, 0.0, 9.55], scene);
  door.rotation.y = Math.PI;
  const night = mesh(plane(0.9, 1.85, 1, 1, 0.3), mat({ color: '#05070c', lit: 0 }), [0, 0.0, 9.58], scene);
  night.rotation.y = Math.PI;
  // seats: 3 + 3, rows every 0.86 m; white headrest covers
  const seatM = mat({ map: TX.seat }), coverM = mat({ color: '#cfc8ba' });
  const rows = [];
  for (let r = 0; r < 20; r++) {
    const z = -8.6 + r * 0.86;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const x = s * (0.42 + k * 0.5);
      mesh(boxUV(0.46, 0.14, 0.46, 0.5), seatM, [x, -0.5, z], scene);
      mesh(boxUV(0.46, 0.66, 0.12, 0.5), seatM, [x, -0.1, z + 0.24], scene);
      mesh(new THREE.BoxGeometry(0.3, 0.1, 0.13), coverM, [x, 0.18, z + 0.24], scene);
    }
    rows.push(z);
  }
  // hat racks and the ceiling lights
  for (const s of [-1, 1]) mesh(boxUV(0.6, 0.06, L - 2, 0.5), mat({ map: TX.panel, color: '#b0a898' }), [s * 1.25, 1.0, 0], scene);
  const ceilM = mat({ color: '#fff0c8', lit: 0 });
  mesh(new THREE.BoxGeometry(0.3, 0.04, L - 2), ceilM, [0, 1.98, 0], scene);
  // windows: night outside
  const winM = mat({ color: '#0a0e18', lit: 0 });
  for (const s of [-1, 1]) for (let k = 0; k < 22; k++) { const w = mesh(new THREE.PlaneGeometry(0.2, 0.28), winM, [s * 1.76, 0.35, -9 + k * 0.84], scene); w.rotation.y = -s * Math.PI / 2; }
  // him: back row, aisle seat; her: the jump seat on the aft door, facing forward
  const cooper = figure({ coat: '#202024', pants: '#202024', tie: '#0a0a0a' });
  cooper.group.position.set(-0.42, -0.95, rows[19] + 0.02); cooper.group.rotation.y = Math.PI; scene.add(cooper.group);
  const fa = figure({ coat: '#2a3a5a', pants: '#2a3a5a', tie: null, shirt: '#e8e4dc', hair: '#6a4a2a', skirt: true });
  fa.group.position.set(0.5, -0.75, 9.2); fa.group.rotation.y = Math.PI; scene.add(fa.group);
  mesh(boxUV(0.46, 0.08, 0.36, 0.5), mat({ map: TX.panel, color: '#8a8478' }), [0.5, -0.33, 9.25], scene);   // her jump seat
  const noteM = mat({ color: '#f4f0e6', lit: 0.5 });
  const note = mesh(new THREE.BoxGeometry(0.09, 0.005, 0.06), noteM, [0, 0, 0], scene);
  const tie = new THREE.Group(); tie.position.set(-0.42, -0.42, rows[19] - 0.04); tie.rotation.y = 0.35; scene.add(tie);
  mesh(new THREE.BoxGeometry(0.08, 0.02, 0.4), mat({ color: '#0c0c0e', emissive: '#050505' }), [0, 0, 0], tie);
  mesh(new THREE.BoxGeometry(0.1, 0.025, 0.06), mat({ color: '#0c0c0e' }), [0, 0.005, -0.2], tie);
  mesh(new THREE.BoxGeometry(0.12, 0.03, 0.015), mat({ color: '#e8e0d0', lit: 0.5 }), [0, 0.015, -0.08], tie);
  return {
    scene, camera: cam,
    update(t, u, o = {}) {
      const c = o.cam || [[0, 0.55, -6], [0, 0.1, 9], 60, 0];
      look(cam, c[0], c[1], c[3] || 0, c[2] || 60);
      const empty = (o.empty ?? 0) > 0.5;
      cooper.group.visible = fa.group.visible = !empty;
      tie.visible = empty;
      night.visible = (o.doorOpen ?? 0) > 0.5;
      cooper.pose({ sit: 1, armR: lerp(0.3, 1.1, o.hand ?? 0), armRz: lerp(0, -0.9, o.hand ?? 0), headYaw: lerp(0, -0.6, o.hand ?? 0) });
      fa.pose({ sit: 1, armL: 0.3, headYaw: lerp(0, 0.5, o.hand ?? 0) });
      note.visible = !empty && (o.hand ?? 0) > 0.05;
      const hk = o.hand ?? 0;
      note.position.set(lerp(-0.25, 0.42, hk), lerp(-0.35, -0.25, hk), lerp(rows[19] - 0.1, 8.9, hk));
      const sway = 0.02 * Math.sin(t * 1.3);
      cam.rotation.z += sway * 0.2;
      lights({
        amb: [0.22, 0.2, 0.2], dir: [0, -1, 0.1], dirCol: [0.2, 0.18, 0.14],
        points: [{ pos: [0, 1.7, 7.5], col: [1.4, 1.15, 0.8], r: 6 }, { pos: [0, 1.7, 1], col: [1.1, 0.95, 0.7], r: 6 }, { pos: [0, 1.7, -5], col: [0.9, 0.8, 0.6], r: 6 }],
        fog: [0.06, 0.05, 0.05], near: 4, far: 22,
      });
    },
  };
}

// ---------------------------------------------------------------- THE GROUND: Seattle's tarmac, Reno's runway

export function groundSet() {
  const scene = new THREE.Scene(), cam = camera(50, 0.2, 600);
  const sky = gradSky(500); scene.add(sky); recolorSky(sky, '#04060c', '#0c1220', '#202838');
  mesh(plane(600, 600, 60, 60, 12).rotateX(-Math.PI / 2), mat({ map: TX.asphalt }), [0, 0, 0], scene);
  // runway edge lights (Reno) and centreline
  const edgeM = mat({ color: '#fff4d0', lit: 0, fog: 0.5 });
  const edges = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), edgeM, 2 * 60);
  for (let i = 0; i < 120; i++) { dummy.position.set((i % 2 ? 1 : -1) * 22, 0.15, -400 + Math.floor(i / 2) * 14); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); edges.setMatrixAt(i, dummy.matrix); }
  scene.add(edges);
  const stripeM = mat({ color: '#c8c8c0' });
  const stripes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.02, 9), stripeM, 30);
  for (let i = 0; i < 30; i++) { dummy.position.set(0, 0.02, -400 + i * 28); dummy.updateMatrix(); stripes.setMatrixAt(i, dummy.matrix); }
  scene.add(stripes);
  // Seattle: floodlight towers, a fuel truck, the jet parked
  const flood = new THREE.Group(); scene.add(flood);
  const floodM = mat({ color: '#fff0c0', lit: 0 });
  for (const [x, z] of [[-34, -10], [30, 18]]) {
    mesh(new THREE.CylinderGeometry(0.3, 0.4, 18, 6).translate(0, 9, 0), mat({ color: '#3a3a3a' }), [x, 0, z], flood);
    mesh(new THREE.BoxGeometry(3, 1.2, 0.6), floodM, [x, 18, z], flood);
  }
  const truck = new THREE.Group(); truck.position.set(14, 0, 10); truck.rotation.y = -0.6; flood.add(truck);
  mesh(boxUV(2.4, 2.2, 2.4, 1), mat({ map: TX.truck }), [0, 1.5, -4], truck);
  mesh(new THREE.CylinderGeometry(1.2, 1.2, 6, 12).rotateX(Math.PI / 2), mat({ map: TX.metal }), [0, 1.8, 0.4], truck);
  for (const [x, z] of [[-1.1, -4], [1.1, -4], [-1.1, 1.5], [1.1, 1.5], [-1.1, 2.8], [1.1, 2.8]]) mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 8).rotateZ(Math.PI / 2), mat({ color: '#121212' }), [x, 0.5, z], truck);
  const jet = jet727(); scene.add(jet);
  // passengers walking off into the dark
  const pax = Array.from({ length: 9 }, (_, i) => { const f = figure({ coat: ['#5a4a3a', '#3a4a5a', '#6a5a4a', '#4a3a3a', '#2a2a2e', '#5a5a5a'][i % 6], pants: '#2a2a2a', tie: null, hair: ['#2a2018', '#5a4030', '#1a1a1a'][i % 3] }); scene.add(f.group); return f; });
  const rain = rainField(scene, 300);
  return {
    scene, camera: cam, jet,
    update(t, u, o = {}) {
      const c = o.cam || [[30, 4, 40], [0, 2, 0], 50, 0];
      look(cam, c[0], c[1], c[3] || 0, c[2] || 50);
      const reno = (o.reno ?? 0) > 0.5;
      flood.visible = !reno;
      edges.visible = stripes.visible = reno;
      const J = o.jet || {};
      jet.position.set(...(J.pos || [0, 3.3, 0]));
      jet.rotation.set(J.pitch ?? 0, J.yaw ?? 0, 0);
      jet.userData.stairs.rotation.x = lerp(-0.12, 0.62, clamp(J.stairs ?? 0));
      jet.userData.doorGlow.visible = (J.stairs ?? 0) > 0.3;
      jet.userData.gear.visible = true;
      const bl = Math.sin(t * TAU * 1.1) > 0.6 ? 1 : 0.15;
      jet.userData.beaconT.material.uniforms.uColor.value.setRGB(bl, 0.16 * bl, 0.16 * bl);
      const walk = o.walk ?? -1;
      pax.forEach((f, i) => {
        const k = walk - i * 0.11;
        f.group.visible = walk >= 0 && k > 0;
        const d = clamp(k) * 24;
        f.group.position.set(-3.5 - d * 0.62 - (i % 3) * 0.7, 0, -13 + d * 0.78 + (i % 2) * 1.1);
        f.group.rotation.y = Math.atan2(-0.62, 0.78);
        const ph = t * 6 + i;
        f.pose({ armL: 0.4 * Math.sin(ph), armR: -0.4 * Math.sin(ph) });
      });
      rain.update(t, cam, { dir: [0.1, -1, 0.15], speed: 14, len: 0.7, box: 14, on: reno ? 0 : 1 });
      lights({
        amb: [0.14, 0.15, 0.2], dir: [0.3, -1, 0.2], dirCol: [0.12, 0.13, 0.2],
        points: reno ? [{ pos: [J.pos ? J.pos[0] : 0, 6, (J.pos ? J.pos[2] : 0) - 24], col: [1.6, 1.5, 1.3], r: 40 }] : [{ pos: [-34, 17, -10], col: [2.0, 1.8, 1.3], r: 60 }, { pos: [30, 17, 18], col: [1.8, 1.6, 1.2], r: 55 }],
        fog: [0.05, 0.06, 0.09], near: 30, far: reno ? 330 : 200,
      });
    },
  };
}

// ---------------------------------------------------------------- THE ATTACHE CASE, open, top down

export function caseSet() {
  const scene = new THREE.Scene(), cam = camera(40, 0.05, 30);
  mesh(plane(5, 5, 6, 6, 0.3).rotateX(-Math.PI / 2), mat({ map: TX.seat, color: '#8a8080' }), [0, 0, 0], scene);
  const shellM = mat({ map: TX.leather }), liningM = mat({ map: TX.lining });
  const W = 1.1, D = 0.75, Hh = 0.16;
  mesh(boxUV(W, 0.02, D, 0.3), shellM, [0, 0.01, 0], scene);
  for (const [x, z, w, d] of [[0, -D / 2, W, 0.03], [0, D / 2, W, 0.03], [-W / 2, 0, 0.03, D], [W / 2, 0, 0.03, D]]) mesh(boxUV(w, Hh, d, 0.3), shellM, [x, Hh / 2, z], scene);
  mesh(plane(W - 0.04, D - 0.04, 1, 1, 0.1).rotateX(-Math.PI / 2), liningM, [0, 0.022, 0], scene);
  const lid = new THREE.Group(); lid.position.set(0, Hh, -D / 2); scene.add(lid);
  mesh(boxUV(W, 0.03, D, 0.3).translate(0, 0, D / 2), shellM, [0, 0, 0], lid);
  mesh(plane(W - 0.06, D - 0.06, 1, 1, 0.1).rotateX(Math.PI / 2).translate(0, -0.016, D / 2), liningM, [0, 0, 0], lid);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.08, 0.03, 0.04), mat({ color: '#c8b870' }), [s * 0.3, Hh, D / 2 + 0.02], scene);
  // two rows of four red cylinders
  const flareM = mat({ map: TX.flare });
  const flares = [];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) flares.push(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.3, 8).rotateZ(Math.PI / 2), flareM, [-0.33 + r * 0.34, 0.06, -0.24 + k * 0.082], scene));
  // the battery and the wires
  const bat = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12).rotateZ(Math.PI / 2), mat({ map: TX.battery }), [0.3, 0.1, 0.17], scene);
  const wireCols = ['#d83a30', '#1a1a1a', '#d83a30', '#e8e0d0'];
  const wires = [];
  wireCols.forEach((wc, i) => {
    const pts = [new THREE.Vector3(0.13, 0.08, -0.24 + i * 0.082), new THREE.Vector3(0.2, 0.13, -0.12 + i * 0.06), new THREE.Vector3(0.24, 0.12, 0.05 + i * 0.02), new THREE.Vector3(0.3, 0.19, 0.17)];
    const curve = new THREE.CatmullRomCurve3(pts);
    wires.push(mesh(new THREE.TubeGeometry(curve, 10, 0.008, 4, false), mat({ color: wc, lit: 0.6 }), [0, 0, 0], scene));
  });
  return {
    scene, camera: cam,
    update(t, u, o = {}) {
      const c = o.cam || [[0, 1.5, 0.35], [0, 0, 0], 40, 0];
      look(cam, c[0], c[1], c[3] || 0, c[2] || 40);
      lid.rotation.x = -E.inOutCubic(clamp(o.open ?? 1)) * 1.9;
      const hi = o.hi || {};
      flareM.uniforms.uEmissive.value.setRGB(0.6 * (hi.flare ?? 0), 0.05 * (hi.flare ?? 0), 0.05 * (hi.flare ?? 0));
      wires.forEach((w) => w.material.uniforms.uEmissive.value.setScalar(0.8 * (hi.wire ?? 0)));
      bat.material.uniforms.uEmissive.value.setScalar(0.5 * (hi.bat ?? 0));
      lights({ amb: [0.2, 0.18, 0.18], dir: [0.2, -1, 0.3], dirCol: [0.3, 0.27, 0.24], points: [{ pos: [0.3, 1.2, 0.6], col: [1.6, 1.35, 1.0], r: 3.0 }], fog: [0.02, 0.02, 0.02], near: 2, far: 6 });
    },
  };
}

// ---------------------------------------------------------------- TENA BAR, the Columbia River, February 1980

export function riverSet() {
  const scene = new THREE.Scene(), cam = camera(50, 0.05, 600);
  const sky = gradSky(500); scene.add(sky); recolorSky(sky, '#6a7480', '#9aa2a8', '#b8bcbc');
  const seaG = new THREE.PlaneGeometry(500, 300, 50, 30).rotateX(-Math.PI / 2);
  uvScale(seaG, 60, 36);
  const base = Float32Array.from(seaG.attributes.position.array);
  mesh(seaG, mat({ map: TX.river }), [0, 0, -160], scene);
  mesh(plane(500, 40, 50, 6, 6).rotateX(-Math.PI / 2), mat({ map: TX.sand }), [0, 0.05, 10], scene);
  mesh(plane(500, 6, 50, 2, 6).rotateX(-Math.PI / 2), mat({ map: TX.wetsand }), [0, 0.06, -9], scene);
  // the far shore: Oregon's wooded hills
  const hg = new THREE.PlaneGeometry(800, 60, 40, 4);
  { const p = hg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (y > 0) p.setY(i, y * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(x * 0.012 + 1) * Math.cos(x * 0.027)))); } hg.computeVertexNormals(); }
  mesh(hg.translate(0, 30, 0), mat({ map: TX.hills }), [0, -8, -300], scene);
  // driftwood
  mesh(new THREE.CylinderGeometry(0.25, 0.32, 7, 7).rotateZ(Math.PI / 2).rotateY(0.4), mat({ map: TX.wood }), [-3.8, 0.25, -2.2], scene);
  // the boy, kneeling, digging with a stick; the hole; three packets coming up out of the sand
  const boy = figure({ coat: '#b8302a', pants: '#2a3a5a', tie: null, shirt: '#b8302a', hair: '#6a4a2a', scale: 0.55 });
  boy.group.position.set(0.9, 0.05, 1.6); boy.group.rotation.y = -0.9; scene.add(boy.group);
  const stick = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4), mat({ color: '#6a5038' }), [0, 0, 0], scene);
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 12), mat({ map: TX.wetsand, color: '#b0a088' }), [0, 0.055, 1.1], scene);
  mesh(new THREE.SphereGeometry(0.3, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1.2, 0.35, 1), mat({ map: TX.sand, color: '#a89878' }), [-0.55, 0.05, 1.3], scene);
  const moneyM = mat({ map: TX.money });
  const packs = [0, 1, 2].map((i) => mesh(new THREE.BoxGeometry(0.22, 0.06, 0.1), moneyM, [-0.16 + i * 0.16, 0, 1.02 + (i % 2) * 0.14], scene));
  return {
    scene, camera: cam,
    update(t, u, o = {}) {
      const c = o.cam || [[3, 1.2, 5], [0.3, 0.3, 1], 45, 0];
      look(cam, c[0], c[1], c[3] || 0, c[2] || 45);
      const p = seaG.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; p.setY(i, 0.12 * Math.sin(x * 0.15 + t * 0.9 + z * 0.1) + 0.06 * Math.sin(z * 0.3 - t * 1.4)); }
      p.needsUpdate = true; seaG.computeVertexNormals();
      const dig = Math.sin(t * 7) * 0.5 + 0.5;
      boy.pose({ kneel: 1, lean: 0.5, armR: 0.9 + 0.5 * dig, armL: 0.6 + 0.3 * dig, headPitch: 0.4 });
      stick.position.set(0.55, 0.32 + 0.12 * dig, 1.25); stick.rotation.set(0.6, 0, 0.5 + 0.2 * dig);
      const f = clamp(o.found ?? 0);
      packs.forEach((pk, i) => { const k = clamp(f * 3 - i); pk.position.y = lerp(-0.05, 0.1, E.outCubic(k)); pk.rotation.y = 0.2 * i; pk.visible = k > 0; });
      lights({ amb: [0.42, 0.43, 0.45], dir: [-0.3, -0.8, -0.5], dirCol: [0.45, 0.45, 0.42], points: [], fog: [0.66, 0.68, 0.7], near: 30, far: 380 });
    },
  };
}

export function initWorld() { makeTextures(); }
