# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["rembg[cpu]>=2.0.57", "pillow", "numpy", "transformers>=4.45", "torch", "scipy"]
# ///
"""Split a generated keyframe into layers for the 2.5-D camera, locally on CPU (no paid GPU).

    uv run tools/layers.py cut   <in.png> <out_rgba.png> [--model isnet-anime|birefnet-general]
    uv run tools/layers.py depth <in.png> <out_depth.png>          16-bit, near = white
    uv run tools/layers.py warm                                     download the models once

cut: character matte (isnet-anime is trained on anime figures; birefnet-general for props/hands).
depth: Depth Anything V2 Small; film.js displaces the plate by it for parallax.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def cut(src, dst, model="isnet-anime"):
    from rembg import new_session, remove
    im = Image.open(src).convert("RGB")
    out = remove(im, session=new_session(model), alpha_matting=False, post_process_mask=True)
    out.save(dst)
    a = np.asarray(out)[..., 3]
    print(f"{dst}: {im.size}, matte covers {100 * (a > 128).mean():.1f} %")


def depth(src, dst):
    from transformers import pipeline
    pipe = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")
    im = Image.open(src).convert("RGB")
    d = np.asarray(pipe(im)["predicted_depth"], dtype=np.float32)
    d = np.squeeze(d)
    d = (d - d.min()) / (d.max() - d.min() + 1e-6)
    out = Image.fromarray((d * 65535).astype(np.uint16)).resize(im.size, Image.BICUBIC)
    out.save(dst)
    print(f"{dst}: depth {im.size}")


if __name__ == "__main__":
    c = sys.argv[1]
    if c == "cut":
        cut(sys.argv[2], sys.argv[3], sys.argv[sys.argv.index("--model") + 1] if "--model" in sys.argv else "isnet-anime")
    elif c == "depth":
        depth(sys.argv[2], sys.argv[3])
    elif c == "warm":
        from rembg import new_session
        new_session("isnet-anime"); new_session("birefnet-general")
        from transformers import pipeline
        pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")
        print("models ready")
