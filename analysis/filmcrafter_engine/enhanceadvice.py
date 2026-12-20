"""Enhancement advisor: which shots would be better for a sharper, larger or cleaner copy, and which tool, at what published price. Free, local, and it only advises.

FilmCrafter already upscales one picture or take at a time (upscale.py): the result is added beside the original, `revert` brings the original back, and each run shows its price and waits for
a click. This reads the whole film and says where that is worth doing, so it is not left to guesswork:

    small    the take is smaller than the size the film will be exported at, so the export would stretch it
    soft     much less sharp than the film's own median shot
    noisy    much grainier than the film's median shot

Sharpness and noise are measured on three frames of each take (a Laplacian on a 640-pixel-wide grey copy; noise by the median absolute response, Immerkaer's estimate). They are compared with
the film's own median rather than with a fixed number, because a painted look is soft on purpose and a fixed threshold would flag the whole film. A film with fewer than four measured shots gets only
the size check. Nothing is measured against "how it should look": a shot is flagged because it differs from its neighbours or from the export size, and the answer can be "nothing needs it".

It never runs an upscale, never sends a file anywhere and never touches a take or keyframe. The price is shown when you start an upscale, as it is today; nothing here guesses one. `originals` says whether the picture or take each finished upscale came from is still there to go back to.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import subprocess
import sys
import time

NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
SOFT_RATIO = 0.45           # sharper than this share of the film's median sharpness is fine
NOISY_RATIO = 2.2           # grainier than this many times the film's median noise is flagged
NOISE_FLOOR = 1.5           # and at least this many 8-bit levels of noise: a clean film's "twice as noisy" is still clean
MIN_SHOTS = 4
TIME_BUDGET = 240.0                                         # seconds spent measuring in one look; a very long film is stopped there and the note says how many were left               # fewer than this and the median means nothing
SAMPLES = (0.2, 0.5, 0.8)   # where in a take the frames are taken
WIDTH = 640

# The tools worth suggesting, in order, for each problem (ids from upscale.TOOLS); only those whose key is set are offered.
VIDEO_FOR = {"small": ["kie-topaz-video", "fal-topaz-video", "topaz-video"], "soft": ["fal-seedvr-video", "kie-topaz-video", "topaz-video"], "noisy": ["fal-seedvr-video", "kie-topaz-video", "topaz-video"]}
IMAGE_FOR = {"small": ["kie-topaz-image", "fal-topaz-image", "topaz-image"], "soft": ["topaz-sharpen", "fal-seedvr-image", "kie-topaz-image"], "noisy": ["topaz-denoise", "fal-seedvr-image"]}
WHY = {"small": "smaller than the export size, so it would be stretched", "soft": "much softer than the film's usual shot", "noisy": "much grainier than the film's usual shot"}


def _ffmpeg() -> str:
    from .export import ffmpeg
    return ffmpeg()


def _gray_frame(path: str, at: float | None) -> "object | None":
    """A 640-wide grey frame as a float array (a video at `at` seconds, or a picture when `at` is None). None if it cannot be read."""
    import numpy as np
    cmd = [_ffmpeg(), "-v", "error"] + (["-ss", f"{at:.3f}"] if at is not None else []) + ["-i", path, "-frames:v", "1", "-vf", f"scale={WIDTH}:-2,format=gray", "-f", "rawvideo", "-"]
    try:
        raw = subprocess.run(cmd, capture_output=True, timeout=60, creationflags=NO_WINDOW).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    if not raw:
        return None
    a = np.frombuffer(raw, dtype=np.uint8)
    w = WIDTH
    h = a.size // w
    return a[: h * w].reshape(h, w).astype("float64") if h >= 8 else None


def _laplacian(img):
    return 4 * img[1:-1, 1:-1] - img[:-2, 1:-1] - img[2:, 1:-1] - img[1:-1, :-2] - img[1:-1, 2:]


def metrics(img) -> dict:
    """{sharp, noise} of one grey frame: the variance of its Laplacian, and the noise level in 8-bit steps (median absolute response / 0.6745 / sqrt(20))."""
    import numpy as np
    lap = _laplacian(img)
    return {"sharp": float(lap.var()), "noise": float(np.median(np.abs(lap)) / 0.6745 / math.sqrt(20))}


def measure(path: str, video: bool) -> dict | None:
    """Size and the median metrics over a few frames. None when the file cannot be read."""
    from .editor_export import probe
    import statistics
    info = probe(path)
    if video and (not info["video"] or info["duration"] <= 0):
        return None
    frames = [_gray_frame(path, info["duration"] * s) for s in SAMPLES] if video else [_gray_frame(path, None)]
    ms = [metrics(f) for f in frames if f is not None]
    if not ms:
        return None
    if not video:
        try:
            from PIL import Image
            with Image.open(path) as im:
                info = {**info, "w": im.size[0], "h": im.size[1]}
        except Exception:                                  # noqa: BLE001
            pass
    return {"w": info["w"], "h": info["h"], "fps": info.get("fps"), "duration": info.get("duration"), "sharp": statistics.median(m["sharp"] for m in ms), "noise": statistics.median(m["noise"] for m in ms)}


def _read(p, default=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _units(d: str) -> list[dict]:
    """Each shot's take (a video) or, with none, its approved keyframe (a picture): {shot, kind, job, path}."""
    from . import render as R
    from . import upscale as U
    from .library import chosen_take, shot_state
    plan_name, plan = R._load_plan(d)
    jobs = (_read(os.path.join(d, "jobs.json"), {"jobs": []}) or {}).get("jobs", [])
    state = shot_state(d)
    out = []
    for sc in plan.get("scenes", []):
        for sh in sc.get("shots", []):
            t = chosen_take(d, sh["id"], plan_name, jobs, state)
            p = os.path.join(d, t["output"]) if t and t.get("output") else None
            if t and p and t.get("media_kind") != "image" and os.path.isfile(p):
                out.append({"shot": sh["id"], "kind": "take", "job": t["id"], "path": p})
                continue
            ref = U._keyframe_ref(d, plan_name, sh["id"])
            kp = U._local(d, ref) if ref else None
            if kp and os.path.isfile(kp):
                out.append({"shot": sh["id"], "kind": "keyframe", "job": None, "path": kp})
    return out


def _parse_size(s: str | None) -> tuple[int, int]:
    try:
        w, h = str(s).lower().split("x")
        return max(1, int(w)), max(1, int(h))
    except (ValueError, AttributeError):
        return 1920, 1080


def flags(rows: list[dict], target: tuple[int, int]) -> dict:
    """The problems of each measured row, from its size and from how it compares with the film's median. Pure. Returns {shot: [problem,...]} and the medians."""
    import statistics
    sharp = [r["sharp"] for r in rows if r.get("sharp") is not None]
    noise = [r["noise"] for r in rows if r.get("noise") is not None]
    med = {"sharp": statistics.median(sharp) if len(sharp) >= MIN_SHOTS else None, "noise": statistics.median(noise) if len(noise) >= MIN_SHOTS else None}
    found: dict = {}
    for r in rows:
        p = []
        if r["w"] and r["h"] and (r["w"] < target[0] * 0.9 and r["h"] < target[1] * 0.9):
            p.append("small")
        if med["sharp"] is not None and r["sharp"] < SOFT_RATIO * med["sharp"]:
            p.append("soft")
        if med["noise"] is not None and r["noise"] > NOISY_RATIO * med["noise"] and r["noise"] > NOISE_FLOOR:
            p.append("noisy")
        if p:
            found[r["shot"]] = p
    return {"flags": found, "median": med}


def factor_for(w: int, h: int, target: tuple[int, int]) -> int:
    return 2 if max(target[0] / max(w, 1), target[1] / max(h, 1)) <= 2.0 else 4


def _pick(kind: str, problem: str, ready: set[str] | None) -> str | None:
    from . import upscale as U
    have = {t[0] for t in U.TOOLS}
    order = (VIDEO_FOR if kind == "take" else IMAGE_FOR)[problem]
    for t in [x for x in order if x in have]:
        if ready is None or t in ready:
            return t
    return None


def originals(d: str) -> dict:
    """For every finished upscale: is the picture or take it came from still there, so `revert` can bring it back."""
    from . import upscale as U
    from . import render as R
    jobs = {j.get("id"): j for j in R.Store(d).jobs}
    kept, missing = 0, []
    for run in U.load(d):
        if run.get("state") != "ready":
            continue
        src = run.get("source")
        if run.get("kind") == "take":
            j = jobs.get(src)
            ok = bool(j and j.get("output") and os.path.isfile(os.path.join(d, j["output"])))
        else:
            ok = bool(src and os.path.isfile(U._local(d, src)))
        if ok:
            kept += 1
        else:
            missing.append(run.get("shot"))
    return {"kept": kept, "missing": sorted(set(m for m in missing if m))}


def advise(d: str, size: str | None = None, ready: list[str] | None = None) -> dict:
    """{target, measured, findings[], total_usd, unpriced, originals, medians, note}. `ready` is the ids of the tools whose key is set (None: not known, so the first choice is named)."""
    from . import upscale as U
    target = _parse_size(size)
    units = _units(d)
    rows = []
    t0, left = time.monotonic(), 0
    for i, u in enumerate(units):
        if time.monotonic() - t0 > TIME_BUDGET:
            left = len(units) - i
            break
        m = measure(u["path"], u["kind"] == "take")
        if m:
            rows.append({**u, **m})
    fl = flags(rows, target)
    ready_set = set(ready) if ready is not None else None
    findings, total, unpriced = [], 0.0, 0
    tools = {t[0]: t for t in U.TOOLS}
    for r in rows:
        probs = fl["flags"].get(r["shot"])
        if not probs:
            continue
        main = probs[0]
        tool_id = _pick(r["kind"], main, ready_set)
        factor = factor_for(r["w"], r["h"], target) if "small" in probs else 2
        price = None                                         # FilmCrafter shows an upscale's price when you start it, not before: nothing is guessed here
        unpriced += 1
        findings.append({"shot": r["shot"], "kind": r["kind"], "job": r["job"], "size": [r["w"], r["h"]], "problems": probs, "why": "; ".join(WHY[p] for p in probs), "factor": factor,
                         "tool": tool_id and {"id": tool_id, "label": tools[tool_id][4], "provider": tools[tool_id][1]}, "usd": None, "basis": None,
                         "sharp": round(r["sharp"], 1), "noise": round(r["noise"], 2), "needs_key": tool_id is None})
    return {"target": list(target), "measured": len(rows), "findings": findings, "total_usd": round(total, 2), "unpriced": unpriced, "originals": originals(d), "medians": fl["median"],
            "compared": fl["median"]["sharp"] is not None,
            "note": ("Nothing here needs enhancing." if not findings else "This only advises. An upscale is added beside the original and can be undone; each one shows its price and waits for your click.")
                    + ("" if fl["median"]["sharp"] is not None else " With fewer than four shots measured, only the size is checked.")
                    + (f" Stopped after {int(TIME_BUDGET)} seconds: {left} more shot{'s' if left != 1 else ''} not looked at; look again to continue from a quieter moment." if left else "")}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-enhanceadvice")
    ap.add_argument("action", choices=["advise"])
    ap.add_argument("project")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        res = advise(a.project, x.get("size"), [str(t) for t in x["ready"]] if isinstance(x.get("ready"), list) else None)
        print(json.dumps({"event": "result", "data": res}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
