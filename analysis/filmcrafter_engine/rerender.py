"""Re-render Image for a shot's keyframe: the same picture under another light-and-surface treatment.

plan and queue are PulseFrame's rerender.py (1.134.0): the current keyframe is the only picture sent, with an instruction to keep its people, pose, costume, camera, framing and setting
and to change only how light and surfaces are rendered. Preservation is attempted by the model, not guaranteed. It reuses the hand-fix route: the new keyframe is made beside the old one
and waits (the old keyframe is untouched). A model that cannot see pictures is never used, and nothing falls back to a text-to-image request.

FilmCrafter adds, on top: the treatment defaults to the one that applies to the shot; the costume colours written for the shot are what Clay Render is asked about; `plan` lists the
picture models you have that can edit a picture and says what is wrong instead of failing; and the variant is handled here: `variants` (for A/B), `accept` (use it, one step in the
shot history), `revert` (put the picture it came from back) and `reject` (keep the original).

  python -m filmcrafter_engine.rerender <plan|queue|variants|accept|revert|reject> <project> --data '{"shot": "S01-01", "preset": "clay", "strength": 80, "overrides": {}, "variants": 1}'
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time

from . import rendering
from .handfix import MAX_VARIANTS, _keyframe, _model
from .keyframeset import inside
from .shothistory import tracked

KIND = "rerender"


def _shot(d: str, shot_id: str):
    from .library import _plan
    from .render import _shot as find
    plan_name, plan = _plan(d)
    shot, scene = find(plan, shot_id)
    return plan_name, shot, scene


def _defaults(d: str, shot_id: str, x: dict) -> dict:
    """FilmCrafter: what was not chosen comes from the shot itself (its treatment as it resolves now, and its costume colours as the thing to keep)."""
    x = dict(x)
    _, shot, scene = _shot(d, shot_id)
    if not x.get("preset"):
        res = rendering.resolve(rendering._project(d), (scene or {}).get("number"), shot_id)
        if not res or not res.get("preset"):
            raise SystemExit("Choose a Rendering & Shading look first: with none, a re-render would change nothing.")
        x.setdefault("preset", res["preset"])
        x.setdefault("strength", res["strength"])
        x.setdefault("overrides", {k: v for k, v in (res.get("controls") or {}).items() if k in (res.get("explicit") or [])})
        if res.get("colour_policy") and not x.get("colour_policy"):
            x["colour_policy"] = res["colour_policy"]
    if "protected" not in x and shot.get("wardrobe"):
        x["protected"] = [f"costume colours: {str(shot['wardrobe'])[:200]}"]
    return x


def _spec(d: str, shot_id: str, x: dict) -> dict:
    project = rendering._project(d)
    c = _keyframe(d, shot_id)
    _, shot, _scene = _shot(d, shot_id)
    kind, text, people = rendering._shot_subject(shot)
    protected = [str(p) for p in (x.get("protected") or [])][:10]
    if x.get("colour_policy") == "drop":
        protected = []                                          # the person chose to let the colours go
    snap = rendering.for_treatment(project, str(x.get("preset") or ""), x.get("strength", 100), x.get("overrides"), kind, text, protected, people)
    if not snap:
        raise SystemExit("That treatment adds nothing for this picture. Nothing was sent.")
    clash = []
    res = rendering.resolve({"rendering": {"schema": 1, "mode": "on", "preset": str(x.get("preset")), "strength": rendering._pct(x.get("strength", 100), 100), "custom": rendering._state(project).get("custom") or []}})
    if res and res.get("drops_colour") and any(any(w in p.lower() for w in rendering.COLOUR_WORDS) for p in protected) and x.get("colour_policy") not in ("keep", "drop"):
        clash = [{"why": f"{res['name']} draws everything in one colour, but this shot's costume colours are to be kept.", "options": ["keep", "drop", "cancel"]}]
    return {"snap": snap, "keyframe": c["rel"], "conflicts": clash, "colour_policy": x.get("colour_policy")}


def _editors() -> list[dict]:
    from .routing import models
    return [{"provider": m["provider"], "model": m["model"], "label": m["label"], "price_usd": m.get("price_usd")} for m in models("image") if m.get("sees_references")]


def plan(d: str, shot_id: str, x: dict) -> dict:
    """Free: the model, the price, the words, what is only approximate and anything to choose first. What cannot be done is said, not raised."""
    out = {"editors": _editors(), "limits": rendering.LIMITS}
    try:
        x = _defaults(d, shot_id, x)
        row = _model(d, shot_id, x.get("provider"), x.get("model"))
    except SystemExit as e:
        return {**out, "problem": str(e), "model": None}
    sp = _spec(d, shot_id, x)
    n = max(1, min(MAX_VARIANTS, int(x.get("variants") or 1)))
    from .routing import batch_usd
    return {**out, "model": row["label"], "provider": row["provider"], "model_id": row["model"], "variants": n,
            "usd_est": round(batch_usd(d, [shot_id], row["provider"], row["model"], "image") * n, 2), "words": sp["snap"]["text"], "treatment": sp["snap"]["name"],
            "preset": sp["snap"]["preset"], "strength": sp["snap"]["strength"], "avoid": sp["snap"]["avoid"], "skipped": sp["snap"]["skipped"], "conflicts": sp["conflicts"], "keyframe": sp["keyframe"]}


def queue(d: str, shot_id: str, x: dict) -> dict:
    from .keyframeset import _need_key
    from .render import enqueue
    x = _defaults(d, shot_id, x)
    row = _model(d, shot_id, x.get("provider"), x.get("model"))
    _need_key(row["provider"])
    sp = _spec(d, shot_id, x)
    if sp["conflicts"]:
        raise SystemExit("Choose whether to keep the colours first. Nothing was sent.")
    full = os.path.join(d, "media", f"{rendering.re.sub(r'[^A-Za-z0-9_-]', '_', shot_id)}_rerender_src_{int(time.time() * 1000)}.png")
    os.makedirs(os.path.dirname(full), exist_ok=True)
    from PIL import Image
    with Image.open(os.path.join(d, sp["keyframe"])) as im:
        im.convert("RGB").save(full)
        size = list(im.size)
    rel = os.path.relpath(full, d).replace("\\", "/")
    instruction = rendering.rerender_instruction(sp["snap"])
    spec = {"crop": rel, "box": [0, 0, size[0], size[1]], "source": sp["keyframe"], "size": size, "instruction": instruction, "marked": [0, 0, 1, 1],
            "rerender": {"preset": sp["snap"]["preset"], "strength": sp["snap"]["strength"], "parent": sp["keyframe"], "name": sp["snap"]["name"], "words": sp["snap"]["text"]}}
    n = max(1, min(MAX_VARIANTS, int(x.get("variants") or 1)))
    made = enqueue(d, [shot_id], row["provider"], row["model"], {"_variants": n, "_hand_fix": spec, "_swap_in": KIND}, [], kind="image")
    if not made:
        raise SystemExit("Nothing was queued: the shot is locked, or the same picture is already being made.")
    from .routing import batch_usd
    return {"queued": len(made), "jobs": made, "model": row["label"], "usd_est": round(batch_usd(d, [shot_id], row["provider"], row["model"], "image") * len(made), 2)}


# ------------------------------------------------------------------ FilmCrafter: the variant, for A/B, use and revert

def _jobs(d: str) -> list[dict]:
    from .render import _read
    return (_read(os.path.join(d, "jobs.json"), {"jobs": []}) or {}).get("jobs", [])


def _is_rr(j) -> bool:
    return isinstance(j, dict) and isinstance((j.get("hand_fix") or {}).get("rerender"), dict)


def variants(d: str, shot_id: str) -> list[dict]:
    """The re-renders of one shot, newest first: each with the picture it came from, its model, treatment and words, and whether it is in use."""
    out = []
    for j in _jobs(d):
        if j.get("shot_id") != shot_id or not _is_rr(j):
            continue
        rr = j["hand_fix"]["rerender"]
        out.append({"id": j["id"], "state": j["state"], "output": j.get("output"), "parent": rr.get("parent"), "provider": j.get("provider"), "model": j.get("model"),
                    "treatment": rr.get("name") or rr.get("preset"), "strength": rr.get("strength"), "words": rr.get("words", ""), "prompt": j["hand_fix"].get("instruction", ""),
                    "accepted": bool(rr.get("accepted")), "rejected": bool(j.get("rejected")), "error": j.get("error"), "created": j.get("created")})
    return sorted(out, key=lambda v: -(v["created"] or 0))


def _variant(d: str, job_id: str):
    from .render import Store
    store = Store(d)
    j = next((x for x in store.jobs if x.get("id") == job_id and _is_rr(x)), None)
    if not j:
        raise SystemExit("That re-render no longer exists.")
    return store, j


def _shots_of(d: str, job_id: str, *a, **k) -> list[str]:
    return [j["shot_id"] for j in _jobs(d) if j.get("id") == job_id][:1]


def _set_keyframe(d: str, plan_name: str, shot_id: str, rel: str) -> None:
    from .keyframeset import _read, _write
    path = os.path.join(d, "keyframes.json")
    kf = _read(path, {}) or {}
    kf.setdefault(plan_name, {})[shot_id] = "project:" + rel
    _write(path, kf)


@tracked("Use the re-rendered keyframe", _shots_of)
def accept(d: str, job_id: str) -> dict:
    store, j = _variant(d, job_id)
    if j["state"] != "ready" or not j.get("output") or not inside(d, j["output"]):
        raise SystemExit("The re-render is not finished yet.")
    now = _keyframe(d, j["shot_id"])["rel"]
    _set_keyframe(d, j["plan"], j["shot_id"], j["output"])
    store.update(j, swap_in=None, swap_applied=int(time.time()), rejected=False, hand_fix={**j["hand_fix"], "rerender": {**j["hand_fix"]["rerender"], "accepted": int(time.time()), "replaced": now}})
    return {"shot": j["shot_id"], "keyframe": j["output"]}


@tracked("Put the original keyframe back", _shots_of)
def revert(d: str, job_id: str) -> dict:
    store, j = _variant(d, job_id)
    rr = j["hand_fix"]["rerender"]
    back = rr.get("replaced") or rr.get("parent")
    if not back or not inside(d, back) or not os.path.isfile(os.path.join(d, back)):
        raise SystemExit("The original keyframe is missing from the project, so it can't be put back.")
    _keyframe(d, j["shot_id"])                                   # refused while the shot is locked
    _set_keyframe(d, j["plan"], j["shot_id"], back)
    store.update(j, hand_fix={**j["hand_fix"], "rerender": {**rr, "accepted": None, "reverted": int(time.time())}})
    return {"shot": j["shot_id"], "keyframe": back}


def reject(d: str, job_id: str) -> dict:
    store, j = _variant(d, job_id)
    store.update(j, rejected=True, swap_in=None)
    return {"shot": j["shot_id"], "rejected": job_id}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-rerender")
    ap.add_argument("action", choices=["plan", "queue", "variants", "accept", "revert", "reject"])
    ap.add_argument("project")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data or "{}")
        x = x if isinstance(x, dict) else {}
        shot, job = str(x.get("shot") or ""), str(x.get("job") or "")
        out = {"plan": lambda: plan(a.project, shot, x), "queue": lambda: queue(a.project, shot, x), "variants": lambda: variants(a.project, shot),
               "accept": lambda: accept(a.project, job), "revert": lambda: revert(a.project, job), "reject": lambda: reject(a.project, job)}[a.action]()
        print(json.dumps({"event": "result", "data": out}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
