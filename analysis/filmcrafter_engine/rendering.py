"""Shared with PulseFrame: this module is PulseFrame's pulseframe_analysis/rendering.py (1.134.0) and its rendering_presets.json, kept identical so both apps compile the same
words from the same settings (rendering_cases.json checks it in both). Changes here are made in both apps. FilmCrafter's only differences: the two file helpers below use
safeio, the command name, and the marked FilmCrafter section at the end (export to and import from a file chosen in a Save/Open dialog).

Rendering & Shading: how light and surfaces appear in generated pictures, chosen as its own category beside Art Style.

It is a set of creative weights that become descriptive words in the picture request. No renderer, 3D library or SDK is involved and nothing physical is simulated; results vary by model.
Art style, proportions, identity, composition, camera and colour grade stay independent: this adds one block of words and, for a few presets, a negative phrase.

State lives in project.json under "rendering" and is absent in every old project, which is the same as Off (requests are byte-for-byte what they were):

  {"schema": 1, "mode": "off"|"on", "preset": "feature", "strength": 100, "overrides": {"caustics": 0}, "colour_policy": "keep"|"drop",
   "lock": {"locked": true, "at": 1, "frozen": {"mode", "preset", "strength", "overrides"}},
   "scenes": {"3": LEVEL}, "shots": {"S01-02": LEVEL}, "assets": {"<asset id>": LEVEL}, "custom": [PRESET]}
  LEVEL = {"mode": "inherit"|"off"|"on", "preset", "strength", "overrides"}   inherit keeps the parent's treatment (its overrides may still be changed), off is an explicit Off, on picks its own.

An override of 0 is an explicit zero (the effect is dropped); an absent override is the preset's own value. A shot resolves project -> scene -> shot; an isolated asset resolves project -> asset. A lock freezes
the project's treatment across batches until it is unlocked; scene, shot and asset exceptions are deliberate and still apply. A preset id that is not known is reported and never replaced by another look.

compile_text() is deterministic: each slider is scaled by strength/100, rounded once, put in a band (the manifest's: omit, subtle, moderate, pronounced, strong) and turned into one short phrase; effects that make no
sense for the subject (skin cues on a prop, caustics without glass or water) are left out, and so is anything the person's own words rule out. The snapshot of what was resolved is stored on every job.

  python -m filmcrafter_engine.rendering <registry|get|set|set_level|lock|unlock|undo|redo|reset|save_custom|delete_custom|export_custom|import_custom|preview> <project> --data '{...}'
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import re
import sys
import time

import functools

from . import safeio


def replace_keeping_damaged(tmp: str, path: str) -> None:          # FilmCrafter: safeio's atomic replace (PulseFrame: projectlock)
    safeio._replace(tmp, path)


def writes(fn):                                                     # FilmCrafter: the whole read-change-save holds the project file's lock (PulseFrame: projectlock.writes)
    @functools.wraps(fn)
    def held(d, *args, **kwargs):
        with safeio.locked(os.path.join(d, "project.json")):
            return fn(d, *args, **kwargs)
    return held

HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA = 1
CONTROLS = ["globalIllumination", "subsurfaceScattering", "ambientOcclusion", "caustics", "specular", "detail", "volumetrics", "bloom"]
ADVANCED = ["roughness", "sheen", "refraction", "hair", "skinTexture", "atmosphericDepth"]
MAX_TEXT = 380                                              # characters of rendering words added to one request
MAX_HISTORY = 50
MAX_CUSTOM = 40
SCOPES = {"scene": "scenes", "shot": "shots", "asset": "assets"}
LIGHT_WORDS = re.compile(r"\b(?:light|lit|lighting|sunset|sunrise|lamp|candle|neon|moonlight|sunlight|daylight|spotlight|backlit|golden hour|overcast)\b", re.I)
COLOUR_WORDS = ("colour", "color", "garment", "costume", "outfit", "clothes", "wardrobe")


def _read(path: str, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _write_json(path: str, data) -> None:
    tmp = path + f".{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    replace_keeping_damaged(tmp, path)


_DATA: dict | None = None


def data() -> dict:
    global _DATA
    if _DATA is None:
        _DATA = _read(os.path.join(HERE, "rendering_presets.json"), None)
        if not isinstance(_DATA, dict) or not _DATA.get("presets"):
            raise SystemExit("The Rendering & Shading presets are missing from this install.")
    return _DATA


def builtin() -> dict[str, dict]:
    return {p["id"]: p for p in data()["presets"]}


def _project(d: str) -> dict:
    return _read(os.path.join(d, "project.json"), {}) or {}


def all_presets(project: dict | None) -> dict[str, dict]:
    out = dict(builtin())
    for c in ((project or {}).get("rendering") or {}).get("custom") or []:
        if isinstance(c, dict) and isinstance(c.get("id"), str) and c["id"].startswith("custom:"):
            out[c["id"]] = c
    return out


def _band(v: int) -> str | None:
    if v <= 0:
        return None
    for rng, word in data()["bands"].items():
        if rng == "0":
            continue
        lo, hi = rng.split("-")
        if int(lo) <= v <= int(hi):
            return word
    return "strong"


def _pct(v, default=None):
    try:
        n = int(round(float(v)))
    except (TypeError, ValueError):
        return default
    return max(0, min(100, n))


def _clean_overrides(o) -> dict:
    out = {}
    if isinstance(o, dict):
        for k, v in o.items():
            if k in CONTROLS or k in ADVANCED:
                n = _pct(v)
                if n is not None:
                    out[k] = n
    return out


def _level(x) -> dict:
    """A stored level, cleaned. Unknown fields are dropped; a missing mode is inherit."""
    if not isinstance(x, dict):
        return {"mode": "inherit", "overrides": {}}
    mode = x.get("mode") if x.get("mode") in ("inherit", "off", "on") else "inherit"
    out = {"mode": mode, "overrides": _clean_overrides(x.get("overrides"))}
    if mode == "on":
        out["preset"] = str(x.get("preset") or "")[:60]
        out["strength"] = _pct(x.get("strength"), 100)
    if x.get("colour_policy") in ("keep", "drop"):
        out["colour_policy"] = x["colour_policy"]
    return out


# ------------------------------------------------------------------ resolve

def _apply(cur: dict, lv: dict, source: str) -> dict:
    mode = lv.get("mode", "inherit")
    if mode == "off":
        return {"active": False, "preset": None, "strength": 100, "overrides": {}, "source": source, "off": True}
    if mode == "on":
        return {"active": True, "preset": lv.get("preset"), "strength": lv.get("strength", 100), "overrides": dict(lv.get("overrides") or {}), "source": source,
                "colour_policy": lv.get("colour_policy") or cur.get("colour_policy")}
    if cur.get("active"):                                    # inherit: the parent's treatment, with this level's own overrides on top
        out = dict(cur)
        out["overrides"] = {**cur.get("overrides", {}), **(lv.get("overrides") or {})}
        out["source"] = source if lv.get("overrides") else cur.get("source", source)
        if lv.get("colour_policy"):
            out["colour_policy"] = lv["colour_policy"]
        return out
    return cur


def resolve(project: dict, scene=None, shot=None, asset=None) -> dict | None:
    """The treatment that applies here, or None when Off. {active, preset, name, strength, controls, scaled, avoid, basePrompt, source, locked, colour_policy} or {missing: id} for an id this build does not know."""
    st = (project or {}).get("rendering")
    if not isinstance(st, dict) or st.get("schema", SCHEMA) != SCHEMA:
        return None
    top = _level({"mode": st.get("mode", "off"), "preset": st.get("preset"), "strength": st.get("strength", 100), "overrides": st.get("overrides"), "colour_policy": st.get("colour_policy")})
    lock = st.get("lock") if isinstance(st.get("lock"), dict) else {}
    locked = bool(lock.get("locked")) and isinstance(lock.get("frozen"), dict)
    if locked:
        top = _level(lock["frozen"])
    cur = _apply({"active": False}, top, "project")
    if asset is not None:
        chain = [("asset", (st.get("assets") or {}).get(str(asset)))]
    else:
        chain = [("scene", (st.get("scenes") or {}).get(str(scene))) if scene is not None else ("scene", None), ("shot", (st.get("shots") or {}).get(str(shot))) if shot is not None else ("shot", None)]
    for name, lv in chain:
        if lv is not None:
            cur = _apply(cur, _level(lv), name)
    if not cur.get("active"):
        return None
    presets = all_presets(project)
    p = presets.get(cur.get("preset") or "")
    if not p:
        return {"active": False, "missing": cur.get("preset"), "source": cur.get("source"), "locked": locked}
    base_controls = {k: _pct((p.get("controls") or {}).get(k), 0) for k in CONTROLS}
    base_controls.update({k: _pct((p.get("controls") or {}).get(k), 0) for k in ADVANCED if k in (p.get("controls") or {})})
    for k in ADVANCED:
        base_controls.setdefault(k, 0)
    controls = {**base_controls, **cur.get("overrides", {})}
    strength = _pct(cur.get("strength"), 100)
    scaled = {k: int(v * strength / 100 + 0.5) for k, v in controls.items()}
    return {"active": strength > 0, "preset": p["id"], "name": p.get("name") or p["id"], "strength": strength, "controls": controls, "scaled": scaled, "explicit": sorted(cur.get("overrides", {})),
            "avoid": p.get("avoid") or "", "basePrompt": p.get("basePrompt") or "", "drops_colour": bool(p.get("drops_colour")), "source": cur.get("source"), "locked": locked,
            "colour_policy": cur.get("colour_policy")}


# ------------------------------------------------------------------ compile

def subject_flags(kind: str, text: str, performers: bool = False) -> dict:
    """What the subject has, from its kind and from the person's own words. Used only to leave out effects that make no sense."""
    d = data()["subjects"]
    t = text or ""
    people = kind in ("character", "choreo") or (kind == "shot" and performers)
    return {"skin": people, "optical": bool(re.search(d["optical"], t, re.I)), "fabric": kind in ("wardrobe",) or people or bool(re.search(d["fabric"], t, re.I)),
            "hair": people and (kind != "shot" or True) or bool(re.search(d["hair"], t, re.I)), "text": t}


def _parts(res: dict, flags: dict) -> tuple[list[tuple[int, str, str]], list[dict]]:
    spec = data()
    items = [(k, spec["controls"][k]) for k in CONTROLS] + [(k, spec["advanced"][k]) for k in ADVANCED]
    kept, skipped = [], []
    for key, meta in items:
        v = res["scaled"].get(key, 0)
        if v <= 0:
            if key in res.get("explicit", []) and res["controls"].get(key) == 0:
                skipped.append({"control": key, "why": "set to zero"})
            continue
        needs = meta.get("needs") or []
        miss = next((n for n in needs if not flags.get(n)), None)
        if miss:
            skipped.append({"control": key, "why": {"skin": "no skin in this picture", "optical": "no glass or water in this picture", "fabric": "no fabric in this picture", "hair": "no hair in this picture"}.get(miss, "not relevant")})
            continue
        if meta.get("skip_if") and re.search(meta["skip_if"], flags.get("text", ""), re.I):
            skipped.append({"control": key, "why": "your own words rule it out"})
            continue
        kept.append((v, key, f"{_band(v)} {meta['phrase']}"))
    return kept, skipped


KEEP = "Keep identity, skin tone, hairstyle, clothing colours and every prop and accessory unchanged"
KEEP_MONO = "Keep the hairstyle, clothing and every prop and accessory unchanged"          # for a look that drops colour on purpose

def compile_text(res: dict | None, kind: str = "shot", text: str = "", performers: bool = False, protected: list[str] | None = None) -> dict | None:
    """The words this treatment adds for this subject, or None (Off, strength zero, or nothing relevant). {text, avoid, parts, skipped, left_out}."""
    if not res or not res.get("active"):
        return None
    flags = subject_flags(kind, text, performers)
    kept, skipped = _parts(res, flags)
    base = res.get("basePrompt") or ""
    if res.get("drops_colour") and (res.get("colour_policy") == "keep" or any(any(w in str(p).lower() for w in COLOUR_WORDS) for p in (protected or []))) and res.get("colour_policy") != "drop":
        base = "Matte sculpted surfaces with soft contact shadows, keeping the original colours"
    s = res["strength"]
    lead = base
    if lead and s <= 55:
        lead = ("subtly " if s <= 25 else "moderately ") + lead[:1].lower() + lead[1:]
    words = ([lead] if lead else []) + [p for _, _, p in sorted(kept, key=lambda x: -x[0])]
    left = []
    def render(ws):
        t = ", ".join(w.strip().rstrip(".") for w in ws if w and w.strip())
        if t and LIGHT_WORDS.search(text or ""):
            t += ", within the lighting already described"
        if t and (flags["skin"] or kind in ("wardrobe",)):
            t += ". " + (KEEP_MONO if res.get("drops_colour") else KEEP)
        return (t[:1].upper() + t[1:] + ".") if t else ""
    out = render(words)
    while len(out) > MAX_TEXT and len(words) > 1:
        left.append(words.pop()); out = render(words)
    if not out:
        return None
    return {"text": out, "avoid": res.get("avoid") or "", "parts": [w for w in words], "skipped": skipped, "left_out": left}


def snapshot(res: dict | None, comp: dict | None) -> dict | None:
    """What is stored on a job: the resolved treatment and the exact words, so a retry or a later change of settings cannot alter what was asked."""
    if not res or not comp:
        return None
    return {"v": SCHEMA, "preset": res["preset"], "name": res["name"], "strength": res["strength"], "controls": {k: v for k, v in res["scaled"].items() if v}, "source": res["source"],
            "locked": res["locked"], "text": comp["text"], "avoid": comp["avoid"], "skipped": comp["skipped"]}


def _shot_subject(shot: dict) -> tuple[str, str, bool]:
    text = " ".join(str(x) for x in (shot.get("visual_prompt") or " ".join(shot.get("beats") or []) or shot.get("description") or "", shot.get("environment") or "", shot.get("wardrobe") or "",
                                     shot.get("lighting") or "", shot.get("custom_prompt") or "") if x)
    return "shot", text, bool(shot.get("performers"))


def for_shot(project: dict, shot: dict, scene: dict | None) -> dict | None:
    res = resolve(project, (scene or {}).get("number"), shot.get("id"))
    kind, text, people = _shot_subject(shot)
    return snapshot(res, compile_text(res, kind, text, people))


def for_asset(project: dict, item_id: str, kind: str, text: str) -> dict | None:
    res = resolve(project, asset=item_id)
    return snapshot(res, compile_text(res, kind, text, kind in ("character", "choreo")))


PRESERVE = ("Re-render this exact picture with different light and surface rendering. Keep the same people (face, skin tone, hair), pose, expression, costume and its colours, camera angle, framing, "
            "composition and environment unchanged. Change only how light and surfaces are rendered: ")
LIMITS = ["Keeping the people, pose, costume, camera and setting the same is attempted, not guaranteed: check the result against the original before using it.",
          "The original stays where it is. The new picture is added beside it and replaces nothing until you choose it, and you can go back.",
          "Results vary by model, and a strong look can change surfaces more than a gentle one."]


def for_treatment(project: dict, preset: str, strength=100, overrides=None, kind: str = "shot", text: str = "", protected: list[str] | None = None, performers: bool = False) -> dict | None:
    """The snapshot for a treatment chosen for one picture (Re-render Image), without touching the project's own settings."""
    if preset not in all_presets(project):
        raise SystemExit("That look is not in the list. Nothing was sent.")
    probe = {"rendering": {"schema": SCHEMA, "mode": "on", "preset": preset, "strength": _pct(strength, 100), "overrides": _clean_overrides(overrides), "custom": _state(project).get("custom") or []}}
    res = resolve(probe)
    return snapshot(res, compile_text(res, kind, text, performers, protected))


def rerender_instruction(snap: dict) -> str:
    return PRESERVE + snap["text"] + (f" Avoid: {snap['avoid']}." if snap.get("avoid") else "")


def attach_to_candidates(project: dict, cands: list[dict]) -> list[dict]:
    """Asset pictures about to be asked for: each gets the snapshot of how it would be rendered, so the price confirmation, the job and its history all carry it. Off leaves them untouched."""
    if not isinstance(project.get("rendering"), dict) and not any(c.get("rendering") for c in cands):
        return cands
    for c in cands:
        if c.get("rendering") is not None:                  # a Re-render Image already chose its own treatment
            continue
        snap = for_asset(project, str(c.get("id")), str(c.get("kind") or ""), str(c.get("prompt") or ""))
        if snap:
            c["rendering"] = snap
    return cands


def add_to_prompt(prompt: str, snap: dict | None) -> str:
    return f"{prompt} Rendering and shading: {snap['text']}" if snap and snap.get("text") else prompt


# ------------------------------------------------------------------ state

def _state(project: dict) -> dict:
    s = project.get("rendering")
    return s if isinstance(s, dict) else {}


def _history_path(d: str) -> str:
    return os.path.join(d, "rendering_history.json")


def _push(d: str, before) -> None:
    h = _read(_history_path(d), {"past": [], "future": []}) or {"past": [], "future": []}
    h["past"] = (h.get("past") or [])[-(MAX_HISTORY - 1):] + [before]
    h["future"] = []
    _write_json(_history_path(d), h)


def _commit(d: str, project: dict, new: dict | None) -> None:
    old = copy.deepcopy(project.get("rendering"))
    if new is None:
        project.pop("rendering", None)
    else:
        project["rendering"] = new
    p = os.path.join(d, "project.json")
    tmp = p + f".{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(project, f, indent=2, ensure_ascii=False)
    replace_keeping_damaged(tmp, p)
    _push(d, old)


def warnings(project: dict) -> list[str]:
    st, out = _state(project), []
    presets = all_presets(project)
    ids = [(st.get("preset"), "the project")] if st.get("mode") == "on" else []
    for key in ("scenes", "shots", "assets"):
        for k, lv in (st.get(key) or {}).items():
            if isinstance(lv, dict) and lv.get("mode") == "on":
                ids.append((lv.get("preset"), f"{key[:-1]} {k}"))
    for pid, where in ids:
        if pid and pid not in presets:
            out.append(f"The look \"{pid}\" used by {where} is not in this version. Its settings are kept; nothing else was substituted, and it is Off there until the look is available.")
    return out


def get(d: str) -> dict:
    project = _project(d)
    h = _read(_history_path(d), {"past": [], "future": []}) or {}
    st = _state(project)
    lock = st.get("lock") if isinstance(st.get("lock"), dict) else {}
    return {"state": st or {"schema": SCHEMA, "mode": "off"}, "resolved": resolve(project), "warnings": warnings(project), "locked": bool(lock.get("locked")), "custom": st.get("custom") or [],
            "can_undo": bool(h.get("past")), "can_redo": bool(h.get("future"))}


def registry(d: str | None = None) -> dict:
    spec = data()
    project = _project(d) if d else {}
    return {"schemaVersion": spec["schemaVersion"], "category": spec["category"], "note": spec["note"], "bands": spec["bands"], "controls": {k: {kk: vv for kk, vv in v.items() if kk in ("label", "plain", "phrase")} for k, v in spec["controls"].items()},
            "advanced": {k: {kk: vv for kk, vv in v.items() if kk in ("label", "plain", "phrase")} for k, v in spec["advanced"].items()},
            "presets": [{k: p[k] for k in ("id", "name", "inspiration", "description", "card", "basePrompt", "controls")} | {"custom": False, "drops_colour": bool(p.get("drops_colour"))} for p in spec["presets"]]
            + [{"id": c["id"], "name": c.get("name") or c["id"], "inspiration": "", "description": "Your saved treatment.", "card": None, "basePrompt": c.get("basePrompt") or "", "controls": c.get("controls") or {}, "custom": True, "drops_colour": False}
               for c in (_state(project).get("custom") or []) if isinstance(c, dict)]}


def _valid_preset(project: dict, pid) -> str:
    if not isinstance(pid, str) or pid not in all_presets(project):
        raise SystemExit("That look is not in the list. Nothing was changed.")
    return pid


@writes
def set_project(d: str, x: dict) -> dict:
    """Turn the project's treatment on or off, pick the preset, strength, overrides (a value of null clears one) and what to do about colours."""
    project = _project(d)
    st = copy.deepcopy(_state(project)) or {"schema": SCHEMA, "mode": "off"}
    st["schema"] = SCHEMA
    if "mode" in x:
        if x["mode"] not in ("off", "on"):
            raise SystemExit("Mode is on or off.")
        st["mode"] = x["mode"]
    if "preset" in x:
        st["preset"] = _valid_preset(project, x["preset"])
        if "mode" not in x:
            st["mode"] = "on"
        if x.get("reset", True) and "overrides" not in x:
            st.pop("overrides", None)                           # choosing a card means that card's own settings
    if "strength" in x:
        st["strength"] = _pct(x["strength"], 100)
    if "overrides" in x:
        cur = dict(st.get("overrides") or {})
        for k, v in (x["overrides"] or {}).items():
            if k not in CONTROLS and k not in ADVANCED:
                raise SystemExit("That control is not one of the Rendering & Shading controls.")
            if v is None:
                cur.pop(k, None)
            else:
                cur[k] = _pct(v, 0)
        st["overrides"] = cur
    if x.get("colour_policy") in ("keep", "drop"):
        st["colour_policy"] = x["colour_policy"]
    if x.get("reset_to_preset"):
        st.pop("overrides", None)
        st.pop("colour_policy", None)
    if st.get("mode") == "on" and not st.get("preset"):
        raise SystemExit("Choose a look first.")
    _commit(d, project, st)
    return get(d)


@writes
def set_level(d: str, scope: str, key: str, level: dict | None) -> dict:
    """A scene, shot or asset exception. level None removes it (back to inheriting)."""
    if scope not in SCOPES:
        raise SystemExit("Scope is scene, shot or asset.")
    project = _project(d)
    st = copy.deepcopy(_state(project)) or {"schema": SCHEMA, "mode": "off"}
    group = dict(st.get(SCOPES[scope]) or {})
    if level is None:
        group.pop(str(key), None)
    else:
        lv = _level(level)
        if lv["mode"] == "on":
            lv["preset"] = _valid_preset(project, lv.get("preset"))
        group[str(key)] = lv
    if group:
        st[SCOPES[scope]] = group
    else:
        st.pop(SCOPES[scope], None)
    st["schema"] = SCHEMA
    _commit(d, project, st)
    return get(d)


@writes
def lock(d: str, on: bool) -> dict:
    project = _project(d)
    st = copy.deepcopy(_state(project))
    if on:
        if st.get("mode") != "on":
            raise SystemExit("Turn a look on before locking it.")
        st["lock"] = {"locked": True, "at": int(time.time()), "frozen": {"mode": "on", "preset": st.get("preset"), "strength": st.get("strength", 100), "overrides": dict(st.get("overrides") or {}),
                                                                         "colour_policy": st.get("colour_policy")}}
    else:
        st.pop("lock", None)
    _commit(d, project, st)
    return get(d)


@writes
def _swap(d: str, direction: str) -> dict:
    h = _read(_history_path(d), {"past": [], "future": []}) or {"past": [], "future": []}
    src, dst = ("past", "future") if direction == "undo" else ("future", "past")
    if not h.get(src):
        raise SystemExit(f"Nothing to {direction}.")
    project = _project(d)
    target = h[src].pop()
    h[dst] = (h.get(dst) or []) + [copy.deepcopy(project.get("rendering"))]
    if target is None:
        project.pop("rendering", None)
    else:
        project["rendering"] = target
    p = os.path.join(d, "project.json")
    tmp = p + f".{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(project, f, indent=2, ensure_ascii=False)
    replace_keeping_damaged(tmp, p)
    _write_json(_history_path(d), h)
    return get(d)


def _slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:30] or "look"


def _clean_phrase(t) -> str:
    return " ".join(re.sub(r"[\x00-\x1f]", " ", str(t or "")).split())[:160]


@writes
def save_custom(d: str, name: str) -> dict:
    """Save the project's current treatment (preset, strength and overrides, as the numbers that apply) as a look of your own."""
    project = _project(d)
    res = resolve(project)
    if not res or not res.get("preset"):
        raise SystemExit("Turn a look on first, then save it.")
    st = copy.deepcopy(_state(project))
    custom = list(st.get("custom") or [])
    if len(custom) >= MAX_CUSTOM:
        raise SystemExit("That is as many saved looks as one project keeps. Delete one first.")
    name = _clean_phrase(name)[:60] or "My look"
    ids = {c.get("id") for c in custom}
    cid, n = "custom:" + _slug(name), 2
    while cid in ids:
        cid = f"custom:{_slug(name)}-{n}"; n += 1
    custom.append({"id": cid, "name": name, "basePrompt": res["basePrompt"], "controls": {k: v for k, v in res["controls"].items()}, "avoid": res["avoid"], "drops_colour": res["drops_colour"],
                   "based_on": res["preset"]})
    st["custom"] = custom
    st["schema"] = SCHEMA
    _commit(d, project, st)
    return get(d)


@writes
def delete_custom(d: str, cid: str) -> dict:
    project = _project(d)
    st = copy.deepcopy(_state(project))
    st["custom"] = [c for c in st.get("custom") or [] if c.get("id") != cid]
    _commit(d, project, st)
    return get(d)


def export_custom(d: str, cid: str) -> dict:
    c = next((c for c in _state(_project(d)).get("custom") or [] if c.get("id") == cid), None)
    if not c:
        raise SystemExit("That saved look is not in this project.")
    return {"pulseframe_rendering_preset": SCHEMA, "name": c.get("name"), "basePrompt": c.get("basePrompt"), "controls": c.get("controls"), "avoid": c.get("avoid"), "drops_colour": bool(c.get("drops_colour"))}


@writes
def import_custom(d: str, doc) -> dict:
    """A look from a file made by export_custom. Only the known fields are kept, numbers are clamped and text is cleaned; nothing in it is ever run."""
    if not isinstance(doc, dict) or doc.get("pulseframe_rendering_preset") != SCHEMA:
        raise SystemExit("That is not a Rendering & Shading look from this version.")
    controls = {k: _pct((doc.get("controls") or {}).get(k), 0) for k in CONTROLS + ADVANCED if isinstance((doc.get("controls") or {}), dict) and k in doc["controls"]}
    if not controls:
        raise SystemExit("That look has no settings.")
    project = _project(d)
    st = copy.deepcopy(_state(project))
    custom = list(st.get("custom") or [])
    if len(custom) >= MAX_CUSTOM:
        raise SystemExit("That is as many saved looks as one project keeps. Delete one first.")
    name = _clean_phrase(doc.get("name"))[:60] or "Imported look"
    ids, cid, n = {c.get("id") for c in custom}, "custom:" + _slug(name), 2
    while cid in ids:
        cid = f"custom:{_slug(name)}-{n}"; n += 1
    custom.append({"id": cid, "name": name, "basePrompt": _clean_phrase(doc.get("basePrompt")), "controls": {**{k: 0 for k in CONTROLS}, **controls}, "avoid": _clean_phrase(doc.get("avoid")),
                   "drops_colour": bool(doc.get("drops_colour")), "imported": True})
    st["custom"], st["schema"] = custom, SCHEMA
    _commit(d, project, st)
    return get(d)


def conflicts(d: str, protected: list[str] | None, scene=None, shot=None, asset=None) -> list[dict]:
    """A treatment that cannot keep what the person has locked (a monochrome clay look with garment colours kept). Offered as a choice before anything is generated."""
    res = resolve(_project(d), scene, shot, asset)
    if not res or not res.get("active") or not res.get("drops_colour") or res.get("colour_policy"):
        return []
    if not any(any(w in str(p).lower() for w in COLOUR_WORDS) for p in (protected or [])):
        return []
    return [{"preset": res["preset"], "name": res["name"], "why": f"{res['name']} draws everything in one colour, but you asked to keep colours.",
             "options": [{"id": "keep", "label": "Keep the colours and use the sculpted matte shading only"}, {"id": "drop", "label": f"Let the colours go for this {res['name']} look"}, {"id": "cancel", "label": "Do not generate"}]}]


def preview(d: str, x: dict) -> dict:
    """What the words would be for a subject, before and after. Free; nothing is sent."""
    project = _project(d)
    kind = str(x.get("kind") or "shot")
    text = " ".join(str(x.get("text") or "").split())[:2000]
    res = resolve(project, x.get("scene"), x.get("shot"), x.get("asset"))
    comp = compile_text(res, kind, text, bool(x.get("performers")), x.get("protected") if isinstance(x.get("protected"), list) else None)
    return {"active": bool(comp), "before": text, "after": add_to_prompt(text, {"text": comp["text"]} if comp else None), "added": comp["text"] if comp else "", "avoid": comp["avoid"] if comp else "",
            "skipped": comp["skipped"] if comp else [], "left_out": comp["left_out"] if comp else [], "preset": res.get("name") if res else None, "strength": res.get("strength") if res else None,
            "missing": (res or {}).get("missing")}


def run(d: str, action: str, x: dict) -> dict:
    if action == "registry":
        return registry(d)
    if action == "get":
        return get(d)
    if action == "set":
        return set_project(d, x)
    if action == "set_level":
        return set_level(d, str(x.get("scope")), str(x.get("key")), x.get("level"))
    if action == "lock":
        return lock(d, True)
    if action == "unlock":
        return lock(d, False)
    if action in ("undo", "redo"):
        return _swap(d, action)
    if action == "reset":
        return set_project(d, {"reset_to_preset": True})
    if action == "save_custom":
        return save_custom(d, str(x.get("name") or ""))
    if action == "delete_custom":
        return delete_custom(d, str(x.get("id") or ""))
    if action == "export_custom":
        return export_custom(d, str(x.get("id") or ""))
    if action == "import_custom":
        return import_custom(d, x.get("doc"))
    if action == "preview":
        return preview(d, x)
    if action == "export_file":
        return export_file(d, str(x.get("id") or ""), str(x.get("dest") or ""))
    if action == "import_file":
        return import_file(d, str(x.get("src") or ""))
    if action == "conflicts":
        return {"conflicts": conflicts(d, x.get("protected"), x.get("scene"), x.get("shot"), x.get("asset"))}
    raise SystemExit("Unknown action.")




# ------------------------------------------------------------------ FilmCrafter: a saved look to and from a file (PulseFrame copies it through the clipboard; the file is the same document)

def export_file(d: str, cid: str, dest: str) -> dict:
    doc = export_custom(d, cid)
    if not dest:
        raise SystemExit("Choose where to save it.")
    if not dest.lower().endswith(".json"):
        dest += ".json"
    safeio.write_json(dest, doc, backup=False)
    return {"exported": dest}


def import_file(d: str, src: str) -> dict:
    try:
        with open(src, encoding="utf-8") as f:
            doc = json.load(f)
    except (OSError, ValueError):
        raise SystemExit("That file is not a Rendering & Shading look.")
    return import_custom(d, doc)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-rendering")
    ap.add_argument("action", choices=["registry", "get", "set", "set_level", "lock", "unlock", "undo", "redo", "reset", "save_custom", "delete_custom", "export_custom", "import_custom",
                                       "export_file", "import_file", "preview", "conflicts"])
    ap.add_argument("project")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data or "{}")
        print(json.dumps({"event": "result", "data": run(a.project, a.action, x if isinstance(x, dict) else {})}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
