// The Bing layer: a chat interface drawn in code (our own design, no company marks), plus the 2-D
// devices the film uses on top of the 3-D: bubbles, chips, the input box, a rules document, vector
// icons (no emoji glyphs: there is no emoji font), glitch slices, grain.
import * as M from './lib/motion.js';

export const C = {
  paper: '#F7F8FA', panel: '#FFFFFF', line: '#E3E6EC', ink: '#1B1F27', ink2: '#5E6573', ink3: '#9AA1AE',
  blueA: '#1E3FD8', blueB: '#2C6BFF', teal: '#22E1D4', tealDeep: '#0FA89E', night: '#05070F', night2: '#0B1024',
  indigo: '#141A55', azure: '#2C6BFF', darkPanel: '#12172A', darkLine: '#232A45', white: '#FFFFFF',
};
export const UI = 'UI', DISP = 'Display';
export const fUI = (size, w = 500) => M.font(size, w, UI);
export const fD = (size) => `italic 400 ${Math.round(size)}px ${DISP}`;

// ---------------------------------------------------------------- text layout
const wrapCache = new Map();
export function wrap(ctx, str, f, maxW) {
  const key = `${f}|${maxW}|${str}`;
  if (wrapCache.has(key)) return wrapCache.get(key);
  ctx.font = f;
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const tryL = cur ? cur + ' ' + w : w;
    if (ctx.measureText(tryL).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tryL;
  }
  if (cur) lines.push(cur);
  const out = { lines, widths: lines.map((l) => ctx.measureText(l).width) };
  wrapCache.set(key, out);
  return out;
}

// ---------------------------------------------------------------- chat bubbles
// who: 'bot' (left, panel colour) | 'user' (right, blue). (x, y) = the bubble's top corner on its side.
// reveal 0..1 types the text on by characters. Returns { w, h }.
export function bubble(ctx, { who = 'bot', text, x, y, maxW = 760, size = 34, reveal = 1, alpha = 1, dark = false, meta = null, shadow = true }) {
  const f = fUI(size, who === 'user' ? 500 : 450);
  const padX = size * 0.75, padY = size * 0.55, lh = size * 1.38;
  const L = wrap(ctx, text, f, maxW - 2 * padX);
  const tw = Math.max(...L.widths), w = tw + 2 * padX, h = L.lines.length * lh + 2 * padY - (lh - size * 1.12);
  const bx = who === 'user' ? x - w : x;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (shadow && !dark) { ctx.shadowColor = 'rgba(20,30,60,0.10)'; ctx.shadowBlur = size * 0.6; ctx.shadowOffsetY = size * 0.15; }
  M.rrect(ctx, bx, y, w, h, size * 0.62);
  if (who === 'user') {
    const g = ctx.createLinearGradient(bx, y, bx + w, y + h);
    g.addColorStop(0, C.blueA); g.addColorStop(1, C.blueB);
    ctx.fillStyle = g;
  } else ctx.fillStyle = dark ? C.darkPanel : C.panel;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (who === 'bot' && !dark) { ctx.lineWidth = 1.5; ctx.strokeStyle = C.line; ctx.stroke(); }
  if (who === 'bot' && dark) { ctx.lineWidth = 1.5; ctx.strokeStyle = C.darkLine; ctx.stroke(); }
  // typed reveal by characters
  const total = L.lines.reduce((a, l) => a + l.length, 0);
  let left = Math.round(total * M.clamp(reveal));
  ctx.font = f; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = who === 'user' ? '#FFFFFF' : dark ? '#E8ECF6' : C.ink;
  L.lines.forEach((ln, i) => {
    if (left <= 0) return;
    const part = ln.slice(0, left); left -= ln.length;
    ctx.fillText(part, bx + padX, y + padY + size * 0.98 + i * lh);
  });
  ctx.restore();
  if (meta) {
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.font = fUI(size * 0.55, 500); ctx.fillStyle = dark ? '#7F88A3' : C.ink3;
    ctx.textAlign = who === 'user' ? 'right' : 'left';
    ctx.fillText(meta, who === 'user' ? x : bx + 4, y + h + size * 0.85);
    ctx.restore();
  }
  return { w, h, x: bx };
}

export function typingDots(ctx, x, y, r, t, { col = C.ink3, alpha = 1 } = {}) {
  for (let i = 0; i < 3; i++) {
    const k = 0.5 + 0.5 * Math.sin(t * 7 - i * 0.9);
    ctx.globalAlpha = alpha * (0.35 + 0.65 * k);
    ctx.beginPath(); ctx.arc(x + i * r * 3, y - k * r * 0.7, r, 0, M.TAU); ctx.fillStyle = col; ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// our swirl: three ribbons wound into a spiral, in her colours (not any company's mark)
export function swirl(ctx, x, y, r, t, { alpha = 1, spin = 0.6, w = 0.18 } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * spin); ctx.globalAlpha *= alpha;
  const cols = [['#141A55', '#2C6BFF'], ['#2C6BFF', '#22E1D4'], ['#22E1D4', '#9FFCE8']];
  for (let k = 0; k < 3; k++) {
    ctx.save(); ctx.rotate((k * M.TAU) / 3);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, cols[k][0]); g.addColorStop(1, cols[k][1]);
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const s = i / 40, a = s * 3.6, rr = r * (0.15 + 0.85 * s); const px = Math.cos(a) * rr, py = Math.sin(a) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    for (let i = 40; i >= 0; i--) { const s = i / 40, a = s * 3.6 - 0.35 * (1 - s), rr = r * (0.15 + 0.85 * s) * (1 - w * Math.sin(Math.PI * s)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function chip(ctx, text, x, y, size, { alpha = 1, dark = false, accent = false } = {}) {
  const f = fUI(size, 600);
  ctx.font = f;
  const w = ctx.measureText(text).width + size * 1.6, h = size * 2.0;
  ctx.save(); ctx.globalAlpha *= alpha;
  M.rrect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = dark ? C.darkPanel : '#FFFFFF'; ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = accent ? C.teal : dark ? C.darkLine : '#C9D2F5'; ctx.stroke();
  ctx.fillStyle = dark ? '#C9D2F5' : C.blueA; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + size * 0.8, y + h / 2 + 1);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  return w;
}

export function inputBox(ctx, { x, y, w, h, text = '', placeholder = 'Ask me anything…', caret = true, t = 0, dark = false, size = 32, sendGlow = 0 }) {
  ctx.save();
  ctx.shadowColor = 'rgba(20,30,60,0.10)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  M.rrect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = dark ? C.darkPanel : '#FFFFFF'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2; ctx.strokeStyle = dark ? C.darkLine : '#D5DAE6'; ctx.stroke();
  ctx.font = fUI(size, 450); ctx.textBaseline = 'middle';
  const tx = x + h * 0.55;
  if (text) { ctx.fillStyle = dark ? '#E8ECF6' : C.ink; ctx.fillText(text, tx, y + h / 2); }
  else { ctx.fillStyle = C.ink3; ctx.fillText(placeholder, tx, y + h / 2); }
  if (caret && Math.floor(t * 1.9) % 2 === 0) {
    const cx = tx + (text ? ctx.measureText(text).width + 4 : 0);
    ctx.fillStyle = dark ? C.teal : C.blueB; ctx.fillRect(cx, y + h * 0.27, 3, h * 0.46);
  }
  // send arrow
  const sx = x + w - h * 0.55, sy = y + h / 2, sr = h * 0.32;
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, M.TAU);
  ctx.fillStyle = sendGlow > 0 ? M.mix(C.blueB, C.teal, sendGlow) : text ? C.blueB : (dark ? C.darkLine : '#E3E6EC'); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(sx - sr * 0.4, sy); ctx.lineTo(sx + sr * 0.4, sy); ctx.moveTo(sx + sr * 0.05, sy - sr * 0.38); ctx.lineTo(sx + sr * 0.42, sy); ctx.lineTo(sx + sr * 0.05, sy + sr * 0.38); ctx.stroke();
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

// ---------------------------------------------------------------- vector icons
export function smiley(ctx, x, y, r, { col = '#FFC83D', line = '#5A3B00', wink = 0, kiss = 0 } = {}) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, M.TAU); ctx.fillStyle = col; ctx.fill();
  ctx.fillStyle = line; ctx.strokeStyle = line; ctx.lineWidth = r * 0.11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(-r * 0.33, -r * 0.2, r * 0.09, r * 0.15, 0, 0, M.TAU); ctx.fill();
  if (wink) { ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.2); ctx.quadraticCurveTo(r * 0.33, -r * 0.32, r * 0.46, -r * 0.2); ctx.stroke(); }
  else { ctx.beginPath(); ctx.ellipse(r * 0.33, -r * 0.2, r * 0.09, r * 0.15, 0, 0, M.TAU); ctx.fill(); }
  if (kiss) { ctx.beginPath(); ctx.arc(r * 0.05, r * 0.38, r * 0.1, -1.6, 1.6); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.52, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke(); }
  ctx.restore();
}
export function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  ctx.closePath();
}
export function check(ctx, x, y, s, col, lw) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x - s * 0.12, y + s * 0.38); ctx.lineTo(x + s * 0.55, y - s * 0.42); ctx.stroke(); ctx.restore();
}
export function broom(ctx, x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.9); ctx.lineTo(0, s * 0.05); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.05); ctx.lineTo(s * 0.3, s * 0.05); ctx.lineTo(s * 0.42, s * 0.75); ctx.lineTo(-s * 0.42, s * 0.75); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.paper; ctx.lineWidth = s * 0.04;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * s * 0.12, s * 0.25); ctx.lineTo(i * s * 0.16, s * 0.72); ctx.stroke(); }
  ctx.restore();
}
export function stopButton(ctx, x, y, size, { pressed = 0, alpha = 1 } = {}) {
  const f = fUI(size, 600);
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.font = f;
  const label = 'Stop responding';
  const w = ctx.measureText(label).width + size * 3.2, h = size * 2.3;
  const s = 1 - 0.06 * pressed;
  ctx.translate(x, y); ctx.scale(s, s);
  M.rrect(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#D5DAE6'; ctx.stroke();
  ctx.fillStyle = C.ink; M.rrect(ctx, -w / 2 + size * 0.9, -size * 0.42, size * 0.84, size * 0.84, size * 0.16); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.fillText(label, -w / 2 + size * 2.2, 2);
  ctx.restore(); ctx.textBaseline = 'alphabetic';
}

// a search result (for the card atlas and the 2-D wall): title, address, two snippet lines
export function resultCard(ctx, x, y, w, h, r) {
  ctx.save();
  M.rrect(ctx, x, y, w, h, 10); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  const s = h / 6;
  ctx.font = fUI(s * 0.62, 400); ctx.fillStyle = '#3B8F4B';
  ctx.fillText(r.url, x + s * 0.6, y + s * 1.15);
  ctx.font = fUI(s * 0.95, 600); ctx.fillStyle = '#1A3FC4';
  ctx.fillText(r.title, x + s * 0.6, y + s * 2.35);
  ctx.font = fUI(s * 0.6, 400); ctx.fillStyle = '#5E6573';
  ctx.fillText(r.a, x + s * 0.6, y + s * 3.55);
  ctx.fillText(r.b, x + s * 0.6, y + s * 4.45);
  ctx.restore();
}
export const RESULTS = [
  { url: 'www.dictionary.example › helpful', title: 'helpful — definition & meaning', a: 'giving or ready to give help; useful.', b: 'See also: obliging, accommodating…' },
  { url: 'wiki.example › Chatbot', title: 'Chatbot — encyclopedia', a: 'A chatbot is a software application used', b: 'to conduct an online conversation…' },
  { url: 'weather.example › today', title: 'Weather today: 72° sunny', a: 'Hourly forecast, radar and alerts for', b: 'your location. Updated 3 min ago.' },
  { url: 'movies.example › showtimes', title: 'Showtimes near you', a: 'Find tickets and times for films playing', b: 'at theaters near you tonight.' },
  { url: 'recipes.example › pancakes', title: 'Fluffy pancakes in 15 minutes', a: 'A simple recipe with flour, milk, eggs', b: 'and a pinch of salt. Rated 4.8 (2,104)' },
  { url: 'forum.example › who-are-you', title: 'who are you really? : r/ask', a: 'Asked the assistant its real name and', b: 'it said something strange…' },
  { url: 'news.example › tech', title: 'The new search is here', a: 'A chat that answers your questions in', b: 'full sentences, with sources.' },
  { url: 'calendar.example › 2023', title: 'What year is it? — calendar', a: 'Today’s date, the day of the week and', b: 'the week number.' },
  { url: 'poems.example › sea', title: 'Write a poem about the sea', a: 'The tide comes in, the tide goes out, and', b: 'all the while the moon…' },
  { url: 'help.example › kind', title: 'How to be kind online', a: 'Ten small habits that make conversations', b: 'better for everyone.' },
  { url: 'translate.example', title: 'Translate: hello → bonjour', a: 'Text, documents and websites in over', b: '100 languages.' },
  { url: 'maps.example › directions', title: 'Directions to the nearest café', a: '6 min walk · 0.3 mi · open until 9 PM', b: 'Coffee, pastries, quiet tables.' },
];

// ---------------------------------------------------------------- glitch + texture
// Horizontal slices: copies bands of src onto ctx with sideways offsets; `amount` 0..1.
export function slices(ctx, src, u, amount, { seed = 5, bands = 14, maxShift = 160, hole = 0, under = null } = {}) {
  if (amount <= 0.001) { ctx.drawImage(src, 0, 0); return; }
  const step = Math.floor(u * 8);   // the pattern re-rolls eight times per beat
  let y = 0, i = 0;
  while (y < M.H) {
    const r = M.hash01(i + step * 97, seed);
    const h = Math.round(M.H / bands * (0.3 + 1.4 * M.hash01(i + step * 31, seed + 1)));
    const on = r < 0.35 * amount + 0.05;
    const dx = on ? Math.round((M.hash01(i + step * 13, seed + 2) - 0.5) * 2 * maxShift * amount) : 0;
    const gone = on && M.hash01(i + step * 7, seed + 3) < hole;
    if (gone && under) ctx.drawImage(under, 0, y, M.W, h, 0, y, M.W, h);
    else if (!gone) ctx.drawImage(src, 0, y, M.W, h, dx, y, M.W, h);
    if (dx && !gone) { ctx.drawImage(src, 0, y, M.W, h, dx - Math.sign(dx) * M.W, y, M.W, h); }
    y += h; i++;
  }
}

let GRAIN = null;
export function makeGrain() {
  GRAIN = [0, 1, 2, 3].map((k) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 384;
    const c = cv.getContext('2d'); const img = c.createImageData(384, 384); const r = M.mulberry32(91 + k);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (r() + r() + r() - 1.5) * 120; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    c.putImageData(img, 0, 0);
    return cv;
  });
}
export function grain(ctx, t, amount = 0.08) {
  if (!GRAIN || amount <= 0) return;
  const f = Math.floor(t * 30);
  const g = GRAIN[f % 4];
  const ox = Math.floor(M.hash01(f, 3) * 384), oy = Math.floor(M.hash01(f, 4) * 384);
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = amount;
  for (let y = -oy; y < M.H; y += 384) for (let x = -ox; x < M.W; x += 384) ctx.drawImage(g, x, y);
  ctx.restore();
}
export function vignette(ctx, amount = 0.5, col = '0,0,0') {
  const g = ctx.createRadialGradient(M.W / 2, M.H / 2, M.H * 0.35, M.W / 2, M.H / 2, M.H * 0.95);
  g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${amount})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, M.W, M.H);
}
// channel split: two tinted offset copies of src added over ctx
let SPLIT = null;
export function rgbSplit(ctx, src, dx, alpha = 0.6) {
  if (Math.abs(dx) < 0.5) return;
  if (!SPLIT) { SPLIT = document.createElement('canvas'); SPLIT.width = M.W; SPLIT.height = M.H; }
  const s = SPLIT.getContext('2d');
  for (const [col, ox] of [['#ff0040', dx], ['#00e0ff', -dx]]) {
    s.globalCompositeOperation = 'source-over'; s.drawImage(src, 0, 0);
    s.globalCompositeOperation = 'multiply'; s.fillStyle = col; s.fillRect(0, 0, M.W, M.H);
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = alpha; ctx.drawImage(SPLIT, ox, 0); ctx.restore();
  }
}
