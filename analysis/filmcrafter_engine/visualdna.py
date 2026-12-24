"""Visual DNA: what makes this film look like itself, in one place, and where a shot has wandered from it.

Nothing new is stored and no second consistency system is built. The profile is read from what the film already holds: the look and the film's kind (Anime, 2D Cartoon or ordinary), the Style
Bible and the people in it (bible.py), the picture-model lock (modellock.py), and the keyframes that were chosen for each shot.

`findings` are free, local drift checks. They only flag. They never replace a picture, switch a model or send anything. A fix is only ever a request that goes through the normal queue, where the
price is shown and the picture-model lock applies. FilmCrafter has no picture-scoring subsystem, so unlike a scored comparison this checks what is known for certain: which model drew a
keyframe, and whether a person who appears in a shot has a reference picture at all.

  python -m filmcrafter_engine.visualdna <profile|findings> <film_or_render_dir>
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from .textcase import titled

DRIFT_SHOW = 12


def _read(path: str, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _dirs(d: str) -> tuple[str, str]:
    """(film folder, render project folder) for either one."""
    d = os.path.abspath(d)
    if os.path.basename(d) == "render" and os.path.isfile(os.path.join(os.path.dirname(d), "film.json")):
        return os.path.dirname(d), d
    r = os.path.join(d, "render")
    return d, (r if os.path.isfile(os.path.join(d, "film.json")) and os.path.isdir(r) else d)


def _plan(rd: str) -> tuple[str, dict]:
    name = "directed" if os.path.exists(os.path.join(rd, "directed.json")) else "production"
    return name, _read(os.path.join(rd, f"{name}.json"), {"scenes": []}) or {"scenes": []}


def _people_in_shots(plan: dict) -> dict:
    """{lowercase name: first shot id} for everyone the plan puts in a shot."""
    seen: dict[str, str] = {}
    for sc in plan.get("scenes", []):
        for sh in sorted(sc.get("shots", []), key=lambda x: x.get("start", 0)):
            for n in sh.get("performers") or []:
                seen.setdefault(str(n).strip().lower(), sh["id"])
    return seen


def _pictures(c: dict) -> int:
    return sum(1 for m in c.get("media") or [] if isinstance(m, dict) and str(m.get("file") or m.get("path") or "").lower().endswith((".png", ".jpg", ".jpeg", ".webp")))


def profile(d: str) -> dict:
    from . import animation_studio, bible, modellock, render
    fd, rd = _dirs(d)
    project = _read(os.path.join(rd, "project.json"), {}) or {}
    look = render.resolve_look(project)
    b = bible.load(fd) if os.path.isfile(os.path.join(fd, "film.json")) else {"characters": [], "style": {}}
    _, plan = _plan(rd)
    in_shots = _people_in_shots(plan)
    people = [{"id": c["id"], "name": c["name"], "pictures": _pictures(c), "in_shots": c["name"].lower() in in_shots} for c in b.get("characters", [])]
    names = {p["name"].lower() for p in people}
    fl = animation_studio.film_look(fd) if os.path.isfile(os.path.join(fd, "film.json")) else {"mode": "live"}
    style = b.get("style") or {}
    out = {
        "film_kind": {"mode": fl.get("mode"), "look": fl.get("look")},
        "look": {"id": look["id"], "words": str(look.get("prompt") or "")[:300]},
        "style": {"lane": bool(str(style.get("lane") or "").strip()), "notes": bool(str(style.get("notes") or "").strip())},
        "model": {"policy": modellock.policy(project), "baseline": modellock.status(rd, project)["baseline_label"]},
        "people": people,
        "unnamed_people": sorted(n for n in in_shots if n not in names),
    }
    out["checklist"] = checklist(out)
    return out


def checklist(p: dict) -> list[dict]:
    """What is set and what is missing, each with the plain next step. Pure: takes the profile."""
    steps = []

    def add(id_, label, state, hint=""):
        steps.append({"id": id_, "label": label, "state": state, "hint": hint})
    kind = p["film_kind"]["mode"]
    add("look", "Look" + (f": {p['film_kind']['look']}" if kind in ("anime", "cartoon") else ""), "set" if p["look"]["id"] not in ("auto", "") else "missing",
        "" if p["look"]["id"] not in ("auto", "") else "Choose a look in Rules & style so every picture is made the same way.")
    add("style", "Style rules (palette, lighting, materials)", "set" if p["style"]["lane"] and p["style"]["notes"] else "partial" if p["style"]["lane"] or p["style"]["notes"] else "missing",
        "" if p["style"]["lane"] and p["style"]["notes"] else "Fill in Rules & style: the palette and the lighting matter most.")
    lead = [x for x in p["people"] if x["in_shots"]]
    nopic = [x["name"] for x in lead if not x["pictures"]]
    add("identity", "A reference picture for every person who is in a shot", "set" if lead and not nopic and not p["unnamed_people"] else "missing" if (nopic or p["unnamed_people"]) else "partial",
        ("No reference picture yet for " + ", ".join(nopic + p["unnamed_people"])[:200] + ".") if (nopic or p["unnamed_people"]) else ("" if lead else "Add the people of the film in Cast & World."))
    pol, base = p["model"]["policy"], p["model"]["baseline"]
    add("model", "One picture model", "set" if pol != "adaptive" and base else "partial",
        "" if pol != "adaptive" and base else "The lock is off, so any model may draw a picture. Turn it on in AI and advice." if pol == "adaptive" else "The first picture will set the model.")
    return steps


def findings(d: str) -> list[dict]:
    """Free drift findings: [{shot, severity, title, detail, kind, basis}]. Each is something already on disk; nothing is generated or changed."""
    from . import bible, modellock
    fd, rd = _dirs(d)
    project = _read(os.path.join(rd, "project.json"), {}) or {}
    plan_name, plan = _plan(rd)
    out: list[dict] = []
    kfs = (_read(os.path.join(rd, "keyframes.json"), {}) or {}).get(plan_name, {}) or {}
    jobs = [j for j in (_read(os.path.join(rd, "jobs.json"), {"jobs": []}) or {}).get("jobs", []) if isinstance(j, dict)]
    pol, base = modellock.policy(project), modellock.baseline(rd, project)
    if base:
        for sid, ref in kfs.items():
            rel = str(ref or "").removeprefix("project:")
            kj = next((j for j in jobs if j.get("shot_id") == sid and j.get("kind") == "image" and j.get("output") == rel), None)
            if kj and kj.get("provider") and not modellock._same(base, kj["provider"], kj.get("model", "")):          # noqa: SLF001
                ov = modellock.decide(rd, project, kj["provider"], kj["model"], shot=sid)["why"].startswith("override")
                out.append({"shot": sid, "severity": "info" if ov or pol == "adaptive" else "minor", "title": "Keyframe made with another picture model", "kind": "image", "basis": f"model|{kj['id']}",
                            "detail": f"This keyframe was made with {modellock._label(kj['provider'], kj['model'])}, and the film's pictures are made with {modellock._label(base['provider'], base['model'])}. "      # noqa: SLF001
                                      "Two models draw the same person differently."})
    people = {c["name"].lower(): _pictures(c) for c in (bible.load(fd).get("characters", []) if os.path.isfile(os.path.join(fd, "film.json")) else [])}
    for name, first in sorted(_people_in_shots(plan).items(), key=lambda kv: kv[1]):
        if not people.get(name):
            out.append({"shot": first, "severity": "minor", "title": f"No reference picture for {titled(name)}", "kind": "image", "basis": f"identity|{name}",
                        "detail": f"{titled(name)} is in {first} (and maybe more shots) but has no reference picture, so each shot may draw a different face."})
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-visualdna")
    ap.add_argument("action", choices=["profile", "findings"])
    ap.add_argument("project")
    a = ap.parse_args(argv)
    try:
        data = profile(a.project) if a.action == "profile" else {"findings": findings(a.project)}
        print(json.dumps({"event": "result", "data": data}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
