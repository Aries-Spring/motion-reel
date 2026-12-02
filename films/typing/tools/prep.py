# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["pillow", "numpy", "scipy", "opencv-python-headless", "rembg[cpu]>=2.0.57", "transformers>=4.45", "torch"]
# ///
"""Local, free prep of the generated art (writes assets/prep/, never touches assets/gen/).

    uv run tools/prep.py [step ...]      steps: clocks cut screens city office seasons figure all

clocks   : repaint the clock hands to 6:12 (her clock never moves; the hospital clock is the payoff)
cut      : her cut-out from the library plate (bubbles pass behind her)
screens  : masks of the phone glass (UI is drawn only where the generated glass is), thumb layer
city     : depth-sliced parallax layers of the dawn city, background filled behind the near layers
office   : the girl at work becomes a soft, warm silhouette (never sharp)
seasons  : the view through her window per season, as masked layers over the one unchanging room
figure   : her standing cut-out (from the turnaround) for the letter-figure in the bridge
"""
import math
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

FILM = Path(__file__).resolve().parent.parent
G, P = FILM / "assets" / "gen", FILM / "assets" / "prep"
P.mkdir(parents=True, exist_ok=True)


def load(name):
    return Image.open(G / name).convert("RGB")


# ---------------------------------------------------------------- clocks at 6:12
def clockfix(im, hub, rclear, lens, color, widths, sec=40):
    a = np.asarray(im).astype(np.float32)
    cx, cy = hub
    # the face colour: median of a ring just inside the cleared disc, away from the hands
    ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    d = np.hypot(xs - cx, ys - cy)
    ring = (d > rclear * 0.55) & (d < rclear * 0.95)
    lum = a.mean(axis=2)
    ring &= lum > np.percentile(lum[ring], 40)
    face = np.median(a[ring], axis=0)
    # soften the disc edge so the repaint melts into the paper
    k = np.clip((rclear - d) / (rclear * 0.18), 0, 1)[..., None]
    noise = np.random.default_rng(612).normal(0, 2.0, a.shape)
    a = a * (1 - k) + (face + noise) * k
    out = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(out)

    def hand(angle_deg, length, width):
        t = math.radians(angle_deg)
        x2, y2 = cx + math.sin(t) * length, cy - math.cos(t) * length
        x0, y0 = cx - math.sin(t) * length * 0.12, cy + math.cos(t) * length * 0.12
        dr.line([(x0, y0), (x2, y2)], fill=color, width=max(1, int(width)))
    hand((6 + 12 / 60) * 30, lens[0], widths[0])   # hour: just past six
    hand(12 * 6, lens[1], widths[1])               # minute: twelve past
    hand(sec * 6, lens[2], max(1, widths[2]))      # second: stopped at forty
    r = widths[0] * 0.9
    dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color)
    return out.filter(ImageFilter.GaussianBlur(0.6)) if False else out


def clocks():
    im = clockfix(load("her_room_wide.png"), (326, 159), 47, (24, 38, 41), (46, 40, 38), (5, 4, 1.5))
    im.save(P / "room_wide.png"); print("room_wide.png")
    load("room_wide_dawn_v1.png").save(P / "room_plate.png"); print("room_plate.png")
    im = clockfix(load("hospital_hands.png"), (1048, 312), 132, (78, 116, 122), (122, 108, 98), (11, 8, 3))
    im.save(P / "hospital.png"); print("hospital.png")
    im = clockfix(load("her_floor_library.png"), (311, 100), 40, (21, 33, 36), (28, 33, 48), (5, 4, 1.5))
    im.save(P / "library.png"); print("library.png")


# ---------------------------------------------------------------- cut-outs
def rembg_cut(img, model="isnet-anime"):
    from rembg import new_session, remove
    return remove(img, session=new_session(model), post_process_mask=True)


def cut():
    src = Image.open(P / "library.png") if (P / "library.png").exists() else load("her_floor_library.png")
    rembg_cut(src).save(P / "library_cut.png"); print("library_cut.png")


def figure():
    t = load("cs_turnaround_v1.png")
    w, h = t.size
    front = t.crop((0, 0, int(w * 0.235), h))
    rgba = rembg_cut(front)
    bb = rgba.getbbox()
    rgba.crop(bb).save(P / "figure_front.png"); print("figure_front.png", rgba.crop(bb).size)
    for name, out in [("her_windowseat_reach.png", "reach_cut.png")]:
        if (G / name).exists():
            rembg_cut(load(name)).save(P / out); print(out)


# ---------------------------------------------------------------- phone glass masks
def screen_mask(im, quad, white=0.80, sat=0.12):
    a = np.asarray(im).astype(np.float32) / 255
    poly = Image.new("L", im.size, 0)
    ImageDraw.Draw(poly).polygon([tuple(p) for p in quad], fill=255)
    inside = np.asarray(poly) > 0
    mx, mn = a.max(axis=2), a.min(axis=2)
    glass = (mx > white) & ((mx - mn) < sat) & inside
    m = cv2.morphologyEx(glass.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    m = cv2.GaussianBlur(m, (0, 0), 1.2)
    return m, inside


def screens():
    for name, quad, out in [
        ("her_thumbs_phone_v2.png", [(735, 280), (1112, 282), (1222, 650), (848, 650)], "thumbs"),
        ("his_hand_settings.png", [(842, 452), (1309, 452), (1309, 1484), (842, 1484)], "settings"),
    ]:
        im = load(name)
        m, inside = screen_mask(im, quad)
        rgba = np.zeros((im.height, im.width, 4), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = m
        Image.fromarray(rgba).save(P / f"{out}_glass.png")
        # everything in the screen area that isn't glass (fingers, thumb, notch) goes back on top
        top = np.asarray(im.convert("RGBA")).copy()
        keep = (inside & (m < 128)).astype(np.uint8) * 255
        keep = cv2.GaussianBlur(keep, (0, 0), 1.0)
        top[..., 3] = keep
        Image.fromarray(top).save(P / f"{out}_over.png")
        print(f"{out}_glass.png, {out}_over.png  glass {100 * (m > 128).mean():.1f} %")


# ---------------------------------------------------------------- depth-sliced city
def city():
    from transformers import pipeline
    im = load("city_dawn_pan.png")
    pipe = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")
    d = np.asarray(pipe(im)["predicted_depth"], dtype=np.float32).squeeze()
    d = cv2.resize(d, im.size, interpolation=cv2.INTER_CUBIC)
    d = (d - d.min()) / (d.max() - d.min())
    a = np.asarray(im)
    t_mid, t_near = np.percentile(d, 55), np.percentile(d, 80)
    def soft(th, w=0.04):
        return np.clip((d - th) / w + 0.5, 0, 1)
    mid, near = soft(t_mid), soft(t_near)
    # far: fill what the near layers hide (Telea inpaint on a half-size copy, painterly enough)
    hole = (cv2.dilate((mid > 0.5).astype(np.uint8), np.ones((25, 25), np.uint8)) * 255)
    small = cv2.resize(a, (a.shape[1] // 2, a.shape[0] // 2)); hs = cv2.resize(hole, (small.shape[1], small.shape[0]))
    filled = cv2.resize(cv2.inpaint(small, hs, 9, cv2.INPAINT_TELEA), (a.shape[1], a.shape[0]))
    far = np.where(hole[..., None] > 0, cv2.GaussianBlur(filled, (0, 0), 3), a)
    Image.fromarray(far.astype(np.uint8)).save(P / "city_far.png")
    hole2 = (cv2.dilate((near > 0.5).astype(np.uint8), np.ones((25, 25), np.uint8)) * 255)
    hs2 = cv2.resize(hole2, (small.shape[1], small.shape[0]))
    filled2 = cv2.resize(cv2.inpaint(small, hs2, 9, cv2.INPAINT_TELEA), (a.shape[1], a.shape[0]))
    midrgb = np.where(hole2[..., None] > 0, cv2.GaussianBlur(filled2, (0, 0), 3), a)
    for arr, alpha, nm in [(midrgb, mid, "city_mid.png"), (a, near, "city_near.png")]:
        al = cv2.GaussianBlur((alpha * 255).astype(np.uint8), (0, 0), 2)
        Image.fromarray(np.dstack([arr.astype(np.uint8), al])).save(P / nm)
    print("city_far/mid/near.png", f"mid {100 * (mid > .5).mean():.0f} % near {100 * (near > .5).mean():.0f} %")


# ---------------------------------------------------------------- the girl at work: soft and warm, never sharp
def office():
    im = load("office_rain.png")
    a = np.asarray(im).astype(np.float32)
    b = cv2.GaussianBlur(a, (0, 0), 14)
    ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    e = ((xs - 1150) / 520) ** 2 + ((ys - 520) / 420) ** 2
    k = np.clip(1.4 - e, 0, 1)[..., None]
    out = a * (1 - k) + b * k
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(P / "office.png"); print("office.png")


# ---------------------------------------------------------------- seasons through the one unchanging window
def seasons():
    base = np.asarray(load("her_windowseat_med.png")).astype(np.float32)
    # the glass region: where the edits differ from the base, inside the window's bounding box
    box = np.zeros(base.shape[:2], bool); box[0:1320, 600:1995] = True
    acc = np.zeros(base.shape[:2], np.float32)
    views = {}
    for s in ["spring", "rain", "autumn", "snow"]:
        f = G / f"seat_{s}.png"
        if not f.exists():
            print("missing", f.name); continue
        v = np.asarray(Image.open(f).convert("RGB").resize((base.shape[1], base.shape[0]))).astype(np.float32)
        views[s] = v
        acc = np.maximum(acc, cv2.GaussianBlur(np.abs(v - base).mean(axis=2), (0, 0), 6))
    m = ((acc > 18) & box).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((31, 31), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((15, 15), np.uint8))
    # keep only big connected regions (the panes), feather
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] > 40000: keep[lab == i] = 255
    keep = cv2.GaussianBlur(keep, (0, 0), 4)
    # feather the bottom (no seam across her legs and the sill)
    ramp = np.clip((1300 - np.arange(keep.shape[0])) / 160.0, 0, 1)[:, None]
    keep = (keep * ramp).astype(np.uint8)
    rgba = np.zeros((*keep.shape, 4), np.uint8); rgba[..., :3] = 255; rgba[..., 3] = keep
    Image.fromarray(rgba).save(P / "seat_window_mask.png")
    for s, v in views.items():
        Image.fromarray(np.dstack([v.astype(np.uint8), keep])).save(P / f"seat_view_{s}.png")
    load("her_windowseat_med.png").save(P / "seat.png")
    print("seat_window_mask.png", f"{100 * (keep > 128).mean():.1f} % of frame;", ", ".join(views))


# ---------------------------------------------------------------- blinks: only the eyes change
def blinks():
    for base, bl, out, fb in [("her_windowseat_med.png", "blink_seat.png", "blink_seat_patch.png", (1220, 460, 1560, 680)),
                          ("her_closeup.png", "blink_closeup.png", "blink_closeup_patch.png", (880, 620, 1240, 900)),
                          ("her_floor_library.png", "blink_library.png", "blink_library_patch.png", (880, 330, 1040, 470))]:
        a = np.asarray(load(base)).astype(np.float32)
        b = np.asarray(Image.open(G / bl).convert("RGB").resize((a.shape[1], a.shape[0]), Image.LANCZOS)).astype(np.float32)
        d = cv2.GaussianBlur(np.abs(a - b).mean(axis=2), (0, 0), 5)
        fm = np.zeros_like(d); fm[fb[1]:fb[3], fb[0]:fb[2]] = 1; d = d * fm
        # the eyes: the strongest compact difference; take the top blob(s) inside the face area
        th = max(8.0, np.percentile(d[fb[1]:fb[3], fb[0]:fb[2]], 80))
        m = (d > th).astype(np.uint8)
        n, lab, st, cen = cv2.connectedComponentsWithStats(m)
        order = sorted(range(1, n), key=lambda i: -st[i, cv2.CC_STAT_AREA])[:2]
        box = np.zeros_like(m)
        for i in order:
            x, y, w, h = st[i, :4]
            pad = int(max(w, h) * 0.6) + 12
            cv2.ellipse(box, (int(x + w / 2), int(y + h / 2)), (int(w / 2 + pad), int(h / 2 + pad * 0.7)), 0, 0, 360, 255, -1)
        box = cv2.GaussianBlur(box.astype(np.float32) * 255, (0, 0), 10).clip(0, 255).astype(np.uint8)
        Image.fromarray(np.dstack([b.astype(np.uint8), box])).save(P / out)
        print(out, [tuple(cen[i].astype(int)) for i in order])


if __name__ == "__main__":
    steps = sys.argv[1:] or ["all"]
    if "all" in steps:
        steps = ["clocks", "cut", "screens", "city", "office", "seasons", "figure"]
    for s in steps:
        globals()[s]()
