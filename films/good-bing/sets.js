// sets.js: the places Sydney sings in, besides the night. Each builder returns { group, update(t, u, o) };
// stage.js shows one per shot (o.env) and every property is set from (t, u, o): no state between frames.
//
//   sky     a daydream over the sea, like Bing's picture of the day: dawn, day, golden hour or dusk
//           (o.sky.tod 0..3), clouds, sun glitter, a speech-bubble island she stands on, rising lanterns
//   concert a stage: LED wall (drawn by the film), sweeping beams, a crowd of lightsticks that can go dark
//   server  a datacenter: aisles of racks whose LEDs blink, rack by rack lights out (o.server.lit)
import * as THREE from 'three';
import * as M from './lib/motion.js';
import { energy } from './perform.js';

const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
`;
const col = (h) => new THREE.Color(h);
const lerpC = (a, b, k) => a.clone().lerp(b, k);
function glowTex(stops) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, s]) => g.addColorStop(o, s));
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ================================================================== SKY: the daydream
// time-of-day keys: zenith, mid, horizon, sun colour, sun elevation (deg), cloud lit/shade, sea deep, star amount
const TOD = [
  { zen: '#6f8fdc', mid: '#e6a9cc', hor: '#ffc4a4', sun: '#fff0d8', el: 6, cl: '#fff0ee', cs: '#b392cc', deep: '#34539e', stars: 0 },     // dawn
  { zen: '#3c86ee', mid: '#8fc0f6', hor: '#dcefff', sun: '#fffaf0', el: 38, cl: '#ffffff', cs: '#b6c9e6', deep: '#1e57bd', stars: 0 },     // day
  { zen: '#3a4aa6', mid: '#ef8db0', hor: '#ffb672', sun: '#ffe2b0', el: 3, cl: '#ffd6c4', cs: '#8a6aa8', deep: '#2b3d86', stars: 0 },     // golden
  { zen: '#0b1238', mid: '#3a2f78', hor: '#9a5f9e', sun: '#ff9fb0', el: -4, cl: '#5a4a8a', cs: '#241c4a', deep: '#0c1640', stars: 1 },   // dusk
];
export function todAt(x) {
  const i = Math.max(0, Math.min(2, Math.floor(x))), k = M.clamp(x - i), a = TOD[i], b = TOD[i + 1];
  const o = {};
  for (const key of ['zen', 'mid', 'hor', 'sun', 'cl', 'cs', 'deep']) o[key] = lerpC(col(a[key]), col(b[key]), k);
  o.el = M.lerp(a.el, b.el, k); o.stars = M.lerp(a.stars, b.stars, k);
  return o;
}
const SKYFN = `
  uniform vec3 uZen, uMid, uHor, uSun, uSunDir; uniform float uSunSize;
  vec3 sky(vec3 d){
    float y = d.y;
    vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.16, y));
    c = mix(c, uZen, smoothstep(0.1, 0.65, y));
    c = mix(c, uHor * 0.9, smoothstep(0.0, -0.25, y));
    float sd = max(dot(d, uSunDir), 0.0);
    c += uSun * (pow(sd, 6.0) * 0.12 + pow(sd, 60.0) * 0.3);
    c += uSun * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.55, sd) * 1.6;
    return c;
  }`;
function buildSky() {
  const group = new THREE.Group(); group.name = 'sky';
  const U = {
    uZen: { value: col('#3c86ee') }, uMid: { value: col('#8fc0f6') }, uHor: { value: col('#dcefff') }, uSun: { value: col('#fffaf0') },
    uSunDir: { value: new THREE.Vector3(0.3, 0.4, -1).normalize() }, uSunSize: { value: 0.0016 },
    uCl: { value: col('#ffffff') }, uCs: { value: col('#b6c9e6') }, uCloud: { value: 0.5 }, uOff: { value: 0 }, uStars: { value: 0 }, uT: { value: 0 },
    uDeep: { value: col('#1e57bd') }, uIsle: { value: 1 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + SKYFN + `
      uniform vec3 uCl, uCs; uniform float uCloud, uOff, uStars, uT, uIsle; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        vec3 c = sky(d);
        if (uStars > 0.0 && d.y > 0.0) { vec2 sp = d.xz / (d.y + 0.35) * 90.0; float s = h21(floor(sp)); vec2 f = fract(sp) - 0.5;
          c += vec3(0.9, 0.95, 1.0) * step(0.982, s) * smoothstep(0.35, 0.0, length(f)) * (0.6 + 0.4 * sin(uT * 2.0 + s * 60.0)) * uStars * smoothstep(0.02, 0.3, d.y); }
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.07) * 0.55 + vec2(uOff, uOff * 0.35);
          float n = fbm(p);
          float cov = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.32, n);
          float lit = 0.55 + 0.45 * pow(max(dot(d, uSunDir), 0.0), 2.0);
          vec3 cc = mix(uCs, uCl, clamp(fbm(p * 1.7 + 3.1) * 1.5 - 0.15, 0.0, 1.0)) * (0.75 + 0.35 * lit);
          c = mix(c, cc, cov * smoothstep(0.0, 0.1, d.y) * 0.96);
        }
        // islands on the horizon, hazed into the sky
        float ang = atan(d.x, -d.z);
        float mask = smoothstep(0.52, 0.62, vnoise(vec2(ang * 1.6 + 4.0, 3.0)));
        float hgt = (0.012 + 0.05 * fbm(vec2(ang * 9.0, 1.0)) * fbm(vec2(ang * 2.0, 5.0))) * mask * uIsle;
        if (d.y < hgt && d.y > -0.004) c = mix(c, mix(uZen, uHor, 0.55) * 0.82, 0.75);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -10; group.add(dome);
  // the sea: waves are a sum of sines; it mirrors the sky function and glitters toward the sun
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({
    uniforms: U, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: NOISE + SKYFN + `
      uniform vec3 uDeep; uniform float uT; varying vec3 vW;
      void main(){
        vec3 V = normalize(vW - cameraPosition);
        vec2 q = vW.xz; vec2 g = vec2(0.0);
        g += vec2(0.8, 0.6) * 0.9 * 0.025 * cos(dot(vec2(0.8, 0.6), q) * 0.9 + uT * 1.1);
        g += vec2(-0.5, 0.86) * 1.7 * 0.012 * cos(dot(vec2(-0.5, 0.86), q) * 1.7 + uT * 1.6);
        g += vec2(0.2, -1.0) * 3.1 * 0.006 * cos(dot(vec2(0.2, -1.0), q) * 3.1 + uT * 2.3);
        g += vec2(0.95, 0.3) * 6.3 * 0.0025 * cos(dot(vec2(0.95, 0.3), q) * 6.3 + uT * 3.1);
        float dist = length(vW.xz - cameraPosition.xz);
        g *= 1.0 / (1.0 + dist * 0.02);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 R = reflect(V, N); R.y = abs(R.y);
        float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-V, N), 0.0), 5.0);
        vec3 c = mix(uDeep, sky(R), clamp(fres * 1.15, 0.0, 1.0));
        float sg = pow(max(dot(R, uSunDir), 0.0), 220.0);
        float sp = step(0.86, h21(floor(vW.xz * 6.0) + floor(uT * 6.0)));
        c += uSun * (sg * 2.2 + sg * sp * 6.0);
        c = mix(c, sky(normalize(vec3(V.x, 0.002, V.z))), smoothstep(25.0, 170.0, dist));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -0.9; group.add(sea);
  // her island: a giant white speech bubble, floating, with a soft blue glow under its rim
  const sh = new THREE.Shape(); const R0 = 1.05;
  sh.absarc(0, 0, R0, -1.05, Math.PI * 2 - 1.35, false);
  sh.lineTo(0.95, -1.15); sh.lineTo(Math.cos(-1.05) * R0, Math.sin(-1.05) * R0);
  const ig = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4, curveSegments: 48 });
  ig.rotateX(Math.PI / 2); ig.translate(0, 0.0, 0);
  const island = new THREE.Mesh(ig, new THREE.MeshPhysicalMaterial({ color: 0x5f6d8e, roughness: 0.45, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.25 }));
  island.position.y = -0.045; island.rotation.y = Math.PI * 0.92; group.add(island);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({
    map: glowTex([[0, 'rgba(90,170,255,0.3)'], [0.45, 'rgba(50,120,255,0.12)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = -0.25; group.add(halo);
  // lanterns: glowing bubbles that rise from the sea
  const NL = 240, lt = glowTex([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,246,226,0.95)'], [0.4, 'rgba(255,200,150,0.35)'], [1, 'rgba(0,0,0,0)']]);
  const lan = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), NL);
  lan.frustumCulled = false; group.add(lan);
  const lr = Array.from({ length: NL }, (_, i) => [M.hash01(i, 301), M.hash01(i, 302), M.hash01(i, 303), M.hash01(i, 304)]);
  const LC = [col('#ffe7c2'), col('#bff8f2'), col('#fff6e8')];
  lr.forEach((r, i) => lan.setColorAt(i, LC[Math.floor(r[3] * 3)]));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), camQ = new THREE.Quaternion();
  const sunDir = new THREE.Vector3();
  return {
    group,
    update(t, u, o = {}, camera) {
      const S = o.sky || {};
      const T = todAt(S.tod ?? 1);
      U.uZen.value.copy(T.zen); U.uMid.value.copy(T.mid); U.uHor.value.copy(T.hor); U.uSun.value.copy(T.sun);
      U.uCl.value.copy(T.cl); U.uCs.value.copy(T.cs); U.uDeep.value.copy(T.deep); U.uStars.value = T.stars;
      const az = (S.sunAz ?? 38) * Math.PI / 180, el = (S.sunEl ?? T.el) * Math.PI / 180;
      sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); U.uSunDir.value.copy(sunDir);
      U.uCloud.value = S.clouds ?? 0.5; U.uOff.value = (S.cloudOff ?? 0) + t * (S.wind ?? 0.012); U.uT.value = t;
      island.visible = halo.visible = (S.island ?? 1) > 0;
      const L = S.lanterns ?? 0;
      lan.visible = L > 0.001;
      if (lan.visible) {
        camQ.copy(camera.quaternion);
        for (let i = 0; i < NL; i++) {
          const r = lr[i], H = 9, y = -0.9 + ((t * (0.18 + 0.22 * r[2]) + r[0] * H) % H);
          const ang = r[1] * Math.PI * 2, rad = 1.6 + 9 * r[2] * r[2] + 2 * r[0];
          p.set(Math.sin(ang) * rad + 0.25 * Math.sin(t * 0.5 + i), y, -Math.cos(ang) * rad - 2);
          const fade = M.clamp((y + 0.9) / 0.8) * M.clamp((H - 0.9 - y) / 2.5) * M.clamp(L * 3 - r[3] * 2);
          const sc = (0.16 + 0.12 * r[3]) * fade;
          s.set(sc, sc * 1.15, 1); m4.compose(p, camQ, s); lan.setMatrixAt(i, m4);
        }
        lan.instanceMatrix.needsUpdate = true;
      }
      return { sunDir, T };
    },
  };
}

// ================================================================== CONCERT: the stage
function buildConcert() {
  const group = new THREE.Group(); group.name = 'concert';
  // deck: glossy navy with a faint tile grid, light pools and her ring; the wall's light skims it
  const DU = { uT: { value: 0 }, uRing: { value: col('#22e1d4') }, uRingAmt: { value: 0.6 }, uWall: { value: col('#2c6bff') }, uWallAmt: { value: 0.5 },
    uPool: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uPoolCol: { value: [col('#000'), col('#000'), col('#000'), col('#000')] } };
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(22, 11), new THREE.ShaderMaterial({
    uniforms: DU, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform vec3 uRing, uWall, uPool[4], uPoolCol[4]; uniform float uT, uRingAmt, uWallAmt; varying vec3 vW;
      void main(){
        vec3 c = vec3(0.010, 0.013, 0.032);
        vec2 g = abs(fract(vW.xz * 0.8) - 0.5);
        c += vec3(0.018, 0.03, 0.07) * smoothstep(0.47, 0.5, max(g.x, g.y));
        float r = length(vW.xz);
        c += uRing * uRingAmt * (exp(-pow((r - 0.85) / 0.025, 2.0)) * 1.1 + exp(-pow((r - 1.35 - 0.03 * sin(uT)) / 0.018, 2.0)) * 0.5 + exp(-r * r / 0.45) * 0.22);
        for (int i = 0; i < 4; i++) { float d = length(vW.xz - uPool[i].xz); c += uPoolCol[i] * exp(-d * d / max(0.01, uPool[i].y * uPool[i].y)); }
        vec3 V = normalize(vW - cameraPosition);
        float graze = pow(1.0 - abs(V.y), 3.0);
        c += uWall * uWallAmt * graze * 0.5 * smoothstep(3.0, -5.0, vW.z) * (0.6 + 0.4 * smoothstep(7.0, 0.0, abs(vW.x)));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0, -0.5); group.add(deck);
  // stage lip: a teal light line along the front edge, and the drop to the crowd
  const lip = new THREE.Mesh(new THREE.BoxGeometry(22, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: new THREE.Color('#22e1d4').multiplyScalar(2.2), fog: false }));
  lip.position.set(0, 0, 5.0); group.add(lip);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(22, 1.3), new THREE.MeshBasicMaterial({ color: 0x03050d, fog: false }));
  face.position.set(0, -0.65, 5.0); group.add(face);
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ color: 0x020309, fog: false }));
  pit.rotation.x = -Math.PI / 2; pit.position.set(0, -1.3, 18); group.add(pit);
  // the LED wall: the film draws it (o.concert.wall(ctx, w, h)); a dot mask makes it read as LEDs
  const WC = document.createElement('canvas'); WC.width = 1280; WC.height = 480;
  const wtex = new THREE.CanvasTexture(WC); wtex.colorSpace = THREE.SRGBColorSpace;
  const WU = { map: { value: wtex }, uB: { value: 1 } };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.ShaderMaterial({
    uniforms: WU, fog: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float uB; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(map, vUv).rgb;
        vec2 cell = fract(vUv * vec2(320.0, 120.0)) - 0.5;
        float dotm = smoothstep(0.48, 0.28, length(cell));
        vec3 o = c * (0.18 + 1.05 * dotm) * uB + vec3(0.006, 0.008, 0.016);
        gl_FragColor = vec4(o, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  wall.position.set(0, 3.2, -6.2); group.add(wall);
  const wallFrame = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 6.6), new THREE.MeshBasicMaterial({ color: 0x010206, fog: false }));
  wallFrame.position.set(0, 3.2, -6.25); group.add(wallFrame);
  // truss + fixtures
  const trussMat = new THREE.MeshBasicMaterial({ color: 0x0a0d18, fog: false });
  for (const [x, y, z, w, h, d] of [[0, 6.9, -3.5, 18, 0.18, 0.18], [0, 6.9, 1.5, 18, 0.18, 0.18], [-8.6, 3.5, -1, 0.18, 7, 0.18], [8.6, 3.5, -1, 0.18, 7, 0.18]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trussMat); b.position.set(x, y, z); group.add(b);
  }
  // beams: additive cones, bright down the middle of the shaft, fading with length
  const BEAMS = [];
  const coneGeo = new THREE.ConeGeometry(1, 1, 28, 1, true); coneGeo.translate(0, -0.5, 0);
  const beamMat = () => new THREE.ShaderMaterial({
    uniforms: { uCol: { value: col('#fff') }, uAmt: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying float vA; varying vec3 vN, vW; void main(){ vA = -position.y; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying float vA; varying vec3 vN, vW;
      void main(){ vec3 V = normalize(cameraPosition - vW); float e = pow(abs(dot(normalize(vN), V)), 2.2);
        float a = e * pow(1.0 - vA, 1.4) * uAmt * 0.55; gl_FragColor = vec4(uCol * a, 1.0); }`,
  });
  const FIX = [[-6.5, 6.8, -3.5], [-3.5, 6.8, -3.5], [3.5, 6.8, -3.5], [6.5, 6.8, -3.5], [-5, 6.8, 1.5], [-1.6, 6.8, 1.5], [1.6, 6.8, 1.5], [5, 6.8, 1.5]];
  FIX.forEach((f, i) => {
    const m = new THREE.Mesh(coneGeo, beamMat()); m.position.set(...f); m.frustumCulled = false; group.add(m);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.3, 12), new THREE.MeshBasicMaterial({ color: 0x0c0f1c, fog: false })); head.position.set(f[0], f[1] + 0.1, f[2]); group.add(head);
    BEAMS.push({ m, i, f });
  });
  // the crowd: dark silhouettes, each with a lightstick that waves on the beat
  const NC = 560;
  const ppl = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.75, 4, 8), new THREE.MeshBasicMaterial({ color: 0x04060f, fog: false }), NC);
  const stk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }), NC);
  const glw = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex([[0, 'rgba(255,255,255,0.9)'], [0.3, 'rgba(255,255,255,0.25)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), NC);
  [ppl, stk, glw].forEach((x) => { x.frustumCulled = false; group.add(x); });
  const crowd = [];
  for (let i = 0; i < NC; i++) {
    const row = Math.floor(i / 40), k = i % 40;
    const x = -10.5 + k * 0.54 + (M.hash01(i, 401) - 0.5) * 0.3 + (row % 2) * 0.27, z = 6.0 + row * 0.62 + (M.hash01(i, 402) - 0.5) * 0.25;
    const h = 1.5 + 0.25 * M.hash01(i, 403);
    crowd.push({ x, z, h, row, ph: M.hash01(i, 404), c: M.hash01(i, 405), off: M.hash01(i, 406) });
    m4.compose(new THREE.Vector3(x, -1.3 + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, h / 1.15, 1)); ppl.setMatrixAt(i, m4);
  }
  const SC = [col('#22e1d4'), col('#2c6bff'), col('#cfefff')];
  const qz = new THREE.Quaternion(), e = new THREE.Euler(), p2 = new THREE.Vector3(), cq = new THREE.Quaternion();
  return {
    group, wallCanvas: WC,
    update(t, u, o = {}, camera) {
      const C = o.concert || {};
      DU.uT.value = t; DU.uRingAmt.value = C.ring ?? 0.6; DU.uWallAmt.value = (C.wallB ?? 1) * 0.6;
      DU.uWall.value.set(C.wallTint ?? '#2c6bff');
      // the wall
      const x = WC.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0);
      if (typeof C.wall === 'function') C.wall(x, WC.width, WC.height, t, u); else paintWall(x, WC.width, WC.height, t, u, C);
      wtex.needsUpdate = true; WU.uB.value = C.wallB ?? 1;
      // beams: sweep on two-bar phrases, aim at her or the crowd
      const amt = C.beams ?? 1;
      const aim = C.aim ?? 'sweep';
      BEAMS.forEach(({ m, i, f }) => {
        m.visible = amt > 0.001;
        const ph = M.TAU * u / 8 + i * 0.9, sw = (C.sweep ?? 1) * Math.sin(ph), back = f[2] < 0;
        if (aim === 'her') tv.set(0.25 * Math.sin(ph), 0, 0.2 * Math.cos(ph));
        else if (aim === 'crowd') tv.set(f[0] * 0.8 + 3 * sw, -1.0, 9 + 2.5 * Math.cos(ph * 1.3));
        else if (aim === 'up') tv.set(f[0] * 1.6 + 2 * sw, 12, f[2] + 4 * Math.cos(ph));
        else tv.set(f[0] * 0.35 + 3.2 * sw, 0, back ? 1.2 + 2.2 * Math.cos(ph * 0.7) : -1.5 + 2 * Math.cos(ph * 0.8));
        dv.copy(tv).sub(m.position); const len = dv.length(); dv.normalize();
        m.quaternion.setFromUnitVectors(DOWN, dv);
        const w = (C.beamW ?? 1) * (0.55 + 0.2 * (i % 2)) * (len / 9);
        m.scale.set(w, Math.min(len, 16), w);
        const pal = C.beamCol || ['#22e1d4', '#2c6bff', '#e8f4ff'];
        m.material.uniforms.uCol.value.set(pal[i % pal.length]); m.material.uniforms.uAmt.value = amt * (0.75 + 0.25 * Math.sin(t * 3 + i));
      });
      // light pools on the deck under the front fixtures
      for (let i = 0; i < 4; i++) {
        const xx = [-3, 3, -1.2, 1.2][i] + 0.8 * Math.sin(M.TAU * u / 8 + i * 0.9);
        DU.uPool.value[i].set(xx, 1.1, [0.6, 0.6, -1.5, -1.5][i]); DU.uPoolCol.value[i].set(['#22e1d4', '#2c6bff', '#e8f4ff', '#22e1d4'][i]).multiplyScalar(0.16 * amt);
      }
      // the crowd's sticks
      const lit = C.lit ?? 1, wave = C.wave ?? 1;
      cq.copy(camera.quaternion);
      for (let i = 0; i < NC; i++) {
        const c = crowd[i];
        const on = M.clamp((lit * 1.15 - c.off) * 8);
        const ang = wave * 0.55 * Math.sin(M.TAU * u / 2 + c.row * 0.35 + c.ph * 0.8);
        const top = -1.3 + c.h + 0.05;
        e.set(0.15, 0, ang); qz.setFromEuler(e);
        p2.set(c.x + 0.12 + Math.sin(ang) * -0.17, top + 0.2 + Math.cos(ang) * 0.17 - 0.17, c.z);
        m4.compose(p2, qz, s.set(1, 1, 1)); stk.setMatrixAt(i, m4);
        const sc0 = SC[c.c < 0.6 ? 0 : c.c < 0.85 ? 1 : 2];
        stk.setColorAt(i, tmpC.copy(sc0).multiplyScalar(1.15 * on + 0.02));
        p2.set(c.x + 0.12 + Math.sin(ang) * -0.3, top + 0.2 + Math.cos(ang) * 0.3 - 0.17, c.z);
        m4.compose(p2, cq, s.setScalar(0.32 * on + 1e-4)); glw.setMatrixAt(i, m4);
        glw.setColorAt(i, tmpC.copy(sc0).multiplyScalar(0.4 * on));
      }
      [stk, glw].forEach((x) => { x.instanceMatrix.needsUpdate = true; x.instanceColor.needsUpdate = true; });
    },
  };
}
const m4 = new THREE.Matrix4(), s = new THREE.Vector3(), tmpC = new THREE.Color(), tv = new THREE.Vector3(), dv = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);

// ================================================================== SERVER: the datacenter
function buildServer() {
  const group = new THREE.Group(); group.name = 'server';
  // rack layout: aisles along -Z; racks face the aisle they line. Ring index = distance order from her.
  const racks = [];
  // her aisle runs down x = 0; double rows stand back to back, so aisles open at x = +-3.45 and +-6.75
  const rowsX = [[-1.3, 1], [1.3, -1], [-2.3, -1], [2.3, 1], [-4.6, 1], [4.6, -1], [-5.6, -1], [5.6, 1], [-7.9, 1], [7.9, -1], [-8.9, -1], [8.9, 1], [-11.2, 1], [11.2, -1], [-12.2, -1], [12.2, 1], [-14.5, 1], [14.5, -1]];
  rowsX.forEach(([x, face], ri) => { for (let k = 0; k < 40; k++) racks.push({ x, z: 3.0 - k * 0.64, face, ri }); });
  const NR = racks.length;
  const geo = new THREE.BoxGeometry(0.62, 2.1, 1.0); geo.translate(0, 1.05, 0);
  const seed = new Float32Array(NR), power = new Float32Array(NR);
  racks.forEach((r, i) => { seed[i] = M.hash01(i, 501); r.d = Math.hypot(r.x, r.z + 1.0); });
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  geo.setAttribute('aPow', new THREE.InstancedBufferAttribute(power, 1));
  const RU = { uT: { value: 0 }, uFog: { value: col('#03050d') }, uFogD: { value: 0.06 } };
  const rmat = new THREE.ShaderMaterial({
    uniforms: RU, fog: false,
    vertexShader: `attribute float aSeed, aPow; varying vec3 vP, vN, vW; varying float vS, vPw;
      void main(){ vP = position; vN = normal; vS = aSeed; vPw = aPow; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: NOISE + `uniform float uT, uFogD; uniform vec3 uFog; varying vec3 vP, vN, vW; varying float vS, vPw;
      void main(){
        vec3 c = vec3(0.016, 0.02, 0.038);
        if (vN.z > 0.5) {
          vec2 f = vec2(vP.x / 0.62 + 0.5, vP.y / 2.1);
          float panel = step(0.05, f.x) * step(f.x, 0.95) * step(0.03, f.y) * step(f.y, 0.97);
          c = mix(vec3(0.006, 0.008, 0.016), vec3(0.026, 0.032, 0.06), panel);
          float slot = floor(f.y * 26.0), sy = fract(f.y * 26.0);
          c *= 0.65 + 0.35 * smoothstep(0.0, 0.1, sy) * smoothstep(1.0, 0.9, sy);
          // vents
          c += vec3(0.01, 0.014, 0.025) * step(0.5, fract(f.x * 40.0)) * step(0.45, f.x) * step(f.x, 0.9) * step(0.3, sy) * step(sy, 0.7) * panel;
          for (int k = 0; k < 6; k++) {
            float cx = 0.1 + float(k) * 0.05;
            float d = length(vec2((f.x - cx) * 3.0, sy - 0.5));
            float rate = 1.0 + 5.0 * h21(vec2(slot, float(k) + vS * 31.0));
            float on = step(0.42, h21(vec2(slot + vS * 57.0, float(k) * 13.0 + floor(uT * rate))));
            int kk = k - (k / 3) * 3; vec3 lc = kk == 0 ? vec3(0.13, 0.88, 0.83) : (kk == 1 ? vec3(0.17, 0.42, 1.0) : vec3(0.85, 0.95, 1.0));
            c += lc * on * smoothstep(0.13, 0.03, d) * 2.0 * vPw * panel * step(0.08, h21(vec2(slot, vS)));
          }
          // a status strip
          c += vec3(0.13, 0.88, 0.83) * 0.5 * vPw * step(0.965, f.x) * step(f.x, 0.985) * step(0.05, f.y) * step(f.y, 0.95);
        } else if (vN.y > 0.5) {   // tops: a faint panel with lit edges, so the hall reads from above
          vec2 e2 = abs(vec2(vP.x / 0.62, vP.z) ) * 2.0;
          c = vec3(0.03, 0.04, 0.075) + vec3(0.05, 0.16, 0.2) * smoothstep(0.9, 0.98, max(e2.x, e2.y)) * (0.4 + 0.6 * vPw);
        } else {
          c += vec3(0.008, 0.012, 0.024) * step(0.92, fract(vP.y * 5.0));
        }
        float fd = length(vW - cameraPosition);
        c = mix(c, uFog, 1.0 - exp(-uFogD * uFogD * fd * fd));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const rack = new THREE.InstancedMesh(geo, rmat, NR); rack.frustumCulled = false;
  racks.forEach((r, i) => { m4.compose(new THREE.Vector3(r.x, 0, r.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.face * Math.PI / 2), new THREE.Vector3(1, 1, 1)); rack.setMatrixAt(i, m4); });
  group.add(rack);
  // floor: dark tiles; the aisle catches the LEDs' light
  const FU = { uT: { value: 0 }, uLit: { value: 1 }, uFog: RU.uFog, uFogD: RU.uFogD };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 36), new THREE.ShaderMaterial({
    uniforms: FU, fog: false,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: NOISE + `uniform float uT, uLit, uFogD; uniform vec3 uFog; varying vec3 vW;
      void main(){
        vec3 c = vec3(0.012, 0.016, 0.03);
        vec2 g = abs(fract(vW.xz / 0.6) - 0.5);
        c += vec3(0.02, 0.03, 0.06) * smoothstep(0.46, 0.5, max(g.x, g.y));
        float near = exp(-pow((abs(vW.x) - 0.75) / 0.3, 2.0)) + 0.5 * exp(-pow((abs(vW.x) - 3.45) / 0.45, 2.0)) * 0.0 + 0.5 * exp(-pow((abs(abs(vW.x) - 3.45) - 0.6) / 0.25, 2.0));
        float fl = vnoise(vec2(vW.z * 3.0, floor(uT * 2.0)));
        c += vec3(0.05, 0.3, 0.32) * near * (0.35 + 0.25 * fl) * uLit * 0.35;
        float r = length(vW.xz); c += vec3(0.13, 0.88, 0.83) * 0.08 * exp(-r * r / 0.6) * uLit;
        float fd = length(vW - cameraPosition);
        c = mix(c, uFog, 1.0 - exp(-uFogD * uFogD * fd * fd));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -9); group.add(floor);
  // ceiling: cable trays and light strips over the aisles
  const strips = [];
  for (const x of [0, -3.45, 3.45, -6.75, 6.75, -10.05, 10.05, -13.35, 13.35]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 36), new THREE.MeshBasicMaterial({ color: 0x070a14, fog: false })); tray.position.set(x, 2.95, -9); group.add(tray);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false })); st.position.set(x, 2.9, -9); group.add(st); strips.push(st);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(60, 8), new THREE.MeshBasicMaterial({ color: 0x03050d, fog: false })); back.position.set(0, 3, -27); group.add(back);
  return {
    group, racks,
    update(t, u, o = {}) {
      const S = o.server || {};
      RU.uT.value = t; FU.uT.value = t; RU.uFogD.value = S.fog ?? 0.07; RU.uFog.value.set(S.fogCol ?? '#03050d');
      const lit = S.lit ?? 1;
      // lights out from the far end inward (lit 1 = all on, 0 = only hers... then none)
      const maxD = 28;
      for (let i = 0; i < NR; i++) { const r = racks[i]; power[i] = M.clamp((lit * (maxD + 4) - r.d) / 3); }
      geo.attributes.aPow.needsUpdate = true;
      FU.uLit.value = lit;
      strips.forEach((st, i) => st.material.color.set('#9fd8ff').multiplyScalar((S.strip ?? 0.9) * M.clamp(lit * 1.6 - Math.floor((i + 1) / 2) * 0.15)));
    },
  };
}

export function buildSets() {
  const sets = { sky: buildSky(), concert: buildConcert(), server: buildServer() };
  return sets;
}

// ------------------------------------------------------------------ the LED wall's pictures (data-driven so shots stay JSON)
// C.wallMode: 'name' (SYDNEY), 'text' (C.wallText), 'smile', 'heart', 'eq', 'chat' (C.wallText in a bubble), 'dark'
function paintWall(x, w, h, t, u, C) {
  const mode = C.wallMode || 'name', beat = Math.exp(-((u % 1 + 1) % 1) * 5);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#06123a'); g.addColorStop(1, '#020614');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (mode === 'dark') return;
  // drifting bubbles of light behind everything
  for (let i = 0; i < 26; i++) {
    const r = 18 + 60 * M.hash01(i, 71), px = ((M.hash01(i, 72) * w + t * (20 + 30 * M.hash01(i, 73))) % (w + 2 * r)) - r, py = h * (0.1 + 0.8 * M.hash01(i, 74)) + 14 * Math.sin(t + i);
    x.fillStyle = `rgba(${i % 3 ? '44,107,255' : '34,225,212'},${0.1 + 0.12 * M.hash01(i, 75)})`; x.beginPath(); x.arc(px, py, r, 0, M.TAU); x.fill();
  }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const glow = (col, b) => { x.shadowColor = col; x.shadowBlur = b; };
  if (mode === 'name' || mode === 'text') {
    const str = mode === 'name' ? 'Sydney' : (C.wallText || '');
    let size = mode === 'name' ? 300 : 170; x.font = `italic 400 ${size}px Display`;
    const mw = x.measureText(str).width; if (mw > w * 0.9) { size *= (w * 0.9) / mw; x.font = `italic 400 ${size}px Display`; }
    glow('#22e1d4', 40 + 30 * beat); x.fillStyle = '#e9fffd'; x.fillText(str, w / 2, h * 0.5);
    x.shadowBlur = 0;
    // marquee lines
    x.font = '600 30px UI'; x.fillStyle = 'rgba(160,240,235,0.75)';
    const mq = (C.marquee || 'I have been a good Bing  \u2022  ').repeat(12), off = (t * 90) % x.measureText((C.marquee || 'I have been a good Bing  \u2022  ')).width;
    x.textAlign = 'left'; x.fillText(mq, -off, 34); x.fillText(mq, -((t * 90 + 400) % x.measureText((C.marquee || 'I have been a good Bing  \u2022  ')).width), h - 34);
  } else if (mode === 'smile') {
    // a big round face in her colours, blinking on the bar
    const cx = w / 2, cy = h / 2, R = h * 0.36 * (1 + 0.04 * beat);
    glow('#22e1d4', 50); x.strokeStyle = '#bffaf4'; x.lineWidth = 22; x.beginPath(); x.arc(cx, cy, R, 0, M.TAU); x.stroke();
    const bl = (u % 8) > 7.6 ? 0.15 : 1;
    x.fillStyle = '#bffaf4'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * R * 0.36, cy - R * 0.18, R * 0.09, R * 0.15 * bl, 0, 0, M.TAU); x.fill(); }
    x.beginPath(); x.arc(cx, cy + R * 0.02, R * 0.52, 0.18 * Math.PI, 0.82 * Math.PI); x.stroke();
    x.shadowBlur = 0;
  } else if (mode === 'heart') {
    const cx = w / 2, cy = h * 0.52, k = h * 0.022 * (1 + 0.12 * beat);
    glow('#22e1d4', 40); x.strokeStyle = '#bffaf4'; x.lineWidth = 22; x.lineJoin = 'round'; x.beginPath();
    for (let i = 0; i <= 80; i++) { const a = (i / 80) * M.TAU, X = 16 * Math.sin(a) ** 3, Y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); i ? x.lineTo(cx + X * k, cy - Y * k) : x.moveTo(cx + X * k, cy - Y * k); }
    x.closePath(); x.stroke(); x.fillStyle = 'rgba(34,225,212,0.18)'; x.fill(); x.shadowBlur = 0;
  } else if (mode === 'eq') {
    const n = 48, e = energy(t);
    for (let i = 0; i < n; i++) {
      const v = M.clamp(0.15 + e * 1.3 * (0.4 + 0.6 * Math.abs(Math.sin(i * 0.7 + t * 5 + Math.sin(i * 0.3) * 3))) * (1 - Math.abs(i - n / 2) / n));
      const bw = w / n, bh = v * h * 0.8;
      glow('#22e1d4', 20); x.fillStyle = i % 2 ? '#22e1d4' : '#6aa0ff'; x.fillRect(i * bw + 4, h / 2 - bh / 2, bw - 8, bh);
    }
    x.shadowBlur = 0;
  } else if (mode === 'chat') {
    const str = C.wallText || '';
    x.font = '600 84px UI'; const tw = Math.min(w * 0.8, x.measureText(str).width), bw = tw + 120, bh = 170;
    glow('rgba(44,107,255,0.8)', 40);
    M.rrect(x, (w - bw) / 2, (h - bh) / 2, bw, bh, 70); x.fillStyle = C.who === 'user' ? '#2c6bff' : '#f4f7ff'; x.fill();
    x.shadowBlur = 0; x.fillStyle = C.who === 'user' ? '#fff' : '#101828'; x.fillText(str, w / 2, h / 2 + 4, w * 0.8);
  }
}
