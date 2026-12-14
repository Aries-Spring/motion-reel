# bingify.py: repaint the VRoid sample's textures in Bing colours (hair ombre, eyes, outfit).
# usage: python3 -I good-bing/tools/bingify.py good-bing/assets/vrm/constraint_twist.vrm good-bing/assets/vrm/tex
# Reads the images embedded in the VRM, writes replacement PNGs that singer_skin.js loads at runtime.
import json, struct, sys, os, io
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
b = open(src, 'rb').read()
clen, = struct.unpack('<I', b[12:16]); j = json.loads(b[20:20 + clen])
off = 20 + clen; blen, = struct.unpack('<I', b[off:off + 4]); BIN = b[off + 8:off + 8 + blen]

def img(name):
    for im in j['images']:
        if im.get('name') == name:
            bv = j['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
            return np.asarray(Image.open(io.BytesIO(BIN[o:o + bv['byteLength']])).convert('RGB')).astype(np.float64) / 255
    raise KeyError(name)

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def ramp(stops, x):
    """stops: [(pos, '#hex'), ...]; x: array in 0..1 -> rgb array"""
    x = np.clip(x, 0, 1); ps = np.array([s[0] for s in stops]); cs = np.array([hexc(s[1]) for s in stops])
    res = np.zeros(x.shape + (3,))
    for c in range(3): res[..., c] = np.interp(x, ps, cs[:, c])
    return res
def save(a, name): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(out, name)); print('wrote', name, a.shape)
def smooth(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# ---- hair strands: texture v runs root (top) -> tip (bottom). Ombre deep blue -> azure -> teal.
h = img('Hair_00'); L = h.mean(2); H, W = L.shape
v = np.linspace(0, 1, H)[:, None] * np.ones((1, W))
hi = smooth(0.30, 0.39, L) * (1 - smooth(0.0, 1.0, np.abs(v - 0.37) / 0.16))   # the angel-ring band
streak = (L - L.mean(1, keepdims=True)) * 6                                     # keep the strand streaks
base = ramp([(0.0, '#1a2a96'), (0.22, '#2241d6'), (0.48, '#2c6bff'), (0.74, '#2e9ff7'), (1.0, '#35e3d2')], v)
hair = base * (1 + streak)[..., None]
hair = hair * (1 - 0.5 * hi[..., None]) + hexc('#9fe4ff') * 0.5 * hi[..., None]
save(hair, 'hair.png')
# scalp under the hair: the root colour
hb = img('HairBack_00'); Lb = hb.mean(2); save(hexc('#1c2fa8') * (0.75 + 0.6 * (Lb - Lb.mean()) / max(Lb.std(), 1e-3) * 0.08 + 0.25)[..., None] * np.ones(3), 'hairback.png')

# ---- irises: luminance -> navy/azure/teal ramp, brighter toward the bottom of each iris
ir = img('EyeIris_00'); Li = ir.mean(2); Hh, Ww = Li.shape
sat = ir.max(2) - ir.min(2)
yy, xx = np.mgrid[0:Hh, 0:Ww] / np.array([Hh, Ww])[:, None, None]
mask = Li > 0.04
ys = np.where(mask.any(1))[0]; y0, y1 = ys.min() / Hh, ys.max() / Hh
ly = np.clip((yy - y0) / (y1 - y0), 0, 1)
tone = np.clip(Li * 1.35 + 0.34 * ly + 0.02, 0, 1)
eye = ramp([(0.0, '#050822'), (0.25, '#13238f'), (0.5, '#2457f0'), (0.72, '#2aa6ff'), (0.9, '#4ff2e0'), (1.0, '#d8fffb')], tone)
white = (Li > 0.78) & (sat < 0.25)                      # painted highlights stay white
eye = np.where(white[..., None], ir, eye)
eye = np.where(mask[..., None], eye, 0)
save(eye, 'iris.png')

# ---- shirt -> white blouse with azure collar and sleeve bands, teal piping, soft blue toward the waist
t = img('Tops_01'); Lt = t.mean(2); Ht, Wt = Lt.shape
yy, xx = np.mgrid[0:Ht, 0:Wt].astype(np.float64)
shade = np.clip(Lt / 0.985, 0, 1) ** 1.6
body = ramp([(0.0, '#ffffff'), (0.55, '#f5f8ff'), (1.0, '#c9dbff')], np.clip((yy % 1020 - 300) / 520, 0, 1))
def ell(cx, cy, rx, ry): return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
collar = ((ell(512, 150, 137, 134) < 1) & (ell(512, 150, 103, 95) > 1) & (yy < 330)) | \
         ((ell(512, 1195, 137, 62) < 1) & (ell(512, 1195, 106, 36) > 1) & (yy > 1180) & (yy < 1300))
pipe = ((ell(512, 150, 137, 134) < 1) & (ell(512, 150, 128, 125) > 1) & (yy < 330)) | \
       ((ell(512, 1195, 137, 62) < 1) & (ell(512, 1195, 130, 55) > 1) & (yy > 1180) & (yy < 1300))
def band(p0, p1, inward, w0, w1):
    d = np.array(p1, float) - np.array(p0, float); d /= np.linalg.norm(d); n = np.array([d[1], -d[0]]) * inward
    s = (xx - p0[0]) * n[0] + (yy - p0[1]) * n[1]; a = (xx - p0[0]) * d[0] + (yy - p0[1]) * d[1]
    return (s > w0) & (s < w1) & (a > -20) & (a < np.linalg.norm(np.array(p1) - np.array(p0)) + 20)
sleeve = np.zeros_like(Lt, bool); spipe = np.zeros_like(Lt, bool)
for oy in (0, 1022):
    for side in (0, 1):
        p0 = (44, 268 + oy); p1 = (120, 462 + oy)
        if side: p0 = (Wt - p0[0], p0[1]); p1 = (Wt - p1[0], p1[1])
        inward = 1 if side == 0 else -1
        sleeve |= band(p0, p1, inward, -30, 46); spipe |= band(p0, p1, inward, 46, 56)
top = body * shade[..., None]
top = np.where((collar | sleeve)[..., None], hexc('#2c6bff') * (0.82 + 0.18 * shade)[..., None], top)
top = np.where((pipe | spipe)[..., None], hexc('#22e1d4') * (0.85 + 0.15 * shade)[..., None], top)
save(top, 'tops.png')

# ---- shorts (mostly under the skirt): deep indigo; shoes: white with azure
bt = img('Bottoms_01'); Lbt = bt.mean(2); save(hexc('#1a2378')[None, None, :] * (0.7 + 1.6 * Lbt)[..., None], 'bottoms.png')
sh = img('Shoes_01'); Ls = sh.mean(2)
save(ramp([(0.0, '#1a2a96'), (0.25, '#2c6bff'), (0.6, '#e9f0ff'), (1.0, '#ffffff')], Ls), 'shoes.png')
