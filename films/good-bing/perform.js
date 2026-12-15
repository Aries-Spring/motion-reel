// perform.js: Sydney's performance as a pure function of time, for the VRM singer (singer.js).
// The vocal stem's envelope opens her mouth, the vowel being sung picks the viseme (aa/ih/ou/ee/oh),
// seeded blinks, idle head motion with a nod on every line onset, a bounce and sway on the beat with her
// feet planted, and a shot's direction on top:
//   dir = { g: gesture, g2, gk (blend to g2), mic (0..1, default 1), emo:{happy..}, sing, look | lookAt,
//           head:[x,y,z] deg, spine, chest, eyes:'closed'|number, hair, wind, skirt, rim, still, bounce,
//           sway, wave (0..1: the free hand waves), feet }
// Nothing here may jump from one frame to the next: every signal is smooth in t (the hair's energy uses
// a slow envelope, not the syllable envelope, which made the hair jitter).
import * as M from './lib/motion.js';
import { blend } from './gestures.js';

let LS = null, LINES = [], WORDS = [], SLOW = null;
export async function loadPerformance() {
  const [ls, ly] = await Promise.all([fetch('lipsync.json').then((r) => r.json()), fetch('lyrics.json').then((r) => r.json())]);
  LS = ls; LINES = ly.lines;
  WORDS = LINES.flatMap((L, li) => L.words.map((w, wi) => ({ ...w, li, wi })));
  // a slow energy curve: the envelope box-filtered over 1.2 s, twice (smooth enough to drive the hair)
  const box = (a, r) => { const o = new Float32Array(a.length); let s = 0; const n = 2 * r + 1; for (let i = -r; i < a.length + r; i++) { s += a[Math.min(a.length - 1, Math.max(0, i + r))] - (i - r - 1 >= 0 ? a[Math.min(a.length - 1, i - r - 1)] : a[0]); if (i >= 0 && i < a.length) o[i] = s / n; } return o; };
  const r = Math.round(0.6 * LS.rate);
  SLOW = box(box(Float32Array.from(LS.open), r), r);
  return { lines: LINES, words: WORDS };
}
export const lines = () => LINES;
export const words = () => WORDS;

const sample = (arr, t) => {
  if (!arr) return 0;
  const i = t * LS.rate, i0 = Math.floor(i);
  if (i0 < 0 || i0 >= arr.length - 1) return 0;
  return M.lerp(arr[i0], arr[i0 + 1], i - i0);
};
export const envelope = (t) => sample(LS?.open, t);
export const energy = (t) => sample(SLOW, t);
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
  const open = Math.min(1, envelope(t) * 1.2 * gain);
  const out = {};
  if (!n) { out.aa = open * 0.55; return out; }
  for (const k in W) out[k] = (W[k] / n) * open * 0.8;
  out.aa = (out.aa || 0) + open * 0.15;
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
    yaw: 5 * M.noise1(t * 0.32, 11) + 2 * M.noise1(t * 0.9, 12),
    pitch: 2.2 * nod + 1.4 * M.noise1(t * 0.5, 13) + 1.0 * Math.cos(M.TAU * u),
    roll: 5.5 * M.noise1(t * 0.24, 14) + 0.8 * nod,   // she tilts her head a lot: it reads as curious, gentle
  };
}

const add3 = (a = [0, 0, 0], b = [0, 0, 0], k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
// the singer state for singer.update()
export function perform(t, u, dir = {}) {
  const G = blend(dir.g || 'sing', dir.g2 || dir.g || 'sing', M.clamp(dir.gk ?? 0));
  const still = dir.still ?? 0, k = 1 - still;
  const en = energy(t);
  // body (FK): head motion, breathing, a sway on two beats
  const h = headAt(t, u), hd = dir.head || [0, 0, 0];
  const pose = {};
  const sw = (dir.sway ?? 1) * k;
  pose.spine = add3([0.8 * Math.sin(t * 2.3) * k, 2.0 * Math.sin(M.TAU * u / 4) * sw, 1.8 * Math.sin(M.TAU * u / 2) * sw], dir.spine);
  pose.chest = add3([0.9 * Math.sin(t * 2.3 + 0.6) * k, 0, 0], dir.chest);
  pose.neck = [h.pitch * 0.4 * k, h.yaw * 0.4 * k, h.roll * 0.4 * k];
  pose.head = add3([h.pitch * 0.6 * k + hd[0], h.yaw * 0.6 * k + hd[1], h.roll * 0.6 * k + hd[2]]);
  for (const [b, r] of Object.entries(G.body)) pose[b] = add3(pose[b], r);
  // hips: a bounce on the beat (knees give, feet stay) and a side sway
  const bo = (dir.bounce ?? 0.35) * k;
  const beat = 0.5 - 0.5 * Math.cos(M.TAU * u);
  const hips = [0.012 * Math.sin(M.TAU * u / 2) * sw, -0.012 - 0.022 * bo * beat, 0];
  // arms: the gesture, the mic breathing with the voice, the free hand's wave
  const R = { ...G.R, grip: [...G.R.grip] };
  const bob = 0.004 * Math.sin(t * 2.3 + 0.4) * k + 0.003 * en;
  R.grip[1] += bob;
  const L = { ...G.L, pos: [...G.L.pos], f: [...G.L.f] };
  if (dir.wave) { const w = Math.sin(t * 11) * dir.wave; L.f[0] += 0.45 * w; L.pos[0] += 0.012 * w; }
  L.pos[1] += 0.004 * Math.sin(t * 2.3 + 1.1) * k;
  // face: a soft smile underneath everything unless the shot says otherwise
  const gain = dir.sing ?? 1;
  const expr = gain > 0 ? visemes(t, gain) : {};
  const emo = { relaxed: 0.22, ...(dir.emo || {}) };
  for (const [e, v] of Object.entries(emo)) expr[e] = (expr[e] || 0) + v;
  const eyes = dir.eyes === 'closed' ? 1 : (dir.eyes ?? 0);
  // happy closes her eyes into arcs: blinks fade out smoothly as it rises (no on/off switch)
  expr.blink = Math.min(1, Math.max(eyes, (dir.blink ?? 1) * blinkAt(t) * (1 - M.clamp(((expr.happy || 0) - 0.45) / 0.3))));
  const look = dir.look || [3.5 * M.noise1(t * 0.6, 21), 1.5 * M.noise1(t * 0.5, 22)];
  const hair = (dir.hair ?? 1) * (0.8 + 0.6 * Math.min(1, en * 1.6));
  return {
    t, pose, arms: { R, L }, legs: { feet: dir.feet || { left: [0.012, 0, -0.01, -4], right: [-0.006, 0, 0.03, 6] } }, hips,
    mic: dir.mic ?? 1, expr, look, lookAt: dir.lookAt || null, hairAmp: hair, wind: dir.wind || [0, 0], skirt: dir.skirt || {}, rim: dir.rim || null,
  };
}
