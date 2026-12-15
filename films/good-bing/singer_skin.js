// singer_skin.js: Bing-blue restyle for the VRoid singer. Repainted textures (tools/bingify.py), cooler toon
// shading, and three original accessories built here: a pleated gradient skirt (with the white blouse it
// reads as a dress), a speech-bubble hair clip and a teal ribbon bow at the collar.
// The skirt's hem motion is a closed-form function of t (set in update), like everything else.
import * as THREE from 'three';
import { MToonMaterial } from '@pixiv/three-vrm';

const TEX = { Hair_00_HAIR: 'hair', HairBack_00_HAIR: 'hairback', EyeIris_00_EYE: 'iris', Tops_01_CLOTH: 'tops', Bottoms_01_CLOTH: 'bottoms', Shoes_01_CLOTH: 'shoes' };
const SHADE = {
  Hair_00_HAIR: [0.50, 0.58, 0.95], HairBack_00_HAIR: [0.5, 0.56, 0.9], Tops_01_CLOTH: [0.70, 0.77, 1.0],
  Body_00_SKIN: [0.93, 0.70, 0.76], Face_00_SKIN: [0.93, 0.70, 0.76],
};
const OUTLINE = { Hair_00_HAIR: [0.02, 0.03, 0.16], HairBack_00_HAIR: [0.02, 0.03, 0.16], Tops_01_CLOTH: [0.05, 0.1, 0.3], Shoes_01_CLOTH: [0.03, 0.05, 0.2] };

function toonMat(map, opts = {}) {
  const m = new MToonMaterial({
    map, shadeMultiplyTexture: map, shadeColorFactor: new THREE.Color(...(opts.shade || [0.62, 0.68, 0.98])),
    shadingToonyFactor: 0.9, shadingShiftFactor: -0.05, giEqualizationFactor: 0.9, side: opts.side ?? THREE.FrontSide,
    outlineWidthMode: 'worldCoordinates', outlineWidthFactor: opts.outline ?? 0.0008, outlineColorFactor: new THREE.Color(0.03, 0.05, 0.22), outlineLightingMixFactor: 1,
    emissiveMap: opts.emissiveMap || null, emissive: new THREE.Color(opts.emissiveMap ? 0xffffff : 0x000000),
  });
  return m;
}
// a mesh in her toon style (props: the mic); outline > 0 adds the inverted-hull outline
export function toonMesh(mesh, tex, opts = {}) {
  mesh.material = toonMat(tex, { ...opts, emissiveMap: opts.emissive ? tex : null });
  if (opts.emissive) mesh.material.emissive.setScalar(opts.emissive);
  return (opts.outline ?? 0.0008) > 0 ? withOutline(mesh) : mesh;
}
function withOutline(mesh) {
  const m = mesh.material, o = m.clone(); o.isOutline = true; o.side = THREE.BackSide; o.name = (m.name || '') + ' (Outline)';
  mesh.material = [m, o];
  const n = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count;
  mesh.geometry.clearGroups(); mesh.geometry.addGroup(0, n, 0); mesh.geometry.addGroup(0, n, 1);
  return mesh;
}
function canvasTex(w, h, paint, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return t;
}

// ---- skirt: elliptical pleated cone hung from the waist, built in hips space
const SK = { NI: 96, NJ: 22, y0: 1.0, y1: 0.6, r0: [0.127, 0.098], r1: [0.36, 0.31], zc: 0.03, zc1: 0.0, pleats: 14 };
function skirtShape(i, j, t, S) {
  const a = (i / SK.NI) * Math.PI * 2, f = j / SK.NJ;
  const flare = (S.flare ?? 1);
  const ef = f * f * (3 - 2 * f) * 0.35 + f * 0.65;
  let rx = SK.r0[0] + (SK.r1[0] - SK.r0[0]) * ef * flare, rz = SK.r0[1] + (SK.r1[1] - SK.r0[1]) * ef * flare;
  // box pleats deepen toward the hem
  const p = Math.cos(a * SK.pleats); const pleat = 1 + 0.06 * f * (Math.abs(p) ** 0.6 * Math.sign(p));
  // hem flutter: travelling waves around the hem, amplitude grows with depth (closed form in t)
  const sw = (S.swish ?? 1) * f * f;
  const wv = sw * (0.018 * Math.sin(a * 3 - t * 2.1) + 0.011 * Math.sin(a * 5 + t * 1.3 + 1.1));
  const r = pleat + wv / 0.3;
  const y = SK.y0 + (SK.y1 - SK.y0) * f + sw * 0.012 * Math.sin(a * 4 + t * 1.7) + (S.lift ?? 0) * f * f * 0.06;
  const sx = Math.sin(a), cz = Math.cos(a);
  return [sx * rx * r + (S.sway?.[0] ?? 0) * f * f * 0.05, y, SK.zc + (SK.zc1 - SK.zc) * f + cz * rz * r + (S.sway?.[1] ?? 0) * f * f * 0.05];
}
function buildSkirt() {
  const { NI, NJ } = SK, n = (NI + 1) * (NJ + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
  for (let j = 0; j <= NJ; j++) for (let i = 0; i <= NI; i++) { const k = j * (NI + 1) + i; uv[k * 2] = i / NI * 4; uv[k * 2 + 1] = j / NJ; }
  for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) {
    const a = j * (NI + 1) + i, b = a + 1, c = a + NI + 1, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const tex = canvasTex(64, 512, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2244d8'); gr.addColorStop(0.55, '#2c6bff'); gr.addColorStop(0.83, '#3a86ff'); gr.addColorStop(1, '#2a5df0');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#f4f8ff'; x.fillRect(0, h * 0.875, w, h * 0.028);
    x.fillStyle = '#22e1d4'; x.fillRect(0, h * 0.925, w, h * 0.014);
  });
  const glow = canvasTex(64, 512, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#0a5c57'; x.fillRect(0, h * 0.925, w, h * 0.014); });
  const mesh = withOutline(new THREE.Mesh(g, toonMat(tex, { side: THREE.DoubleSide, shade: [0.55, 0.62, 0.95], emissiveMap: glow })));
  mesh.name = 'skirt'; mesh.frustumCulled = false;
  const update = (t, S = {}) => {
    for (let j = 0; j <= NJ; j++) for (let i = 0; i <= NI; i++) {
      const k = (j * (NI + 1) + i) * 3, p = skirtShape(i % NI, j, t, S); pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2];
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals();
  };
  update(0);
  return { mesh, update };
}

// ---- waistband: a short elliptical band covering the tuck line
function buildBand() {
  const N = 96, pos = [], uv = [], idx = [];
  const rows = [[1.036, 0.114, 0.088, 0.039], [1.0, 0.125, 0.097, 0.03], [0.984, 0.128, 0.100, 0.028]];
  rows.forEach(([y, rx, rz, zc], j) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; pos.push(Math.sin(a) * rx, y, zc + Math.cos(a) * rz); uv.push(i / N, j / 2); } });
  for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const tex = canvasTex(8, 64, (x, w, h) => { x.fillStyle = '#1e3fd8'; x.fillRect(0, 0, w, h); x.fillStyle = '#22e1d4'; x.fillRect(0, h * 0.12, w, h * 0.1); });
  return withOutline(new THREE.Mesh(g, toonMat(tex, { shade: [0.55, 0.62, 0.95], outline: 0.0006 })));
}

// ---- speech-bubble hair clip: rounded bubble + tail, extruded with a bevel, three white dots
function buildClip() {
  const s = new THREE.Shape(), w = 0.05, h = 0.034, r = 0.013;
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(-w * 0.12, -h / 2); s.lineTo(-w * 0.30, -h / 2 - 0.013); s.lineTo(-w * 0.26, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 4, curveSegments: 10 });
  g.computeBoundingBox(); const bb = g.boundingBox;
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) - bb.min.x) / (bb.max.x - bb.min.x), (p.getY(k) - bb.min.y) / (bb.max.y - bb.min.y));
  const tex = canvasTex(128, 128, (x, W, H) => {
    const gr = x.createLinearGradient(0, H, W, 0); gr.addColorStop(0, '#1e3fd8'); gr.addColorStop(0.55, '#2c6bff'); gr.addColorStop(1, '#22e1d4');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
  });
  const grp = new THREE.Group();
  grp.add(withOutline(new THREE.Mesh(g, toonMat(tex, { shade: [0.7, 0.75, 1], outline: 0.0006 }))));
  const white = canvasTex(4, 4, (x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 4, 4); });
  const dg = new THREE.SphereGeometry(0.0042, 16, 10); dg.scale(1, 1, 0.45);
  for (let i = -1; i <= 1; i++) { const d = new THREE.Mesh(dg, toonMat(white, { shade: [0.85, 0.9, 1], outline: 0 })); d.position.set(i * 0.0125, 0.0005, 0.0095); grp.add(d); }
  return grp;
}

// ---- collar bow: two loops and two tails from lathe-ish tubes, teal
function buildBow() {
  const grp = new THREE.Group();
  const tex = canvasTex(64, 64, (x, W, H) => { const gr = x.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#19c4c0'); gr.addColorStop(0.5, '#22e1d4'); gr.addColorStop(1, '#19c4c0'); x.fillStyle = gr; x.fillRect(0, 0, W, H); });
  const mat = toonMat(tex, { shade: [0.45, 0.75, 0.85], outline: 0.0006, side: THREE.DoubleSide });
  const ribbon = (pts, wid) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const N = 40, pos = [], uvs = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, c = curve.getPoint(u), w = wid(u);
      pos.push(c.x, c.y + w / 2, c.z, c.x, c.y - w / 2, c.z); uvs.push(0, u, 1, u);
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    return withOutline(new THREE.Mesh(g, mat.clone()));
  };
  for (const s of [-1, 1]) {
    grp.add(ribbon([[0, 0, 0.004], [s * 0.022, 0.012, 0.0], [s * 0.042, 0.006, -0.006], [s * 0.040, -0.010, -0.004], [s * 0.020, -0.008, 0.0], [0, 0, 0.004]], (u) => 0.016 + 0.01 * Math.sin(u * Math.PI)));
    grp.add(ribbon([[0, -0.002, 0.004], [s * 0.010, -0.025, 0.002], [s * 0.016, -0.05, -0.002], [s * 0.022, -0.068, -0.004]], (u) => 0.012 + u * 0.006));
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), mat.clone()); knot.scale.set(1, 1.1, 0.6); knot.position.z = 0.004; grp.add(knot);
  return grp;
}

export async function skin(mats, loadTex, vrm) {
  const base = 'assets/vrm/tex/';
  const tex = {};
  await Promise.all(Object.values(TEX).map(async (k) => { tex[k] = await loadTex(base + k + '.png'); }));
  // the cute pass: a soft blush with anime hatching on her cheeks, big catchlights and a sparkle in her eyes
  const paint = (img, fn) => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
    x.drawImage(img, 0, 0); fn(x, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const oval = (x, cx, cy, rx, ry, stops) => {
    x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); stops.forEach(([o, c]) => g.addColorStop(o, c));
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
  };
  tex.iris = paint(tex.iris.image, (x, w, h) => {
    for (const cx of [0.254, 0.746]) {
      const cy = 0.512;
      oval(x, (cx + 0.03) * w, (cy - 0.1) * h, 0.036 * w, 0.05 * h, [[0, 'rgba(255,255,255,1)'], [0.7, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);
      oval(x, (cx - 0.036) * w, (cy + 0.05) * h, 0.014 * w, 0.014 * h, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
      // a four-point sparkle
      const sx = (cx + 0.046) * w, sy = (cy + 0.025) * h, r = 0.022 * w;
      x.fillStyle = 'rgba(235,255,253,0.95)'; x.beginPath();
      x.moveTo(sx, sy - r); x.quadraticCurveTo(sx, sy, sx + r * 0.6, sy); x.quadraticCurveTo(sx, sy, sx, sy + r); x.quadraticCurveTo(sx, sy, sx - r * 0.6, sy); x.quadraticCurveTo(sx, sy, sx, sy - r); x.fill();
    }
  });
  const face = mats.Face_00_SKIN?.[0]?.map?.image;
  if (face) {
    tex.face = paint(face, (x, w, h) => {
      for (const cx of [0.334, 0.666]) {
        const cy = 0.648;
        oval(x, cx * w, cy * h, 0.07 * w, 0.036 * h, [[0, 'rgba(255,112,138,0.5)'], [0.55, 'rgba(255,120,145,0.3)'], [1, 'rgba(255,130,150,0)']]);
        x.strokeStyle = 'rgba(226,84,112,0.55)'; x.lineWidth = 0.0032 * w; x.lineCap = 'round';
        for (const dx of [-0.022, 0, 0.022]) { x.beginPath(); x.moveTo((cx + dx - 0.006) * w, (cy + 0.011) * h); x.lineTo((cx + dx + 0.006) * w, (cy - 0.011) * h); x.stroke(); }
      }
    });
    TEX.Face_00_SKIN = 'face';
  }
  for (const [name, list] of Object.entries(mats)) {
    for (const m of list) {
      if (TEX[name]) { m.map = tex[TEX[name]]; m.shadeMultiplyTexture = tex[TEX[name]]; }
      if (SHADE[name] && m.shadeColorFactor) m.shadeColorFactor.setRGB(...SHADE[name]);
      if (OUTLINE[name] && m.outlineColorFactor) m.outlineColorFactor.setRGB(...OUTLINE[name]);
      if (/SKIN/.test(name) && m.color) m.color.setRGB(1.0, 0.93, 0.88);
      if (name === 'Hair_00_HAIR' && m.emissive) m.emissive.setRGB(0.16, 0.46, 0.62);   // angel-ring sheen: was warm orange
      m.needsUpdate = true;
    }
  }
  // tuck the boxy tee in at the waist so blouse + skirt read as one dress
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh || ![].concat(o.material).some((m) => m.name.startsWith('Tops_01_CLOTH'))) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i), z = p.getZ(i);
      if (Math.abs(x) > 0.21 || y > 1.13) continue;
      const k = 1 - Math.min(1, Math.max(0, (y - 1.03) / 0.10)); const kk = k * k * (3 - 2 * k);
      const ex = 0.111, ez = 0.084, zc = 0.028 + 0.016 * Math.min(1, Math.max(0, (y - 0.98) / 0.08));
      const r = Math.hypot(x / ex, (z - zc) / ez);
      if (r > 1) { const s2 = 1 + (1 / r - 1) * kk; p.setX(i, x * s2); p.setZ(i, zc + (z - zc) * s2); }
    }
    p.needsUpdate = true; o.geometry.computeVertexNormals();
  });
  const H = vrm.humanoid;
  vrm.scene.updateMatrixWorld(true);
  const hipsRaw = H.getRawBoneNode('hips'), headRaw = H.getRawBoneNode('head'), chestRaw = H.getRawBoneNode('upperChest');
  const skirt = buildSkirt(); vrm.scene.add(skirt.mesh); hipsRaw.attach(skirt.mesh);
  const band = buildBand(); vrm.scene.add(band); hipsRaw.attach(band);
  const clip = buildClip(); clip.position.set(0.083, 1.545, 0.045); clip.rotation.set(-0.1, 0.75, 0.32); vrm.scene.add(clip); headRaw.attach(clip);
  const bow = buildBow(); bow.position.set(0, 1.272, 0.098); bow.rotation.set(-0.25, 0, 0); vrm.scene.add(bow); chestRaw.attach(bow);
  vrm.scene.userData.extras = { skirt, clip, bow };
  // rim colour for night scenes: set per frame through rim()
  vrm.scene.userData.rim = (c, lift = 0, power = 4, mix = 0.15) => {
    for (const list of Object.values(mats)) for (const m of list) if (m.parametricRimColorFactor) { m.parametricRimColorFactor.set(c); m.parametricRimLiftFactor = lift; m.parametricRimFresnelPowerFactor = power; m.rimLightingMixFactor = mix; }
  };
  return toonMesh;
}
