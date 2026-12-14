// Model sheet for the VRM singer: node good-bing/tools/lab.mjs <out.png> '<json shots>' vlab
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadSinger, PAL } from './singer.js';
const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 960), H = +(q.get('h') || 540);
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H, false); R.toneMapping = THREE[q.get('tm') || 'NeutralToneMapping']; R.outputColorSpace = THREE.SRGBColorSpace;
let skin = null;
if (q.get('skin')) skin = (await import('./' + q.get('skin') + '.js')).skin;
const S = await loadSinger(q.get('vrm') || 'assets/vrm/constraint_twist.vrm', { skin });
const scene = new THREE.Scene(); scene.background = new THREE.Color(q.get('bg') ? +q.get('bg') : 0x20242c);
scene.add(S.root);
const key = new THREE.DirectionalLight(0xfff3e8, 1.6); key.position.set(-1.2, 2.2, 3); scene.add(key);
const rim = new THREE.DirectionalLight(PAL.teal, 0.8); rim.position.set(2, 1.5, -2); scene.add(rim);
const amb = new THREE.HemisphereLight(0xffffff, 0x9a9aa8, 0.8); scene.add(amb);
const cam = new THREE.PerspectiveCamera(28, W / H, 0.05, 50);
const comp = new EffectComposer(R, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
comp.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.25, 0.5, 0.9); comp.addPass(bloom); comp.addPass(new OutputPass());
window.shot = (o) => {
  S.update(o.state || {});
  if (o.key) key.intensity = o.key; if (o.amb != null) amb.intensity = o.amb;
  if (o.bg != null) scene.background = new THREE.Color(o.bg);
  if (o.tm) R.toneMapping = THREE[o.tm];
  if (o.rimI != null) rim.intensity = o.rimI;
  if (o.night) { scene.background = new THREE.Color(0x070a1c); key.color.set(0xe4e8ff); key.intensity = 1.05; key.position.set(0.6, 1.4, 2.6); rim.intensity = 0; amb.color.set(0x5868c8); amb.groundColor.set(0x0a0d22); amb.intensity = 0.55; }
  bloom.strength = o.white ? 0 : 0.25;
  if (o.white) { scene.background = new THREE.Color(0xeef1f6); key.color.set(0xfff6ee); key.intensity = 1.1; key.position.set(-1.2, 2.2, 3); rim.color.set(0xffffff); rim.intensity = 0.6; amb.color.set(0xffffff); amb.groundColor.set(0xc8ccd8); amb.intensity = 1.0; }
  cam.position.set(...o.cam); cam.lookAt(...(o.look || [0, 1.3, 0])); cam.fov = o.fov || 28; cam.updateProjectionMatrix();
  comp.render();
  return true;
};
window.hide = () => {};
window.S = S; window.ready = true;
