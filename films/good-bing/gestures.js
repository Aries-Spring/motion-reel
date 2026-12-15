// gestures.js: what her hands do. Positions are in her rest body space (metres, she faces +Z, her right
// is -X; the IK carries them with her upper chest). The right hand always holds the mic: a right gesture
// gives the handle's centre (grip), where the mic head points (aim, a point), a hint for the knuckles (fh)
// and the elbow side (pole). A left gesture gives the wrist (pos), fingers (f), palm (p), elbow (pole).
// Finger shapes: curl [index, middle, ring, little], spread, thumb [fold, wrap].
const HANDS = {
  grip: { curl: [0.86, 0.9, 0.92, 0.94], spread: 0.04, thumb: [0.55, 0.75] },
  relaxed: { curl: [0.22, 0.3, 0.36, 0.42], spread: 0.15, thumb: [0.25, 0.3] },
  soft: { curl: [0.1, 0.14, 0.18, 0.24], spread: 0.12, thumb: [0.1, 0.2] },
  open: { curl: [0.05, 0.07, 0.1, 0.13], spread: 0.55, thumb: [0, 0.1] },
  point: { curl: [0, 0.92, 0.95, 0.97], spread: 0.08, thumb: [0.65, 0.7] },
  peace: { curl: [0, 0, 0.95, 0.97], spread: 3.2, thumb: [0.85, 0.8] },
  cup: { curl: [0.35, 0.4, 0.45, 0.5], spread: 0.05, thumb: [0.15, 0.3] },
};
const MOUTH = [0, 1.398, 0.075];
// right (mic) hand
export const RIGHT = {
  sing: { grip: [-0.032, 1.282, 0.168], aim: [-0.004, 1.36, 0.115], fh: [0.75, 0, 0.65], pole: [-0.55, -1, -0.35] },
  singClose: { grip: [-0.025, 1.3, 0.155], aim: [-0.002, 1.372, 0.108], fh: [0.75, 0, 0.6], pole: [-0.5, -1, -0.4] },
  chest: { grip: [-0.04, 1.13, 0.2], aim: [-0.02, 1.25, 0.15], fh: [0.8, 0, 0.6], pole: [-0.7, -1, -0.2] },
  low: { grip: [-0.19, 1.0, 0.19], aim: [-0.17, 1.03, 0.28], fh: [0.9, -0.2, 0.2], pole: [-0.25, -0.3, -1] },
  front: { grip: [-0.04, 1.03, 0.2], aim: [-0.02, 1.11, 0.25], fh: [0.9, 0, 0.3], pole: [-0.5, -0.4, -1] },
  out: { grip: [-0.5, 1.33, 0.32], aim: [-0.58, 1.38, 0.4], fh: [0, 0.3, 1], pole: [-0.2, -1, -0.4] },
  high: { grip: [-0.28, 1.72, 0.18], aim: [-0.27, 1.82, 0.22], fh: [0.6, 0, 0.8], pole: [-1, -0.2, 0] },
  clutch: { grip: [-0.012, 1.17, 0.16], aim: [-0.004, 1.26, 0.13], fh: [0.85, 0, 0.5], pole: [-0.6, -1, -0.2] },
};
// left (free) hand
export const LEFT = {
  relax: { pos: [0.235, 0.955, 0.075], f: [0.05, -1, 0.12], p: [-1, 0, 0.15], pole: [0.25, 0, -1], hand: 'relaxed' },
  skirt: { pos: [0.205, 0.985, 0.13], f: [-0.1, -1, 0.25], p: [-0.6, 0, -0.8], pole: [0.6, 0, -1], hand: 'soft' },
  heart: { pos: [0.075, 1.105, 0.145], f: [-0.55, 0.8, 0.1], p: [0.05, -0.15, -1], pole: [1, -0.6, -0.3], hand: 'soft' },
  reach: { pos: [0.21, 1.27, 0.48], f: [0.15, 0.1, 1], p: [0.05, 1, 0.15], pole: [0.6, -1, -0.2], hand: 'soft' },
  wave: { pos: [0.27, 1.43, 0.14], f: [0.12, 1, 0.08], p: [0, 0, 1], pole: [1, -0.7, -0.3], hand: 'open' },
  peace: { pos: [0.175, 1.3, 0.13], f: [0.12, 1, 0.05], p: [-0.15, 0, 1], pole: [1, -1, -0.1], hand: 'peace' },
  point: { pos: [0.2, 1.31, 0.42], f: [0.1, 0.05, 1], p: [-1, 0, 0.05], pole: [0.6, -1, -0.2], hand: 'point' },
  open: { pos: [0.53, 1.24, 0.24], f: [1, 0.1, 0.45], p: [0, 1, 0.1], pole: [0, -1, -0.6], hand: 'open' },
  cup: { pos: [0.04, 1.215, 0.215], f: [-0.75, 0.3, 0.2], p: [-0.6, 0.2, -0.55], pole: [1, -1, 0], hand: 'cup' },
  under: { pos: [0.0, 1.0, 0.2], f: [-0.9, -0.3, 0.2], p: [-0.2, 0.3, -1], pole: [0.5, -0.3, -1], hand: 'cup' },
  clutch: { pos: [0.03, 1.2, 0.185], f: [-0.85, 0.2, 0.1], p: [-0.3, 0.15, -0.9], pole: [1, -1, -0.1], hand: 'cup' },
};
// named gestures (both hands + a body accent)
export const GESTURE = {
  sing: { R: 'sing', L: 'relax' },
  singSkirt: { R: 'sing', L: 'skirt' },
  singHeart: { R: 'sing', L: 'heart' },
  singReach: { R: 'sing', L: 'reach', body: { chest: [2, 4, 0] } },
  singOpen: { R: 'sing', L: 'open', body: { chest: [-3, 0, 0] } },
  singPoint: { R: 'sing', L: 'point' },
  singCup: { R: 'singClose', L: 'cup' },
  wave: { R: 'chest', L: 'wave', body: { head: [0, 0, -6] } },
  peace: { R: 'chest', L: 'peace', body: { head: [0, 4, -9] } },
  heart: { R: 'chest', L: 'heart' },
  listen: { R: 'low', L: 'relax' },
  shy: { R: 'front', L: 'under', body: { head: [7, 0, 6], spine: [3, 0, 0] } },
  clutch: { R: 'clutch', L: 'clutch', body: { spine: [4, 0, 0], head: [8, 0, 0] } },
  open: { R: 'out', L: 'open', body: { chest: [-4, 0, 0], head: [-6, 0, 0] } },
  cheer: { R: 'high', L: 'open', body: { chest: [-3, 0, 0], head: [-5, 0, 0] } },
};
const lerp = (a, b, k) => a + (b - a) * k;
const lerpV = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mixHand = (a, b, k) => ({ curl: lerpV(a.curl, b.curl, k), spread: lerp(a.spread, b.spread, k), thumb: lerpV(a.thumb, b.thumb, k) });
// a right spec -> IK input: knuckles perpendicular to the mic, palm = mic x knuckles (so the thumb runs up the mic)
export function rightIK(r) {
  const a = norm(r.aim.map((x, i) => x - r.grip[i]));
  const f = norm(r.fh.map((x, i) => x - a[i] * dot(r.fh, a)));
  return { grip: r.grip, f, p: cross(a, f), pole: r.pole, fingers: r.hand ? HANDS[r.hand] : HANDS.grip, twist: 0.7 };
}
export function leftIK(l) { return { pos: l.pos, f: l.f, p: l.p, pole: l.pole, fingers: HANDS[l.hand] || HANDS.relaxed, twist: 0.7 }; }
const mixR = (a, b, k) => ({ grip: lerpV(a.grip, b.grip, k), aim: lerpV(a.aim, b.aim, k), fh: lerpV(a.fh, b.fh, k), pole: lerpV(a.pole, b.pole, k), hand: k < 0.5 ? a.hand : b.hand });
const mixL = (a, b, k) => {
  const ha = HANDS[a.hand] || HANDS.relaxed, hb = HANDS[b.hand] || HANDS.relaxed;
  return { pos: lerpV(a.pos, b.pos, k), f: lerpV(a.f, b.f, k), p: lerpV(a.p, b.p, k), pole: lerpV(a.pole, b.pole, k), fingers: mixHand(ha, hb, k) };
};
// a gesture (name or {R, L, body}) -> concrete specs, so two can be blended
export function resolve(g) {
  const G = typeof g === 'string' ? GESTURE[g] : g;
  const R = typeof G.R === 'string' ? RIGHT[G.R] : G.R, L = typeof G.L === 'string' ? LEFT[G.L] : G.L;
  return { R, L, body: G.body || {} };
}
export function blend(ga, gb, k) {
  const A = resolve(ga), B = resolve(gb);
  const body = {};
  for (const key of new Set([...Object.keys(A.body), ...Object.keys(B.body)])) body[key] = lerpV(A.body[key] || [0, 0, 0], B.body[key] || [0, 0, 0], k);
  const L = mixL(A.L, B.L, k);
  return { R: rightIK(mixR(A.R, B.R, k)), L: { ...L, twist: 0.7 }, body };
}
export { HANDS, MOUTH };
