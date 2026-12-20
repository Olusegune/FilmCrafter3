"""Video Director: for each shot, which video models can really do it, and what each would leave out.

It reads what a provider documents about each model (video_capabilities.json: longest and shortest take, resolution, aspect, first and last picture, how many reference pictures, a price per
second) and judges a shot against it. It reads; it never renders, spends or changes anything.

Rules it keeps:
  * It never swaps a model for you. It says "this fits better" and why; the model you pinned stays until you change it.
  * It never hides what a model drops. If a shot sends six reference pictures and a model takes none, the answer says so, by name.
  * A provider preview is shown and clearly marked, but is never ranked first on its own.
  * A model the app cannot call yet is listed apart as "not connected". Nothing here claims it can render.
  * A model with no documentation recorded says so; nothing is guessed. A price is only ever the provider's published per-second price (the dearest resolution, so it is never understated).

  python -m filmcrafter_engine.videodirector <direct|shot> <film_or_render_dir> [--data {"shot": "S01-02", "providers": ["kie"]}]
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

CAPS_FILE = os.path.join(os.path.dirname(__file__), "video_capabilities.json")


def _read(p, default=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def load() -> dict:
    doc = _read(CAPS_FILE, {}) or {}
    return {"models": {(m["provider"], m["model"]): m for m in doc.get("models", []) if isinstance(m, dict)}, "platforms": doc.get("platforms", [])}


def _render_dir(d: str) -> str:
    d = os.path.abspath(d)
    r = os.path.join(d, "render")
    return r if os.path.isfile(os.path.join(d, "film.json")) and os.path.isdir(r) else d


def _plan_doc(d: str) -> dict:
    for n in ("directed.json", "production.json"):
        doc = _read(os.path.join(d, n))
        if doc:
            return doc
    return {"scenes": []}


def _find_shot(plan: dict, shot_id: str):
    for sc in plan.get("scenes", []):
        for sh in sc.get("shots", []):
            if sh.get("id") == shot_id:
                return sh, sc.get("number")
    return None, None


def _seconds(shot: dict) -> float:
    try:
        s = float(shot.get("end", 0)) - float(shot.get("start", 0))
    except (TypeError, ValueError):
        s = 0.0
    return round(s if s > 0 else float(shot.get("duration") or 0) or 5.0, 3)


def _references(d: str, project: dict, shot: dict, scene) -> list[str] | None:
    try:
        from . import library
        refs = library.reference_files(d, project, {**shot, "scene": scene}, scene)
        return [str(r.get("label", "")).split(" \u2014 ")[0] for r in refs if r.get("media", "image") == "image"]
    except Exception:                                       # noqa: BLE001
        return None


def needs_of(d: str, shot: dict, scene, project: dict) -> dict:
    hard = ["end_frame"] if (shot.get("end_picture") or shot.get("endframe")) else []
    return {"kinds": ["performance"] if shot.get("performers") else [], "hard": hard, "seconds": _seconds(shot), "refs": _references(d, project, shot, scene),
            "aspect": str(project.get("aspect_ratio") or "21:9") if project.get("aspect_ratio") else "16:9"}


def judge(cap: dict | None, needs: dict) -> dict:
    """{hard[], soft[], unknown[]}: what this model cannot do for the shot (hard), what it would change or leave out (soft), and what is not stated."""
    hard, soft, unknown = [], [], []
    if cap is None:
        return {"hard": hard, "soft": soft, "unknown": ["longest take", "reference pictures", "aspect ratio"]}
    if "end_frame" in needs["hard"] and not cap.get("last_frame"):
        hard.append("takes no end picture")
    lo, hi = (cap.get("duration") or [None, None])
    if hi and needs["seconds"] > hi:
        soft.append(f"the shot is {needs['seconds']:g} s and the longest take is {hi} s: it would be made in {math.ceil(needs['seconds'] / hi)} takes and joined")
    elif lo and needs["seconds"] < lo:
        soft.append(f"the shortest take is {lo} s and the shot is {needs['seconds']:g} s: the extra is cut off")
    refs = needs.get("refs")
    if refs:
        room = cap.get("reference_images")
        if room is None:
            unknown.append("reference pictures")
        elif room == 0:
            soft.append(f"takes no reference pictures: {len(refs)} would be left out ({', '.join(refs[:4])}{'...' if len(refs) > 4 else ''}); the start picture has to carry the look")
        elif len(refs) > room:
            soft.append(f"takes {room} reference pictures and the shot has {len(refs)}: {', '.join(refs[room:room + 4])}{'...' if len(refs) - room > 4 else ''} would be left out")
    ratios = cap.get("aspect_ratios")
    if ratios and needs["aspect"] not in ratios:
        soft.append(f"makes {', '.join(ratios[:3])}... but not {needs['aspect']}: the picture would be cropped or padded")
    elif ratios is None and cap.get("aspect_note"):
        unknown.append("aspect ratio: " + str(cap["aspect_note"]))
    return {"hard": hard, "soft": soft, "unknown": unknown}


def _usd(cap: dict | None, seconds: float):
    per = (cap or {}).get("price_per_second_usd") or {}
    if per:
        # The app asks for the shot's length plus a half-second handle for trimming, rounded up to a whole second (render._duration_value), and a take is never shorter than the model's minimum.
        lo = (cap.get("duration") or [None, None])[0] or 0
        billed = max(lo, math.ceil(seconds + 0.5))
        return round(max(per.values()) * billed, 2), "documented"
    return None, "unknown"


def candidates(providers: list[str] | None) -> list[dict]:
    """Every video model the app can call: the router's families plus any documented connected model. `providers` (from the app's own key status) says which have a key."""
    from . import router
    seen, rows = set(), []
    for fam in router.FAMILIES.values():
        if fam.get("kind") != "video":
            continue
        for prov in ("kie", "fal"):
            if fam.get(prov) and (prov, fam[prov]) not in seen:
                seen.add((prov, fam[prov]))
                rows.append({"label": fam["label"], "provider": prov, "model": fam[prov], "verified": (prov, fam[prov]) in router.VERIFIED})
    for (prov, model), cap in load()["models"].items():
        if cap.get("connected") and (prov, model) not in seen:
            seen.add((prov, model))
            rows.append({"label": cap["label"], "provider": prov, "model": model, "verified": (prov, model) in router.VERIFIED})
    for r in rows:
        r["key"] = True if providers is None else r["provider"] in providers
    return rows


def _current(project: dict) -> dict:
    from . import router
    pin = ((project.get("routing") or {}).get("pins") or {}).get("video") or {}
    if not pin.get("provider") or not pin.get("model"):
        return {}
    fam = next((f for f in router.FAMILIES.values() if f.get(pin["provider"]) == pin["model"]), {})
    return {"provider": pin["provider"], "model": pin["model"], "label": fam.get("label") or str(pin["model"]).split("/")[-1]}


def recommend(d: str, shot_id: str, providers: list[str] | None = None) -> dict:
    """Every callable model, judged for this one shot, best fit first. Free; changes nothing."""
    d = _render_dir(d)
    project = _read(os.path.join(d, "project.json"), {}) or {}
    plan = _plan_doc(d)
    shot, scene = _find_shot(plan, shot_id)
    if not shot:
        return {"shot": shot_id, "models": [], "not_connected": [], "note": "That shot is not in the plan."}
    needs = needs_of(d, shot, scene, project)
    cur = _current(project)
    rows = []
    for m in candidates(providers):
        cap = load()["models"].get((m["provider"], m["model"]))
        j = judge(cap, needs)
        usd, basis = _usd(cap, needs["seconds"])
        rows.append({"label": m["label"], "provider": m["provider"], "model": m["model"], "verified": m["verified"], "preview": bool(cap and cap.get("status") == "preview"), "key": m["key"],
                     "documented": bool(cap), "checked": cap and cap.get("checked"), "usd": usd, "price_basis": basis, **j,
                     "current": bool(cur.get("model") == m["model"] and cur.get("provider") == m["provider"]), "fits": not j["hard"]})
    rows.sort(key=lambda r: (len(r["hard"]), len(r["soft"]), r["preview"], not r["documented"], r["usd"] is None, r["usd"] or 0, not r["key"]))
    best = next((r for r in rows if r["fits"] and r["key"] and r["documented"] and not r["preview"]), None)
    nc = [{"label": c["label"], "provider": p, "model": mdl, "usd": _usd(c, needs["seconds"])[0], "price_basis": _usd(c, needs["seconds"])[1], "hard": judge(c, needs)["hard"], "soft": judge(c, needs)["soft"],
           "why_not": next(iter(c.get("notes") or []), "Not connected in this app."), "source": c.get("source")} for (p, mdl), c in load()["models"].items() if not c.get("connected")]
    return {"shot": shot_id, "kinds": needs["kinds"], "seconds": needs["seconds"], "references": needs["refs"], "aspect": needs["aspect"],
            "current": cur.get("model") and {"label": cur.get("label"), "provider": cur.get("provider"), "model": cur.get("model")},
            "best": best and {"label": best["label"], "provider": best["provider"], "model": best["model"]},
            "changes_model": bool(best and cur.get("model") and (best["model"], best["provider"]) != (cur.get("model"), cur.get("provider"))),
            "models": rows, "not_connected": nc, "platforms": load()["platforms"],
            "note": "This only advises. The model you chose stays until you change it, and nothing is rendered or charged."}


def direct(d: str, providers: list[str] | None = None) -> dict:
    """The whole film: for each shot the best-fitting model, and the shots where the model in use leaves something out or cannot do what the shot asks."""
    d = _render_dir(d)
    project = _read(os.path.join(d, "project.json"), {}) or {}
    rows = []
    for sc in _plan_doc(d).get("scenes", []):
        for sh in sc.get("shots", []):
            r = recommend(d, sh["id"], providers)
            cur = next((m for m in r["models"] if m["current"]), None)
            rows.append({"shot": sh["id"], "scene": sc.get("number"), "kinds": r.get("kinds", []), "seconds": r.get("seconds"), "best": r.get("best"), "current": r.get("current"),
                         "changes_model": r.get("changes_model", False), "current_hard": cur["hard"] if cur else [], "current_soft": cur["soft"] if cur else [], "options": sum(1 for m in r["models"] if m["fits"])})
    flagged = [r for r in rows if r["current_hard"] or r["current_soft"]]
    return {"aspect": str(project.get("aspect_ratio") or "16:9"), "shots": rows, "flagged": len(flagged),
            "caps_checked": sorted({c.get("checked") for c in load()["models"].values() if c.get("checked")}, reverse=True)[:1],
            "not_connected": [{"label": c["label"], "provider": c["provider"], "note": next(iter(c.get("notes") or []), "")} for c in load()["models"].values() if not c.get("connected")]
            + [{"label": p["label"], "provider": p["provider"], "note": next(iter(p.get("notes") or []), "")} for p in load()["platforms"]]}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-videodirector")
    ap.add_argument("action", choices=["direct", "shot"])
    ap.add_argument("project")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        providers = [str(p) for p in x.get("providers") or []] or None
        res = direct(a.project, providers) if a.action == "direct" else recommend(a.project, str(x.get("shot") or ""), providers)
        print(json.dumps({"event": "result", "data": res}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
