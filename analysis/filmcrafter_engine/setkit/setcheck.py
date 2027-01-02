"""Compare a finished picture with the 3D set it was painted from: is everything there, is each person the right size and in the right place, is it the same camera?

The model that looks is asked one small question per thing and person; what counts as a failure is decided here. "Good overall" is not an answer it can give: asked that, it passed a man taller than the door
he stood beside and a table with its basket gone (paid tests, 2027-01-01). "Not sure" never fails a picture."""
from __future__ import annotations

import os

from . import common as C
from . import setview

ASK = """You also see the 3D set this picture was painted from, drawn from the same camera. It is a plain layout: each person is a coloured figure and furniture is simple blocks. Colours, materials, style, light and
small extra details are free, so never report those. Fill in "set_check" by comparing the keyframe with it, one line at a time, measuring rather than judging the whole:
- things: for each name listed, is it in the keyframe? "missing" only if it clearly is not there.
- people: for each name listed, "size": compare their height with the door or furniture nearest them, in the set view and then in the keyframe ("bigger" or "smaller" only when the difference is obvious, such as
  a person level with the top of a door whose figure is well below it). "place": "elsewhere" only when they stand at a clearly different piece of furniture or side of it, for example behind the table instead of by
  the door.
- camera: "different" only when the view is from clearly another side or height.
Use "not_sure" whenever you can't tell. Do not repeat these as problems."""


def _form(names: list[str], fields: dict) -> dict:
    return {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["name", *fields], "properties": {"name": {"type": "string", "enum": names}, **{k: {"type": "string", "enum": v} for k, v in fields.items()}}}}


def against(rd: str, job: dict) -> dict | None:
    """What to compare this picture with: {file, things, people}, or None when it was not painted from a set view or the set has changed since."""
    record = job.get("set_ref")
    if not isinstance(record, dict) or not record.get("fingerprint"):
        return None
    v = setview.look_up(rd, job.get("shot_id"))
    if not v or not v.get("file") or v.get("fingerprint") != record["fingerprint"]:
        return None
    return {"file": os.path.join(rd, v["file"]), "things": v.get("in_view", [])[:20], "people": v.get("placed", [])[:6]}


def schema(base: dict, a: dict) -> dict:
    """The check's own form with the set questions added."""
    fields = {"camera": {"type": "string", "enum": ["same", "different", "not_sure"]}}
    if a["things"]:
        fields["things"] = _form(a["things"], {"seen": ["there", "missing", "not_sure"]})
    if a["people"]:
        fields["people"] = _form(a["people"], {"size": ["same", "bigger", "smaller", "not_sure"], "place": ["same", "elsewhere", "not_sure"]})
    part = {"type": "object", "additionalProperties": False, "required": list(fields), "properties": fields}
    return {**base, "required": ["set_check", *base["required"]], "properties": {"set_check": part, **base["properties"]}}


def names(a: dict) -> dict:
    return {"things": a["things"], "people": a["people"]}


def judge(out: dict, a: dict) -> dict:
    """Turn the answers into problems (marked `from_set`) and add what to ask for next time. `out` is the check's answer; returned without the raw answers."""
    got = out.pop("set_check", None)
    if not isinstance(got, dict):
        return out
    rows = lambda k: [x for x in got.get(k) or [] if isinstance(x, dict) and x.get("name") in a[k]]
    found, fix = [], []

    def add(kind, detail, ask):
        found.append({"kind": kind, "severity": "major", "detail": detail, "from_set": True})
        fix.append(ask)
    for x in rows("things"):
        if x.get("seen") == "missing":
            add("missing", f"{x['name']} is in the 3D set from this camera but not in the picture.", f"Show {x['name']} where the set view has it.")
    for x in rows("people"):
        if x.get("size") in ("bigger", "smaller"):
            add("framing", f"{x['name']} is much {x['size']} than in the 3D set.", f"Paint {x['name']} exactly as tall as their figure in the set view, measured against the door and furniture.")
        if x.get("place") == "elsewhere":
            add("framing", f"{x['name']} stands somewhere else than in the 3D set.", f"{x['name']} stands exactly where their figure is in the set view.")
    if got.get("camera") == "different":
        add("framing", "The camera is not where the 3D set's camera is.", "Keep the set view's camera: the same side, height and angle.")
    out["problems"] = [*(out.get("problems") or []), *found]
    if found:
        out["ok"] = False
        out["fix"] = C.text(" ".join(x for x in (out.get("fix"), *fix) if x), 400)
    return {**out, "set_compared": True}


def only_set(problems: list[dict]) -> bool:
    """Whether the set comparison is all that failed this picture."""
    bad = [p for p in problems if p.get("severity") != "minor"]
    return bool(bad) and all(p.get("from_set") for p in bad)
