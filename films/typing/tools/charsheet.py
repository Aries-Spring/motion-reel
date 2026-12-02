# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow"]
# ///
"""Lay the turnaround + expression sheets out as one labelled character sheet."""
import sys
from PIL import Image, ImageDraw, ImageFont
turn, expr, out = sys.argv[1:4]
W = 2400
A = Image.open(turn).convert("RGB"); B = Image.open(expr).convert("RGB")
a = A.resize((W, int(W * A.height / A.width)), Image.LANCZOS)
b = B.resize((W, int(W * B.height / B.width)), Image.LANCZOS)
head, gap, foot = 130, 24, 150
sheet = Image.new("RGB", (W, head + a.height + gap + b.height + foot), (251, 241, 225))
d = ImageDraw.Draw(sheet)
F = lambda s, bold=False: ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/DejaVuSans{'-Bold' if bold else ''}.ttf", s)
brown = (107, 74, 58)
d.text((48, 30), "HER", font=F(54, True), fill=brown)
d.text((200, 46), "Typing...  character sheet v1   front · three-quarter · side · back · expressions", font=F(30), fill=brown)
sheet.paste(a, (0, head)); sheet.paste(b, (0, head + a.height + gap))
y = head + a.height + gap + b.height + 26
sw = [("#F2C46D", "butter yellow: clip, phone, her bubbles"), ("#E9DCC6", "oatmeal cardigan"), ("#A8B89A", "sage tee"),
      ("#7A7478", "grey trousers"), ("#7A4A30", "chestnut hair"), ("#6B4A3A", "line colour (never black)")]
x = 48
for hexc, lab in sw:
    d.rounded_rectangle((x, y, x + 56, y + 56), 10, fill=hexc, outline=brown, width=2)
    d.text((x + 70, y + 14), lab, font=F(24), fill=brown)
    x += 70 + d.textlength(lab, font=F(24)) + 60
d.text((48, y + 76), "Identifiers: yellow clip on her left (viewer's right) · beauty mark under the eye on the viewer's left · thin silver ring, right ring finger · sleeves pulled over her hands when she types", font=F(24), fill=brown)
sheet.save(out); print(out, sheet.size)
