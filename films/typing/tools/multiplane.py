# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["pillow", "numpy", "opencv-python-headless", "rembg[cpu]>=2.0.57", "transformers>=4.45", "torch"]
# ///
"""Multiplane layers: each painted plate becomes 3-4 depth layers that slide past each other as the camera moves
(the anime multiplane camera), with the background filled in behind every nearer layer so nothing tears.

    uv run tools/multiplane.py [name ...]        (default: every plate in PLATES)

-> assets/layers/<name>_0.webp (far, opaque) ... <name>_k.webp (nearer, alpha) + assets/layers/<name>.json
   {"layers": [{"src", "depth"}], "w", "h"}   depth 0 = far .. 1 = near, for the parallax in film.js
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

FILM = Path(__file__).resolve().parent.parent
OUT = FILM / "assets" / "layers"
OUT.mkdir(parents=True, exist_ok=True)
G, P = "assets/gen/", "assets/prep/"
# name: (source, her cut-out as the nearest layer?)
PLATES = {
    "roomwide": (P + "room_wide.png", True), "jar": (G + "memory_jar.png", False), "sky": (G + "memory_sky.png", False),
    "facade": (G + "facade_dawn.png", False), "office": (P + "office.png", False), "kitchen": (G + "kitchen_grey.png", False),
    "hisgrey": (G + "his_bedroom_grey.png", False), "jardusty": (G + "jar_dusty.png", False), "hook": (G + "door_hook_empty.png", False),
    "facadew": (G + "facade_winter.png", False), "hospital": (P + "hospital.png", False), "hiswarm": (G + "his_bedroom_warm_v2.png", False),
    "jarwarm": (G + "jar_warm.png", False), "citynight": (G + "city_night.png", False), "closeup": (G + "her_closeup.png", True),
    "handswhite": (G + "her_hands_white.png", True), "lookup": (G + "her_lookup_white.png", True), "reach": (G + "her_windowseat_reach.png", True),
    "sunsq": (G + "sunshower_away_sq.png", False), "hismorning": (G + "his_bedroom_morning.png", False), "library": (P + "library.png", True),
    "toast": (G + "memory_toast.png", False), "hisnight": (G + "his_room_night.png", False),
    "toastpov": (G + "toast_pov.png", False), "skypov": (G + "sky_pov.png", False), "jacket": (G + "memory_jacket.png", False),
    "cupped": (G + "cupped_b.png", True), "archive": (G + "archive_b.png", False),
}

_depth = None


def depth(im):
    global _depth
    if _depth is None:
        from transformers import pipeline
        _depth = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")
    d = np.asarray(_depth(im)["predicted_depth"], dtype=np.float32).squeeze()
    d = cv2.resize(d, im.size, interpolation=cv2.INTER_CUBIC)
    lo, hi = np.percentile(d, 1), np.percentile(d, 99.5)
    return np.clip((d - lo) / (hi - lo + 1e-6), 0, 1)


def guided(I, p, r=12, eps=1e-3):
    """He et al. guided filter: depth edges snap to the painting's edges."""
    I = I.astype(np.float32); p = p.astype(np.float32)
    box = lambda x: cv2.boxFilter(x, -1, (r, r))
    mI, mp = box(I), box(p)
    a = (box(I * p) - mI * mp) / (box(I * I) - mI * mI + eps)
    b = mp - a * mI
    return box(a) * I + box(b)


def fill(rgb, hole):
    """Fill `hole` with what plausibly lies behind it (Telea at half size, softened)."""
    if hole.sum() == 0:
        return rgb
    h, w = hole.shape
    s = cv2.resize(rgb, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    hs = cv2.resize(hole.astype(np.uint8) * 255, (w // 2, h // 2), interpolation=cv2.INTER_NEAREST)
    f = cv2.inpaint(s, hs, 12, cv2.INPAINT_TELEA)
    f = cv2.GaussianBlur(cv2.resize(f, (w, h), interpolation=cv2.INTER_CUBIC), (0, 0), 3)
    k = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 3)[..., None]
    return (rgb * (1 - k) + f * k).astype(np.uint8)


def cut(img):
    from rembg import new_session, remove
    if not hasattr(cut, "s"):
        cut.s = new_session("isnet-anime")
    return np.asarray(remove(img, session=cut.s, post_process_mask=True))[..., 3].astype(np.float32) / 255


def build(name, src, char):
    im = Image.open(FILM / src).convert("RGB")
    rgb = np.asarray(im)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
    d = guided(gray, depth(im), r=16, eps=2e-3)
    d = np.clip(d, 0, 1)
    # bands: k-means on depth (3 clusters) -> thresholds midway between the centres
    z = d[::4, ::4].reshape(-1, 1).astype(np.float32)
    _, _, cen = cv2.kmeans(z, 3, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1e-3), 3, cv2.KMEANS_PP_CENTERS)
    c = np.sort(cen.ravel())
    th = [(c[0] + c[1]) / 2, (c[1] + c[2]) / 2]
    soft = lambda t, wdt=0.035: np.clip((d - t) / wdt + 0.5, 0, 1)
    masks = [np.ones_like(d), soft(th[0]), soft(th[1])]
    depths = [float(c[0]), float(c[1]), float(c[2])]
    if char:
        a = cut(im)
        masks = [np.ones_like(d), soft(th[0]) * (1 - a), a]     # far, mid (minus her), her
        depths = [float(c[0]), float(c[1]), float(min(1.0, max(c[2], np.mean(d[a > 0.5]) if (a > 0.5).any() else c[2])))]
    meta = {"w": im.width, "h": im.height, "layers": []}
    for i, m in enumerate(masks):
        nearer = np.zeros_like(d)
        for j in range(i + 1, len(masks)):
            nearer = np.maximum(nearer, masks[j])
        hole = cv2.dilate((nearer > 0.3).astype(np.uint8), np.ones((21, 21), np.uint8)) > 0
        lay = fill(rgb, hole) if i < len(masks) - 1 else rgb
        if i == 0:
            out = Image.fromarray(lay)
        else:
            # a layer holds its own band and (filled) everything nearer, so a nearer layer sliding away never shows a hole
            al = np.clip(m + nearer, 0, 1) if not (char and i == len(masks) - 1) else m
            if char and i == 1:
                al = np.clip(m + nearer, 0, 1)
            al = cv2.GaussianBlur(al, (0, 0), 1.2)
            out = Image.fromarray(np.dstack([lay, (al * 255).astype(np.uint8)]))
        f = OUT / f"{name}_{i}.webp"
        out.save(f, quality=90, method=4)
        meta["layers"].append({"src": f"assets/layers/{f.name}", "depth": round(depths[i], 3)})
    (OUT / f"{name}.json").write_text(json.dumps(meta))
    print(name, "depths", [l["depth"] for l in meta["layers"]], flush=True)


if __name__ == "__main__":
    names = sys.argv[1:] or list(PLATES)
    for n in names:
        build(n, *PLATES[n])
