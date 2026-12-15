// stagelab.js: render the film's stage with any options, for model sheets and set checks.
// node good-bing/tools/lab.mjs <out.png> '<json [{t,u,o}...]>' stagelab
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { buildStage } from './stage.js';
import { loadPerformance } from './perform.js';
const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 960), H = +(q.get('h') || 540);
const cv = document.getElementById('c'); cv.width = W; cv.height = H;
const ctx = cv.getContext('2d');
await document.fonts.load('italic 400 40px Display'); await document.fonts.load('500 40px UI');
await G.initGL({ font: 'fonts/display.ttf', scale: Number(q.get('gls') || 0.5) });
const UIC = document.createElement('canvas'); UIC.width = M.W; UIC.height = M.H;
const ST = await buildStage(G.R, { uiCanvas: UIC });
await loadPerformance();
window.hide = () => {};
window.shot = (s) => {
  const t = s.t ?? (s.u != null ? 0.1599 + s.u * 0.508486 : 10), u = s.u ?? (t - 0.1599) / 0.508486;
  const o = { light: 'night', dust: 0.8, bloom: 0.45, fog: 0.02, ...(s.o || {}) };
  o.syd = { lookAt: 'cam', ...(o.syd || {}) };
  const src = G.renderOnly(ST, t, u, o);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.drawImage(src, 0, 0, W, H);
  if (s.label) { ctx.font = '500 18px UI'; ctx.fillStyle = '#ff0'; ctx.fillText(s.label, 10, 24); }
  return true;
};
window.ST = ST; window.ready = true;
