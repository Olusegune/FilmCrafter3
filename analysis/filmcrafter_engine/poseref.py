"""Pose and stance pictures for the beats of an action plan.

A picture of the body position a beat should show (a guard, a lunge, a landing) is attached to the shot that beat became. It is checked like every other drawing (PNG, JPEG or WebP, a still,
at most 25 MB and 32 megapixels, stored under a name made from its content), copied into the render project and sent with that one shot's request as a reference that says: match the position,
not the colours, style or face. Nothing is sent or charged here; a render of that shot still shows its price first.

Only an applied plan has shots to attach to. Removing the picture takes the reference away again and leaves the shot as it was.

  python -m filmcrafter_engine.poseref <attach|remove|status> <film> --data {"id": "<plan>", "n": 3, "file": "C:/pose.png"}
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys

NOTE = "Match this body position and stance only. Do not copy its colours, style or face."


def _plan_and_shot(d: str, pid: str, n) -> tuple[dict, str]:
    from . import choreography as C
    C._film(d)                                                      # noqa: SLF001
    p = C.load(d, pid)
    if not p.get("applied"):
        raise SystemExit("Add this plan to the film first; a pose picture goes with a shot.")
    if type(n) is not int or not 1 <= n <= len(p["applied"]):
        raise SystemExit("Choose one of the plan's beats.")
    return p, p["applied"][n - 1]


def _render(d: str) -> str:
    rd = os.path.join(d, "render")
    if not os.path.isdir(rd):
        raise SystemExit("Make the film's shots first.")
    return rd


def _save(d: str, p: dict) -> None:
    from . import choreography as C, safeio
    safeio.write_json(C._path(d, p["id"]), p)                       # noqa: SLF001


def attach(d: str, pid: str, n, path: str) -> dict:
    from . import animation_studio as AS, choreography as C, library, safeio
    d = os.path.abspath(d)
    with safeio.locked(C._path(d, pid) + ".edit"):                  # noqa: SLF001
        p, sid = _plan_and_shot(d, pid, n)
        rd = _render(d)
        name = AS.import_drawings(d, [path])[0]
        src = os.path.join(d, "choreography", "drawings", name)
        refs = os.path.join(rd, "assets", "refs")
        os.makedirs(refs, exist_ok=True)
        dst = os.path.join(refs, f"pose-{name}")
        if not os.path.exists(dst):
            shutil.copyfile(src, dst)
        iid = f"fc-pose-{sid}"
        library.upsert(rd, {"id": iid, "kind": "style", "name": f"Pose for {sid}", "files": ["assets/refs/" + os.path.basename(dst)], "notes": NOTE})
        library.assign(rd, "project", None, iid, False)             # only this shot
        library.assign(rd, "shot", sid, iid, True)
        p.setdefault("poseRefs", {})[str(n)] = name
        _save(d, p)
    return {"plan": pid, "n": n, "shot": sid, "file": name, "note": NOTE}


def remove(d: str, pid: str, n) -> dict:
    from . import choreography as C, library, safeio
    d = os.path.abspath(d)
    with safeio.locked(C._path(d, pid) + ".edit"):                  # noqa: SLF001
        p, sid = _plan_and_shot(d, pid, n)
        rd = _render(d)
        if any(i.get("id") == f"fc-pose-{sid}" for i in library.load(rd)[1].get("items", [])):
            library.delete(rd, f"fc-pose-{sid}")
        (p.get("poseRefs") or {}).pop(str(n), None)
        _save(d, p)
    return {"plan": pid, "n": n, "shot": sid, "removed": True}


def status(d: str, pid: str) -> dict:
    from . import choreography as C
    d = os.path.abspath(d)
    C._film(d)                                                      # noqa: SLF001
    p = C.load(d, pid)
    return {"plan": pid, "applied": bool(p.get("applied")), "shots": p.get("applied") or [], "poseRefs": p.get("poseRefs") or {}, "note": NOTE}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-poseref")
    ap.add_argument("action", choices=["attach", "remove", "status"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        x = x if isinstance(x, dict) else {}
        pid = str(x.get("id") or "")
        res = status(a.film, pid) if a.action == "status" else remove(a.film, pid, x.get("n")) if a.action == "remove" else attach(a.film, pid, x.get("n"), str(x.get("file") or ""))
        print(json.dumps({"event": "result", "data": res}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
