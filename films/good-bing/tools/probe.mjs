// Evaluate JS in the stage lab: node good-bing/tools/probe.mjs '<js expression returning JSON-able>'
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.cwd();
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.bin': 'application/octet-stream', '.png': 'image/png', '.vrm': 'application/octet-stream', '.ttf': 'font/ttf' };
const srv = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => srv.listen(0, r));
const b = await chromium.launch(); const page = await b.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://127.0.0.1:${srv.address().port}/good-bing/stagelab.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
const r = await page.evaluate(process.argv[2]);
console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
await b.close(); srv.close();
