"""A shot's set, as its camera sees it: the layout guide a shot's starting picture is painted from.

A film's sets (WorldLock) live in the film's folder; pictures are made in its `render` project. For a shot that has a set camera, the set is drawn from that camera as it stands at the start of the shot
(earlier events applied), without the measuring grid, and sent to the *picture* model as a reference with words saying to keep where things are. The state of the set's things ("the basket is on the floor")
goes into the prompt. Nothing changes for a shot with no set camera, or one the filmmaker switched off. Free and local: drawing sends nothing; the set itself is only read.

  <film>/render/cache/setviews/<shot>-<fingerprint>.png   the view; the fingerprint covers only what is drawn for this shot, so changing another shot's camera does not make a picture out of date
  <film>/worldlock/view_off.json                          shots the filmmaker switched off

  python -m filmcrafter_engine.setview <status|use|camera> <render project> --data '{"shot": ..., "on": ..., "set": ..., "camera": ...}'
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import sys

import numpy as np
from PIL import Image

from . import safeio
from . import worldlock as WL
from . import worldmath as WM
from .safe import sha1 as _sha1

WIDTH = 1280
MOSTLY_EMPTY = 0.4     # more of the view than this shows nothing the set has: a model would paint the holes, so the view is not sent
LABEL = ("set from this shot's camera (a rough layout only: keep the camera angle and where the walls, furniture and props stand; paint it fully in the film's look, "
         "fill plain or black areas naturally, and do not copy its flat surfaces)")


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


def _size(rd: str) -> tuple[int, int]:
    aspect = (safeio.read_json(os.path.join(rd, "project.json"), None) or {}).get("aspect_ratio")
    ratio = WL.ASPECTS.get(aspect, 16 / 9)
    w, h = (WIDTH, round(WIDTH / ratio)) if ratio >= 1 else (round(WIDTH * ratio), WIDTH)
    return int(w), int(h)


def _state(film: str, s: dict, shot: str) -> tuple[list[dict], list[dict]]:
    return WM.state_at(s["assets"], s["characters"], s["events"], WL._order_for(film), shot)


def _words(film: str, s: dict, shot: str) -> str:
    assets, chars = _state(film, s, shot)
    here = {x["id"] for x in assets} | {x["id"] for x in chars}
    said = [f"{x.get('name', 'something')}: {x['state']}" for x in [*assets, *chars] if x.get("state")]
    said += [f"{x.get('name', 'something')} is no longer there" for x in [*s["assets"], *s["characters"]] if x["id"] not in here and x.get("present", True)]
    return "; ".join(said)[:600]


def _fingerprint(film: str, s: dict, cam: dict, shot: str, size: tuple[int, int]) -> str:
    assets, chars = _state(film, s, shot)
    seen = [assets, chars, {k: cam.get(k) for k in ("x", "y", "z", "yaw", "pitch", "fov")}, s["models"], s.get("groups"), s["ground"], s["sky"], s["lights"], size]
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
    out = {"set": s["id"], "set_name": s.get("name", ""), "camera": cam["id"], "camera_name": cam.get("name", ""), "file": rel, "words": _words(film, s, shot), "reason": "", "fingerprint": mark}
    try:
        flat = copy.deepcopy(s)
        flat["ground"]["colours"] = [flat["ground"]["colours"][0]] * 2       # no measuring grid: a model would paint the squares
        picture, alphas, _, _ = WL._draw(film, flat, cam, size, shot)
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
    record = {"set": v["set"], "camera": v["camera"], "fingerprint": v["fingerprint"]}
    if not v["file"]:
        return [], v["words"], None
    return [{"label": LABEL, "path": os.path.join(rd, v["file"]), "kind": "setview", "media": "image", "sheet": False}], v["words"], record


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
    return {"film": True, "on": on, "view": view, "changed": bool(view and _changed(rd, shot, view["fingerprint"])),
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
    raise SystemExit("Unknown action.")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-setview")
    ap.add_argument("action", choices=["status", "use", "camera"])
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
