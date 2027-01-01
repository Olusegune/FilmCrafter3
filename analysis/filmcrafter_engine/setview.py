"""A shot's set, as its camera sees it: the layout guide a shot's starting picture is painted from.

A film's sets (WorldLock) live in the film's folder; pictures are made in its `render` project. For a shot that has a set camera, the set is drawn from that camera as it stands at the start of the shot
(earlier events applied), without the measuring grid, and sent to the *picture* model as a reference with words saying to keep where things are. The state of the set's things ("the basket is on the floor")
goes into the prompt. Nothing changes for a shot with no set camera, or one the filmmaker switched off. Free and local: drawing sends nothing; the set itself is only read.

  <film>/render/cache/setviews/<shot>-<fingerprint>.png   the view; the fingerprint covers only what is drawn for this shot, so changing another shot's camera does not make a picture out of date
  <film>/worldlock/view_off.json                          shots the filmmaker switched off
  <film>/worldlock/view_picture.json                      for each set, the camera its place picture shows (the first one unless changed; "any": always use it)

A place picture made from one angle pulls a shot seen from another angle back to it, so for those shots it is not sent (or, when the film copies the look of its pictures, sent for its look only).

  python -m filmcrafter_engine.setview <status|use|camera|picture> <render project> --data '{"shot": ..., "on": ..., "set": ..., "camera": ...}'
"""
from __future__ import annotations

import argparse
import copy
import itertools
import json
import math
import os
import sys

import numpy as np
from PIL import Image

from . import library
from . import safeio
from . import world3d as W3
from . import worldlock as WL
from . import worldmath as WM
from .safe import sha1 as _sha1

WIDTH = 1280
MOSTLY_EMPTY = 0.4     # more of the view than this shows nothing the set has: a model would paint the holes, so the view is not sent
LABEL = ("set from this shot's camera (a rough layout only: keep the camera angle and where the walls, furniture and props stand; paint it fully in the film's look, "
         "fill plain or black areas naturally, and do not copy its flat surfaces)")
LOOK_ONLY = " (for how it looks only: this camera sees the place from another angle, so take the angle and arrangement from the set view)"
ANY = "any"
TURN, SIDE = 12.0, 1.0      # degrees and metres a camera may differ from the place picture's and still count as the same angle


def film_of(rd: str) -> str | None:
    """The film a render project belongs to, or None for a project that is not a film's."""
    project = safeio.read_json(os.path.join(rd, "project.json"), None)
    film = os.path.dirname(os.path.abspath(rd))
    return film if isinstance(project, dict) and project.get("film") and os.path.isfile(os.path.join(film, "film.json")) else None


def _sets(film: str) -> list[dict]:
    out = []
    root = os.path.join(film, "worldlock")
    for name in sorted(os.listdir(root)) if os.path.isdir(root) else []:
        if name.startswith("ws-"):
            try:
                out.append(WL._load(film, name))
            except SystemExit:
                pass
    return out


def _chosen(sets: list[dict], shot: str) -> tuple[dict, dict] | None:
    """The set and camera this shot uses; when two sets name it, the one changed last."""
    for s in sorted(sets, key=lambda s: s.get("updated", 0), reverse=True):
        cam_id = next((x.get("camera") for x in s["shots"] if x.get("shot") == shot), None)
        cam = next((c for c in s["cameras"] if c["id"] == cam_id), None)
        if cam:
            return s, cam
    return None


def _off_path(film: str) -> str:
    return os.path.join(film, "worldlock", "view_off.json")


def is_on(film: str, shot: str) -> bool:
    return shot not in (safeio.read_json(_off_path(film), None) or {})


def _picture_path(film: str) -> str:
    return os.path.join(film, "worldlock", "view_picture.json")


def picture_camera(film: str, s: dict) -> str:
    """The camera whose view the set's place picture shows: the one chosen, else the set's first; "any" when the picture is to be used from every angle."""
    saved = (safeio.read_json(_picture_path(film), None) or {}).get(s["id"])
    ids = [c["id"] for c in s["cameras"]]
    return saved if saved == ANY or saved in ids else (ids[0] if ids else ANY)


def other_angle(s: dict, cam: dict, picture: str) -> bool:
    """Whether this camera looks at the set from another angle than the place picture's camera: turned or tilted by more than TURN degrees, or moved sideways more than SIDE metres.
    Moving closer or further along the same line is the same angle."""
    ref = next((c for c in s["cameras"] if c["id"] == picture), None)
    if picture == ANY or not ref:
        return False
    turn = abs((cam.get("yaw", 0) - ref.get("yaw", 0) + 180) % 360 - 180)
    tilt = abs(cam.get("pitch", 0) - ref.get("pitch", 0))
    heading = math.radians(ref.get("yaw", 0))
    side = abs((cam.get("x", 0) - ref.get("x", 0)) * math.cos(heading) - (cam.get("z", 0) - ref.get("z", 0)) * math.sin(heading))
    return turn > TURN or tilt > TURN or side > SIDE


def _size(rd: str) -> tuple[int, int]:
    aspect = (safeio.read_json(os.path.join(rd, "project.json"), None) or {}).get("aspect_ratio")
    ratio = WL.ASPECTS.get(aspect, 16 / 9)
    w, h = (WIDTH, round(WIDTH / ratio)) if ratio >= 1 else (round(WIDTH * ratio), WIDTH)
    return int(w), int(h)


def _state(film: str, s: dict, shot: str) -> tuple[list[dict], list[dict]]:
    return WM.state_at(s["assets"], s["characters"], s["events"], WL._order_for(film), shot)


def _models(film: str, s: dict, shot: str) -> list[dict]:
    return WM.models_at(s["models"], s["events"], WL._order_for(film), shot)


def _corners(s: dict, assets: list[dict]) -> list[tuple[str, list[tuple[float, float, float]]]]:
    """Every named thing in the set as (name, points spread through the space it takes)."""
    groups = {g["id"]: g for g in s.get("groups") or []}
    boxes = []
    for m in s["models"]:
        if m.get("visible", True) and m.get("summary") and not m.get("wall"):
            try:
                lo, hi = W3.world_bbox(m["summary"]["bbox"], W3.world_matrix(m, groups))
            except SystemExit:
                continue
            thin, mid, long = sorted(hi[i] - lo[i] for i in range(3))
            if thin < 0.4 and mid > 2 and long > 4:     # a wall, floor or ceiling: every picture has those, so it is never one to leave out
                continue
            boxes.append((m.get("name", ""), lo, hi))
    for a in assets:
        if a.get("present", True) and a.get("width") and a.get("height"):
            x, y, z, half = a.get("x", 0.0), a.get("y", 0.0), a.get("z", 0.0), a["width"] / 2
            boxes.append((a.get("name", ""), (x - half, y, z), (x + half, y + a["height"], z)))
    return [(name, [tuple(float(v) for v in p) for p in itertools.product(*(np.linspace(lo[i], hi[i], 7) for i in range(3)))]) for name, lo, hi in boxes if name]


def unseen(s: dict, assets: list[dict], cam: dict, size: tuple[int, int]) -> list[str]:
    """The names of the set's things that are behind the camera or outside the frame. A shot's description often names them all, and a picture model then paints them in."""
    focal = WM.focal_px(size[0], cam.get("fov", 50.0))
    half_w, half_h = size[0] / 2 / focal, size[1] / 2 / focal

    def seen(p):
        x, y, z = WM.to_camera(p, cam)
        return z > WM.NEAR and abs(x) <= z * half_w and abs(y) <= z * half_h
    return [name for name, points in _corners(s, assets) if not any(seen(p) for p in points)]


def _unseen_words(names: list[str]) -> str:
    if not names:
        return ""
    return (f"Behind the camera or outside the frame, so do not show them anywhere, even if the description names them: {', '.join(names)}. "
            "Add no furniture, doors or windows that the set view does not show")[:500]


def _words(film: str, s: dict, shot: str) -> str:
    assets, chars = _state(film, s, shot)
    models = [m for m in _models(film, s, shot) if m.get("present", True)]
    here = {x["id"] for x in [*assets, *chars, *models]}
    said = [f"{x.get('name', 'something')}: {x['state']}" for x in [*assets, *chars, *models] if x.get("state")]
    said += [f"{x.get('name', 'something')} is no longer there" for x in [*s["assets"], *s["characters"], *s["models"]] if x["id"] not in here and x.get("present", True)]
    return "; ".join(said)[:600]


def _fingerprint(film: str, s: dict, cam: dict, shot: str, size: tuple[int, int]) -> str:
    assets, chars = _state(film, s, shot)
    seen = [assets, chars, {k: cam.get(k) for k in ("x", "y", "z", "yaw", "pitch", "fov")}, _models(film, s, shot), s.get("groups"), s["ground"], s["sky"], s["lights"], size]
    return _sha1(json.dumps(seen, sort_keys=True, default=str).encode()).hexdigest()[:12]


def look_up(rd: str, shot: str) -> dict | None:
    """What the set gives this shot: {set, set_name, camera, camera_name, file (in the render project, or None), words, reason, fingerprint}. None when the shot has no set camera or is switched off."""
    film = film_of(rd)
    if not film or not is_on(film, shot):
        return None
    found = _chosen(_sets(film), shot)
    if not found:
        return None
    s, cam = found
    size = _size(rd)
    mark = _fingerprint(film, s, cam, shot, size)
    rel = f"cache/setviews/{_sha1(shot.encode()).hexdigest()[:8]}-{mark}.png"
    full = os.path.join(rd, rel)
    hidden = list(dict.fromkeys(unseen({**s, "models": _models(film, s, shot)}, _state(film, s, shot)[0], cam, size)))
    words = "; ".join(x for x in (_words(film, s, shot), _unseen_words(hidden)) if x)
    out = {"set": s["id"], "set_name": s.get("name", ""), "camera": cam["id"], "camera_name": cam.get("name", ""), "file": rel, "words": words, "unseen": hidden, "reason": "", "warning": "", "fingerprint": mark,
           "other_angle": other_angle(s, cam, picture_camera(film, s))}
    try:
        flat = copy.deepcopy(s)
        flat["ground"]["colours"] = [flat["ground"]["colours"][0]] * 2       # no measuring grid: a model would paint the squares
        picture, alphas, drawn, _ = WL._draw(film, flat, cam, size, shot)
        out["warning"] = WL.FLAT_WARN.get(WL.flat_warning(film, flat, cam, drawn, shot) or "", "")
        sky = s["sky"].get("top") and s["sky"].get("horizon")
        if not sky and WM.uncovered(alphas, size, 0.02) > MOSTLY_EMPTY:
            return {**out, "file": None, "reason": "The camera sees mostly past the edges of the set, so the view is not sent."}
        os.makedirs(os.path.dirname(full), exist_ok=True)
        Image.fromarray((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB").save(full, "PNG")
    except (OSError, SystemExit, ValueError, KeyError) as e:
        return {**out, "file": None, "reason": f"The set could not be drawn, so the view is not sent ({type(e).__name__})."}
    return out


def reference(rd: str, shot: str) -> tuple[list[dict], str, dict | None]:
    """For a picture job: (the reference to send, the words for the prompt, what to record on the job)."""
    v = look_up(rd, shot)
    if not v:
        return [], "", None
    record = {"set": v["set"], "camera": v["camera"], "fingerprint": v["fingerprint"], "unseen": v["unseen"][:20]}
    if not v["file"]:
        return [], v["words"], None
    return [{"label": LABEL, "path": os.path.join(rd, v["file"]), "kind": "setview", "media": "image", "sheet": False, "other_angle": v["other_angle"]}], v["words"], record


def fit(files: list[dict], limits: dict, copies_look: bool) -> tuple[list[dict], list[str]]:
    """library.fit_to_model, after keeping a place picture from pulling a shot back to its own angle. `copies_look`: the film takes its look from its pictures, so the place
    picture still goes, marked for look only. A model that can't take the set view gets the pictures unchanged."""
    if any(r.get("kind") == "setview" and r.get("other_angle") for r in files):
        turned = ([{**r, "label": r["label"] + LOOK_ONLY} if r.get("kind") == "set" else r for r in files] if copies_look
                  else [r for r in files if r.get("kind") != "set"])
        kept, dropped = library.fit_to_model(turned, limits)
        if any(r.get("kind") == "setview" for r in kept):
            return kept, dropped
    return library.fit_to_model(files, limits)


def _changed(rd: str, shot: str, now: str) -> bool:
    """Whether the shot's picture (the approved one, else the newest made with a set view) was made from a set that has changed since."""
    jobs = (safeio.read_json(os.path.join(rd, "jobs.json"), None) or {}).get("jobs", [])
    made = [j for j in jobs if j.get("shot_id") == shot and j.get("kind") == "image" and j.get("output")]
    plan = "directed" if os.path.exists(os.path.join(rd, "directed.json")) else "production"
    chosen = ((safeio.read_json(os.path.join(rd, "keyframes.json"), None) or {}).get(plan) or {}).get(shot)
    job = next((j for j in made if chosen == f"project:{j['output']}"), None) if chosen else (made[-1] if made else None)
    return bool(job and job.get("set_ref") and job["set_ref"].get("fingerprint") != now)


def status(rd: str, shot: str) -> dict:
    film = film_of(rd)
    if not film:
        return {"film": False, "sets": [], "on": False, "view": None, "changed": False}
    sets = _sets(film)
    on = is_on(film, shot)
    view = look_up(rd, shot) if on else None
    found = _chosen(sets, shot)
    return {"film": True, "on": on, "picture_camera": picture_camera(film, found[0]) if found else None, "view": view, "changed": bool(view and _changed(rd, shot, view["fingerprint"])),
            "chosen": {"set": found[0]["id"], "camera": found[1]["id"]} if found else None,
            "sets": [{"id": s["id"], "name": s.get("name", ""), "locked": bool(s.get("locked")), "cameras": [{"id": c["id"], "name": c.get("name", "")} for c in s["cameras"]]} for s in sets]}


def use(rd: str, shot: str, on: bool) -> dict:
    film = film_of(rd)
    if not film:
        raise SystemExit("This shot is not part of a film.")

    def change(x):
        if on:
            x.pop(shot, None)
        else:
            x[shot] = True
        return x
    os.makedirs(os.path.join(film, "worldlock"), exist_ok=True)
    safeio.update_json(_off_path(film), change, {})
    return status(rd, shot)


def camera(rd: str, shot: str, sid: str, cam: str) -> dict:
    """Give the shot a set camera (both empty: none). A shot has one set, so it is taken off the others."""
    film = film_of(rd)
    if not film:
        raise SystemExit("This shot is not part of a film.")
    for s in _sets(film):
        if s["id"] != sid and any(x.get("shot") == shot for x in s["shots"]):
            WL.shot_camera(film, s["id"], {"shot": shot, "camera": None})
    if sid:
        WL.shot_camera(film, sid, {"shot": shot, "camera": cam})
    return status(rd, shot)


def picture(rd: str, shot: str, sid: str, cam: str) -> dict:
    """Say which camera's view the set's place picture shows ("any": use it from every angle)."""
    film = film_of(rd)
    if not film:
        raise SystemExit("This shot is not part of a film.")
    s = next((x for x in _sets(film) if x["id"] == sid), None)
    if not s or (cam != ANY and cam not in [c["id"] for c in s["cameras"]]):
        raise SystemExit("Choose a camera from the set.")
    safeio.update_json(_picture_path(film), lambda x: {**x, sid: cam}, {})
    return status(rd, shot)


def run(rd: str, action: str, x: dict) -> dict:
    shot = x.get("shot")
    if not isinstance(shot, str) or not 0 < len(shot) <= 40:
        raise SystemExit("Choose a shot.")
    if action == "status":
        return status(rd, shot)
    if action == "use":
        return use(rd, shot, bool(x.get("on")))
    if action == "camera":
        return camera(rd, shot, str(x.get("set") or ""), str(x.get("camera") or ""))
    if action == "picture":
        return picture(rd, shot, str(x.get("set") or ""), str(x.get("camera") or ""))
    raise SystemExit("Unknown action.")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-setview")
    ap.add_argument("action", choices=["status", "use", "camera", "picture"])
    ap.add_argument("project")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        print(json.dumps({"event": "result", "data": run(a.project, a.action, x if isinstance(x, dict) else {})}), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
