"""What the rest of the film is likely to cost, at three levels of model, before anything is made.

For every shot that still lacks a keyframe or a take, the same price calculation the render screen uses is run on a cheap, a balanced and a best model. Nothing is sent or spent.
Prices a provider does not publish are counted and named as unknown rather than guessed. Waiting time comes only from this film's own finished renders.

  python -m filmcrafter_engine.forecast <film>
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys

from . import make, render, router

TIERS = [("cheap", "Lowest cost", "flux-klein", "vidu-turbo"),
         ("balanced", "Balanced", "seedream", "hailuo"),
         ("best", "Best quality", "gpt-image", "seedance")]


def _carrier(family: str) -> tuple[str, str]:
    """The provider you have a key for, else the family's first one (prices can be worked out without a key)."""
    fam = router.FAMILIES[family]
    carriers = [p for p in router.PROVIDER_ORDER if p in fam]
    p = next((p for p in carriers if router.available(p)), carriers[0])
    return p, fam[p]


def _price(rd: str, ids: list[str], family: str, kind: str) -> dict:
    provider, model = _carrier(family)
    out = {"label": router.FAMILIES[family]["label"], "provider": router.PROVIDER_NAMES[provider], "shots": len(ids), "usd": 0.0, "unknown": 0, "connected": router.available(provider)}
    if not ids:
        return out
    try:
        e = render.estimate(rd, ids, provider, model, kind)
    except (SystemExit, Exception):           # one model that cannot be priced never hides the others
        return {**out, "usd": None, "unknown": len(ids)}
    if e.get("usd") is not None:
        out["usd"] = e["usd"]
    elif e.get("kie_credits_est"):
        from .budget import KIE_USD_PER_CREDIT
        out["usd"] = round(e["kie_credits_est"] * KIE_USD_PER_CREDIT, 2)
    else:
        out["usd"], out["unknown"] = e.get("usd_known") or None, e.get("unknown") or len(ids)
    return out


def waits(jobs: list[dict]) -> float | None:
    """The middle waiting time of this film's finished video renders, in seconds."""
    t = [j["updated"] - j["submitted"] for j in jobs if j.get("state") == "ready" and j.get("kind", "video") == "video" and j.get("submitted") and j.get("updated", 0) > j["submitted"]]
    return statistics.median(t) if t else None


def forecast(d: str) -> dict:
    st = make.status(d)
    rd = st["render_dir"]
    need_kf = [s["id"] for s in st["shots"] if not s["keyframe"]["chosen"]]
    need_video = [s["id"] for s in st["shots"] if not any(t["ok"] for t in s["video"]["takes"])]
    tiers = []
    for key, name, image, video in TIERS:
        pictures, clips = _price(rd, need_kf, image, "image"), _price(rd, need_video, video, "video")
        known = [x["usd"] for x in (pictures, clips) if x["usd"] is not None]
        unknown = pictures["unknown"] + clips["unknown"]
        tiers.append({"id": key, "name": name, "pictures": pictures, "video": clips, "usd": round(sum(known), 2) if known else None, "unknown": unknown})
    each = waits(render.Store(rd).jobs)
    return {"shots": len(st["shots"]), "need_keyframes": len(need_kf), "need_video": len(need_video), "tiers": tiers,
            "seconds_per_video": round(each) if each else None,
            "note": "One try per shot, from published prices. Retries and extra options cost more; check the price shown before each render."}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-forecast")
    ap.add_argument("project")
    a = ap.parse_args(argv)
    try:
        print(json.dumps({"event": "result", "data": forecast(a.project)}), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
