// Model sheet: node good-bing/tools/lab.mjs <out.png> '<json list of shots>'
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.cwd();
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png', '.vrm': 'application/octet-stream' };
const srv = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => srv.listen(0, r));
const out = process.argv[2], shots = JSON.parse(process.argv[3]);
const W = 960, H = 540;
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 400)); });
const PAGE = process.argv[4] || 'lab', QS = process.argv[5] || '';
await page.goto(`http://127.0.0.1:${srv.address().port}/good-bing/${PAGE}.html?w=${W}&h=${H}&${QS}`);
await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
const dir = path.join(path.dirname(out), '_lab'); fs.mkdirSync(dir, { recursive: true });
const t0 = Date.now();
for (let i = 0; i < shots.length; i++) { await page.evaluate((s) => { window.hide(s.hide || []); return window.shot(s); }, shots[i]); await page.screenshot({ path: path.join(dir, `s${String(i).padStart(2, '0')}.png`) }); }
console.log(`${shots.length} shots, ${((Date.now() - t0) / shots.length).toFixed(0)} ms each`);
const cols = Math.min(3, shots.length);
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', '1', '-i', path.join(dir, 's%02d.png'), '-frames:v', '1', '-vf', `tile=${cols}x${Math.ceil(shots.length / cols)}`, out]);
await b.close(); srv.close();
