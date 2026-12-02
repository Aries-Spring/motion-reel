# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy"]
# ///
"""The thumbnail: warm, no spoiler. Her at the window at dawn, typing; three dots; a cold drain at the edge."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pathlib import Path
F = Path(__file__).resolve().parent.parent
W, H = 1280, 720
src = Image.open(F / "assets/gen/her_windowseat_med.png").convert("RGB")
# 16:9 crop around her face and phone
cy = int(0.40 * 2048); half = int(2048 * 9 / 16 / 2)
im = src.crop((0, cy - half, 2048, cy + half)).resize((W, H), Image.LANCZOS)
a = np.asarray(im).astype(np.float32) / 255
# warm lift, then the decay creeping in from the right edge: desaturate + blue-grey
x = np.linspace(0, 1, W)[None, :, None]
k = np.clip((x - 0.80) / 0.2, 0, 1) ** 1.5
grey = a.mean(axis=2, keepdims=True)
cold = grey * np.array([0.82, 0.9, 1.02])
a = a * (1 - k * 0.75) + cold * k * 0.75
# soft vignette
yy, xx = np.mgrid[0:H, 0:W]
v = np.clip(1 - (((xx - W * 0.48) / (W * 0.75)) ** 2 + ((yy - H * 0.5) / (H * 0.8)) ** 2) * 0.55, 0.55, 1)[..., None]
a = np.clip(a * v, 0, 1)
im = Image.fromarray((a * 255).astype(np.uint8)).convert("RGBA")
# the typing bubble near her phone, glowing
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
bx, by, bw, bh = 330, 228, 210, 112
g.rounded_rectangle([bx - 30, by - 30, bx + bw + 30, by + bh + 30], 80, fill=(255, 205, 120, 150))
glow = glow.filter(ImageFilter.GaussianBlur(34))
im = Image.alpha_composite(im, glow)
d = ImageDraw.Draw(im)
d.rounded_rectangle([bx, by, bx + bw, by + bh], 54, fill=(246, 215, 142, 255))
d.polygon([(bx + bw - 30, by + bh - 6), (bx + bw + 16, by + bh + 10), (bx + bw - 6, by + bh - 34)], fill=(246, 215, 142, 255))
for i, al in enumerate([255, 190, 125]):
    cx = bx + bw / 2 + (i - 1) * 50
    d.ellipse([cx - 15, by + bh / 2 - 15, cx + 15, by + bh / 2 + 15], fill=(91, 58, 41, al))
# title
f = ImageFont.truetype(str(F / "fonts/Fraunces.ttf"), 112)
axes = f.get_variation_axes()
vals = []
for ax in axes:
    nm = ax.get("name", b"")
    nm = nm.decode() if isinstance(nm, bytes) else str(nm)
    vals.append({"optical size": 72, "weight": 560, "softness": 100, "wonky": 0}.get(nm.lower(), ax["default"]))
f.set_variation_by_axes(vals)
print([ (a.get('name'), v) for a, v in zip(axes, vals)])
txt = "Typing..."
shade = Image.new("RGBA", (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
sd.ellipse([-160, H - 330, 760, H + 120], fill=(30, 18, 12, 150))
im.alpha_composite(shade.filter(ImageFilter.GaussianBlur(60)))
d = ImageDraw.Draw(im)
d.text((70 + 3, H - 190 + 4), txt, font=f, fill=(40, 25, 18, 120))
d.text((70, H - 190), txt, font=f, fill=(255, 246, 232, 255))
im.convert("RGB").save(F.parent / "out/typing/thumbnail.png")
print("thumbnail.png", im.size)
