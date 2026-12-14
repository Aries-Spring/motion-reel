# Pod-side agent: a tiny token-protected HTTP server (stdlib only).
#   PUT  /upload?dir=/work           body = tar.gz, extracted into dir
#   POST /run   {"cmd": "...", "cwd": "/work"} -> {"id": n}   (runs in background, output to /jobs/n.log)
#   GET  /job?id=n&from=byte         -> {"done": bool, "code": int|null, "log": "..."}
#   GET  /file?path=/abs/path        -> raw bytes (streamed)
import http.server, json, os, subprocess, tarfile, threading, urllib.parse, io
TOKEN = os.environ['AGENT_TOKEN']; os.makedirs('/jobs', exist_ok=True)
JOBS = {}
class H(http.server.BaseHTTPRequestHandler):
    def auth(self):
        if self.headers.get('X-Agent-Token') != TOKEN: self.send_response(403); self.end_headers(); return False
        return True
    def reply(self, obj, code=200):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_PUT(self):
        if not self.auth(): return
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query); d = q.get('dir', ['/work'])[0]; os.makedirs(d, exist_ok=True)
        n = int(self.headers['Content-Length']); data = io.BytesIO()
        while n > 0:
            chunk = self.rfile.read(min(n, 1 << 20)); data.write(chunk); n -= len(chunk)
        data.seek(0); tarfile.open(fileobj=data, mode='r:gz').extractall(d); self.reply({'ok': True, 'bytes': data.tell()})
    def do_POST(self):
        if not self.auth(): return
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        i = len(JOBS) + 1; log = open(f'/jobs/{i}.log', 'wb')
        p = subprocess.Popen(['bash', '-lc', body['cmd']], cwd=body.get('cwd', '/'), stdout=log, stderr=subprocess.STDOUT)
        JOBS[i] = p; self.reply({'id': i})
    def do_GET(self):
        if not self.auth(): return
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        if u.path == '/job':
            i = int(q['id'][0]); f = int(q.get('from', ['0'])[0]); p = JOBS[i]
            with open(f'/jobs/{i}.log', 'rb') as fh: fh.seek(f); log = fh.read(200000).decode('utf-8', 'replace')
            self.reply({'done': p.poll() is not None, 'code': p.poll(), 'log': log})
        elif u.path == '/file':
            path = q['path'][0]; size = os.path.getsize(path)
            self.send_response(200); self.send_header('Content-Length', str(size)); self.send_header('Content-Type', 'application/octet-stream'); self.end_headers()
            with open(path, 'rb') as fh:
                while True:
                    b = fh.read(1 << 20)
                    if not b: break
                    self.wfile.write(b)
        elif u.path == '/ping': self.reply({'ok': True})
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('0.0.0.0', 8000), H).serve_forever()
