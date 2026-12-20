"""A stored walk-cycle library: draw a cycle once, use it on any beat of any plan in the film.

A cycle is a short, named loop of drawings (a walk, a sneak, a strut, a run...). It is saved in the film (choreography/cycles.json); its pictures are checked and stored like every other drawing
(PNG, JPEG or WebP stills, content-named). Using a cycle on a beat sets that beat's drawings to the loop repeated to fill the beat, each held for the beat's exposure (or longer if that would take
more than 48 drawings), so the board movie shows it. It never renders, sends or charges anything, and it replaces only the drawings of the one beat you name.

  python -m filmcrafter_engine.walkcycles <list|add|remove|use> <film> --data {...}
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
import time
import uuid

MAX_CYCLES = 60
MAX_FRAMES = 24                     # drawings in one cycle
MAX_DRAWINGS = 48                   # drawings a beat can hold


def _file(d: str) -> str:
    return os.path.join(d, "choreography", "cycles.json")


def _film(d: str) -> None:
    from . import choreography as C
    C._film(d)                                                       # noqa: SLF001


def load(d: str) -> dict:
    from . import safeio
    doc = safeio.read_json(_file(d), None)
    cycles = [c for c in (doc or {}).get("cycles", []) if isinstance(c, dict) and re.fullmatch(r"[0-9a-f]{10}", str(c.get("id", ""))) and isinstance(c.get("frames"), list)]
    return {"cycles": cycles}


def _kinds() -> list[str]:
    from . import animation_feel as F
    return list(F.WALKS) + ["Idle", "Jump", "Other"]


def listing(d: str) -> dict:
    d = os.path.abspath(d)
    _film(d)
    return {"cycles": [{**c, "count": len(c["frames"])} for c in load(d)["cycles"]], "kinds": _kinds(), "max_frames": MAX_FRAMES}


def add(d: str, name: str, kind: str, files) -> dict:
    from . import animation_studio as AS, safeio
    d = os.path.abspath(d)
    _film(d)
    name = re.sub(r"\s+", " ", str(name or "")).strip()[:60]
    if not name:
        raise SystemExit("Give the cycle a name.")
    if kind not in _kinds():
        raise SystemExit("Choose what kind of cycle this is.")
    if not isinstance(files, list) or not 2 <= len(files) <= MAX_FRAMES:
        raise SystemExit(f"A cycle needs 2 to {MAX_FRAMES} drawings.")
    with safeio.locked(_file(d) + ".edit"):
        doc = load(d)
        if len(doc["cycles"]) >= MAX_CYCLES:
            raise SystemExit("The library is full. Remove a cycle first.")
        if any(c["name"].lower() == name.lower() for c in doc["cycles"]):
            raise SystemExit("A cycle with that name is already in the library.")
        frames = AS.import_drawings(d, files)                          # every picture is checked; one bad one stores no cycle
        cycle = {"id": uuid.uuid4().hex[:10], "name": name, "kind": kind, "frames": frames, "created": int(time.time())}
        doc["cycles"].append(cycle)
        os.makedirs(os.path.dirname(_file(d)), exist_ok=True)
        safeio.write_json(_file(d), doc)
    return cycle


def remove(d: str, cid: str) -> dict:
    from . import safeio
    d = os.path.abspath(d)
    _film(d)
    with safeio.locked(_file(d) + ".edit"):
        doc = load(d)
        if not any(c["id"] == cid for c in doc["cycles"]):
            raise SystemExit("That cycle isn't in the library.")
        doc["cycles"] = [c for c in doc["cycles"] if c["id"] != cid]
        safeio.write_json(_file(d), doc)
    return {"removed": cid}                                              # beats that already use it keep their drawings


def spread(count: int, frames: int, step: int) -> tuple[list[int], int]:
    """Indices into the cycle, and the hold used, to fill `frames` frames with a drawing every `step` frames (never more than MAX_DRAWINGS drawings)."""
    step = max(1, int(step))
    n = math.ceil(frames / step)
    if n > MAX_DRAWINGS:
        step = math.ceil(frames / MAX_DRAWINGS)
        n = math.ceil(frames / step)
    return [i % count for i in range(n)], step


def use(d: str, pid: str, revision, n, cid: str) -> dict:
    from . import animation_studio as AS, choreography as C, safeio
    d = os.path.abspath(d)
    _film(d)
    cycle = next((c for c in load(d)["cycles"] if c["id"] == cid), None)
    if not cycle:
        raise SystemExit("That cycle isn't in the library.")
    with safeio.locked(C._path(d, pid) + ".edit"):                      # noqa: SLF001
        plan = C.load(d, pid)
        if not plan.get("animation"):
            raise SystemExit("Select an animation plan.")
        if plan.get("revision") != revision:
            raise SystemExit("Reopen the latest plan first.")
        if type(n) is not int or not 1 <= n <= len(plan["beats"]):
            raise SystemExit("Choose one of the plan's beats.")
        b = plan["beats"][n - 1]
        idx, step = spread(len(cycle["frames"]), b["frames"], b.get("exposure") or 2)
        b["drawings"] = [cycle["frames"][i] for i in idx]
        b["drawingStarts"] = [i * step for i in range(len(idx))]
        b["cycle"] = cycle["id"]
        AS.recalc(plan)                                                 # the same rule that checks any hand-set starts
        plan["revision"] += 1
        safeio.write_json(C._path(d, pid), plan)                        # noqa: SLF001
    return plan


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-walkcycles")
    ap.add_argument("action", choices=["list", "add", "remove", "use"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        x = x if isinstance(x, dict) else {}
        if a.action == "list":
            res = listing(a.film)
        elif a.action == "add":
            res = add(a.film, x.get("name"), x.get("kind"), x.get("files"))
        elif a.action == "remove":
            res = remove(a.film, str(x.get("id") or ""))
        else:
            res = use(a.film, str(x.get("plan") or ""), x.get("revision"), x.get("n"), str(x.get("id") or ""))
        print(json.dumps({"event": "result", "data": res}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
