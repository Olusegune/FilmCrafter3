"""Incoming shot packages: a shot's rough animation from Blender (or any rough video), as a versioned `.shotbridge` file. Adapted from Pulseframe's shotbridge.

What a package is for: planning a shot's camera, positions and timing outside the app and bringing the rough animation back as a REFERENCE to look at and compare against. It is guidance. No model in
this app takes a camera path as data, so a package never makes a provider follow the camera; `guidance` says exactly what a chosen model can and cannot take. Per-object round trips (moving an object in
Blender and getting the same object back) are not implemented: `assignments` are labels that are kept and shown, nothing is placed from them.

A package is untrusted. `check` reads and verifies it and changes nothing; `import` copies it into the film as a numbered REVISION of one shot; nothing is run, no .blend is opened or kept, and nothing
here ever spends money, queues a render or touches a take. A revision is only IMPORTED until the person reviews it: accepting one supersedes the earlier accepted revision, which stays on disk and in the history.

  <film>/shotpackages/<shot id>/index.json       the revisions, their review state and provenance
  <film>/shotpackages/<shot id>/r<N>/            rough.mp4, stills/, camera.json (verbatim), manifest.json

Format: a ZIP with `manifest.json` (see `validate`). `filmcrafter-shotbridge` and `pulseframe-shotbridge` (version 1) are both read; the song fields of Pulseframe's are optional here because the film's
sequence, not a song, is the clock. The frame rate may be any ratio from 1 to 120: it is compared with the film's own and any difference is shown, never silently stretched.

  python -m filmcrafter_engine.shotpackage <check|import|state|review|impact|guidance> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import stat
import sys
import time
import zipfile

from . import safeio
from .safe import check_id

FORMATS = ("filmcrafter-shotbridge", "pulseframe-shotbridge")
VERSION = 1
MANIFEST = "manifest.json"
BLENDER = ("4.4", "5.2")
MAX_ARCHIVE = 600 * 1024 * 1024
MAX_MANIFEST = 5 * 1024 * 1024
MAX_VIDEO = 500 * 1024 * 1024
MAX_STILL = 40 * 1024 * 1024
MAX_STILLS = 64
MAX_TOTAL = 800 * 1024 * 1024
MAX_FRAMES = 7200
MAX_ASSIGNMENTS = 200
MAX_CUES = 500
MAX_REVISIONS = 200
ROLES = ("character", "wardrobe", "prop", "set")
NAME = re.compile(r"(?:[A-Za-z0-9_-][A-Za-z0-9_.-]{0,79}/){0,2}[A-Za-z0-9_-][A-Za-z0-9_.-]{0,79}")
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}")
SHA = re.compile(r"[0-9a-f]{64}")
STATES = ("imported", "accepted", "rejected", "superseded")
NOT_ENFORCED = ("A shot package is a reference to look at and compare with. No model here takes a camera path as data, so a provider is never made to follow the camera. "
                "Which models accept a rough video as input has to be tried with a paid render you approve.")


class Refused(SystemExit):
    pass


def _need(ok: bool, why: str) -> None:
    if not ok:
        raise Refused(f"This shot package was not opened: {why}.")


def _int(v, low: int, high: int, what: str) -> int:
    _need(type(v) is int and low <= v <= high, f"{what} must be a whole number from {low} to {high}")
    return v


def _num(v, low: float, high: float, what: str) -> float:
    _need(type(v) in (int, float) and math.isfinite(v) and low <= v <= high, f"{what} must be a number from {low} to {high}")
    return v


def _text(v, limit: int, what: str) -> str:
    _need(isinstance(v, str) and 0 < len(v.strip()) <= limit, f"{what} must be 1 to {limit} characters of text")
    return v.strip()


def _obj(v, required: tuple, optional: tuple, what: str) -> dict:
    _need(isinstance(v, dict), f"{what} must be an object")
    _need(set(required) <= set(v), f"{what} is missing {', '.join(sorted(set(required) - set(v)))}")
    _need(set(v) <= set(required) | set(optional), f"{what} has fields this version does not know")
    return v


def _list(v, limit: int, what: str) -> list:
    _need(isinstance(v, list) and len(v) <= limit, f"{what} must be a list of at most {limit}")
    return v


def _ratio(v, what: str, low: float, high: float) -> float:
    _obj(v, ("num", "den"), (), what)
    r = _int(v["num"], 1, 1_000_000, what) / _int(v["den"], 1, 1_000_000, what)
    _need(low <= r <= high, f"{what} must be from {low} to {high}")
    return r


def _file(v, ext: tuple, limit: int, what: str, extra: tuple = ()) -> dict:
    _obj(v, ("file", "sha256", "size") + extra, (), what)
    _need(isinstance(v["file"], str) and NAME.fullmatch(v["file"]) is not None and v["file"].lower().endswith(ext), f"{what} must be a plain {' or '.join(ext)} file name")
    _need(v["file"] != MANIFEST, f"{what} cannot be the manifest")
    _need(isinstance(v["sha256"], str) and SHA.fullmatch(v["sha256"]) is not None, f"{what} needs a SHA-256 in lower-case hex")
    _int(v["size"], 1, limit, f"{what}'s size")
    return v


def validate(m) -> tuple[list[dict], list[str]]:
    """Check a manifest. -> (the files it lists, warnings). Raises Refused."""
    _obj(m, ("format", "schemaVersion", "packageId", "shot", "createdBy", "video", "resolution", "frameRate", "frames"), ("song", "camera", "assignments", "cues", "stills", "revision"), "the manifest")
    _need(m["format"] in FORMATS, "it is not a FilmCrafter shot package")
    _need(type(m["schemaVersion"]) is int and m["schemaVersion"] == VERSION, f"it is not format version {VERSION}; update FilmCrafter or export it again")
    _need(isinstance(m["packageId"], str) and ID.fullmatch(m["packageId"]) is not None, "its package id is not usable")
    shot = _obj(m["shot"], ("id",), ("name",), "shot")
    _need(isinstance(shot["id"], str) and ID.fullmatch(shot["id"]) is not None and ".." not in shot["id"], "its shot id is not usable")
    if "name" in shot:
        _text(shot["name"], 120, "the shot name")
    if "revision" in m:
        _int(m["revision"], 1, 100000, "the revision")
    warnings: list[str] = []
    made = _obj(m["createdBy"], ("tool",), ("blenderVersion",), "createdBy")
    _text(made["tool"], 60, "the tool name")
    if made.get("blenderVersion") is not None:
        version = _text(made["blenderVersion"], 20, "the Blender version")
        if not any(version == b or version.startswith(b + ".") for b in BLENDER):
            warnings.append(f"Made with Blender {version}; the supported versions are {' and '.join(BLENDER)}.")
    res = _obj(m["resolution"], ("width", "height", "pixelAspect"), (), "resolution")
    _int(res["width"], 64, 8192, "the width")
    _int(res["height"], 64, 8192, "the height")
    _ratio(res["pixelAspect"], "the pixel aspect", 0.1, 10)
    _ratio(m["frameRate"], "the frame rate", 1, 120)
    span = _obj(m["frames"], ("start", "end"), (), "frames")
    start = _int(span["start"], -1_000_000, 1_000_000, "the first frame")
    end = _int(span["end"], start, start + MAX_FRAMES - 1, "the last frame")
    if "song" in m:                                         # Pulseframe's field: kept if present, never required
        song = _obj(m["song"], ("startSeconds",), ("title",), "song")
        _num(song["startSeconds"], 0, 4 * 3600, "the place in the song")
        if "title" in song:
            _text(song["title"], 200, "the song title")
    files = [_file(m["video"], (".mp4",), MAX_VIDEO, "the video")]
    for s in _list(m.get("stills", []), MAX_STILLS, "stills"):
        files.append(_file(s, (".png", ".jpg", ".jpeg"), MAX_STILL, "a still", ("frame",)))
        _int(s["frame"], start, end, "a still's frame")
    _need(len({f["file"].lower() for f in files}) == len(files), "it lists a file twice")
    camera = m.get("camera")
    if camera is None:
        warnings.append("No camera data: only the picture can be used as a reference.")
    else:
        _obj(camera, ("name", "sensorWidthMm", "frames"), (), "camera")
        _text(camera["name"], 80, "the camera name")
        _num(camera["sensorWidthMm"], 1, 200, "the sensor width")
        rows = _list(camera["frames"], MAX_FRAMES, "camera frames")
        _need(len(rows) == end - start + 1, "the camera data does not cover every frame of the range exactly once")
        for expected, row in zip(range(start, end + 1), rows):
            _obj(row, ("frame", "matrix", "focalLengthMm"), (), "a camera frame")
            _need(type(row["frame"]) is int and row["frame"] == expected, "the camera frames must be in order with none missing")
            _need(len(_list(row["matrix"], 16, "a camera matrix")) == 16, "a camera matrix needs 16 numbers")
            for value in row["matrix"]:
                _num(value, -1e7, 1e7, "a camera matrix value")
            _num(row["focalLengthMm"], 1, 5000, "the focal length")
    for a in _list(m.get("assignments", []), MAX_ASSIGNMENTS, "assignments"):
        _obj(a, ("objectName", "assetId", "role"), (), "an assignment")
        _text(a["objectName"], 120, "an object name")
        _need(isinstance(a["assetId"], str) and ID.fullmatch(a["assetId"]) is not None, "an asset id is not usable")
        _need(a["role"] in ROLES, f"a role must be one of {', '.join(ROLES)}")
    for c in _list(m.get("cues", []), MAX_CUES, "cues"):
        _obj(c, ("frame", "text"), (), "a cue")
        _int(c["frame"], start, end, "a cue's frame")
        _text(c["text"], 200, "a cue")
    return files, warnings


def _looks_right(name: str, head: bytes) -> bool:
    name = name.lower()
    if name.endswith(".mp4"):
        return head[4:8] == b"ftyp"
    if name.endswith(".png"):
        return head.startswith(b"\x89PNG\r\n\x1a\n")
    return head.startswith(b"\xff\xd8\xff")


def _entries(z: zipfile.ZipFile) -> dict[str, zipfile.ZipInfo]:
    infos = z.infolist()
    _need(len(infos) <= MAX_STILLS + 2, "it holds too many files")
    out, seen = {}, set()
    for i in infos:
        raw = i.orig_filename                                   # before the library tidies separators and cuts at a null byte
        _need(raw == i.filename and NAME.fullmatch(raw) is not None, "a file in it has a name that is not a plain relative path")
        _need(raw.lower() not in seen, "it holds two files with the same name")
        _need(not stat.S_ISLNK(i.external_attr >> 16), "it holds a link")
        _need(not i.flag_bits & 0x1, "it is password protected")
        _need(not raw.lower().endswith(".blend"), "a .blend file is never accepted in a package")
        seen.add(raw.lower())
        out[raw] = i
    _need(sum(i.file_size for i in infos) <= MAX_TOTAL, "it unpacks to too much")
    return out


def _sha_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def _film_fps(d: str) -> tuple[int, int]:
    """The film's own frame rate: its edit sequence's if it has been edited, else 24."""
    from . import edit_time as T
    seq = (safeio.read_json(os.path.join(d, "edit", "edit.json"), {}) or {}).get("sequence")
    return tuple(T.FrameRate.of((seq or {}).get("fps")).as_list())          # type: ignore[return-value]


def check(path: str, d: str | None = None, *, extract_to: str | None = None) -> dict:
    """Open and verify a package. -> {"manifest", "warnings", "seconds", "timing", "media"}. Raises Refused. Writes nothing unless `extract_to` is given (the import)."""
    try:
        _need(os.path.isfile(path), "the file is not there")
        _need(os.path.getsize(path) <= MAX_ARCHIVE, "the file is too large")
        with zipfile.ZipFile(path) as z:
            entries = _entries(z)
            _need(MANIFEST in entries, "it has no manifest.json")
            _need(entries[MANIFEST].file_size <= MAX_MANIFEST, "its manifest is too large")
            with z.open(MANIFEST) as f:
                raw = f.read(MAX_MANIFEST + 1)
            _need(len(raw) <= MAX_MANIFEST, "its manifest is too large")
            try:
                m = json.loads(raw.decode("utf-8-sig"))
            except ValueError:
                raise Refused("This shot package was not opened: its manifest is not valid JSON.") from None
            files, warnings = validate(m)
            _need(set(entries) == {f["file"] for f in files} | {MANIFEST}, "its files are not exactly the ones the manifest lists")
            if extract_to:
                os.makedirs(os.path.join(extract_to, "stills"), exist_ok=True)
            for f in files:
                _need(entries[f["file"]].file_size == f["size"], f"{f['file']} is not the size the manifest says")
                digest, read, head = hashlib.sha256(), 0, b""
                out = None
                if extract_to:
                    dest = os.path.join(extract_to, "rough.mp4" if f is files[0] else os.path.join("stills", f"{f['frame']:07d}{os.path.splitext(f['file'])[1].lower()}"))
                    out = open(dest + ".part", "wb")
                try:
                    with z.open(f["file"]) as fh:
                        while block := fh.read(1 << 20):
                            head = head or block[:16]
                            read += len(block)
                            _need(read <= f["size"], f"{f['file']} unpacks to more than it says")
                            digest.update(block)
                            if out:
                                out.write(block)
                finally:
                    if out:
                        out.close()
                _need(read == f["size"] and digest.hexdigest() == f["sha256"], f"{f['file']} does not match its checksum")
                _need(_looks_right(f["file"], head), f"{f['file']} is not what its name says")
                if out:
                    os.replace(dest + ".part", dest)
    except Refused:
        raise
    except (OSError, ValueError, zipfile.BadZipFile, NotImplementedError, RuntimeError, EOFError, RecursionError):
        raise Refused("This shot package was not opened: it is damaged or not a shot package.") from None
    rate = m["frameRate"]["num"] / m["frameRate"]["den"]
    n = m["frames"]["end"] - m["frames"]["start"] + 1
    timing = {"package_fps": [m["frameRate"]["num"], m["frameRate"]["den"]], "frames": n, "seconds": round(n / rate, 3)}
    if d:
        film = _film_fps(d)
        timing["film_fps"] = list(film)
        if film[0] * m["frameRate"]["den"] != m["frameRate"]["num"] * film[1]:
            warnings.append(f"The package is {rate:g} frames a second; the film is {film[0] / film[1]:g}. Nothing is stretched or retimed: it is shown at its own speed and length ({timing['seconds']} s).")
    return {"manifest": m, "warnings": warnings, "seconds": timing["seconds"], "timing": timing}


def probe_video(path: str, m: dict) -> dict:
    """Does the video file look like what the manifest says (size, frame rate, length)? -> {"checked", "problems", "found"}. A video that cannot be probed is reported as not checked, never as fine."""
    from . import editor_export
    try:
        p = editor_export.probe(path)
    except Exception:                                                              # noqa: BLE001 a missing ffmpeg is a plain "not checked"
        return {"checked": False, "problems": [], "found": None, "note": "The video could not be checked (no video tool found)."}
    if not p.get("video"):
        return {"checked": True, "problems": ["The file has no video picture."], "found": p}
    rate = m["frameRate"]["num"] / m["frameRate"]["den"]
    n = m["frames"]["end"] - m["frames"]["start"] + 1
    problems = []
    if (p["w"], p["h"]) != (m["resolution"]["width"], m["resolution"]["height"]):
        problems.append(f"The video is {p['w']}x{p['h']}; the manifest says {m['resolution']['width']}x{m['resolution']['height']}.")
    if abs(p["fps"] - rate) > 0.51:
        problems.append(f"The video is {p['fps']:g} frames a second; the manifest says {rate:g}.")
    if abs(p["duration"] - n / rate) > max(1.5 / rate, 0.1):
        problems.append(f"The video is {p['duration']:.2f} s long; {n} frames at {rate:g} a second is {n / rate:.2f} s.")
    return {"checked": True, "problems": problems, "found": {k: p[k] for k in ("duration", "fps", "w", "h")}}


# ---------------------------------------------------------------- the film's record

def _shot_ok(d: str, shot: str) -> str:
    from . import shots
    sid = check_id(shot, "shot")
    if not os.path.isfile(shots._cpath(d, sid)):
        raise SystemExit("That shot isn't in this film.")
    return sid


def _dir(d: str, sid: str) -> str:
    return os.path.join(d, "shotpackages", sid)


def _load(d: str, sid: str) -> dict:
    raw = safeio.read_json(os.path.join(_dir(d, sid), "index.json"), None)
    base = {"schema": 1, "shot": sid, "revisions": [], "accepted": None}
    if not isinstance(raw, dict) or not isinstance(raw.get("revisions"), list):
        return base
    raw["shot"], raw.setdefault("accepted", None)
    return raw


def _save(d: str, sid: str, idx: dict) -> None:
    os.makedirs(_dir(d, sid), exist_ok=True)
    safeio.write_json(os.path.join(_dir(d, sid), "index.json"), idx)


def _locked(d: str, sid: str):
    os.makedirs(os.path.join(d, "shotpackages"), exist_ok=True)
    return safeio.locked(os.path.join(d, "shotpackages", sid))


def _assets(d: str) -> dict[str, str]:
    from . import bible as B
    b = B.load(d)
    return {x["id"]: x["name"] for k in B.LISTKEY.values() for x in b.get(k, [])}


def _view(d: str, idx: dict, assets: dict[str, str] | None = None) -> dict:
    assets = _assets(d) if assets is None else assets
    revs = []
    for r in idx["revisions"]:
        a = r.get("assignments") or []
        revs.append({**{k: v for k, v in r.items() if k != "assignments"}, "assignments": [{**x, "known": x["assetId"] in assets, "name": assets.get(x["assetId"], "")} for x in a],
                     "unknown_assets": sorted({x["assetId"] for x in a if x["assetId"] not in assets}), "video_exists": os.path.isfile(os.path.join(d, r["dir"], "rough.mp4"))})
    return {"shot": idx["shot"], "accepted": idx["accepted"], "revisions": revs, "note": NOT_ENFORCED}


# ---------------------------------------------------------------- actions

def a_check(d: str, data: dict) -> dict:
    """Look inside a package, free, changing nothing."""
    res = check(str(data.get("path") or ""), d)
    m = res["manifest"]
    return {"shot": m["shot"], "format": m["format"], "created_by": m["createdBy"], "timing": res["timing"], "camera": bool(m.get("camera")), "camera_name": (m.get("camera") or {}).get("name"),
            "stills": len(m.get("stills", [])), "assignments": m.get("assignments", []), "cues": len(m.get("cues", [])), "warnings": res["warnings"], "note": NOT_ENFORCED}


def a_import(d: str, data: dict) -> dict:
    """Copy a verified package into the film as the next revision of one shot. Nothing is accepted, queued, spent or run."""
    src = str(data.get("path") or "")
    sid = _shot_ok(d, str(data.get("shot") or ""))
    arch_sha = _sha_file(src) if os.path.isfile(src) else ""
    with _locked(d, sid):
        idx = _load(d, sid)
        if len(idx["revisions"]) >= MAX_REVISIONS:
            raise SystemExit("This shot already has too many package revisions.")
        if arch_sha and any(r.get("archive_sha256") == arch_sha for r in idx["revisions"]):
            raise SystemExit("This exact package is already imported for this shot.")
        n = max([r["n"] for r in idx["revisions"]], default=0) + 1
        rel = f"shotpackages/{sid}/r{n}"
        dest = os.path.join(d, rel)
        try:
            res = check(src, d, extract_to=dest)
            m = res["manifest"]
            probed = probe_video(os.path.join(dest, "rough.mp4"), m)
            if probed["problems"]:
                raise Refused("This shot package was not opened: " + " ".join(probed["problems"]).rstrip(".") + ".")
            safeio.write_json(os.path.join(dest, MANIFEST), m)
            if m.get("camera"):
                safeio.write_json(os.path.join(dest, "camera.json"), m["camera"])
        except BaseException:
            import shutil
            shutil.rmtree(dest, ignore_errors=True)                  # a refused package leaves nothing behind
            raise
        warnings = list(res["warnings"]) + ([probed["note"]] if not probed["checked"] else [])
        if m["shot"]["id"] != sid:
            warnings.append(f"The package was made for shot {m['shot']['id']}; it is attached to {sid} because you chose that.")
        rev = {"n": n, "status": "imported", "package_id": m["packageId"], "format": m["format"], "archive_sha256": arch_sha, "source_name": os.path.basename(src)[:120], "dir": rel,
               "imported_at": int(time.time()), "created_by": m["createdBy"], "timing": res["timing"], "frames": m["frames"], "camera": bool(m.get("camera")),
               "camera_name": (m.get("camera") or {}).get("name"), "stills": len(m.get("stills", [])), "assignments": m.get("assignments", []), "cues": m.get("cues", []),
               "warnings": warnings, "video_checked": probed["checked"], "note": "", "reviewed_at": None}
        idx["revisions"].append(rev)
        _save(d, sid, idx)
        out = _view(d, idx)
    return {**out, "imported": n, "impact": impact(d, {"shot": sid, "revision": n})}


def a_state(d: str, data: dict) -> dict:
    return _view(d, _load(d, _shot_ok(d, str(data.get("shot") or ""))))


def a_review(d: str, data: dict) -> dict:
    """The person accepts or rejects a revision. Accepting supersedes the earlier accepted one (kept). Nothing else changes."""
    sid = _shot_ok(d, str(data.get("shot") or ""))
    decision = str(data.get("decision") or "")
    if decision not in ("accept", "reject"):
        raise SystemExit("Choose accept or reject.")
    with _locked(d, sid):
        idx = _load(d, sid)
        r = next((x for x in idx["revisions"] if x["n"] == data.get("revision")), None)
        if not r:
            raise SystemExit("That revision is not there.")
        if r["status"] in ("superseded",):
            raise SystemExit("That revision was replaced by a later accepted one. Accept a current one.")
        if decision == "accept":
            if not os.path.isfile(os.path.join(d, r["dir"], "rough.mp4")):
                raise SystemExit("That revision's video is missing from the film.")
            for x in idx["revisions"]:
                if x["status"] == "accepted" and x is not r:
                    x["status"] = "superseded"
            r["status"], idx["accepted"] = "accepted", r["n"]
        else:
            if r["status"] == "accepted":
                raise SystemExit("That revision is accepted. Accept another revision first.")
            r["status"] = "rejected"
        r["reviewed_at"], r["note"] = int(time.time()), " ".join(str(data.get("note") or "").split())[:300]
        _save(d, sid, idx)
        out = _view(d, idx)
    return {**out, "impact": impact(d, {"shot": sid, "revision": r["n"]})}


def impact(d: str, data: dict) -> dict:
    """What a revision touches, reported and never acted on: the shot, its existing takes (which may have been made against an earlier rough animation) and other shots that share its assets."""
    sid = _shot_ok(d, str(data.get("shot") or ""))
    idx = _load(d, sid)
    r = next((x for x in idx["revisions"] if x["n"] == data.get("revision")), None) or (idx["revisions"][-1] if idx["revisions"] else None)
    if not r:
        return {"shot": sid, "revision": None, "takes": [], "shots_sharing_assets": [], "changes_nothing": "Nothing to compare yet."}
    from .make import render_dir
    jobs = (safeio.read_json(os.path.join(render_dir(d), "jobs.json"), {}) or {}).get("jobs", [])
    takes = [{"job": j.get("id"), "state": j.get("state"), "created": j.get("created")} for j in jobs if isinstance(j, dict) and j.get("shot_id") == sid and j.get("state") in ("ready", "done")]
    mine = {a["assetId"] for a in r.get("assignments") or []}
    sharing = []
    base = os.path.join(d, "shotpackages")
    for other in sorted(os.listdir(base)) if os.path.isdir(base) else []:
        if other == sid:
            continue
        oi = _load(d, other)
        acc = next((x for x in oi["revisions"] if x["n"] == oi["accepted"]), None)
        if acc and mine & {a["assetId"] for a in acc.get("assignments") or []}:
            sharing.append(other)
    return {"shot": sid, "revision": r["n"], "takes": takes, "shots_sharing_assets": sharing,
            "changes_nothing": "Nothing is regenerated, re-reviewed or replaced. Takes already approved stay approved; whether one was made against an older rough animation is for you to judge."}


def a_guidance(d: str, data: dict) -> dict:
    """What can and cannot be done with a package for a chosen model: camera data is guidance, not something a provider is made to follow."""
    from . import directorcam
    _shot_ok(d, str(data.get("shot") or ""))
    cap = directorcam.capabilities(d, str(data.get("provider") or ""), str(data.get("model") or ""))
    return {"enforced": False, "summary": NOT_ENFORCED, "model": cap["model"],
            "uses": [{"input": "rough_video", "status": "unknown", "why": "Only models whose own request has a video input could take it; that is not checked here."},
                     {"input": "stills", "status": "supported as reference pictures", "why": "A still is an ordinary picture and can be used like any reference picture."},
                     {"input": "camera_path", "status": "not supported", "why": "No model here accepts a camera path as data. It is shown beside the take for you to compare."}],
            "conditioning": cap["conditioning"]}


ACTIONS = {"check": a_check, "import": a_import, "state": a_state, "review": a_review, "impact": impact, "guidance": a_guidance}


def main(argv: list[str]) -> int:
    from . import refgen
    ap = argparse.ArgumentParser(prog="filmcrafter-shotpackage")
    ap.add_argument("action", choices=["check", "import", "state", "review", "impact", "guidance"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        refgen.emit(event="result", data=ACTIONS[a.action](a.film, json.loads(a.data)))
        return 0
    except SystemExit as e:
        refgen.emit(event="error", message=str(e))
        return 1
    except Exception as e:                                                         # noqa: BLE001
        refgen.emit(event="error", message=__import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e))
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
