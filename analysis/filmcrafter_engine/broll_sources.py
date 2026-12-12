"""The pictures and videos a film's B-roll (cutaways) is made from, kept apart from the cut.

A cutaway on the cut names a SOURCE ("b1"), never a file path, so the picture or video can be looked at, replaced or removed without the cut losing where it was placed. Sources live in
`<film>/edit/sources.json`; each file is COPIED into `<film>/edit/sources/` when it is added (the original is never touched, moved or altered) and is checked on the way in: a real picture or a real
video, a size and length, its SHA-256. A source that a clip uses cannot be removed. Nothing here is paid, generated or sent anywhere.
"""
from __future__ import annotations

import hashlib
import os
import shutil
import time

from . import edit_time as T
from . import grading as G
from . import safeio

KINDS = {".png": "still", ".jpg": "still", ".jpeg": "still", ".webp": "still", ".mp4": "video", ".mov": "video", ".m4v": "video", ".webm": "video"}
MAX_SOURCES = 200
MAX_BYTES = 4 * 1024 ** 3
MAX_PIXELS = 100_000_000


def _path(d: str) -> str:
    return os.path.join(G.edit_dir(d), "sources.json")


def _blank() -> dict:
    return {"schema": 1, "next": 1, "sources": []}


def load(d: str) -> dict:
    raw = safeio.read_json(_path(d), None)
    if not isinstance(raw, dict) or not isinstance(raw.get("sources"), list):
        return _blank()
    out = []
    for s in raw["sources"][:MAX_SOURCES]:
        if isinstance(s, dict) and isinstance(s.get("id"), str) and s.get("kind") in ("still", "video") and isinstance(s.get("file"), str):
            out.append(s)
    return {"schema": 1, "next": max(int(raw.get("next") or 1), 1), "sources": out}


def by_id(d: str) -> dict:
    """{id: {"kind", "ticks", ...}} as `sequence.validate` wants it. A still has no length (ticks 0)."""
    return {s["id"]: s for s in load(d)["sources"]}


def _sha(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def _look(path: str, kind: str, fps: T.FrameRate) -> dict:
    """What the file really is, or SystemExit saying why not."""
    if kind == "still":
        try:
            from PIL import Image
            Image.MAX_IMAGE_PIXELS = MAX_PIXELS
            with Image.open(path) as im:
                im.verify()
            with Image.open(path) as im:
                w, h = im.size
        except Exception:                                                  # noqa: BLE001
            raise SystemExit("That file is not a picture this app can open.")
        if w * h > MAX_PIXELS:
            raise SystemExit("That picture is too large.")
        return {"w": w, "h": h, "ticks": 0, "fps": None, "audio": False}
    from . import editor_export as EE
    p = EE.probe(path)
    if not p["video"] or p["duration"] <= 0 or p["w"] <= 0:
        raise SystemExit("That file is not a video this app can read (or it could not be looked at).")
    ticks = T.seconds_to_ticks(p["duration"], fps)
    if ticks / T.TICKS_PER_SECOND > p["duration"] + 1e-9:                      # never claim more than the file has
        ticks -= fps.frame_ticks
    if ticks <= 0:
        raise SystemExit("That video is shorter than one frame of the film.")
    return {"w": p["w"], "h": p["h"], "ticks": ticks, "fps": p["fps"], "audio": bool(p["audio"])}


def add(d: str, src: str, name: str, fps: T.FrameRate) -> dict:
    if not isinstance(src, str) or not src or not os.path.isfile(src):
        raise SystemExit("Choose a picture or a video file.")
    ext = os.path.splitext(src)[1].lower()
    kind = KINDS.get(ext)
    if not kind:
        raise SystemExit("B-roll can be a picture (png, jpg, webp) or a video (mp4, mov, m4v, webm).")
    if os.path.getsize(src) > MAX_BYTES:
        raise SystemExit("That file is too large.")
    info = _look(src, kind, fps)
    digest = _sha(src)
    name = " ".join(str(name or os.path.splitext(os.path.basename(src))[0]).split())[:80] or "B-roll"
    made: list[str] = []

    def change(cur):
        cur = cur if isinstance(cur, dict) and isinstance(cur.get("sources"), list) else _blank()
        if len(cur["sources"]) >= MAX_SOURCES:
            raise SystemExit("There are too many B-roll sources.")
        same = next((s for s in cur["sources"] if s.get("sha256") == digest), None)
        if same:
            raise SystemExit(f"That file is already a source ({same['name']}).")
        n = max(int(cur.get("next") or 1), 1)
        sid = f"b{n}"
        rel = f"sources/{sid}{ext}"
        os.makedirs(os.path.join(G.edit_dir(d), "sources"), exist_ok=True)
        dst = os.path.join(G.edit_dir(d), *rel.split("/"))
        shutil.copyfile(src, dst)
        made.append(dst)
        if _sha(dst) != digest:
            raise SystemExit("The copy did not match the file. Nothing was kept.")
        cur["next"] = n + 1
        cur["sources"].append({"id": sid, "kind": kind, "name": name, "file": rel, "sha256": digest, "bytes": os.path.getsize(dst), "added": int(time.time()), **info})
        cur["schema"] = 1
        return cur
    try:
        out = safeio.update_json(_path(d), change, _blank())
    except BaseException:
        for p in made:
            try:
                os.remove(p)
            except OSError:
                pass
        raise
    return out["sources"][-1]


def remove(d: str, sid: str, used: set[str]) -> None:
    if sid in used:
        raise SystemExit("A clip in the cut uses this source. Take its clips out first.")
    gone: list[str] = []

    def change(cur):
        cur = cur if isinstance(cur, dict) and isinstance(cur.get("sources"), list) else _blank()
        s = next((x for x in cur["sources"] if x.get("id") == sid), None)
        if s is None:
            raise SystemExit("That source is not there.")
        cur["sources"] = [x for x in cur["sources"] if x.get("id") != sid]
        gone.append(os.path.join(G.edit_dir(d), *s["file"].split("/")))
        return cur
    safeio.update_json(_path(d), change, _blank())
    for p in gone:                                # a source nothing uses; the film's own originals are never here
        try:
            os.remove(p)
        except OSError:
            pass
