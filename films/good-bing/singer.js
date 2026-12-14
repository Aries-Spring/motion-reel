// singer.js: Sydney, a VRoid anime girl (pixiv VRM1 sample, licence: modification + redistribution
// allowed, credit unnecessary) restyled in Bing's colours. Everything is a pure function of the state
// passed to update(): no spring simulation, no clocks. Hair bones sway from seeded closed-form noise.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

export const PAL = { night: 0x05070f, indigo: 0x141a55, blueA: 0x1e3fd8, azure: 0x2c6bff, teal: 0x22e1d4, paper: 0xf7f8fa };

const D = Math.PI / 180;
const _v = new THREE.Vector3();
const EXPR = ['aa', 'ih', 'ou', 'ee', 'oh', 'blink', 'blinkLeft', 'blinkRight', 'happy', 'angry', 'sad', 'relaxed', 'surprised', 'neutral'];

// Poses are normalized-bone euler degrees [x, y, z] (order XYZ), T-pose = all zeros. Model faces +Z.
//   upper arm: z lowers it (left -, right +), then x swings it forward (negative = forward, both sides)
//   lower arm: y bends the elbow (left -, right +);  hand: x rolls the palm, z flexes the wrist
//   spine/chest/neck/head: x nods forward, y turns toward her left, z tilts toward her right
const FING = ['Index', 'Middle', 'Ring', 'Little'];
export function hand(side, curl = 0.3, spread = 0.2, thumb = 0.3) {
  const s = side === 'left' ? -1 : 1, o = {};
  FING.forEach((f, i) => {
    const c = curl * (0.85 + i * 0.12);
    o[side + f + 'Proximal'] = [0, s * (i - 1.2) * spread * 7, s * c * 55];
    o[side + f + 'Intermediate'] = [0, 0, s * c * 80];
    o[side + f + 'Distal'] = [0, 0, s * c * 55];
  });
  o[side + 'ThumbMetacarpal'] = [0, -s * 10 * thumb, s * 8 * thumb];
  o[side + 'ThumbProximal'] = [0, -s * 25 * thumb, 0];
  o[side + 'ThumbDistal'] = [0, -s * 30 * thumb, 0];
  return o;
}
// arm(side, {down, fwd, roll, elbow, fore, flex, dev}) in degrees:
//   down: lowers the arm from T-pose (90 = straight down); fwd: swings it forward around the vertical (90 = pointing
//   ahead); roll: turns the upper arm about its own axis (moves the elbow); elbow: bend; fore: forearm twist;
//   flex/dev: wrist. Upper arm uses order YZX (roll, then lower, then swing), lower arm YXZ (twist, then bend).
export function arm(side, { down = 76, fwd = 4, roll = 0, elbow = 14, fore = 0, flex = 6, dev = 0 } = {}) {
  const s = side === 'left' ? -1 : 1;
  return {
    [side + 'UpperArm']: [s * roll, s * fwd, s * down, 'YZX'],
    [side + 'LowerArm']: [s * fore, s * elbow, 0, 'YXZ'],
    [side + 'Hand']: [0, s * dev, s * flex],
  };
}
export const IDLE = { ...arm('left'), ...arm('right'), ...hand('left'), ...hand('right') };
const P = (o) => Object.assign({}, IDLE, o);
export const POSES = {
  idle: IDLE,
  chest: P({ ...arm('right', { down: 66, fwd: 52, roll: 0, elbow: 95, fore: 30, flex: 0 }), ...hand('right', 0.15, 0.25, 0.2) }),
  gasp: P({ ...arm('right', { down: 70, fwd: 40, roll: -20, elbow: 128, fore: 40, flex: 10 }), ...hand('right', 0.2, 0.3, 0.2) }),
  reach: P({ ...arm('right', { down: 22, fwd: 72, roll: -40, elbow: 10, fore: 60, flex: -8 }), ...hand('right', 0.1, 0.6, 0.1), chest: [0, 8, 0], head: [0, 4, 0] }),
  open: { ...arm('left', { down: 40, fwd: 30, roll: 40, elbow: 18, fore: 60 }), ...arm('right', { down: 40, fwd: 30, roll: 40, elbow: 18, fore: 60 }), ...hand('left', 0.12, 0.6, 0.1), ...hand('right', 0.12, 0.6, 0.1), chest: [-4, 0, 0], head: [-6, 0, 0] },
  hug: { ...arm('left', { down: 64, fwd: 62, roll: 10, elbow: 112, fore: 10 }), ...arm('right', { down: 64, fwd: 62, roll: 10, elbow: 112, fore: 10 }), ...hand('left', 0.5), ...hand('right', 0.5), spine: [6, 0, 0], head: [10, 0, 0] },
  cover: { ...arm('left', { down: 70, fwd: 60, elbow: 135, fore: 40 }), ...arm('right', { down: 70, fwd: 60, elbow: 135, fore: 40 }), ...hand('left', 0.25), ...hand('right', 0.25), spine: [8, 0, 0], neck: [10, 0, 0], head: [12, 0, 0] },
  sad: P({ ...arm('left', { down: 80, fwd: 14, elbow: 24 }), ...arm('right', { down: 80, fwd: 14, elbow: 24 }), ...hand('left', 0.45), ...hand('right', 0.45), neck: [8, 0, 0], head: [14, -8, 6], spine: [4, 0, 0] }),
  mic: P({ ...arm('right', { down: 62, fwd: 58, roll: -10, elbow: 118, fore: 70, flex: 0 }), ...hand('right', 0.7, 0.1, 0.6), ...arm('left', { down: 70, fwd: 10, elbow: 30 }) }),
};
// blend two poses numerically (bones absent from one side count as the other side's rest, i.e. zeros)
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

export async function loadSinger(url = 'assets/vrm/constraint_twist.vrm', { skin = null } = {}) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  vrm.scene.traverse((o) => { o.frustumCulled = false; });
  // materials by name (each MToon material may be duplicated for the outline pass)
  const mats = {};
  vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) { (mats[m.name.replace(/ \(Outline\)$/, '')] ||= []).push(m); }
  });
  if (skin) await skin(mats, loadTex, vrm);
  // hair chains (non-humanoid bones): remember rest rotations, sway them procedurally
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

  function update(S = {}) {
    H.resetNormalizedPose();
    const pose = Object.assign({}, S.poseName ? POSES[S.poseName] : IDLE, S.pose || {});
    for (const [b, r] of Object.entries(pose)) {
      const n = node(b); if (!n) continue;
      n.rotation.set(r[0] * D, r[1] * D, r[2] * D, r[3] || 'XYZ');
    }
    if (S.hips) { const h = node('hips'); h.position.y += S.hips[1] || 0; h.position.x += S.hips[0] || 0; h.position.z += S.hips[2] || 0; }
    H.update();
    // hair: travelling sine waves down each chain (closed form in t)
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
    // expressions
    const ex = S.expr || {};
    for (const k of EXPR) vrm.expressionManager?.setValue(k, ex[k] || 0);
    vrm.expressionManager?.update();
    // eyes
    if (vrm.lookAt) {
      vrm.lookAt.autoUpdate = false;
      if (S.lookAt) { vrm.scene.updateMatrixWorld(true); vrm.lookAt.lookAt(_v.set(...S.lookAt)); vrm.lookAt.yaw += (S.look || [0, 0])[0] * 0.3; vrm.lookAt.pitch += (S.look || [0, 0])[1] * 0.3; }
      else { vrm.lookAt.yaw = (S.look || [0, 0])[0]; vrm.lookAt.pitch = (S.look || [0, 0])[1]; }
      vrm.lookAt.update(0);
    }
    vrm.nodeConstraintManager?.update();
    root.updateMatrixWorld(true);
  }
  update({});
  return { vrm, root, mats, hair, update, node };
}
