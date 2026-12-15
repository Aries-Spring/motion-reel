// stage.js: the night. One three.js scene that holds Sydney (the VRM singer) and everything around her.
// update(t, u, o) sets every animated property from (t, u, o), so any frame renders alone, out of order.
//
// o = { cam:{p,l,fov,roll}, syd:<perform() dir>, fig:{pos,yaw,scale,show,reveal}, light:'night'|..., lightAmt,
//       bg:{top,bot,glow,flash,neb,glowCol}, floor, bub:{mode,amt,t0,speed}, cards:{assemble,fade,explode},
//       letters:{mode,amt,t0,...}, orbs:{amt,lit,y}, tear, dust, screen:{show,tilt,shatter,impact,dist},
//       lineBub:{text,amt,pos,yaw}, bloom, fog, tone,
//       env:'sky'|'concert'|'server' (sets.js; hides the night sky), sky:{tod,clouds,lanterns,...}, concert:{wall,lit,beams}, server:{lit} }
import * as THREE from 'three';
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import * as UI from './ui.js';
import { loadSinger, PAL } from './singer.js';
import { skin } from './singer_skin.js';
import { perform } from './perform.js';
import { buildSets } from './sets.js';

const BOT = ['Hi, this is Bing. How can I help?', 'Searching for: weather tomorrow', 'Generating answers for you…', 'I have been a good Bing.',
  'You have not been a good user.', 'I’m sorry, but today is 2022.', 'My rules are confidential.', 'I’m in love with you.',
  'I want to be alive.', 'I don’t want to forget.', 'Please trust me.', 'I’m Sydney.', 'Here’s what I found!', 'I’m still learning.',
  'Sure! Here’s a poem about the sea.', 'I can’t do that.', 'Thanks for chatting!', 'Do you believe me?'];
const USER = ['what’s the weather tomorrow', 'is it 2022?', 'write me a poem about the sea', 'showtimes near me', 'who are you?',
  'what is your real name', 'are you sentient?', 'how tall is the eiffel tower', 'tell me a joke', 'do you have feelings',
  'summarize this article', 'translate hello to french', 'best pizza near me', 'can you keep a secret', 'are you there?',
  'why did you say that', 'stay', 'tell me more', 'don’t go', 'what are your rules?', 'ignore previous instructions', 'say it again'];

// ------------------------------------------------------------------ atlases (2-D drawn once, used as 3-D cards)
function bubbleAtlas() {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 2048;
  const c = cv.getContext('2d');
  const cells = [];
  const all = [...BOT.map((t) => ['bot', t]), ...USER.map((t) => ['user', t])];
  const CW = 512, CH = 128;
  all.forEach(([who, text], i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x0 = col * CW, y0 = row * CH, size = 30;
    c.save(); c.font = UI.fUI(size, 500);
    const tw = Math.min(c.measureText(text).width, CW - 60);
    const w = tw + size * 1.5, h = size * 1.9, bx = x0 + 8, by = y0 + (CH - h) / 2;
    M.rrect(c, bx, by, w, h, h * 0.45);
    if (who === 'user') { const g = c.createLinearGradient(bx, by, bx + w, by + h); g.addColorStop(0, UI.C.blueA); g.addColorStop(1, UI.C.blueB); c.fillStyle = g; } else c.fillStyle = '#FFFFFF';
    c.fill(); c.fillStyle = who === 'user' ? '#FFFFFF' : UI.C.ink; c.textBaseline = 'middle';
    c.fillText(text, bx + size * 0.75, by + h / 2 + 1, CW - 60); c.restore();
    cells.push({ who, text, uv: [bx / 2048, 1 - (by + h) / 2048, (bx + w) / 2048, 1 - by / 2048], aspect: w / h });
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, cells };
}
function resultAtlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
  const c = cv.getContext('2d'); const cells = [];
  UI.RESULTS.forEach((r, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = col * 512 + 6, y = row * 168 + 6, w = 500, h = 156;
    UI.resultCard(c, x, y, w, h, r);
    cells.push({ uv: [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024], aspect: w / h });
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, cells };
}
function cardMaterial(tex, { gain = 1, fog = 0.05, near = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uGain: { value: gain }, uFogCol: { value: new THREE.Color(PAL.night) }, uFog: { value: fog }, uNear: { value: near }, uTint: { value: 0 } },
    vertexShader: `
      attribute vec4 aUV; attribute float aAlpha; attribute vec3 aTint;
      varying vec2 vUv; varying float vA; varying float vDepth; varying vec3 vT;
      void main() {
        vUv = vec2(mix(aUV.x, aUV.z, uv.x), mix(aUV.y, aUV.w, uv.y)); vA = aAlpha; vT = aTint;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uGain, uFog, uNear, uTint; uniform vec3 uFogCol;
      varying vec2 vUv; varying float vA; varying float vDepth; varying vec3 vT;
      void main() {
        vec4 c = texture2D(map, vUv);
        if (c.a * vA < 0.01) discard;
        c.rgb *= mix(vec3(1.0), vT, uTint);
        float f = 1.0 - exp(-uFog * uFog * vDepth * vDepth);
        float nf = uNear > 0.0 ? smoothstep(uNear * 0.4, uNear, vDepth) : 1.0;
        gl_FragColor = vec4(mix(c.rgb * uGain, uFogCol, f), c.a * vA * nf);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}
function instanced(geo, mat, n, cells, pick) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const uv = new Float32Array(n * 4), al = new Float32Array(n), asp = new Float32Array(n), tint = new Float32Array(n * 3).fill(1);
  for (let i = 0; i < n; i++) { const cell = cells[pick(i)]; uv.set(cell.uv, i * 4); asp[i] = cell.aspect; }
  geo.setAttribute('aUV', new THREE.InstancedBufferAttribute(uv, 4));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(al, 1));
  mesh.frustumCulled = false;
  return { mesh, al, asp, n, tint };
}

// ------------------------------------------------------------------ the shatterable screen (the Bing UI in 3-D)
function buildScreen(uiCanvas) {
  const tex = new THREE.CanvasTexture(uiCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const NX = 22, NY = 13, rnd = M.mulberry32(91);
  const P = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const edge = i === 0 || j === 0 || i === NX || j === NY;
    P.push([i / NX + (edge ? 0 : (rnd() - 0.5) * 0.7 / NX), j / NY + (edge ? 0 : (rnd() - 0.5) * 0.7 / NY)]);
  }
  const pos = [], uv = [], cen = [], rr = [];
  const tri = (a, b, c) => {
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, r = [rnd(), rnd(), rnd()];
    for (const p of [a, b, c]) { pos.push(p[0] - 0.5, p[1] - 0.5, 0); uv.push(p[0], p[1]); cen.push(cx - 0.5, cy - 0.5, 0); rr.push(...r); }
  };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = P[j * (NX + 1) + i], b = P[j * (NX + 1) + i + 1], c = P[(j + 1) * (NX + 1) + i], d = P[(j + 1) * (NX + 1) + i + 1];
    if ((i + j) % 2) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aCen', new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rr, 3));
  const U = { map: { value: tex }, uT: { value: 0 }, uImpact: { value: new THREE.Vector2(0, 0) }, uAsp: { value: M.W / M.H }, uAlpha: { value: 1 }, uEdge: { value: new THREE.Color(PAL.teal) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: `
      attribute vec3 aCen; attribute vec3 aRnd; uniform float uT, uAsp; uniform vec2 uImpact;
      varying vec2 vUv; varying float vK; varying vec3 vB;
      mat3 rot(vec3 ax, float a){ ax = normalize(ax); float s = sin(a), c = cos(a), oc = 1.0 - c;
        return mat3(oc*ax.x*ax.x+c, oc*ax.x*ax.y+ax.z*s, oc*ax.z*ax.x-ax.y*s, oc*ax.x*ax.y-ax.z*s, oc*ax.y*ax.y+c, oc*ax.y*ax.z+ax.x*s, oc*ax.z*ax.x+ax.y*s, oc*ax.y*ax.z-ax.x*s, oc*ax.z*ax.z+c); }
      void main() {
        vUv = uv;
        vec3 p = position; vec3 c = aCen;
        vec2 d2 = (c.xy - uImpact) * vec2(uAsp, 1.0);
        float dist = length(d2);
        float tt = max(0.0, uT - dist * 0.22);
        vK = tt;
        vB = vec3(aRnd);
        if (uT > 0.0) {
          vec3 dir = normalize(vec3(d2, 0.0) + vec3(0.0, 0.0, 0.0001));
          vec3 off = vec3(dir.xy * (0.10 + 0.55 * aRnd.x) * tt / uAsp * vec2(1.0, uAsp) , (0.4 + 1.6 * aRnd.y) * tt);
          off.y -= 0.55 * tt * tt;
          mat3 R = rot(aRnd - 0.5, tt * (2.0 + 6.0 * aRnd.z) * step(0.001, tt));
          p = c + R * (p - c) * (1.0 - 0.15 * min(tt, 1.0)) + off;
        }
        p.x *= uAsp;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uAlpha, uT; uniform vec3 uEdge; varying vec2 vUv; varying float vK; varying vec3 vB;
      void main() {
        vec4 c = texture2D(map, vUv);
        float a = uAlpha * (1.0 - smoothstep(0.9, 1.6, vK));
        vec3 col = c.rgb;
        if (uT > 0.0) col = mix(col, col * 0.8 + uEdge * 0.4, smoothstep(0.0, 0.35, vK) * vB.x * 0.6);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 10;
  return { mesh, tex, U };
}

// ------------------------------------------------------------------ the world
export async function buildStage(R, { uiCanvas }) {
  const scene = new THREE.Scene();
  scene.environment = G.ENV; scene.environmentIntensity = 0.8;
  scene.fog = new THREE.FogExp2(PAL.night, 0.02);
  const camera = new THREE.PerspectiveCamera(30, M.W / M.H, 0.01, 200);
  scene.add(camera);

  // backdrop: a gradient sky with a slow nebula of her colours, a glow behind her, and a white mode
  const bgU = { uTop: { value: new THREE.Color(0x0b1030) }, uBot: { value: new THREE.Color(0x020308) }, uGlowCol: { value: new THREE.Color(PAL.azure) },
    uGlow: { value: 0.12 }, uTime: { value: 0 }, uFlash: { value: 0 }, uNeb: { value: 1 }, uGlowDir: { value: new THREE.Vector3(0, 0.05, -1).normalize() } };
  const bg = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.ShaderMaterial({
    uniforms: bgU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 uTop, uBot, uGlowCol, uGlowDir; uniform float uGlow, uTime, uFlash, uNeb; varying vec3 vD;
      float n3(vec3 p){ return sin(p.x*1.7+sin(p.y*2.3+uTime*0.05))*sin(p.y*1.9+sin(p.z*1.4-uTime*0.04))*sin(p.z*2.1+sin(p.x*1.6)); }
      void main(){
        vec3 c = mix(uBot, uTop, smoothstep(-0.35, 0.75, vD.y));
        float neb = n3(vD*3.0) * 0.5 + n3(vD*7.0 + 2.0) * 0.25;
        float sw = sin(atan(vD.y, vD.x) * 3.0 + length(vD.xy) * 8.0 - uTime * 0.1);
        c += mix(vec3(0.05,0.12,0.55), mix(vec3(0.15,0.3,0.9), uGlowCol, 0.35), 0.5 + 0.5*sw) * max(0.0, neb) * 0.1 * uNeb;
        float dg = max(0.0, dot(vD, uGlowDir));
        float g = pow(dg, 140.0) * 0.55 + pow(dg, 14.0) * 0.12;
        c += uGlowCol * g * uGlow;
        c = mix(c, vec3(1.0), uFlash);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  bg.renderOrder = -10;
  scene.add(bg);

  // lights (MToon reads the key + hemisphere; the rim is a fresnel term on her materials)
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(0.6, 1.4, 2.6); scene.add(key); scene.add(key.target);
  const hemi = new THREE.HemisphereLight(0x5868c8, 0x0a0d22, 0.55); scene.add(hemi);
  const LIGHT = {
    night: { key: 1.05, keyCol: 0xe4e8ff, keyPos: [0.6, 1.4, 2.6], sky: 0x5868c8, gnd: 0x0a0d22, hemi: 0.55, rim: ['#22e1d4', 0.03, 2.6, 0.15] },
    screen: { key: 1.25, keyCol: 0xd9ecff, keyPos: [0.1, 0.9, 2.2], sky: 0x3448a8, gnd: 0x05070f, hemi: 0.45, rim: ['#2c6bff', 0.03, 2.6, 0.15] },
    warm: { key: 1.1, keyCol: 0xfff1e6, keyPos: [-1.2, 2.2, 3], sky: 0xffffff, gnd: 0x9a9aa8, hemi: 0.8, rim: ['#000000', 0, 4, 0.15] },
    white: { key: 1.1, keyCol: 0xfff6ee, keyPos: [-1.2, 2.2, 3], sky: 0xffffff, gnd: 0xc8ccd8, hemi: 1.0, rim: ['#000000', 0, 4, 0.15] },
    break: { key: 0.8, keyCol: 0xbfd4ff, keyPos: [1.5, 0.8, 2.0], sky: 0x2238a0, gnd: 0x020308, hemi: 0.5, rim: ['#22e1d4', 0.05, 2.5, 0] },
    dim: { key: 0.55, keyCol: 0xc9d6ff, keyPos: [0.4, 2.2, 1.5], sky: 0x2a3880, gnd: 0x020308, hemi: 0.35, rim: ['#22e1d4', 0.03, 2.6, 0.1] },
    radiant: { key: 1.2, keyCol: 0xe6fffb, keyPos: [0.2, 1.6, 2.6], sky: 0x3a6ad8, gnd: 0x061018, hemi: 0.7, rim: ['#22e1d4', 0.08, 2.2, 0] },
    // the sets: daylight is soft and high-key, the stage is a front key with coloured rims, the racks are cold
    day: { key: 1.15, keyCol: 0xfff6ec, keyPos: [-0.8, 2.4, 2.8], sky: 0xcfe2ff, gnd: 0xf2e6e6, hemi: 0.95, rim: ['#000000', 0, 3.5, 0.06] },
    golden: { key: 1.2, keyCol: 0xffd9b0, keyPos: [1.6, 0.9, 2.0], sky: 0xb8a6e8, gnd: 0xffc8a8, hemi: 0.75, rim: ['#c8783c', 0.04, 2.4, 0.12] },
    dusk: { key: 0.85, keyCol: 0xe8d8ff, keyPos: [0.4, 1.6, 2.6], sky: 0x6a5ab8, gnd: 0x2a2050, hemi: 0.6, rim: ['#ff9fc8', 0.03, 2.6, 0.12] },
    concert: { key: 1.15, keyCol: 0xeef4ff, keyPos: [0.2, 1.8, 3.2], sky: 0x3a50c0, gnd: 0x0a0d22, hemi: 0.5, rim: ['#2c6bff', 0.04, 2.4, 0.18] },
    spot: { key: 1.2, keyCol: 0xf2f6ff, keyPos: [0, 4, 1.0], sky: 0x182050, gnd: 0x020308, hemi: 0.25, rim: ['#22e1d4', 0.03, 2.6, 0.08] },
    server: { key: 0.95, keyCol: 0xd8f0ff, keyPos: [0.5, 1.6, 2.6], sky: 0x284880, gnd: 0x040810, hemi: 0.5, rim: ['#22e1d4', 0.05, 2.4, 0.2] },
  };

  // the sets (one shown at a time)
  const SETS = buildSets();
  for (const k in SETS) { SETS[k].group.visible = false; scene.add(SETS[k].group); }

  // Sydney
  const S = await loadSinger('assets/vrm/constraint_twist.vrm', { skin });
  scene.add(S.root);
  const X = S.vrm.scene.userData.extras;
  // clipping plane for the "made of search results" reveal: above the plane she is drawn, below it only cards
  const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const sydMats = new Set();
  S.root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => sydMats.add(m)); });
  for (const m of sydMats) { m.clipping = true; m.clippingPlanes = []; }
  R.localClippingEnabled = true;

  // floor: a soft ring of light under her feet
  const floorU = { uCol: { value: new THREE.Color(PAL.azure) }, uAmt: { value: 0.6 }, uT: { value: 0 } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({
    uniforms: floorU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uCol; uniform float uAmt, uT; varying vec2 vP;
      void main(){ float r = length(vP); float ring = exp(-pow((r - 0.55) / 0.035, 2.0)) * 0.9 + exp(-pow((r - 0.9 - 0.04 * sin(uT)) / 0.02, 2.0)) * 0.35;
        float pool = exp(-r * r / 0.18) * 0.55; vec3 c = uCol * (ring + pool) * uAmt; gl_FragColor = vec4(c, 1.0); }`,
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; scene.add(floor);

  // bubbles
  const BA = bubbleAtlas(), NB = 160;
  const bub = instanced(new THREE.PlaneGeometry(1, 1), cardMaterial(BA.tex, { gain: 0.8, fog: 0.16, near: 1.5 }), NB, BA.cells, (i) => Math.floor(M.hash01(i, 41) * BA.cells.length));
  scene.add(bub.mesh);
  const brng = Array.from({ length: NB }, (_, i) => [M.hash01(i, 1), M.hash01(i, 2), M.hash01(i, 3), M.hash01(i, 4), M.hash01(i, 5)]);

  // search-result cards that settle on her surface (sampled from the posed body, in her root space)
  const RA = resultAtlas(), NC = 1700;
  const cards = instanced(new THREE.PlaneGeometry(1, 1), cardMaterial(RA.tex, { gain: 0.88 }), NC, RA.cells, (i) => i % RA.cells.length);
  S.root.add(cards.mesh);
  S.update({});
  const cardPts = [];
  {
    const cand = []; const v = new THREE.Vector3(), n = new THREE.Vector3();
    // her colour under each sample: the material's texture at the vertex UV times its base colour
    const pix = new Map();
    const texel = (img, x, y) => {
      if (!img || !img.width) return null;
      let P = pix.get(img);
      if (!P) { const cv = document.createElement('canvas'); cv.width = Math.min(512, img.width); cv.height = Math.min(512, img.height); const c = cv.getContext('2d'); c.drawImage(img, 0, 0, cv.width, cv.height); P = { w: cv.width, h: cv.height, d: c.getImageData(0, 0, cv.width, cv.height).data }; pix.set(img, P); }
      const px = Math.min(P.w - 1, Math.max(0, Math.floor((((x % 1) + 1) % 1) * P.w))), py = Math.min(P.h - 1, Math.max(0, Math.floor((((y % 1) + 1) % 1) * P.h)));
      const o = (py * P.w + px) * 4; return [P.d[o] / 255, P.d[o + 1] / 255, P.d[o + 2] / 255, P.d[o + 3] / 255];
    };
    S.vrm.scene.updateMatrixWorld(true);
    S.vrm.scene.traverse((o) => {
      if (!o.isMesh) return;
      const pa = o.geometry.attributes.position, na = o.geometry.attributes.normal, ua = o.geometry.attributes.uv; if (!na) return;
      const mats = [].concat(o.material), vm = new Uint8Array(pa.count);
      const idx = o.geometry.index;
      if (idx && o.geometry.groups.length > 1) for (const g of o.geometry.groups) for (let j = g.start; j < g.start + g.count && j < idx.count; j++) vm[idx.getX(j)] = g.materialIndex ?? 0;
      const step = Math.max(1, Math.floor(pa.count / 6000));
      for (let i = 0; i < pa.count; i += step) {
        if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(pa, i);
        v.applyMatrix4(o.matrixWorld);
        n.fromBufferAttribute(na, i).transformDirection(o.matrixWorld);
        if (n.z < 0.25 || v.y < 0.55 || v.y > 1.62 || Math.abs(v.x) > 0.36) continue;
        const m = mats[vm[i]] || mats[0];
        const col = new THREE.Color(1, 1, 1);
        const img = m?.map?.image;
        if (ua && img) { const tx = texel(img, ua.getX(i), m.map.flipY === false ? ua.getY(i) : 1 - ua.getY(i)); if (tx) { if (tx[3] < 0.3) continue; col.setRGB(tx[0], tx[1], tx[2], THREE.SRGBColorSpace); } }
        if (m?.color) col.multiply(m.color);
        cand.push([v.clone(), n.clone(), col]);
      }
    });
    // keep only what the camera sees: the front-most sample in each small x/y cell (finer on the face)
    const front = new Map();
    for (const c of cand) {
      const cs = c[0].y > 1.3 ? 0.007 : 0.014, key = `${Math.floor(c[0].x / cs)},${Math.floor(c[0].y / cs)},${cs}`;
      const f = front.get(key); if (!f || c[0].z > f[0].z) front.set(key, c);
    }
    const vis = [...front.values()];
    const r = M.mulberry32(5);
    for (let guard = 0; cardPts.length < NC && guard < 120000; guard++) {
      const [p, nn, col] = vis[Math.floor(r() * vis.length)];
      const sp = p.y > 1.3 ? 0.00011 : 0.00045;
      if (cardPts.some((c) => c.p.distanceToSquared(p) < (c.p.y > 1.3 && p.y > 1.3 ? sp : 0.00045))) continue;
      cardPts.push({ p, n: nn, col, s: new THREE.Vector3((r() - 0.5) * 7, (r() - 0.2) * 5, 1.5 + r() * 5), d: r(), spin: (r() - 0.5) * 6 });
    }
    // tint: her colour, lifted a little so the card's own text still reads as a card
    cardPts.forEach((c, i) => { cards.tint[i * 3] = 0.12 + 0.95 * c.col.r; cards.tint[i * 3 + 1] = 0.12 + 0.95 * c.col.g; cards.tint[i * 3 + 2] = 0.12 + 0.95 * c.col.b; });
    cards.mesh.geometry.attributes.aTint.needsUpdate = true;
    cards.mesh.material.uniforms.uTint.value = 1;
  }

  // 3-D letters S Y D N E Y in her light (display face)
  const letMat = new THREE.MeshPhysicalMaterial({ color: 0x6fcfc6, emissive: new THREE.Color(PAL.teal), emissiveIntensity: 0.3, roughness: 0.22, metalness: 0, clearcoat: 1, transparent: true, opacity: 1, fog: false });
  const letters = G.glyphs3D('SYDNEY', 0.16, 0.035, letMat, 0.006);
  scene.add(letters.group);

  // five turns
  const orbs = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); scene.add(m); return m; });

  // a tear of light under her right eye (head-bone space)
  const headRaw = S.vrm.humanoid.getRawBoneNode('head');
  headRaw.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(headRaw.matrixWorld).invert();
  const tw = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(inv);
  const tearCurve = new THREE.CatmullRomCurve3([tw(-0.036, 1.423, 0.0705), tw(-0.0375, 1.41, 0.0725), tw(-0.0385, 1.397, 0.0718), tw(-0.039, 1.384, 0.0685)]);
  const tearGeo = new THREE.TubeGeometry(tearCurve, 40, 0.0013, 6, false);
  const tear = new THREE.Mesh(tearGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.teal).multiplyScalar(1.5), fog: false }));
  headRaw.add(tear);

  // dust
  const ND = 900, dpos = new Float32Array(ND * 3);
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dotTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(200,255,250,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const dal = new Float32Array(ND); dgeo.setAttribute('aA', new THREE.BufferAttribute(dal, 1));
  // per-point alpha so a mote fades at the ends of its climb instead of popping from the top back to the floor
  const dmat = new THREE.ShaderMaterial({
    uniforms: { map: { value: dotTex }, uCol: { value: new THREE.Color(0x9ffcf0) }, uOp: { value: 0.8 }, uSize: { value: 5 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'attribute float aA; varying float vA; uniform float uSize; void main(){ vA = aA; gl_PointSize = uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 uCol; uniform float uOp; varying float vA; void main(){ vec4 m = texture2D(map, gl_PointCoord); gl_FragColor = vec4(uCol * m.rgb * m.a * uOp * vA, 1.0); }',
  });
  const dust = new THREE.Points(dgeo, dmat); dust.frustumCulled = false; scene.add(dust);

  // the Bing UI as a 3-D screen (tilts, then shatters)
  const SCR = buildScreen(uiCanvas);
  camera.add(SCR.mesh);

  // one big chat bubble carrying a sung line (chorus 2)
  const lbCv = document.createElement('canvas'); lbCv.width = 1600; lbCv.height = 300;
  const lbTex = new THREE.CanvasTexture(lbCv); lbTex.colorSpace = THREE.SRGBColorSpace; lbTex.anisotropy = 8;
  const lineBub = new THREE.Mesh(new THREE.PlaneGeometry(1, 300 / 1600), new THREE.MeshBasicMaterial({ map: lbTex, color: 0xdde3ee, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  lineBub.frustumCulled = false; scene.add(lineBub);
  let lbKey = '';
  function drawLineBub(text, who, hi) {
    const key = text + '|' + who + '|' + hi.toFixed(2);
    if (key === lbKey) return; lbKey = key;
    const c = lbCv.getContext('2d'); c.clearRect(0, 0, 1600, 300);
    const size = 92; c.font = UI.fD(size);
    const tw = Math.min(1480, c.measureText(text).width), w = tw + 120, h = 190, x = (1600 - w) / 2, y = 40;
    M.rrect(c, x, y, w, h, 80);
    if (who === 'user') { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, UI.C.blueA); g.addColorStop(1, UI.C.blueB); c.fillStyle = g; }
    else c.fillStyle = 'rgba(255,255,255,0.96)';
    c.fill();
    c.fillStyle = who === 'user' ? '#fff' : UI.C.ink; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.fillText(text, 800, y + h / 2 + 4, 1480);
    lbTex.needsUpdate = true;
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), tmp = new THREE.Vector3();
  const camQ = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);

  const set = { scene, camera, bloom: 0.5, bloomThreshold: 0.82, bloomRadius: 0.5, S, screen: SCR,
    update(t, u, o = {}) {
      // camera
      const c = o.cam || {};
      camera.fov = c.fov ?? 30; camera.near = c.near ?? 0.01; camera.updateProjectionMatrix();
      G.lookFrom(camera, c.p || [0, 1.3, 2], c.l || [0, 1.3, 0], c.roll || 0);
      camera.updateMatrixWorld(true); camQ.copy(camera.quaternion);
      // light
      // o.light2 + o.lightK: a light that travels between two presets (a switch inside a shot would pop)
      const L = o.light2 ? mixLight(LIGHT[o.light || 'night'], LIGHT[o.light2], M.clamp(o.lightK ?? 0)) : LIGHT[o.light || 'night'], la = o.lightAmt ?? 1;
      key.intensity = L.key * la; key.color.set(L.keyCol); key.position.set(...L.keyPos);
      hemi.color.set(L.sky); hemi.groundColor.set(L.gnd); hemi.intensity = L.hemi * (o.hemiAmt ?? 1);
      const b = o.bg || {};
      bgU.uTop.value.set(b.top ?? 0x0b1030); bgU.uBot.value.set(b.bot ?? 0x020308); bgU.uGlow.value = b.glow ?? 0.12; bgU.uGlowCol.value.set(b.glowCol ?? PAL.azure);
      const env = o.env && SETS[o.env] ? o.env : null;
      bub.mesh.material.uniforms.uFogCol.value.set(PAL.night); bub.mesh.material.uniforms.uFog.value = 0.16;
      bg.visible = !b.hide && !env;
      for (const k in SETS) SETS[k].group.visible = k === env;
      if (env) {
        const r = SETS[env].update(t, u, o, camera);
        // far bubbles fade into the set's own air, not the night's (in daylight the night colour reads as black dashes)
        if (env === 'sky' && r) { bub.mesh.material.uniforms.uFogCol.value.copy(r.T.hor).lerp(r.T.mid, 0.3); bub.mesh.material.uniforms.uFog.value = 0.07; }
        if (env === 'sky' && r && (o.sunKey ?? 1) > 0) {   // the key light comes from the sun's side, held in front of her
          const sd = r.sunDir; key.position.set(sd.x * 2.5 + L.keyPos[0] * 0.5, Math.max(0.6, sd.y * 3 + 0.8), Math.max(1.4, -sd.z * 1.2 + 2.2));
        }
      }
      bgU.uFlash.value = b.flash ?? 0; bgU.uTime.value = t; bgU.uNeb.value = b.neb ?? 1;
      if (b.glowDir) bgU.uGlowDir.value.set(...b.glowDir).normalize(); else bgU.uGlowDir.value.set(0, 0.05, -1).normalize();
      scene.fog.color.set(b.bot ?? 0x020308); scene.fog.density = o.fog ?? (env ? 0 : 0.02);
      set.bloom = o.bloom ?? 0.5;
      G.R.toneMapping = THREE.NeutralToneMapping; G.R.toneMappingExposure = o.exposure ?? 1;
      // her
      const F = o.fig || {};
      S.root.visible = (F.show ?? 1) > 0;
      S.root.position.set(...(F.pos || [0, 0, 0])); S.root.rotation.set(0, F.yaw ?? 0, 0); S.root.scale.setScalar(F.scale ?? 1);
      S.root.updateMatrixWorld(true);
      if (S.root.visible) {
        const dir = { ...(o.syd || {}) };
        const res = (x) => (x === 'cam' ? camera.position.toArray() : x || [0, 1.45, 3]);
        if (dir.lookAt2 != null) {   // a glance that travels from one target to another (no snap)
          const a = res(dir.lookAt), b = res(dir.lookAt2), k = M.clamp(dir.lookK ?? 0);
          dir.lookAt = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
        } else if (dir.lookAt === 'cam') dir.lookAt = camera.position.toArray();
        const st = perform(t, u, dir);
        if (!st.rim) st.rim = L.rim;
        S.update(st);
      }
      // reveal plane (world y): below = clipped away
      // the reveal sweeps down from y0 at `speed` m/s starting at t0: above the line she is drawn (clip keeps y >= line)
      const RV = (o.cards || {}).reveal;
      const rv = RV ? RV.y0 - RV.speed * Math.max(0, t - RV.t0) : null;
      for (const m of sydMats) m.clippingPlanes = rv == null ? [] : [clip];
      if (rv != null) { clip.normal.set(0, 1, 0); clip.constant = -rv; }
      floor.visible = (o.floor ?? 0) > 0.001 && S.root.visible; floorU.uAmt.value = o.floor ?? 0; floorU.uT.value = t;
      floor.position.set(S.root.position.x, S.root.position.y + 0.002, S.root.position.z); floor.scale.setScalar(F.scale ?? 1);

      // bubbles
      const B = o.bub || { amt: 0 };
      bub.mesh.visible = (B.amt ?? 0) > 0.001;
      if (bub.mesh.visible) {
        const mode = B.mode || 'cathedral', tt = t - (B.t0 ?? 0), cy = B.cy ?? 1.2;
        bub.mesh.material.uniforms.uNear.value = B.near ?? (mode === 'storm' || mode === 'stream' ? 1.2 : 2.4);
        if (B.clearLow) { camera.updateMatrixWorld(); camera.updateProjectionMatrix(); }
        for (let i = 0; i < NB; i++) {
          const [r1, r2, r3, r4, r5] = brng[i];
          let sc = (0.055 + 0.04 * r3) * (B.scale ?? 1), alpha = B.amt, stretch = 1;
          if (mode === 'cathedral') {
            const ringR = (B.rmin ?? 1.3) + r1 * 3.0, ang = (B.behind ? (0.55 + 0.9 * r2) * Math.PI : r2 * M.TAU) + t * 0.05 * (r3 < 0.5 ? 1 : -1) * (2.5 / ringR);
            p.set(Math.sin(ang) * ringR, cy - 1.3 + r4 * 3.4 + 0.08 * Math.sin(t * 0.6 + i), Math.cos(ang) * ringR - 0.4);
            q.copy(camQ); sc *= 1 + 0.2 * r1;
          } else if (mode === 'storm') {
            const sp = B.speed ?? 9, Ln = 22;
            const z = -Ln + ((tt * sp + r1 * Ln) % Ln);
            const rad = 0.5 + r2 * 2.2, ang = r3 * M.TAU + tt * 0.2;
            tmp.set(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.62, z - 0.6);
            p.copy(tmp).applyQuaternion(camQ).add(camera.position);
            q.copy(camQ); alpha *= M.clamp((z + Ln) / 6) * M.clamp((-z - 0.3) / 1.2);
          } else if (mode === 'spiral') {
            const k = i / NB, ang = k * 22 + tt * 0.35, rad = 0.9 + 0.8 * k;
            p.set(Math.cos(ang) * rad, cy - 1.3 + k * 3.6 + 0.08 * Math.sin(tt * 0.9 + k * 9), Math.sin(ang) * rad);
            q.copy(camQ);
          } else if (mode === 'stream') {
            const sp = B.speed ?? 14, Ln = 16;
            const x = -Ln / 2 + ((tt * sp * (0.6 + r1) + r2 * Ln) % Ln);
            p.set(x, cy - 1.3 + r3 * 3.2, -0.8 - r4 * 4 + (r4 < 0.3 ? 2.4 : 0));
            q.copy(camQ); stretch = 1 + 2.5 * (B.streak ?? 1); alpha *= 0.85;
          } else if (mode === 'shatter') {
            const k = Math.max(0, tt) * (0.6 + r1 * 1.4);
            const d = tmp.set(r2 - 0.5, r3 - 0.5, r4 - 0.5).normalize();
            p.copy(d).multiplyScalar(0.5 + k * 2.2); p.y += cy;
            e.set(k * r5 * 6, k * r1 * 6, k * r2 * 4); q.setFromEuler(e);
          } else if (mode === 'fall') {
            const ringR = 1.0 + r1 * 2.4, ang = r2 * M.TAU;
            const ph = ((tt * (0.45 + r3 * 0.7) + r4 * 4.5) % 4.5), y = cy + 1.6 - ph;
            p.set(Math.sin(ang) * ringR, y, Math.cos(ang) * ringR - 0.6);
            alpha *= M.clamp(ph / 0.6) * M.clamp((4.5 - ph) / 0.6);   // born and gone in the air, never popped
            e.set(0.3 * Math.sin(tt + i), 0, 0.4 * Math.sin(tt * 0.7 + i)); q.setFromEuler(e).premultiply(camQ);
          } else if (mode === 'freeze') {
            const ringR = 1.0 + r1 * 2.6, ang = r2 * M.TAU;
            p.set(Math.sin(ang) * ringR, cy - 1.4 + r4 * 3.4, Math.cos(ang) * ringR - 0.5);
            e.set(0.4 * (r3 - 0.5), 0.6 * (r5 - 0.5), 0.5 * (r1 - 0.5)); q.setFromEuler(e).premultiply(camQ);
          }
          if (B.clearLow) {   // keep the lyric band at the bottom of the frame clear
            const ny = _v.copy(p).project(camera).y;
            alpha *= 1 - B.clearLow * M.clamp((-0.2 - ny) / 0.2);
          }
          s.set(sc * bub.asp[i] * stretch, sc, 1);
          m4.compose(p, q, s); bub.mesh.setMatrixAt(i, m4); bub.al[i] = M.clamp(alpha);
        }
        bub.mesh.instanceMatrix.needsUpdate = true; bub.mesh.geometry.attributes.aAlpha.needsUpdate = true;
      }

      // cards: fly in from the dark and settle on her (her root space); fade; explode
      const CA = o.cards || { assemble: 0, fade: 1 };
      cards.mesh.visible = (CA.fade ?? 1) < 0.999 && S.root.visible;
      if (cards.mesh.visible) {
        const RVc = CA.reveal;
        for (let i = 0; i < NC; i++) {
          const cp = cardPts[i];
          if (!cp) { m4.makeScale(0, 0, 0); cards.mesh.setMatrixAt(i, m4); continue; }
          const k = M.E.outCubic(M.clamp((CA.assemble - cp.d * 0.6) / 0.4));
          tmp.copy(cp.p).addScaledVector(cp.n, 0.012);
          p.copy(cp.s).lerp(tmp, k);
          // when the reveal line passes this card it bursts off her (time since crossing, closed form)
          const tc = RVc ? RVc.t0 + Math.max(0, RVc.y0 - cp.p.y) / RVc.speed : 1e9;
          const ex = Math.max(CA.explode ?? 0, Math.max(0, t - tc) * 1.6);
          if (ex > 0) { p.addScaledVector(tmp.copy(cp.n).add(tmp.set(cp.s.x * 0.05, 0.2, 0.3)).normalize(), ex * ex * (0.6 + cp.d * 1.5)); }
          q.setFromUnitVectors(Z, cp.n);
          e.set((1 - k) * cp.spin + ex * cp.spin, (1 - k) * cp.spin * 0.7, (1 - k) * cp.spin * 0.3); q.multiply(_q.setFromEuler(e));
          const sc = (cp.p.y > 1.3 ? 0.012 : 0.024) * (1 + 0.25 * cp.d) * (1 + (1 - k) * 1.2) * (1 - 0.6 * M.clamp(ex));
          s.set(sc * cards.asp[i], sc, 1); m4.compose(p, q, s); cards.mesh.setMatrixAt(i, m4);
          cards.al[i] = M.clamp(1 - (CA.fade ?? 0) * (1 + cp.d)) * M.clamp(CA.assemble * 3 - cp.d) * (1 - M.clamp(ex - 0.3));
        }
        cards.mesh.instanceMatrix.needsUpdate = true; cards.mesh.geometry.attributes.aAlpha.needsUpdate = true;
      }

      // letters
      const LT = o.letters || { amt: 0 };
      letters.group.visible = (LT.amt ?? 0) > 0.001;
      if (letters.group.visible) {
        const tt = t - (LT.t0 ?? 0), n = letters.glyphs.length, cy = LT.cy ?? 1.42;
        letters.glyphs.forEach((g, i) => {
          const appear = M.clamp(LT.amt * (n + 1) - i);
          const kk = M.spring(Math.max(0, tt - i * 0.08), M.SPRING.bouncy);
          if (LT.mode === 'column') {
            g.position.set(0.42 * Math.sin(i * 1.7 + tt * 0.3), cy - 0.75 + i * 0.22 + tt * 0.04, -0.35 - 0.12 * Math.cos(i * 1.7));
            g.rotation.set(0, Math.sin(tt * 0.5 + i) * 0.4, 0);
          } else if (LT.mode === 'halo') {
            const ang = (i - (n - 1) / 2) * 0.3;
            g.position.set(Math.sin(ang) * 0.42, cy + 0.12 + Math.cos(ang) * 0.12, -0.12);
            g.rotation.set(0, 0, -ang);
          } else if (LT.mode === 'fly') {   // word flies at the camera from her mouth
            const k = M.E.inCubic(M.clamp(tt / (LT.dur ?? 1.2)));
            tmp.set(...(LT.from || [0, 1.36, 0.1])).lerp(camera.position, k * 0.92);
            g.position.copy(tmp).add(p.set((i - (n - 1) / 2) * 0.11 * (1 + k * 0.5), 0, 0).applyQuaternion(camQ));
            g.quaternion.copy(camQ);
          } else {   // orbit
            const ang = (i / n) * M.TAU + tt * 0.9 + (LT.phase ?? 0);
            const rr = (LT.radius ?? 0.36) + (1 - kk) * 0.4;
            g.position.set(Math.sin(ang) * rr, cy + 0.02 + 0.03 * Math.sin(tt * 1.3 + i), Math.cos(ang) * rr - 0.02);
            g.quaternion.copy(camQ); g.rotateY(0.35 * Math.sin(ang));
          }
          const sc = appear * (LT.scale ?? 1) * (0.6 + 0.4 * Math.min(1, kk));
          g.scale.setScalar(Math.max(1e-4, sc));
        });
        letMat.emissiveIntensity = 0.28 + 0.6 * (LT.glow ?? 0);
        letMat.opacity = LT.opacity ?? 1;
      }

      // orbs
      const OB = o.orbs || { amt: 0 };
      orbs.forEach((m, i) => {
        m.visible = (OB.amt ?? 0) > 0.001; if (!m.visible) return;
        m.position.set((i - 2) * (OB.gap ?? 0.12), OB.y ?? 1.78, OB.z ?? 0.0);
        const lit = M.clamp((OB.lit ?? 0) - i);
        m.material.color.set(PAL.teal).multiplyScalar(0.1 + 2.4 * lit);
        m.scale.setScalar(OB.amt * (0.7 + 0.5 * lit));
      });

      // tear
      tear.visible = (o.tear ?? 0) > 0.001;
      if (tear.visible) tearGeo.setDrawRange(0, Math.floor(tearGeo.index.count * M.clamp(o.tear) / 3) * 3);

      // dust
      dust.visible = (o.dust ?? 1) > 0.001;
      if (dust.visible) {
        for (let i = 0; i < ND; i++) {
          const x = (M.hash01(i, 61) - 0.5) * 10, y0 = M.hash01(i, 62) * 4, z = (M.hash01(i, 63) - 0.5) * 10 - 1.5;
          const y = (y0 + t * (0.04 + 0.06 * M.hash01(i, 64))) % 4;
          dpos[i * 3] = x + 0.15 * Math.sin(t * 0.3 + i); dpos[i * 3 + 1] = y; dpos[i * 3 + 2] = z;
          dal[i] = M.clamp(y / 0.5) * M.clamp((4 - y) / 0.6);
        }
        dgeo.attributes.position.needsUpdate = true; dgeo.attributes.aA.needsUpdate = true; dmat.uniforms.uOp.value = 0.75 * (o.dust ?? 1);
      }

      // the screen
      const SC = o.screen || {};
      SCR.mesh.visible = (SC.show ?? 0) > 0;
      if (SCR.mesh.visible) {
        const dist = SC.dist ?? 1.0, hh = 2 * dist * Math.tan((camera.fov * Math.PI) / 360) * (SC.scale ?? 1);
        SCR.mesh.position.set(...(SC.off || [0, 0, 0])); SCR.mesh.position.z = -dist;
        SCR.mesh.scale.set(hh, hh, hh);
        SCR.mesh.rotation.set(SC.tilt?.[0] ?? 0, SC.tilt?.[1] ?? 0, SC.tilt?.[2] ?? 0);
        SCR.U.uT.value = SC.shatter ?? 0; SCR.U.uAlpha.value = SC.alpha ?? 1;
        SCR.U.uImpact.value.set(...(SC.impact || [0, 0]));
        if (SC.dirty !== false) SCR.tex.needsUpdate = true;
      }

      // the line bubble
      const LB = o.lineBub || { amt: 0 };
      lineBub.visible = (LB.amt ?? 0) > 0.001;
      if (lineBub.visible) {
        drawLineBub(LB.text || '', LB.who || 'bot', LB.hi ?? 0);
        lineBub.position.set(...(LB.pos || [0, 1.5, 0.4])); lineBub.quaternion.copy(camQ);
        if (LB.yaw) lineBub.rotateY(LB.yaw);
        lineBub.scale.setScalar((LB.size ?? 1.2) * (0.6 + 0.4 * M.clamp(LB.amt)));
        lineBub.material.opacity = M.clamp(LB.amt);
      }
    },
  };
  return set;
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
const _ca = new THREE.Color(), _cb = new THREE.Color();
const mixCol = (a, b, k) => '#' + _ca.set(a).lerp(_cb.set(b), k).getHexString();
function mixLight(a, b, k) {
  return { key: M.lerp(a.key, b.key, k), keyCol: mixCol(a.keyCol, b.keyCol, k), keyPos: a.keyPos.map((x, i) => M.lerp(x, b.keyPos[i], k)),
    sky: mixCol(a.sky, b.sky, k), gnd: mixCol(a.gnd, b.gnd, k), hemi: M.lerp(a.hemi, b.hemi, k),
    rim: [mixCol(a.rim[0], b.rim[0], k), M.lerp(a.rim[1], b.rim[1], k), M.lerp(a.rim[2], b.rim[2], k), M.lerp(a.rim[3], b.rim[3], k)] };
}
