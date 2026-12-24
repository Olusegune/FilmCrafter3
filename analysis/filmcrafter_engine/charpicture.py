"""Make pictures from Cast & World: a character (sheets, views, expressions, poses, outfits), a place (wide view, other angles, floor plan, other times or states) or a prop (views, turnaround,
detail, other states), from their words, the film's look and, for a character, their body and face shape, on any picture model.

Each is queued in the film's render folder like every other reference picture, so prices, the budget, the spend confirmation, the queue and crash recovery are the ones the rest of the
app uses. Nothing is sent without confirmed=True, and a finished picture changes nothing until the person chooses it. A chosen main view becomes the entry's master; the others are added
beside it, marked so shots are given the ones that fit (sheetmatch.py, make.py).

  python -m filmcrafter_engine.charpicture <estimate|queue|status|use|discard> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import json
import os
import sys

from . import bible as B
from . import refgen, safeio
from . import sheetmatch as SM
from .make import HEADING_NOT_A_TIME
from .safe import sha1
from .safe import file_name, file_part
from .textcase import titled


def _view(label, prompt, aspects, kind, what="", moment=False, board=False):
    """One kind of picture. `kind` is what it is saved as ("master" becomes the main picture). `what`: "" no words asked, "list" one picture for each thing named, "optional".
    `moment` pictures go only to the shots whose words fit; `board` pictures (several views in one image) are for people to look at and go to shots only when there is nothing else."""
    return {"label": label, "prompt": prompt, "aspects": aspects, "kind": kind, "what": what, "moment": moment, "board": board}


TALL, SQUARE, SHEET, WIDE = ("2:3", "3:4", "9:16", "4:5", "1:1"), ("1:1", "4:5", "3:4"), ("3:2", "4:3", "16:9", "1:1"), ("16:9", "3:2", "4:3")
EXPRESSIONS = "neutral, joyful, sad, angry, surprised and determined"
POSES = "standing at ease, walking, running, sitting, reaching out and looking up"

VIEWS = {
    "character": {
        "sheet": _view("Character sheet", "Character sheet of {who}: full body seen from the front, three-quarter, side and back, plus a close view of the face. The same person at the same scale in every view.", SHEET, "master"),
        "full": _view("Full body", "One full-body picture of {who}, head to feet inside the frame, standing relaxed, turned three-quarters to the camera.", TALL, "master"),
        "face": _view("Face close-up", "One close-up portrait of the face of {who}, head and shoulders, looking just past the camera, neutral expression.", SQUARE, "master"),
        "side": _view("Side view", "One full-body picture of {who} seen exactly from the side, in profile, head to feet inside the frame, standing relaxed.", TALL, "side"),
        "back": _view("Back view", "One full-body picture of {who} seen exactly from behind, head to feet inside the frame, standing relaxed.", TALL, "back"),
        "expression": _view("Expression", "One close-up portrait of {who}, head and shoulders, with a clear and readable expression: {what}.", SQUARE, "expression", what="list"),
        "expressions": _view("Expression sheet", "Expression sheet of {who}: close-up portraits of the same face in a clean even grid, one for each of these expressions: {what}. The same person in every portrait.", SHEET, "expression", what="optional"),
        "pose": _view("Pose", "One full-body picture of {who} in this pose, head to feet inside the frame, the action clear in the silhouette: {what}.", TALL, "pose", what="list"),
        "poses": _view("Pose sheet", "Pose sheet of {who}: full-body figures of the same person in a clean even row or grid, one for each of these poses: {what}. The same person at the same scale in every pose.", SHEET, "pose", what="optional"),
        "outfit": _view("Outfit", "One full-body picture of {who}, head to feet inside the frame, standing relaxed, turned three-quarters to the camera, wearing this outfit: {what}.", TALL, "wardrobe", what="list"),
    },
    "environment": {
        "wide": _view("Wide view", "A wide establishing view of the place called {who}, showing the whole space and how it is laid out, at eye level.", WIDE, "master"),
        "reverse": _view("Reverse angle", "The place called {who} seen from the opposite side, a clearly different camera position: the camera stands where the far wall or main feature is and looks back the other way. What was in the foreground is now far away, and the main feature of the wide view is behind the camera or seen from its back.", WIDE, "reference"),
        "left": _view("From the left", "The place called {who} seen from its left side, a clearly different camera position: the camera has walked a quarter turn round to the left and looks across the space, so the main feature of the wide view is now seen side-on.", WIDE, "side"),
        "right": _view("From the right", "The place called {who} seen from its right side, a clearly different camera position: the camera has walked a quarter turn round to the right and looks across the space, so the main feature of the wide view is now seen side-on.", WIDE, "side"),
        "high": _view("High angle", "The place called {who} seen from high above, a clearly different camera position: the camera hangs near the ceiling or sky and looks steeply down, so the floor fills most of the picture and where things stand is clear.", WIDE, "reference"),
        "detail": _view("Close detail", "A closer view of part of the place called {who}: {what}.", WIDE, "reference", what="list", moment=True),
        "plan": _view("Floor plan", "A simple top-down floor plan illustration of the place called {who}: walls, openings, furniture and landmarks seen straight from above.", SQUARE, "other", board=True),
        "angles": _view("Angle sheet", "A sheet of four views of the one place called {who} in an even two by two grid: the wide view, the reverse angle, a side angle and a high angle. The same architecture, materials and colours in all four.", WIDE, "other", board=True),
        "variant": _view("Another time or state", "A wide view of the place called {who}, as it is in this time or state: {what}. The same architecture and layout.", WIDE, "other", what="list", moment=True),
    },
    "prop": {
        "single": _view("Main view", "One clear picture of the object called {who}, the whole object inside the frame, three-quarter view.", SQUARE, "master"),
        "front": _view("Front view", "The object called {who} seen straight from the front, the whole object inside the frame.", SQUARE, "front"),
        "side": _view("Side view", "The object called {who} seen straight from the side, the whole object inside the frame.", SQUARE, "side"),
        "back": _view("Back view", "The object called {who} seen straight from behind, the whole object inside the frame.", SQUARE, "back"),
        "turnaround": _view("Turnaround sheet", "Turnaround sheet of the one object called {who}: front, side, back and three-quarter views in a clean even row at the same scale.", SHEET, "other", board=True),
        "detail": _view("Close detail", "A close-up of part of the object called {who}: {what}.", SQUARE, "reference", what="list", moment=True),
        "variant": _view("Another state", "The object called {who} in this state: {what}. The same object, the whole of it inside the frame.", SQUARE, "other", what="list", moment=True),
    },
}
FIRST_VIEW = {"character": "sheet", "environment": "wide", "prop": "single"}
NOUN = {"character": "person", "environment": "place", "prop": "object"}
CAND_KIND = {"character": "character", "environment": "set", "prop": "prop"}
MAX_PICTURES = 8                     # in one request, under one price
MAX_WHAT = 160
MAX_PROMPT = 3800
MAX_FACE_REFS = 2


def shape_mark(words: str) -> str:
    """A short mark of a shape's words ('' for a natural shape)."""
    words = " ".join(str(words or "").split())
    return sha1(words.encode("utf-8")).hexdigest()[:12] if words else ""


def _words(ch: dict) -> str:
    return str((ch.get("shape") or {}).get("words") or "")


def _kind(data: dict) -> str:
    kind = str(data.get("kind") or "character")
    if kind not in VIEWS:
        raise SystemExit("Choose a character, a place or a prop.")
    return kind


def _entry(b: dict, kind: str, id_: str) -> dict:
    it = next((x for x in b[B.LISTKEY[kind]] if x["id"] == id_), None)
    if not it:
        raise SystemExit({"character": "That character isn't in the Bible any more.", "environment": "That place isn't in the Bible any more.",
                          "prop": "That prop isn't in the Bible any more."}[kind])
    return it


def _name(it: dict) -> str:
    return titled(it["name"]) if it["name"].isupper() else it["name"]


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


def _clean(text, limit: int) -> str:
    return " ".join(str(text or "").split())[:limit].rstrip(" .,;")


def asked(kind: str, data: dict) -> list[tuple[str, str]]:
    """The pictures a request is for, as (view, what): one for each view, and one for each thing named where a view makes one picture per thing."""
    views = data.get("views")
    if views is None:
        views = [data.get("view") or FIRST_VIEW[kind]]
    if not isinstance(views, list) or not views or not all(isinstance(v, str) for v in views):
        raise SystemExit("Choose the kind of picture.")
    out = []
    for view in dict.fromkeys(views):
        spec = VIEWS[kind].get(view)
        if not spec:
            raise SystemExit("Choose one of the listed kinds of picture.")
        said = data.get("what")
        said = said.get(view) if isinstance(said, dict) else said
        if spec["what"] == "list":
            things = list(dict.fromkeys(t for t in (_clean(x, MAX_WHAT) for x in str(said or "").split(",")) if t))
            if not things:
                raise SystemExit(f"{spec['label']}: say what it should show.")
            out += [(view, t) for t in things]
        else:
            out.append((view, _clean(said, MAX_WHAT * 2) if spec["what"] else ""))
    if len(out) > MAX_PICTURES:
        raise SystemExit(f"That is {len(out)} pictures. Ask for {MAX_PICTURES} or fewer at a time.")
    return out


def _reference_pictures(d: str, kind: str, it: dict, view: str) -> tuple[list[dict], bool]:
    """(the pictures that show what the entry looks like now, whether they were made for the shape that is on). For a character: natural ones before ones made for a shape, except
    for the extra views of a shaped character, which follow the picture made for that shape."""
    own = [m for m in it["media"] if os.path.isfile(os.path.join(d, m["path"]))]
    if kind != "character":
        plain = [m for m in own if not (m.get("moment") or m.get("board"))] or [m for m in own if not m.get("moment")]
        return sorted(plain, key=lambda m: m.get("kind") != "master")[:MAX_FACE_REFS], False
    now = shape_mark(_words(it))
    if now and VIEWS[kind][view]["kind"] != "master":
        fit = SM.identity([m for m in own if m.get("made_shape") == now], MAX_FACE_REFS)
        if fit:
            return fit, True
    natural = [m for m in own if not m.get("made_shape")]
    return SM.identity(natural or own, MAX_FACE_REFS), False


def _style_words(d: str, b: dict, kind: str, with_ref: bool) -> tuple[str, dict, dict]:
    from . import render as R
    project = _project(d, b)
    look = R.resolve_look(project)
    entry = R.styles().get(look["id"], {})
    if look["id"] == "auto":
        return ("Keep the art style of the reference picture." if with_ref else ""), project, look
    style = entry.get("figures") if entry.get("mixed") and kind == "character" else look["prompt"]       # drawn people in a photographed place: only the figure is drawn here
    style = " ".join(str(style or look["prompt"]).split()).rstrip(".")
    return f"Style: {style}.", project, look


def rendering_for(project: dict, cand_id: str, kind: str, it: dict) -> dict | None:
    """Rendering & Shading for this cast, place or prop picture (rendering.for_asset), judged from the subject's own description, never from the request's fixed wording
    (which mentions windows, a background and so on). None when Off: the request is exactly what it was."""
    if not isinstance(project.get("rendering"), dict):
        return None
    from . import rendering
    own = " ".join(str(x) for x in (it.get("name"), it.get("physical"), it.get("description"), *((it.get("spatial") or {}).values()),
                                    *(f"{w.get('name', '')} {w.get('notes', '')}" for w in (it.get("wardrobe") or []) if isinstance(w, dict))) if x)
    return rendering.for_asset(project, cand_id, CAND_KIND.get(kind, kind), own)


def prompt_for(d: str, b: dict, it: dict, view: str, note: str, with_ref: bool, kind: str = "character", what: str = "") -> str:
    from . import styleguard as SG
    spec = VIEWS[kind][view]
    who = _name(it)
    if view == "expressions":
        what = what or EXPRESSIONS
    elif view == "poses":
        what = what or POSES
    shape = SG.shape_words(_words(it)).rstrip(".") if kind == "character" else ""
    if kind == "character":
        age = _clean(it.get("age"), 80)
        parts = [spec["prompt"].format(who=who + (f", age {age}" if age else ""), what=what) + " Only this one character."]
    else:
        parts = [spec["prompt"].format(who=who, what=what)]
    if shape:      # said early and plainly: it is what the person asked to see
        parts.append(f"Body and face shape, deliberate stylisation and the most important thing to get right: {shape}.")
    for key in ("physical",) if kind == "character" else ("description",):
        text = _clean(it.get(key), 900)
        if text:
            parts.append(f"{text}.")
    if kind == "environment":
        layout = "; ".join(f"{k.replace('_', ' ')}: {v}" for k, v in ((k, _clean((it.get('spatial') or {}).get(k), 160)) for k in B.SPATIAL_FIELDS) if v)
        if layout:
            parts.append(f"Layout: {layout}.")
        when = _clean((it.get("states") or [{}])[0].get("label"), 60)
        if view != "variant" and when and when.lower() not in ("default", *HEADING_NOT_A_TIME):      # what the story's scene heading says of it (night, orbit)
            parts.append(f"The story sets it here: {when.lower()}. The light and anything seen through windows or openings fit that.")
    if kind == "character" and view == "outfit":
        worn = next((w for w in it["wardrobe"] if w["name"].lower() == what.lower()), None)
        if worn and _clean(worn.get("notes"), 300):
            parts.append(f"The outfit: {_clean(worn.get('notes'), 300)}.")
    elif kind == "character" and it["wardrobe"] and view not in ("face", "expression", "expressions"):
        worn = it["wardrobe"][0]
        parts.append(f"Wearing: {_clean(worn['name'] + ' ' + worn.get('notes', ''), 400)}.")
    style, project, look = _style_words(d, b, kind, with_ref)
    if style:
        parts.append(style)
    extra = _clean(note, refgen.MAX_NOTE)
    if extra:
        parts.append(f"Also: {extra}.")
    if kind == "environment":
        tail = "No people."
    else:
        tail = "Plain light neutral background."
    if shape or view in ("sheet", "expressions", "poses", "turnaround", "angles"):
        tail += " No measurement lines, rulers, numbers or annotations."
    parts.append(tail + refgen.NO_TEXT)
    return SG.sanitize(" ".join(parts), project, look["id"], story=True) if kind != "character" else SG.sanitize(" ".join(parts), project, look["id"])


def _candidate(d: str, rd: str, data: dict, copy: bool, view: str, what: str) -> tuple[dict, dict]:
    """(the picture to make, the entry). With `copy`, the pictures it is made from are copied into the render folder, which is all the runner may read."""
    kind = _kind(data)
    b = B.load(d)
    it = _entry(b, kind, str(data.get("id") or ""))
    own, fitted = _reference_pictures(d, kind, it, view) if data.get("keep_face", True) else ([], False)
    shaped = kind == "character" and bool(_words(it).strip())
    refs = []
    for m in own:
        src = os.path.join(d, m["path"])
        rel = f"assets/portrait_refs/{file_part(it['id'], 40)}-{file_name(os.path.basename(m['path']), 48)}"
        if copy:
            dst = os.path.join(rd, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            safeio.copy_whole(src, dst)
        if kind == "character":
            label = f"{it['name']} as they look now: take who they are (face, hair, colours{'' if view == 'outfit' else ', outfit'}) from it"
            if shaped and not fitted:
                label += ", but take the proportions from the text, not from this picture"
        else:
            label = f"{it['name']} as it looks now: it is the same {NOUN[kind]}, with the same design, materials and colours; take the camera position and framing from the text, not from this picture"
        refs.append({"path": rel, "label": label})
    text = prompt_for(d, b, it, view, data.get("note", ""), bool(refs), kind, what)
    if refs:
        text = f"{text} Reference picture: {refs[0]['label']}."
    cand = {"id": "bible_" + it["id"], "name": it["name"], "kind": CAND_KIND[kind], "entry": kind, "prompt": " ".join(text.split())[:MAX_PROMPT], "refs": refs, "view": view, "what": what,
            "shape": shape_mark(_words(it)) if kind == "character" else ""}
    snap = rendering_for(_project(d, b), cand["id"], kind, it)
    if snap:
        cand["rendering"] = snap
    return cand, it


def _waiting(rd: str, it: dict) -> bool:
    """Is there nothing to make for this entry: it has a picture, or one is being made or waiting to be chosen?"""
    from . import render as R
    if it["media"]:
        return True
    if not os.path.isfile(os.path.join(rd, "project.json")):
        return False
    _store, jobs = _jobs(rd, it["id"])
    return any(j["state"] in R.ACTIVE or (j["state"] == "ready" and not j.get("used")) for j in jobs)


def _wanted(d: str, rd: str, data: dict, copy: bool) -> list[tuple[dict, dict]]:
    """Every picture a request is for, as (the picture, the entry). With "ids": one for each of those entries that still has none."""
    kind = _kind(data)
    if "ids" not in data:
        return [_candidate(d, rd, data, copy, view, what) for view, what in asked(kind, data)]
    ids = data.get("ids")
    if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids):
        raise SystemExit("Say which people, places or props to make pictures for.")
    b = B.load(d)
    need = [i for i in dict.fromkeys(ids) if not _waiting(rd, _entry(b, kind, i))]
    first = asked(kind, data)
    if len(first) != 1:
        raise SystemExit("For several entries at once, choose one kind of picture.")
    return [_candidate(d, rd, {**data, "id": i}, copy, *first[0]) for i in need]


def estimate(d: str, data: dict) -> dict:
    from .make import render_dir
    made = _wanted(d, render_dir(d), data, False)
    out = refgen.price(render_dir(d), [c for c, _ in made], str(data.get("provider") or ""), str(data.get("model") or ""))
    out["count"] = len(made)
    if "ids" in data:                                   # several entries at once, under one price
        return {**out, "people": [{"id": it["id"], "name": it["name"]} for _, it in made]}
    cand = made[0][0]
    return {**out, "prompt": cand["prompt"], "face_pictures": len(cand["refs"]), "shaped": bool(cand["shape"]), "pictures": [_label(c["entry"], c["view"], c["what"]) for c, _ in made]}


def _label(kind: str, view: str, what: str) -> str:
    spec = VIEWS.get(kind, {}).get(view)
    if not spec:
        return "Picture"
    return f"{spec['label']}: {what}" if spec["what"] == "list" and what else spec["label"]


def queue(d: str, data: dict) -> dict:
    from . import render as R
    if not data.get("confirmed"):
        raise SystemExit("Confirm the price first: nothing was sent.")
    provider, model = str(data.get("provider") or ""), str(data.get("model") or "")
    kind = _kind(data)
    rd = _render_project(d, B.load(d))
    many = "ids" in data
    with safeio.locked(os.path.join(rd, "portraits")):       # two clicks must not become two charges
        made = _wanted(d, rd, data, True)
        if not made:
            raise SystemExit("Everything chosen already has a picture, or one being made or waiting to be chosen. Nothing was sent.")
        est = refgen.price(rd, [c for c, _ in made], provider, model)
        refgen._guard(rd, provider, est.get("usd"))           # the budget is checked against all of them together
        store = R.Store(rd)
        for cand, it in made:
            if any(j.get("kind") == "asset" and j.get("asset_id") == cand["id"] and j["state"] in R.ACTIVE
                   and j.get("portrait_view") == cand["view"] and j.get("portrait_what", "") == cand["what"] for j in store.jobs):
                raise SystemExit(f"That picture of {it['name']} is already being made.")
        jobs = [_job(provider, est["model"], cand, _film_aspect(rd)) for cand, _ in made]
        store.jobs.extend(jobs)
        store.save()
    if many:
        return {**status(d, {"kind": kind, "ids": data["ids"]}), "queued": [j["id"] for j in jobs]}
    return {**status(d, {"kind": kind, "id": made[0][1]["id"]}), "queued": jobs[0]["id"]}


def _film_aspect(rd: str) -> str:
    return str((safeio.read_json(os.path.join(rd, "project.json"), {}) or {}).get("aspect_ratio") or "16:9")


def _job(provider: str, model: str, cand: dict, film_aspect: str = "16:9") -> dict:
    from . import render as R
    job_model = refgen.effective_model(provider, model, bool(cand["refs"]))
    man = R.manifest(provider, job_model)
    shapes = (man.get("caps") or {}).get("aspect_ratios") or []
    wanted = VIEWS[cand["entry"]][cand["view"]]["aspects"]
    if wanted == WIDE:                                   # a view of a place is framed like the film
        wanted = (film_aspect, *wanted)
    aspect = next((a for a in wanted if a in shapes), None)
    field = next((f for f in man["inputs"] if f["name"] == man["roles"].get("prompt", "prompt")), None)
    if field and field.get("max_length"):
        cand["prompt"] = cand["prompt"][: int(field["max_length"])]
    job = refgen.new_job(cand, provider, job_model, aspect)
    job.update(portrait_view=cand["view"], portrait_what=cand["what"], portrait_shape=cand["shape"])
    return job


def _jobs(rd: str, cid: str):
    from . import render as R
    store = R.Store(rd)
    return store, [j for j in store.jobs if j.get("kind") == "asset" and j.get("asset_id") == "bible_" + cid and j["state"] != "dismissed"]


def status(d: str, data: dict) -> dict:
    """The pictures made for one entry, newest first. Paths are inside the film folder."""
    from . import render as R
    from .make import render_dir
    kind = _kind(data)
    if "ids" in data:
        b = B.load(d)
        have = {x["id"]: x["name"] for x in b[B.LISTKEY[kind]]}
        people = [{"id": i, "name": have[i], **status(d, {"kind": kind, "id": i})} for i in data["ids"] if i in have]
        return {"people": people, "working": any(p["working"] for p in people)}
    it = _entry(B.load(d), kind, str(data.get("id") or ""))
    rd = render_dir(d)
    if not os.path.isfile(os.path.join(rd, "project.json")):
        return {"pictures": [], "working": False}
    _store, jobs = _jobs(rd, it["id"])
    now = shape_mark(_words(it)) if kind == "character" else ""
    out = []
    for j in sorted(jobs, key=lambda x: x["created"], reverse=True):
        path = f"render/{j['output']}" if j.get("output") and os.path.isfile(os.path.join(rd, j["output"])) else None
        view, what = j.get("portrait_view") or FIRST_VIEW[kind], j.get("portrait_what", "")
        out.append({"job": j["id"], "state": j["state"], "output": path, "error": j.get("error"), "model": j["model"], "provider": j["provider"], "cost": j.get("cost"),
                    "cost_unit": j.get("cost_unit"), "view": view, "what": what, "label": _label(kind, view, what), "used": bool(j.get("used")), "old_shape": j.get("portrait_shape", "") != now})
    return {"pictures": out, "working": any(j["state"] in R.ACTIVE for j in jobs)}


def use(d: str, data: dict) -> dict:
    """Add a finished picture to the entry: a main view becomes its master, the others are added beside it. Their other pictures stay."""
    from .make import render_dir
    kind = _kind(data)
    cid = str(data.get("id") or "")
    _entry(B.load(d), kind, cid)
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
    view = j.get("portrait_view") if j.get("portrait_view") in VIEWS[kind] else FIRST_VIEW[kind]
    spec, what = VIEWS[kind][view], j.get("portrait_what", "")
    named = bool(what) and spec["what"] == "list"
    if named:                                            # the words asked for are the picture's name: they are what a shot is matched against
        label = what[:1].upper() + what[1:]
    else:
        label = f"{spec['label']}, made here" if spec["kind"] == "master" else spec["label"]
    B.add_made(d, kind, cid, path, label, spec["kind"], made_shape=j.get("portrait_shape", ""), named=named, moment=named and spec["moment"], board=spec["board"])
    store.update(j, used=True)
    return status(d, {"kind": kind, "id": cid})


def discard(d: str, data: dict) -> dict:
    from . import render as R
    from .make import render_dir
    kind = _kind(data)
    cid = str(data.get("id") or "")
    store, jobs = _jobs(render_dir(d), cid)
    j = next((x for x in jobs if x["id"] == data.get("job")), None)
    if not j or j["state"] in R.ACTIVE:
        raise SystemExit("That picture can't be discarded right now.")
    store.update(j, state="dismissed")
    return status(d, {"kind": kind, "id": cid})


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
