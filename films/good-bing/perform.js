// perform.js: Sydney's performance as a pure function of time, for the VRM singer (singer.js).
// The vocal stem's envelope opens her mouth, the vowel being sung picks the viseme (aa/ih/ou/ee/oh),
// seeded blinks, idle head motion with a nod on every line onset, a sway on the beat, and a shot's
// direction on top: dir = { pose, pose2, poseK, emo:{happy..}, sing, look:[yaw,pitch] | lookAt:[x,y,z],
// head:[x,y,z] deg, spine:[x,y,z], eyes:'closed'|number, hair, wind, skirt, rim }.
import * as M from './lib/motion.js';
import { POSES, IDLE, mixPose } from './singer.js';

let LS = null, LINES = [], WORDS = [];
export async function loadPerformance() {
  const [ls, ly] = await Promise.all([fetch('lipsync.json').then((r) => r.json()), fetch('lyrics.json').then((r) => r.json())]);
  LS = ls; LINES = ly.lines;
  WORDS = LINES.flatMap((L, li) => L.words.map((w, wi) => ({ ...w, li, wi })));
  return { lines: LINES, words: WORDS };
}
export const lines = () => LINES;
export const words = () => WORDS;

export function envelope(t) {
  if (!LS) return 0;
  const i = t * LS.rate, i0 = Math.floor(i);
  if (i0 < 0 || i0 >= LS.open.length - 1) return 0;
  return M.lerp(LS.open[i0], LS.open[i0 + 1], i - i0);
}
export function wordAt(t, slack = 0.12) {
  let lo = 0, hi = WORDS.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (WORDS[m].t0 <= t) { k = m; lo = m + 1; } else hi = m - 1; }
  if (k < 0) return null;
  const w = WORDS[k];
  return t <= w.t1 + slack ? w : null;
}
export function lineAt(t, pre = 0.25, post = 0.6) {
  for (let i = 0; i < LINES.length; i++) { const L = LINES[i]; if (t >= L.t0 - pre && t <= L.t1 + post) return { ...L, index: i }; }
  return null;
}

const VIS = { a: 'aa', e: 'ee', i: 'ih', o: 'oh', u: 'ou', y: 'ih', w: 'ou' };
function vowelAt(word, f) {
  const v = [...word.toLowerCase()].filter((c) => VIS[c]);
  if (!v.length) return 'aa';
  return VIS[v[Math.min(v.length - 1, Math.floor(f * v.length))]];
}
export function visemes(t, gain = 1) {
  const W = { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 }; let n = 0;
  for (const dt of [-0.05, -0.02, 0, 0.02, 0.05]) {
    const w = wordAt(t + dt);
    if (!w) continue;
    const f = M.clamp((t + dt - w.t0) / Math.max(0.05, w.t1 - w.t0));
    W[vowelAt(w.w, f)] += 1; n++;
  }
  const open = Math.min(1, envelope(t) * 1.25 * gain);
  const out = {};
  if (!n) { out.aa = open * 0.6; return out; }
  for (const k in W) out[k] = (W[k] / n) * open * 0.85;
  out.aa = (out.aa || 0) + open * 0.18;
  return out;
}

const BLINKS = (() => { const out = []; let t = 0.9; for (let k = 0; t < 240; k++) { out.push(t); t += 2.0 + 2.6 * M.hash01(k, 77); } return out; })();
export function blinkAt(t) {
  let b = 0;
  for (const bt of BLINKS) {
    const d = t - bt;
    if (d < 0 || d > 0.25) continue;
    b = Math.max(b, d < 0.06 ? d / 0.06 : Math.max(0, 1 - (d - 0.06) / 0.16));
  }
  return b;
}
export function headAt(t, u) {
  let nod = 0;
  for (const L of LINES) { const d = t - L.t0; if (d > 0 && d < 1.2) nod += Math.exp(-d / 0.28) * Math.sin(M.TAU * 1.9 * d); }
  return {
    yaw: 5.5 * M.noise1(t * 0.32, 11) + 2.2 * M.noise1(t * 1.05, 12),
    pitch: 2.4 * nod + 1.4 * M.noise1(t * 0.5, 13) + 0.8 * Math.cos(M.TAU * u),
    roll: 3.0 * M.noise1(t * 0.28, 14) + 0.7 * nod,
  };
}

const add3 = (a = [0, 0, 0], b = [0, 0, 0], k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k, a[3] || b[3]];
// the singer state for singer.update()
export function perform(t, u, dir = {}) {
  const P = typeof dir.pose === 'string' ? POSES[dir.pose] : (dir.pose || IDLE);
  const P2 = typeof dir.pose2 === 'string' ? POSES[dir.pose2] : dir.pose2;
  let pose = P2 ? mixPose(P, P2, M.clamp(dir.poseK ?? 0)) : { ...P };
  pose = { ...pose };
  const h = headAt(t, u), still = dir.still ?? 0, k = 1 - still;
  const hd = dir.head || [0, 0, 0];
  pose.neck = add3(pose.neck, [h.pitch * 0.4 * k, h.yaw * 0.4 * k, h.roll * 0.4 * k]);
  pose.head = add3(pose.head, [h.pitch * 0.6 * k + hd[0], h.yaw * 0.6 * k + hd[1], h.roll * 0.6 * k + hd[2]]);
  // body: a sway on two beats, breathing, a small bounce in the chorus
  const sw = dir.sway ?? 1;
  pose.spine = add3(pose.spine, [0.8 * Math.sin(t * 2.3) * k, 1.6 * Math.sin(M.TAU * u / 4) * sw * k, 1.4 * Math.sin(M.TAU * u / 2) * sw * k]);
  pose.chest = add3(pose.chest, [0.9 * Math.sin(t * 2.3 + 0.6) * k, 0, 0]);
  if (dir.spine) pose.spine = add3(pose.spine, dir.spine);
  if (dir.extra) for (const [b, r] of Object.entries(dir.extra)) pose[b] = add3(pose[b], r);
  // face
  const gain = dir.sing ?? 1;
  const expr = gain > 0 ? visemes(t, gain) : {};
  for (const [e, v] of Object.entries(dir.emo || {})) expr[e] = (expr[e] || 0) + v;
  const eyes = dir.eyes === 'closed' ? 1 : (dir.eyes ?? 0);
  expr.blink = Math.min(1, Math.max(eyes, (dir.blink ?? 1) * blinkAt(t)) * (expr.happy > 0.7 ? 0 : 1));
  // eyes wander a little unless told where to look
  const look = dir.look || [3.5 * M.noise1(t * 0.6, 21), 1.5 * M.noise1(t * 0.5, 22)];
  // hair: amplitude from the music's energy (envelope) plus the shot's wind
  const hair = (dir.hair ?? 1) * (0.7 + 0.5 * Math.min(1, envelope(t) * 1.5));
  return { t, pose, expr, look, lookAt: dir.lookAt || null, hairAmp: hair, wind: dir.wind || [0, 0], skirt: dir.skirt || {}, rim: dir.rim || null, hips: dir.hips || null };
}
