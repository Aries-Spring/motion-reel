// singer.js: Sydney, a VRoid anime girl (pixiv VRM1 sample, licence: modification + redistribution
// allowed, credit unnecessary) restyled in Bing's colours. Everything is a pure function of the state
// passed to update(): no spring simulation, no clocks. Hair bones sway from seeded closed-form noise.
//
// Arms and legs are posed by two-bone IK: a gesture says where the wrist goes (in her rest body space,
// carried by the upper chest), where the elbow points, and which way the fingers and palm face. The
// solver bends the elbow in the right plane, hands most of the wrist's twist to the forearm (no candy
// wrapper wrists), and the legs keep her feet planted while her hips bounce and sway.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

export const PAL = { night: 0x05070f, indigo: 0x141a55, blueA: 0x1e3fd8, azure: 0x2c6bff, teal: 0x22e1d4, paper: 0xf7f8fa };

const D = Math.PI / 180;
const EXPR = ['aa', 'ih', 'ou', 'ee', 'oh', 'blink', 'blinkLeft', 'blinkRight', 'happy', 'angry', 'sad', 'relaxed', 'surprised', 'neutral'];
const FING = ['Index', 'Middle', 'Ring', 'Little'];

// ---- FK helpers (the body, and any bone a gesture does not drive)
export function hand(side, curl = 0.3, spread = 0.2, thumb = 0.3) {
  return fingers(side, { curl: [curl, curl, curl, curl], spread, thumb: [thumb, thumb] });
}
// per-finger shape: curl[index, middle, ring, little] 0..1, spread 0..1, thumb [fold, wrap] 0..1
export function fingers(side, { curl = [0.3, 0.3, 0.3, 0.3], spread = 0.2, thumb = [0.3, 0.3] } = {}) {
  const s = side === 'left' ? -1 : 1, o = {};
  FING.forEach((f, i) => {
    const c = curl[i] * (0.92 + i * 0.05);
    o[side + f + 'Proximal'] = [0, -s * (i - (spread > 1.5 ? 0.5 : 1.2)) * spread * 7, s * c * 68];
    o[side + f + 'Intermediate'] = [0, 0, s * c * 92];
    o[side + f + 'Distal'] = [0, 0, s * c * 62];
  });
  // thumb: fold swings it under the palm, wrap curls its joints around a handle
  o[side + 'ThumbMetacarpal'] = [-s * 6 * thumb[0], -s * 18 * thumb[0], s * 10 * thumb[0]];
  o[side + 'ThumbProximal'] = [0, -s * 30 * thumb[1], s * 8 * thumb[1]];
  o[side + 'ThumbDistal'] = [0, -s * 42 * thumb[1], 0];
  return o;
}
export function arm(side, { down = 76, fwd = 4, roll = 0, elbow = 14, fore = 0, flex = 6, dev = 0 } = {}) {
  const s = side === 'left' ? -1 : 1;
  return {
    [side + 'UpperArm']: [s * roll, s * fwd, s * down, 'YZX'],
    [side + 'LowerArm']: [s * fore, s * elbow, 0, 'YXZ'],
    [side + 'Hand']: [0, s * dev, s * flex],
  };
}
export const IDLE = { ...arm('left'), ...arm('right'), ...hand('left'), ...hand('right') };
export const POSES = { idle: IDLE };
export function mixPose(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const o = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key] || [0, 0, 0, (b[key] || [])[3]], y = b[key] || [0, 0, 0, x[3]];
    o[key] = [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k, y[3] || x[3]];
  }
  return o;
}

async function loadTex(url) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---- the microphone: white body, teal ring, a blue-steel grille. Axis +Z (her thumb's way) in hand space;
// MIC.grip is where the handle's centre sits in the closed fist.
export const MIC = { grip: [-0.072, -0.024, -0.006], head: 0.088 };
function buildMic(toon) {
  const g = new THREE.Group();
  const prof = [[0, -0.072], [0.0095, -0.071], [0.0108, -0.06], [0.0128, 0.0], [0.0152, 0.05], [0.0172, 0.066], [0.0175, 0.072], [0, 0.072]];
  const body = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  body.rotateX(Math.PI / 2);   // lathe axis +Y -> +Z
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = '#f6f9ff'; c.fillRect(0, 0, 16, 256);
  c.fillStyle = '#2c6bff'; c.fillRect(0, 0, 16, 22);       // blue end cap (v = 0 is the bottom)
  c.fillStyle = '#22e1d4'; c.fillRect(0, 214, 16, 12);     // teal ring under the grille
  c.fillStyle = '#d5def2'; c.fillRect(0, 150, 16, 5);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
  g.add(toon(new THREE.Mesh(body), tex, { shade: [0.72, 0.78, 1.0], outline: 0.0005 }));
  const gc = document.createElement('canvas'); gc.width = 128; gc.height = 64; const x = gc.getContext('2d');
  x.fillStyle = '#4e5878'; x.fillRect(0, 0, 128, 64);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 32; i++) { x.fillStyle = (i + j) % 2 ? '#b3bfde' : '#8c99bf'; x.beginPath(); x.arc(i * 4 + 2, j * 4 + 2, 1.5, 0, 7); x.fill(); }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(3, 2);
  const hm = toon(new THREE.Mesh(new THREE.SphereGeometry(0.0235, 28, 18)), gt, { shade: [0.6, 0.66, 0.9], outline: 0.0005 });
  hm.position.z = MIC.head; g.add(hm);
  const rc = document.createElement('canvas'); rc.width = rc.height = 4; const rx = rc.getContext('2d'); rx.fillStyle = '#22e1d4'; rx.fillRect(0, 0, 4, 4);
  const rt = new THREE.CanvasTexture(rc); rt.colorSpace = THREE.SRGBColorSpace;
  const rm = toon(new THREE.Mesh(new THREE.TorusGeometry(0.0176, 0.0028, 10, 32)), rt, { shade: [0.5, 0.8, 0.9], outline: 0, emissive: 0.35 });
  rm.position.z = 0.071; g.add(rm);
  g.traverse((o) => { o.frustumCulled = false; });
  return g;
}

export async function loadSinger(url = 'assets/vrm/constraint_twist.vrm', { skin = null } = {}) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  vrm.scene.traverse((o) => { o.frustumCulled = false; });
  const mats = {};
  vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) { (mats[m.name.replace(/ \(Outline\)$/, '')] ||= []).push(m); }
  });
  const toon = skin ? await skin(mats, loadTex, vrm) : null;
  const hair = [];
  vrm.scene.traverse((o) => {
    const m = /^J_Sec_Hair(\d+)_(\d+)$/.exec(o.name);
    if (m) hair.push({ o, seg: +m[1], strand: +m[2], rest: o.quaternion.clone() });
  });
  const extra = [];
  vrm.scene.traverse((o) => { if (/^J_Sec_(L|R)_(TopsUpper|Bust)/.test(o.name)) extra.push({ o, rest: o.quaternion.clone() }); });
  const root = new THREE.Group(); root.add(vrm.scene);
  const H = vrm.humanoid;
  const node = (b) => H.getNormalizedBoneNode(b);
  const e = new THREE.Euler(), q = new THREE.Quaternion();

  // rest positions (T-pose) the gestures are measured from
  H.resetNormalizedPose(); vrm.scene.updateMatrixWorld(true);
  const REST = {};
  for (const b of ['upperChest', 'hips', 'leftFoot', 'rightFoot', 'head']) REST[b] = node(b).getWorldPosition(new THREE.Vector3());

  // the mic rides her right hand (a normalized node: its rest axes are world-aligned)
  const mic = toon ? buildMic(toon) : new THREE.Group();
  mic.position.set(...MIC.grip); node('rightHand').add(mic);

  // ---- IK
  const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
  const vS = V(), vE = V(), vT = V(), vD = V(), vP = V(), vC = V(), tmpQ = Qn(), pq = Qn(), m3 = new THREE.Matrix4(), m0 = new THREE.Matrix4();
  // Two-bone solve in world space. restDir: the upper bone's rest direction; restBend: the side the lower
  // bone folds toward in rest (the bend axis is restDir x restBend). Returns the lower bone's world quaternion.
  function solve2(up, lo, end, target, pole, restDir, restBend) {
    up.getWorldPosition(vS); lo.getWorldPosition(vE); end.getWorldPosition(vC);
    const L1 = vS.distanceTo(vE), L2 = vE.distanceTo(vC);
    vD.subVectors(target, vS); const d0 = vD.length(); vD.divideScalar(d0 || 1);
    const d = Math.min(Math.max(d0, Math.abs(L1 - L2) + 1e-3), (L1 + L2) * 0.9995);
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    vP.copy(pole).addScaledVector(vD, -pole.dot(vD));
    if (vP.lengthSq() < 1e-8) vP.set(0, -1, 0).addScaledVector(vD, -vD.y);
    vP.normalize();
    const J = V().copy(vS).addScaledVector(vD, a).addScaledVector(vP, h);   // elbow / knee
    const a1 = V().subVectors(J, vS).normalize();
    const b1 = V().copy(vS).addScaledVector(vD, d).sub(J).normalize();      // joint -> wrist / ankle
    const fold = V().copy(b1).addScaledVector(a1, -b1.dot(a1));
    if (fold.lengthSq() < 1e-8) fold.copy(vP).negate();
    fold.normalize();
    const c1 = V().crossVectors(a1, fold), c0 = V().crossVectors(restDir, restBend);
    m3.makeBasis(a1, fold, c1); m0.makeBasis(restDir, restBend, c0).transpose();
    const Rw = Qn().setFromRotationMatrix(m3.multiply(m0));
    up.parent.getWorldQuaternion(pq);
    up.quaternion.copy(pq.invert()).multiply(Rw);
    const ang = Math.acos(Math.min(1, Math.max(-1, a1.dot(b1))));
    lo.quaternion.setFromAxisAngle(c0.normalize(), ang);
    up.updateMatrixWorld(true);
    return lo.getWorldQuaternion(Qn());
  }
  // hand frame from finger and palm directions (world). Rest: right fingers -X, left +X, palms -Y.
  const handQuat = (side, f, p) => {
    const fx = f.clone().normalize(), pp = p.clone().addScaledVector(fx, -p.dot(fx)).normalize();
    const X = side === 'right' ? fx.clone().negate() : fx.clone(), Y = pp.clone().negate(), Z = V().crossVectors(X, Y);
    return Qn().setFromRotationMatrix(m3.makeBasis(X, Y, Z));
  };
  const ucQ = Qn(), rootQ = Qn();
  const toWorld = (p) => node('upperChest').localToWorld(V().set(p[0] - REST.upperChest.x, p[1] - REST.upperChest.y, p[2] - REST.upperChest.z));
  const dirWorld = (d) => V().set(d[0], d[1], d[2]).normalize().applyQuaternion(ucQ);
  function armIK(side, A) {
    const up = node(side + 'UpperArm'), lo = node(side + 'LowerArm'), ha = node(side + 'Hand');
    const sgn = side === 'right' ? -1 : 1;
    const Qh = handQuat(side, dirWorld(A.f), dirWorld(A.p));
    // the wrist goes where the gesture asks, or wherever it must for the mic's grip to sit at A.grip
    const target = A.grip ? toWorld(A.grip).sub(V().set(...MIC.grip).multiplyScalar(root.scale.x).applyQuaternion(Qh)) : toWorld(A.pos);
    const Ql = solve2(up, lo, ha, target, dirWorld(A.pole || [0, -0.6, -1]), V().set(sgn, 0, 0), V().set(0, 0, 1));
    // twist: the forearm takes most of the wrist's roll about its own axis
    const local = Ql.clone().invert().multiply(Qh);
    const proj = V().set(local.x, local.y, local.z).projectOnVector(V().set(1, 0, 0));
    const tw = Qn().set(proj.x, proj.y, proj.z, local.w).normalize();
    lo.quaternion.multiply(Qn().identity().slerp(tw, A.twist ?? 0.75)); lo.updateMatrixWorld(true);
    lo.getWorldQuaternion(tmpQ);
    ha.quaternion.copy(tmpQ.invert().multiply(Qh));
    ha.updateMatrixWorld(true);
  }
  function legIK(side, L) {
    const up = node(side + 'UpperLeg'), lo = node(side + 'LowerLeg'), ft = node(side + 'Foot');
    const rest = REST[side + 'Foot'], off = (L.feet && L.feet[side]) || [0, 0, 0, 8];
    const tgt = root.localToWorld(V().set(rest.x + off[0], rest.y + off[1], rest.z + off[2]));
    const pole = V().set(side === 'right' ? -0.15 : 0.15, 0, 1).applyQuaternion(rootQ);
    solve2(up, lo, ft, tgt, pole, V().set(0, -1, 0), V().set(0, 0, -1));
    lo.getWorldQuaternion(tmpQ);   // the foot stays flat, toes turned out a little
    const want = rootQ.clone().multiply(Qn().setFromAxisAngle(V().set(0, 1, 0), (side === 'right' ? -1 : 1) * (off[3] ?? 8) * D));
    ft.quaternion.copy(tmpQ.invert().multiply(want)); ft.updateMatrixWorld(true);
  }

  function update(S = {}) {
    H.resetNormalizedPose();
    const pose = Object.assign({}, S.arms ? {} : IDLE, S.pose || {});
    for (const [b, r] of Object.entries(pose)) {
      const n = node(b); if (!n) continue;
      n.rotation.set(r[0] * D, r[1] * D, r[2] * D, r[3] || 'XYZ');
    }
    if (S.hips) { const h = node('hips'); h.position.x += S.hips[0] || 0; h.position.y += S.hips[1] || 0; h.position.z += S.hips[2] || 0; }
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(rootQ);
    if (S.legs) { legIK('left', S.legs); legIK('right', S.legs); }
    node('upperChest').getWorldQuaternion(ucQ);
    if (S.arms) {
      for (const side of ['left', 'right']) {
        const A = S.arms[side === 'left' ? 'L' : 'R']; if (!A) continue;
        armIK(side, A);
        for (const [b, r] of Object.entries(fingers(side, A.fingers || {}))) node(b)?.rotation.set(r[0] * D, r[1] * D, r[2] * D);
      }
    }
    mic.visible = (S.mic ?? 0) > 0.001; mic.scale.setScalar(Math.max(1e-4, S.mic ?? 0));
    H.update();
    const t = S.t || 0, amp = S.hairAmp ?? 1, wind = S.wind || [0, 0];
    for (const h of hair) {
      const ph = h.strand * 1.7 + h.seg * 0.55;
      const k = amp * (0.35 + 0.65 * h.seg / 6);
      const ax = (Math.sin(t * 1.9 - ph) * 3.2 + Math.sin(t * 0.83 + h.strand) * 2.1) * k + wind[0] * h.seg;
      const az = (Math.sin(t * 1.4 - ph * 0.8 + 1.3) * 2.6) * k + wind[1] * h.seg;
      e.set(ax * D, 0, az * D); q.setFromEuler(e);
      h.o.quaternion.copy(h.rest).multiply(q);
    }
    for (const x of extra) x.o.quaternion.copy(x.rest);
    const X = vrm.scene.userData.extras;
    if (X?.skirt) X.skirt.update(t, S.skirt || {});
    if (S.rim && vrm.scene.userData.rim) vrm.scene.userData.rim(S.rim[0], S.rim[1] ?? 0, S.rim[2] ?? 4, S.rim[3] ?? 0.15);
    const ex = S.expr || {};
    for (const k of EXPR) vrm.expressionManager?.setValue(k, ex[k] || 0);
    vrm.expressionManager?.update();
    if (vrm.lookAt) {
      vrm.lookAt.autoUpdate = false;
      if (S.lookAt) { vrm.scene.updateMatrixWorld(true); vrm.lookAt.lookAt(vT.set(...S.lookAt)); vrm.lookAt.yaw += (S.look || [0, 0])[0] * 0.3; vrm.lookAt.pitch += (S.look || [0, 0])[1] * 0.3; }
      else { vrm.lookAt.yaw = (S.look || [0, 0])[0]; vrm.lookAt.pitch = (S.look || [0, 0])[1]; }
      vrm.lookAt.update(0);
    }
    vrm.nodeConstraintManager?.update();
    root.updateMatrixWorld(true);
  }
  update({});
  return { vrm, root, mats, hair, update, node, mic, REST };
}
