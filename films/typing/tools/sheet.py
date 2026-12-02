# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow"]
# ///
"""Contact sheet of images with captions.

    uv run tools/sheet.py <out.png> <cols> <cell_w> <img> [<img> ...]   (img may be 'path::caption')
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
items = []
for a in sys.argv[4:]:
    p, _, cap = a.partition("::")
    items.append((p, cap or Path(p).stem))
ims = [Image.open(p).convert("RGB") for p, _ in items]
cells = [(im, cap, int(cw * im.height / im.width)) for im, (_, cap) in zip(ims, items)]
rows = [cells[i:i + cols] for i in range(0, len(cells), cols)]
pad, capH = 14, 34
H = sum(max(c[2] for c in r) + capH + pad for r in rows) + pad
W = cols * (cw + pad) + pad
sheet = Image.new("RGB", (W, H), (24, 22, 26))
d = ImageDraw.Draw(sheet)
try:
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
except OSError:
    f = ImageFont.load_default()
y = pad
for r in rows:
    rh = max(c[2] for c in r)
    for j, (im, cap, h) in enumerate(r):
        x = pad + j * (cw + pad)
        sheet.paste(im.resize((cw, h), Image.LANCZOS), (x, y))
        d.text((x + 2, y + h + 6), cap, fill=(230, 222, 210), font=f)
    y += rh + capH + pad
sheet.save(out)
print(out, sheet.size)
