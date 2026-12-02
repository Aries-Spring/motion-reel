# /// script
# requires-python = ">=3.10"
# dependencies = ["httpx"]
# ///
"""RunPod public-endpoint client for Typing... with the budget rules built in.

    uv run tools/gen.py balance
    uv run tools/gen.py run jobs.json [--yes]      # a batch: prints the estimate, runs only with --yes
    uv run tools/gen.py approve <tag> [<tag> ...]  # mark assets approved (never regenerated)

jobs.json: [{"tag": "cs_front_v1", "model": "z-image-turbo", "input": {...}, "ext": "png"}, ...]
  input.image / input.images may name local files (assets/gen/<tag>.png); they are replaced by the
  RunPod URL recorded in the manifest when it is younger than 6 days (RunPod keeps outputs 7 days).

Rules enforced here (docs/runpod_spend.md):
  - estimate before every batch; refuse if spent + estimate would pass the 80 % stop line
  - never drop the balance below the floor
  - a tag already in the manifest is skipped (cache); an approved tag can never be regenerated
  - every job is logged with RunPod's own reported cost; the balance is re-read after each batch
"""
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

FILM = Path(__file__).resolve().parent.parent
GEN = FILM / "assets" / "gen"
MAN = GEN / "manifest.json"
LOG = FILM / "docs" / "runpod_spend.md"
BUDGET = 9.0937          # starting balance = the whole budget
FLOOR = 1.00             # never go below this
STOP = 0.80 * BUDGET     # stop and ask at 80 % of budget
KEY = os.environ["RUNPOD_API_KEY"]
H = {"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}

# price per job in USD (RunPod docs, read 2026-12-02); callables take the job input
PRICE = {
    "z-image-turbo": lambda i: 0.005,
    "p-image-t2i": lambda i: 0.005,
    "qwen-image-t2i": lambda i: 0.02,
    "seedream-v4-t2i": lambda i: 0.027,
    "qwen-image-edit-2511": lambda i: 0.02,
    "seedream-v4-edit": lambda i: 0.027,
    "black-forest-labs-flux-1-kontext-dev": lambda i: 0.025,
    "google-nano-banana-2-edit": lambda i: {"1k": 0.0875, "2k": 0.13, "4k": 0.175}[i.get("resolution", "1k")],
    "black-forest-labs-flux-1-schnell": lambda i: 0.0024 * i.get("width", 1024) * i.get("height", 1024) / 1e6,
    "black-forest-labs-flux-1-dev": lambda i: 0.02 * i.get("width", 1024) * i.get("height", 1024) / 1e6,
    "wan-2-2-i2v-720": lambda i: {5: 0.30, 8: 0.48, 10: 0.60}.get(i.get("duration", 5), 0.06 * i.get("duration", 5)),
    "wan-2-5": lambda i: {"480p": 0.05, "720p": 0.10, "1080p": 0.15}[i.get("resolution", "720p")] * i.get("duration", 5),
}


def manifest():
    return json.loads(MAN.read_text()) if MAN.exists() else {"assets": []}


def save_manifest(m):
    MAN.write_text(json.dumps(m, indent=1) + "\n")


def balance():
    r = httpx.post("https://api.runpod.io/graphql", headers=H, timeout=30,
                   json={"query": "{ myself { clientBalance currentSpendPerHr } }"})
    d = r.json()["data"]["myself"]
    return d["clientBalance"], d["currentSpendPerHr"]


def spent(m):
    return sum(a.get("cost") or 0 for a in m["assets"])


def log_row(what, est, before, after, actual):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
    txt = LOG.read_text().rstrip("\n").split("\n")
    # keep the running-total line last
    total_i = next(i for i, l in enumerate(txt) if l.startswith("Running total"))
    row = f"| {now} | {what} | ${est:.4f} | {before} | {after} | {actual} |"
    txt.insert(total_i - 1 if txt[total_i - 1] == "" else total_i, row)
    m = manifest()
    s = spent(m)
    txt[-1] = (f"Running total spent: ${s:.4f} of ${BUDGET:.2f} budget (usable before floor: "
               f"${BUDGET - FLOOR:.2f}; 80 % stop line: ${STOP:.2f})")
    LOG.write_text("\n".join(txt) + "\n")


def resolve_refs(inp, m):
    by_file = {a["file"]: a for a in m["assets"] if a.get("file")}

    def one(v):
        if isinstance(v, str) and v.startswith("file:"):
            import base64, mimetypes
            f = FILM / v[5:]
            mt = mimetypes.guess_type(str(f))[0] or "image/jpeg"
            return f"data:{mt};base64," + base64.b64encode(f.read_bytes()).decode()
        if isinstance(v, str) and not v.startswith(("http://", "https://", "data:")):
            a = by_file.get(v) or by_file.get(str(Path("assets/gen") / Path(v).name))
            if not a or not a.get("url"):
                sys.exit(f"ref {v}: no hosted URL in the manifest")
            if time.time() - a["created"] > 6 * 86400:
                sys.exit(f"ref {v}: its RunPod URL is older than 6 days; re-host it first")
            return a["url"]
        return v
    out = dict(inp)
    if "image" in out:
        out["image"] = one(out["image"])
    if "images" in out:
        out["images"] = [one(v) for v in out["images"]]
    if "last_image" in out:
        out["last_image"] = one(out["last_image"])
    return out


def run_job(job, m):
    model, inp = job["model"], resolve_refs(job["input"], m)
    r = httpx.post(f"https://api.runpod.ai/v2/{model}/run", headers=H, json={"input": inp}, timeout=60)
    r.raise_for_status()
    jid = r.json()["id"]
    t0 = time.time()
    while True:
        s = httpx.get(f"https://api.runpod.ai/v2/{model}/status/{jid}", headers=H, timeout=60).json()
        if s.get("status") in ("COMPLETED", "FAILED", "CANCELLED", "TIMED_OUT"):
            break
        if time.time() - t0 > 900:
            httpx.post(f"https://api.runpod.ai/v2/{model}/cancel/{jid}", headers=H, timeout=30)
            return {"status": "TIMED_OUT", "id": jid}
        time.sleep(3 if "i2v" not in model and "wan" not in model else 10)
    return s


def cmd_run(path, yes):
    jobs = json.loads(Path(path).read_text())
    m = manifest()
    have = {a["tag"]: a for a in m["assets"]}
    todo = []
    for j in jobs:
        a = have.get(j["tag"])
        if a and a.get("approved"):
            print(f"skip {j['tag']}: approved asset, never regenerated")
        elif a and a.get("status") == "COMPLETED":
            print(f"skip {j['tag']}: cached ({a['file']})")
        else:
            todo.append(j)
    est = sum(PRICE[j["model"]](j["input"]) for j in todo)
    bal, rate = balance()
    s = spent(m)
    print(f"balance ${bal:.4f} (spend/hr ${rate}); spent so far ${s:.4f}; batch: {len(todo)} jobs, est ${est:.4f}")
    print(f"after batch: spent ${s + est:.4f} / stop line ${STOP:.2f}; balance >= ${bal - est:.4f} (floor ${FLOOR:.2f})")
    if not todo:
        return
    if s + est > STOP:
        sys.exit("REFUSED: this batch would pass 80 % of the budget. Stop and ask the user.")
    if bal - est < FLOOR:
        sys.exit("REFUSED: this batch would take the balance below the floor.")
    if not yes:
        print("dry run (pass --yes to run)")
        return
    actual = 0.0
    # jobs run concurrently on RunPod (--parallel N); results are written here, in this one thread, in order
    from concurrent.futures import ThreadPoolExecutor
    par = int(sys.argv[sys.argv.index("--parallel") + 1]) if "--parallel" in sys.argv else 1
    t00 = time.time()

    def go(j):
        try:
            return run_job(j, m)
        except httpx.HTTPError as e:
            return {"status": "ERROR", "error": str(e)}
    pool = ThreadPoolExecutor(max_workers=par)
    futs = [(j, pool.submit(go, j)) for j in todo]
    for j, fu in futs:
        print(f"-> {j['tag']} on {j['model']} ...", flush=True)
        t0 = t00
        s_ = fu.result()
        out = s_.get("output") or {}
        url = (out.get("image_url") or out.get("result") or out.get("video_url")) if isinstance(out, dict) else None
        cost = out.get("cost") if isinstance(out, dict) else None
        entry = {"tag": j["tag"], "model": j["model"], "input": j["input"], "status": s_.get("status"),
                 "job": s_.get("id"), "url": url, "cost": cost, "created": time.time(),
                 "secs": round(time.time() - t0, 1), "note": j.get("note", "")}
        if s_.get("status") == "COMPLETED" and url:
            ext = j.get("ext") or url.split("?")[0].rsplit(".", 1)[-1]
            f = GEN / f"{j['tag']}.{ext}"
            with httpx.stream("GET", url, timeout=300, follow_redirects=True) as resp:
                resp.raise_for_status()
                with open(f, "wb") as fh:
                    for chunk in resp.iter_bytes():
                        fh.write(chunk)
            entry["file"] = str(f.relative_to(FILM))
            print(f"   ok {entry['file']}  cost ${cost}  {entry['secs']} s", flush=True)
        else:
            print(f"   {s_.get('status')}: {json.dumps(s_)[:400]}")
        actual += cost or 0
        m["assets"] = [a for a in m["assets"] if a["tag"] != j["tag"]] + [entry]
        save_manifest(m)
    after, _ = balance()
    log_row(f"batch {Path(path).name}: {len(todo)} jobs ({', '.join(sorted({j['model'] for j in todo}))})",
            est, f"${bal:.4f}", f"${after:.4f}", f"${actual:.4f} reported; balance moved ${bal - after:.4f}")
    print(f"done: reported cost ${actual:.4f}; balance ${bal:.4f} -> ${after:.4f}")


def cmd_approve(tags):
    m = manifest()
    for a in m["assets"]:
        if a["tag"] in tags:
            a["approved"] = True
            print(f"approved {a['tag']}")
    save_manifest(m)


if __name__ == "__main__":
    c = sys.argv[1] if len(sys.argv) > 1 else "balance"
    if c == "balance":
        b, r = balance()
        print(f"balance ${b:.4f}, spend/hr ${r}, spent per manifest ${spent(manifest()):.4f}")
    elif c == "run":
        cmd_run(sys.argv[2], "--yes" in sys.argv)
    elif c == "approve":
        cmd_approve(sys.argv[2:])
