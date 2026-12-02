# /// script
# dependencies = ["pillow"]
# ///
"""Overlay a labelled pixel grid on an image (for measuring positions). grid.py <img> <out> [step] [width]"""
import sys
from PIL import Image, ImageDraw, ImageFont
im = Image.open(sys.argv[1]).convert("RGB")
step = int(sys.argv[3]) if len(sys.argv) > 3 else 128
ow = int(sys.argv[4]) if len(sys.argv) > 4 else 1600
s = ow / im.width
im = im.resize((ow, int(im.height * s)))
d = ImageDraw.Draw(im)
f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
for x in range(0, int(im.width / s), step):
    d.line([(x * s, 0), (x * s, im.height)], fill=(255, 0, 80), width=1)
    d.text((x * s + 2, 2), str(x), fill=(255, 255, 0), font=f)
for y in range(0, int(im.height / s), step):
    d.line([(0, y * s), (im.width, y * s)], fill=(255, 0, 80), width=1)
    d.text((2, y * s + 2), str(y), fill=(255, 255, 0), font=f)
im.save(sys.argv[2])
