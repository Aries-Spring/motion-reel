// Time window.seek per frame: node good-bing/tools/bench.mjs <t0> <t1> <n> [blur=1|0]   (run from films/)
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.cwd();
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.wav': 'audio/wav' };
const srv = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => srv.listen(0, r));
const [a, b, n, blur = '1'] = process.argv.slice(2);
const br = await chromium.launch({ args: ['--font-render-hinting=none'] });
const page = await br.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${srv.address().port}/good-bing/index.html?render=1&blur=${blur}&fps=60&w=1920&h=1080`);
await page.waitForFunction(() => window.filmReady === true, null, { timeout: 180000 });
const times = Array.from({ length: +n }, (_, i) => Math.round((+a + (+b - +a) * (n > 1 ? i / (n - 1) : 0)) * 60) / 60);
const ms = [];
for (const t of times) { const d = await page.evaluate((t) => { const s = performance.now(); window.seek(t); return performance.now() - s; }, t); ms.push(d); }
console.log(times.map((t, i) => `${t.toFixed(2)}:${ms[i].toFixed(0)}`).join('  '));
console.log('mean', (ms.slice(1).reduce((x, y) => x + y, 0) / Math.max(1, ms.length - 1)).toFixed(0), 'ms');
await br.close(); srv.close();
