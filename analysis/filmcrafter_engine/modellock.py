"""The picture-model lock: one look, because one model draws it.

Two picture models draw the same character differently, so a film whose keyframes come from several of them drifts. This module is the rule that stops that happening by accident.

Policy (project["routing"]["image_policy"], default "adaptive" in FilmCrafter, so it is opt-in):
  locked      Every picture of the project (keyframes, hand fixes, asset sheets) is made by ONE model: the pinned one, or else the model that has made most of this project's pictures so far.
              A project with no pictures yet is free until its first picture, which sets the baseline. Anything else is refused before it is sent or paid.
  controlled  The baseline plus the models you listed ("allowed") may be used.
  adaptive    Any model may be used. Changes are still written to the generation history.

Overrides (project["routing"]["image_overrides"] = {"shots": {id: model}, "scenes": {number: model}, "assets": {id: model}}) allow one other model for that shot, scene or asset. They are
chosen by a person on purpose and are listed on screen; nothing sets one by itself.

The rule is applied where pictures are queued (render.enqueue for keyframes and fixes, refgen.queue for assets), so no background process (retry, supervisor, hand fix) can go around it.
It never switches a model by itself and never spends: it only refuses, plainly, or lets the request through.
"""
from __future__ import annotations

import os

POLICIES = {
    "locked": {"label": "Locked", "blurb": "One model makes every picture, so the look stays the same. Anything else is refused before it is sent."},
    "controlled": {"label": "Controlled flexibility", "blurb": "The locked model plus the ones you list. Anything else is refused."},
    "adaptive": {"label": "Adaptive", "blurb": "Any model may be used. Every change is still written to the history."},
}
DEFAULT_POLICY = "adaptive"            # FilmCrafter: opt-in. A film keeps working exactly as before until its owner turns the lock on
LEVELS = ("shots", "scenes", "assets")


def _read(path: str, default=None):
    import json
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _lineage(model) -> str:
    """A picture model and its editing or text-only twin are one model for the lock (an asset with no reference picture is drawn by the twin: refgen.effective_model)."""
    m = str(model or "").replace("image-to-image", "text-to-image")
    for tail in ("-edit", "/edit"):
        if m.endswith(tail):
            m = m[: -len(tail)]
    return m


def _same(a: dict | None, provider: str, model: str) -> bool:
    return bool(a) and a.get("provider") == provider and _lineage(a.get("model")) == _lineage(model)


def policy(project: dict) -> str:
    p = (project.get("routing") or {}).get("image_policy")
    return p if p in POLICIES else DEFAULT_POLICY


def _label(provider: str, model: str) -> str:
    from .router import FAMILIES
    fam = next((f for f in FAMILIES.values() if f.get(provider) == model), {})
    return f"{fam.get('label') or str(model).split('/')[-1]} on {provider}"


def baseline(d: str, project: dict) -> dict | None:
    """The model every picture is held to: the pinned keyframe model, else the one that has made most of this project's finished pictures. None before the first picture."""
    pin = ((project.get("routing") or {}).get("pins") or {}).get("image")
    if pin and pin.get("provider") and pin.get("model"):
        return {"provider": pin["provider"], "model": pin["model"], "source": "pin"}
    counts: dict[tuple, int] = {}
    for j in (_read(os.path.join(d, "jobs.json"), {"jobs": []}) or {}).get("jobs", []):
        if (isinstance(j, dict) and j.get("kind") in ("image", "asset") and j.get("state") == "ready" and not j.get("rejected")
                and j.get("frame", "start") != "end" and j.get("provider") and j.get("model") and j["provider"] != "comfyui"):
            counts[(j["provider"], j["model"])] = counts.get((j["provider"], j["model"]), 0) + 1
    if not counts:
        return None
    (p, m), _ = max(counts.items(), key=lambda kv: (kv[1], kv[0]))
    return {"provider": p, "model": m, "source": "history"}


def overrides(project: dict) -> dict:
    o = (project.get("routing") or {}).get("image_overrides") or {}
    return {lv: dict(o.get(lv) or {}) for lv in LEVELS}


def allowed_extra(project: dict) -> list[dict]:
    return [x for x in (project.get("routing") or {}).get("image_allowed") or [] if isinstance(x, dict) and x.get("provider") and x.get("model")]


def decide(d: str, project: dict, provider: str, model: str, *, shot: str | None = None, scene=None, asset: str | None = None) -> dict:
    """Is this model allowed for this picture? {'ok': bool, 'why': 'baseline|override|allowed|adaptive|first|refused', 'baseline': {...}|None, 'policy': ...}"""
    pol = policy(project)
    base = baseline(d, project)
    out = {"policy": pol, "baseline": base}
    if pol == "adaptive":
        return {**out, "ok": True, "why": "adaptive"}
    ov = overrides(project)
    for lv, key in (("shots", shot), ("assets", asset), ("scenes", None if scene is None else str(scene))):
        if key is not None and _same(ov[lv].get(str(key)), provider, model):
            return {**out, "ok": True, "why": f"override:{lv}"}
    if base is None:
        return {**out, "ok": True, "why": "first"}
    if _same(base, provider, model):
        return {**out, "ok": True, "why": "baseline"}
    if pol == "controlled" and any(_same(x, provider, model) for x in allowed_extra(project)):
        return {**out, "ok": True, "why": "allowed"}
    return {**out, "ok": False, "why": "refused"}


def refusal(d: str, project: dict, provider: str, model: str, what: str) -> str:
    base = baseline(d, project)
    pol = POLICIES[policy(project)]["label"].lower()
    return (f"The picture-model lock is on ({pol}): this project's pictures are made with {_label(base['provider'], base['model'])}, and {_label(provider, model)} would draw "
            f"{what} differently. Nothing was sent or charged. To use it anyway, allow it for {what} in Plan & budget (Picture look lock), choose another policy there, "
            f"or use {_label(base['provider'], base['model'])}.")


def check(d: str, project: dict, plan: dict | None, shot_ids: list[str], provider: str, model: str, kind: str = "image") -> list[dict]:
    """Refuse (SystemExit) a picture request the lock does not allow; otherwise return one record per shot or asset saying why it was allowed (kept on the job). Called before anything is queued."""
    if provider == "comfyui" and kind != "asset":
        pass                                                # a local workflow is a model too: it is held to the same lock below
    scene_of: dict[str, object] = {}
    for sc in (plan or {}).get("scenes", []):
        for sh in sc.get("shots", []):
            scene_of[sh["id"]] = sc.get("number")
    records = []
    for sid in shot_ids:
        is_asset = kind == "asset"
        r = decide(d, project, provider, model, shot=None if is_asset else sid, scene=None if is_asset else scene_of.get(sid), asset=sid if is_asset else None)
        if not r["ok"]:
            raise SystemExit(refusal(d, project, provider, model, f"asset {sid}" if is_asset else f"shot {sid}"))
        records.append({"id": sid, "policy": r["policy"], "why": r["why"]})
    return records


def status(d: str, project: dict) -> dict:
    ov = overrides(project)
    return {"policy": policy(project), "policies": [{"id": k, **v} for k, v in POLICIES.items()], "baseline": baseline(d, project),
            "baseline_label": (lambda b: _label(b["provider"], b["model"]) if b else None)(baseline(d, project)),
            "overrides": [{"level": lv[:-1], "id": k, **v, "label": _label(v.get("provider", ""), v.get("model", ""))} for lv in LEVELS for k, v in ov[lv].items()],
            "allowed": [{**x, "label": _label(x["provider"], x["model"])} for x in allowed_extra(project)]}


def apply(project_routing: dict, data: dict, known) -> dict:
    """Edit the lock's settings inside a routing dict (the caller writes it): image_policy, image_override, image_allow. `known(kind, provider, model)` says whether a model exists."""
    r = project_routing
    if "image_policy" in data:
        if data["image_policy"] not in POLICIES:
            raise SystemExit("Choose Locked, Controlled flexibility or Adaptive.")
        r["image_policy"] = data["image_policy"]
    if "image_override" in data:
        x = data["image_override"] or {}
        lv = {"shot": "shots", "scene": "scenes", "asset": "assets"}.get(x.get("level"))
        if not lv or not str(x.get("id", "")).strip():
            raise SystemExit("Choose whether it is for a shot, a scene or an asset, and which.")
        o = {k: dict(v) for k, v in (r.get("image_overrides") or {}).items()}
        o.setdefault(lv, {})
        key = str(x["id"]).strip()[:80]
        if x.get("clear"):
            o[lv].pop(key, None)
        else:
            if not known("image", x.get("provider"), x.get("model")):
                raise SystemExit("That model isn't in FilmCrafter's list or the provider's own list for pictures.")
            o[lv][key] = {"provider": x["provider"], "model": x["model"]}
        kept = {k: v for k, v in o.items() if v}
        if kept:
            r["image_overrides"] = kept
        else:
            r.pop("image_overrides", None)
    if "image_allow" in data:
        x = data["image_allow"] or {}
        cur = [y for y in r.get("image_allowed") or [] if not _same(y, x.get("provider"), x.get("model"))]
        if not x.get("clear"):
            if not known("image", x.get("provider"), x.get("model")):
                raise SystemExit("That model isn't in FilmCrafter's list or the provider's own list for pictures.")
            cur.append({"provider": x["provider"], "model": x["model"]})
        r["image_allowed"] = cur
        if not cur:
            r.pop("image_allowed")
    return r
