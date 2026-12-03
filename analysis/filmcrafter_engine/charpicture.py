"""Make a picture of a character from Cast & World: their words, their outfit, the film's look and their body and face shape, on any picture model.

It is queued in the film's render folder like every other reference picture, so prices, the budget, the spend confirmation, the queue and crash recovery are the ones the rest of the
app uses. Nothing is sent without confirmed=True, and a finished picture changes nothing until the person chooses it. A chosen picture becomes the character's master, and carries a
mark of the shape it was made with, so shots are given pictures that match the shape that is on (make.py).

  python -m filmcrafter_engine.charpicture <estimate|queue|status|use|discard> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys

from . import bible as B
from . import refgen, safeio
from . import sheetmatch as SM
from .safe import file_name, file_part

VIEWS = {
    "sheet": ("Character sheet", "Character sheet of {who}: full body seen from the front, three-quarter, side and back, plus a close view of the face. The same person at the same scale in every view.",
              ("3:2", "4:3", "16:9", "1:1")),
    "full": ("Full body", "One full-body picture of {who}, head to feet inside the frame, standing relaxed, turned three-quarters to the camera.", ("2:3", "3:4", "9:16", "4:5", "1:1")),
    "face": ("Face close-up", "One close-up portrait of the face of {who}, head and shoulders, looking just past the camera, neutral expression.", ("1:1", "4:5", "3:4")),
}
MAX_PROMPT = 3800
MAX_FACE_REFS = 2


def shape_mark(words: str) -> str:
    """A short mark of a shape's words ('' for a natural shape)."""
    words = " ".join(str(words or "").split())
    return hashlib.sha1(words.encode("utf-8")).hexdigest()[:12] if words else ""


def _words(ch: dict) -> str:
    return str((ch.get("shape") or {}).get("words") or "")


def _character(b: dict, cid: str) -> dict:
    ch = next((c for c in b["characters"] if c["id"] == cid), None)
    if not ch:
        raise SystemExit("That character isn't in the Bible any more.")
    return ch


def _project(d: str, b: dict) -> dict:
    """The look settings a picture is made in: the Bible's as it is now."""
    from .make import render_dir
    style = b["style"]
    old = safeio.read_json(os.path.join(render_dir(d), "project.json"), {}) or {}
    return {**old, "look": {"style": B.effective_look(b), **({"genre": style["genre"]} if style.get("genre") else {}), **({"notes": style["notes"]} if style.get("notes") else {})}}


def _render_project(d: str, b: dict) -> str:
    """The film's render folder, made if there is none yet (a character can be drawn before there are any shots). One that exists is left as it is."""
    from .make import _film, render_dir
    rd = render_dir(d)
    path = os.path.join(rd, "project.json")
    if not os.path.isfile(path):
        m = _film(d)
        os.makedirs(rd, exist_ok=True)
        safeio.write_json(path, {**_project(d, b), "schema_version": 2, "title": m["title"], "song": "", "state": "directed", "aspect_ratio": m.get("aspect_ratio", "16:9")})
    return rd


def _face_pictures(d: str, ch: dict) -> list[dict]:
    """The pictures that say who the person is: natural ones before ones made for a shape."""
    own = [m for m in ch["media"] if os.path.isfile(os.path.join(d, m["path"]))]
    natural = [m for m in own if not m.get("made_shape")]
    return SM.identity(natural or own, MAX_FACE_REFS)


def prompt_for(d: str, b: dict, ch: dict, view: str, note: str, with_face: bool) -> str:
    from . import render as R
    from . import styleguard as SG
    if view not in VIEWS:
        raise SystemExit("Choose a character sheet, a full body or a face.")
    project = _project(d, b)
    look = R.resolve_look(project)
    entry = R.styles().get(look["id"], {})
    shape = SG.shape_words(_words(ch)).rstrip(".")
    who = ch["name"].title() if ch["name"].isupper() else ch["name"]
    age = " ".join(str(ch.get("age") or "").split())
    parts = [VIEWS[view][1].format(who=who + (f", age {age}" if age else "")) + " Only this one character."]
    if shape:      # said early and plainly: it is what the person asked to see
        parts.append(f"Body and face shape, deliberate stylisation and the most important thing to get right: {shape}.")
    physical = " ".join(str(ch.get("physical") or "").split()).rstrip(".")
    if physical:
        parts.append(f"{physical}.")
    if ch["wardrobe"] and view != "face":
        worn = ch["wardrobe"][0]
        outfit = " ".join(f"{worn['name']} {worn.get('notes', '')}".split()).rstrip(".")
        parts.append(f"Wearing: {outfit}.")
    if look["id"] == "auto":
        if with_face:
            parts.append("Keep the art style of the reference picture.")
    else:
        style = entry.get("figures") if entry.get("mixed") else look["prompt"]       # drawn people in a photographed place: only the figure is drawn here
        style = " ".join(str(style or look["prompt"]).split()).rstrip(".")
        parts.append(f"Style: {style}.")
    extra = " ".join(str(note or "").split())[:refgen.MAX_NOTE].rstrip(".")
    if extra:
        parts.append(f"Also: {extra}.")
    parts.append("Plain light neutral background." + (" No measurement lines, rulers, numbers or annotations." if shape or view == "sheet" else "") + refgen.NO_TEXT)
    return SG.sanitize(" ".join(parts), project, look["id"])


def _candidate(d: str, rd: str, data: dict, copy: bool) -> tuple[dict, dict]:
    """(the picture to make, the character). With `copy`, the face pictures are copied into the render folder, which is all the runner may read."""
    b = B.load(d)
    ch = _character(b, str(data.get("id") or ""))
    view = str(data.get("view") or "sheet")
    faces = _face_pictures(d, ch) if data.get("keep_face", True) else []
    shaped = bool(_words(ch).strip())
    refs = []
    for m in faces:
        src = os.path.join(d, m["path"])
        rel = f"assets/portrait_refs/{file_part(ch['id'], 40)}-{file_name(os.path.basename(m['path']), 48)}"
        if copy:
            dst = os.path.join(rd, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            safeio.copy_whole(src, dst)
        label = f"{ch['name']} as they look now: take who they are (face, hair, colours, outfit) from it"
        if shaped:
            label += ", but take the proportions from the text, not from this picture"
        refs.append({"path": rel, "label": label})
    text = prompt_for(d, b, ch, view, data.get("note", ""), bool(refs))
    if refs:
        text = f"{text} Reference picture: {refs[0]['label']}."
    cand = {"id": "bible_" + ch["id"], "name": ch["name"], "kind": "character", "prompt": " ".join(text.split())[:MAX_PROMPT], "refs": refs, "view": view,
            "shape": shape_mark(_words(ch))}
    return cand, ch


def _waiting(rd: str, ch: dict) -> bool:
    """Is there nothing to make for this person: they have a picture, or one is being made or waiting to be chosen?"""
    from . import render as R
    if ch["media"]:
        return True
    if not os.path.isfile(os.path.join(rd, "project.json")):
        return False
    _store, jobs = _jobs(rd, ch["id"])
    return any(j["state"] in R.ACTIVE or (j["state"] == "ready" and not j.get("used")) for j in jobs)


def _missing(d: str, rd: str, data: dict, copy: bool) -> list[tuple[dict, dict]]:
    """Of the people asked for, those who still need a picture made: (the picture, the character)."""
    ids = data.get("ids")
    if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids):
        raise SystemExit("Say which people to make pictures for.")
    b = B.load(d)
    need = [i for i in dict.fromkeys(ids) if not _waiting(rd, _character(b, i))]
    return [_candidate(d, rd, {**data, "id": i}, copy) for i in need]


def estimate(d: str, data: dict) -> dict:
    from .make import render_dir
    if "ids" in data:                                   # several people at once, under one price
        made = _missing(d, render_dir(d), data, False)
        out = refgen.price(render_dir(d), [c for c, _ in made], str(data.get("provider") or ""), str(data.get("model") or ""))
        return {**out, "count": len(made), "people": [{"id": ch["id"], "name": ch["name"]} for _, ch in made]}
    cand, _ch = _candidate(d, render_dir(d), data, False)
    out = refgen.price(render_dir(d), [cand], str(data.get("provider") or ""), str(data.get("model") or ""))
    return {**out, "prompt": cand["prompt"], "face_pictures": len(cand["refs"]), "shaped": bool(cand["shape"])}


def queue(d: str, data: dict) -> dict:
    from . import render as R
    if not data.get("confirmed"):
        raise SystemExit("Confirm the price first: nothing was sent.")
    provider, model = str(data.get("provider") or ""), str(data.get("model") or "")
    rd = _render_project(d, B.load(d))
    many = "ids" in data
    with safeio.locked(os.path.join(rd, "portraits")):       # two clicks must not become two charges
        made = _missing(d, rd, data, True) if many else [_candidate(d, rd, data, True)]
        if not made:
            raise SystemExit("Everyone chosen already has a picture, or one being made or waiting to be chosen. Nothing was sent.")
        est = refgen.price(rd, [c for c, _ in made], provider, model)
        refgen._guard(rd, provider, est.get("usd"))           # the budget is checked against all of them together
        store = R.Store(rd)
        for cand, ch in made:
            if any(j.get("kind") == "asset" and j.get("asset_id") == cand["id"] and j["state"] in R.ACTIVE for j in store.jobs):
                raise SystemExit(f"A picture of {ch['name']} is already being made.")
        jobs = [_job(provider, est["model"], cand) for cand, _ in made]
        store.jobs.extend(jobs)
        store.save()
    if many:
        return {**status(d, {"ids": data["ids"]}), "queued": [j["id"] for j in jobs]}
    return {**status(d, {"id": made[0][1]["id"]}), "queued": jobs[0]["id"]}


def _job(provider: str, model: str, cand: dict) -> dict:
    from . import render as R
    job_model = refgen.effective_model(provider, model, bool(cand["refs"]))
    man = R.manifest(provider, job_model)
    shapes = (man.get("caps") or {}).get("aspect_ratios") or []
    aspect = next((a for a in VIEWS[cand["view"]][2] if a in shapes), None)
    field = next((f for f in man["inputs"] if f["name"] == man["roles"].get("prompt", "prompt")), None)
    if field and field.get("max_length"):
        cand["prompt"] = cand["prompt"][: int(field["max_length"])]
    job = refgen.new_job(cand, provider, job_model, aspect)
    job.update(portrait_view=cand["view"], portrait_shape=cand["shape"])
    return job


def _jobs(rd: str, cid: str):
    from . import render as R
    store = R.Store(rd)
    return store, [j for j in store.jobs if j.get("kind") == "asset" and j.get("asset_id") == "bible_" + cid and j["state"] != "dismissed"]


def status(d: str, data: dict) -> dict:
    """The pictures made for one character, newest first. Paths are inside the film folder."""
    from . import render as R
    from .make import render_dir
    if "ids" in data:
        b = B.load(d)
        people = [{"id": i, "name": _character(b, i)["name"], **status(d, {"id": i})} for i in data["ids"] if any(c["id"] == i for c in b["characters"])]
        return {"people": people, "working": any(p["working"] for p in people)}
    ch = _character(B.load(d), str(data.get("id") or ""))
    rd = render_dir(d)
    if not os.path.isfile(os.path.join(rd, "project.json")):
        return {"pictures": [], "working": False}
    _store, jobs = _jobs(rd, ch["id"])
    now = shape_mark(_words(ch))
    out = []
    for j in sorted(jobs, key=lambda x: x["created"], reverse=True):
        path = f"render/{j['output']}" if j.get("output") and os.path.isfile(os.path.join(rd, j["output"])) else None
        out.append({"job": j["id"], "state": j["state"], "output": path, "error": j.get("error"), "model": j["model"], "provider": j["provider"], "cost": j.get("cost"),
                    "cost_unit": j.get("cost_unit"), "view": j.get("portrait_view", "sheet"), "used": bool(j.get("used")), "old_shape": j.get("portrait_shape", "") != now})
    return {"pictures": out, "working": any(j["state"] in R.ACTIVE for j in jobs)}


def use(d: str, data: dict) -> dict:
    """Make a finished picture the character's master. Their other pictures stay."""
    from .make import render_dir
    cid = str(data.get("id") or "")
    _character(B.load(d), cid)
    rd = render_dir(d)
    store, jobs = _jobs(rd, cid)
    j = next((x for x in jobs if x["id"] == data.get("job")), None)
    if not j or j["state"] != "ready" or not j.get("output"):
        raise SystemExit("That picture isn't ready.")
    path = os.path.join(rd, j["output"])
    if not (os.path.isfile(path) and refgen._inside(os.path.join(rd, "generations"), path)):
        raise SystemExit("That picture's file is missing.")
    if j.get("used"):
        raise SystemExit("That picture has already been added.")
    view = VIEWS.get(j.get("portrait_view", "sheet"), VIEWS["sheet"])[0]
    B.add_portrait(d, cid, path, f"{view}, made here", j.get("portrait_shape", ""))
    store.update(j, used=True)
    return status(d, {"id": cid})


def discard(d: str, data: dict) -> dict:
    from . import render as R
    from .make import render_dir
    cid = str(data.get("id") or "")
    store, jobs = _jobs(render_dir(d), cid)
    j = next((x for x in jobs if x["id"] == data.get("job")), None)
    if not j or j["state"] in R.ACTIVE:
        raise SystemExit("That picture can't be discarded right now.")
    store.update(j, state="dismissed")
    return status(d, {"id": cid})


ACTIONS = {"estimate": estimate, "queue": queue, "status": status, "use": use, "discard": discard}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-charpicture")
    ap.add_argument("action", choices=["estimate", "queue", "status", "use", "discard"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        refgen.emit(event="result", data=ACTIONS[a.action](a.film, json.loads(a.data)))
        return 0
    except SystemExit as e:
        refgen.emit(event="error", message=str(e))
        return 1
    except Exception as e:
        refgen.emit(event="error", message=__import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e))
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
