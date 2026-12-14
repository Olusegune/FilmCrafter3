"""The sequence: what is on the film's timeline, as integer ticks (see edit_time.py), kept in the film's edit record (`<film>/edit/edit.json`, key `sequence`).

A film that was never edited has NO stored sequence: opening it writes nothing, and the sequence is derived from the shot plan exactly as `export.build` has always laid it out
(sequence_derive.py). The first edit CONFORMS it: the derived sequence is written once, with the change, and from then on it is the film's edit. A shot added to the plan afterwards is
UNPLACED until you place it, and a clip whose shot was taken out of the plan is an ORPHAN that the export leaves out and says so; nothing is added, moved or dropped silently, and the screenplay,
the shot contracts and the takes are never written.

  {"fps": [24, 1], "length": ticks, "next": n,
   "tracks": [{"id": "V1", "kind": "video", "locked": false, "hidden": false, "muted": false,
               "clips": [{"id": "c1", "shot": "S01-01", "start": ticks, "source_in": ticks, "duration": ticks, "take": null}]}],
   "markers": [{"id": "m1", "at": ticks, "name": "..."}], "ranges": [{"id": "r1", "start": ticks, "end": ticks, "name": "..."}]}

`start` is on the film's timeline; `source_in` is in the clip's own take (so a trim or a split never moves what belongs to the take); times are whole ticks and whole frames.

B-roll (version 2, written only once a B-roll track exists; a film without one stays exactly as above): a track has a `role`, "main" (the film: V1, and every track an older file has) or "broll" (cutaways laid
over the film). A B-roll clip draws from a SOURCE (`"source": "b1"`, kept apart in `<film>/edit/sources.json`, see broll_sources.py) instead of a shot, so a source can be replaced or regenerated without losing
where it was placed; its `shot` is "" (an older app reads it as a clip whose shot is gone and leaves it out, saying so). It carries optional `fx`, the only compositing both preview and export implement:
whole-number `opacity` (0-100 percent), `x` and `y` (the clip's centre, -100 to 100 percent of the frame), `scale` (10-400 percent) and `fit` ("cover" or "contain"); `blend` is "normal" only.
The film's length and frame rate come from the main tracks and are never changed by B-roll: a B-roll clip cannot run past the end of the film, and a still source has no length of its own.
"""
from __future__ import annotations

import copy

from . import edit_time as T

MAX_CLIPS, MAX_MARKERS, MAX_NAME = 2000, 500, 80
TRACK_KINDS = ("video",)
ROLES = ("main", "broll")
MAX_BROLL_TRACKS = 6
FX_DEFAULT = {"opacity": 100, "x": 0, "y": 0, "scale": 100, "fit": "cover", "blend": "normal"}
FX_RANGE = {"opacity": (0, 100), "x": (-100, 100), "y": (-100, 100), "scale": (10, 400)}


def fps_of(seq: dict) -> T.FrameRate:
    return T.FrameRate.of(seq.get("fps"))


def role_of(t: dict) -> str:
    """"main" for a track an older file wrote (it has no role), "broll" only when it says so."""
    return "broll" if t.get("role") == "broll" else "main"


def main_tracks(seq: dict) -> list[dict]:
    return [t for t in seq["tracks"] if role_of(t) == "main"]


def broll_tracks(seq: dict) -> list[dict]:
    return [t for t in seq["tracks"] if role_of(t) == "broll"]


def clean_fx(raw, strict: bool = False) -> dict:
    """The compositing a clip asks for: only the known controls, whole numbers in range. `strict` (an edit) refuses what it cannot keep; a stored file just drops it."""
    if raw is None:
        return {}
    if not isinstance(raw, dict):
        if strict:
            raise SystemExit("The compositing settings are not valid.")
        return {}
    out = {}
    for k, v in raw.items():
        if k in FX_RANGE:
            lo, hi = FX_RANGE[k]
            if isinstance(v, int) and not isinstance(v, bool) and lo <= v <= hi:
                out[k] = v
            elif strict:
                raise SystemExit(f"{k} has to be a whole number from {lo} to {hi}.")
        elif k == "fit":
            if v in ("cover", "contain"):
                out[k] = v
            elif strict:
                raise SystemExit("fit is cover or contain.")
        elif k == "blend":
            if v == "normal":
                out[k] = v
            elif strict:
                raise SystemExit("Only the normal blend is supported: preview and export do not draw any other yet.")
        elif strict:
            raise SystemExit(f"{k} is not a compositing control this version has.")
    return out


def _int(v, default: int = 0) -> int:
    return v if isinstance(v, int) and not isinstance(v, bool) else default


def clean(raw) -> dict | None:
    """A stored sequence made safe: only the known parts, whole numbers, in order. None when there is nothing usable (the film then reads as never edited)."""
    if not isinstance(raw, dict) or not isinstance(raw.get("tracks"), list):
        return None
    fps = T.FrameRate.of(raw.get("fps"))
    ft = fps.frame_ticks
    tracks = []
    for t in raw["tracks"][:8]:
        if not isinstance(t, dict) or t.get("kind") not in TRACK_KINDS or not isinstance(t.get("id"), str):
            continue
        broll = t.get("role") == "broll"
        clips = []
        for c in (t.get("clips") if isinstance(t.get("clips"), list) else [])[:MAX_CLIPS]:
            if not isinstance(c, dict) or not isinstance(c.get("id"), str) or not isinstance(c.get("shot"), str):
                continue
            src = c.get("source") if isinstance(c.get("source"), str) and c.get("source") else None
            if broll != bool(src) or (broll and c["shot"]) or (not broll and "source" in c and src):     # a cutaway has a source and no shot; a film clip has a shot and no source
                continue
            st, si, du = _int(c.get("start"), -1), _int(c.get("source_in"), -1), _int(c.get("duration"), 0)
            if st < 0 or si < 0 or du <= 0 or st % ft or si % ft or du % ft:
                continue
            clip = {"id": c["id"][:20], "shot": c["shot"][:40], "start": st, "source_in": si, "duration": du, "take": c.get("take") if isinstance(c.get("take"), str) else None}
            if broll:
                clip["source"] = src[:20]
                clip["fx"] = clean_fx(c.get("fx"))
            clips.append(clip)
        clips.sort(key=lambda x: x["start"])
        tracks.append({"id": t["id"][:10], "kind": "video", **({"role": "broll"} if broll else {}), "locked": bool(t.get("locked")), "hidden": bool(t.get("hidden")), "muted": bool(t.get("muted")), "clips": clips})
    if not tracks:
        return None
    marks = [{"id": str(m["id"])[:20], "at": _int(m.get("at"), 0), "name": " ".join(str(m.get("name", "")).split())[:MAX_NAME]}
             for m in (raw.get("markers") if isinstance(raw.get("markers"), list) else [])[:MAX_MARKERS] if isinstance(m, dict) and isinstance(m.get("id"), str) and _int(m.get("at"), -1) >= 0]
    ranges = [{"id": str(r["id"])[:20], "start": _int(r.get("start"), -1), "end": _int(r.get("end"), -1), "name": " ".join(str(r.get("name", "")).split())[:MAX_NAME]}
              for r in (raw.get("ranges") if isinstance(raw.get("ranges"), list) else [])[:MAX_MARKERS]
              if isinstance(r, dict) and isinstance(r.get("id"), str) and 0 <= _int(r.get("start"), -1) < _int(r.get("end"), -1)]
    length = max(_int(raw.get("length"), 0), max((c["start"] + c["duration"] for t in tracks if role_of(t) == "main" for c in t["clips"]), default=0))
    for t in tracks:                                  # a cutaway never runs past the film: a damaged file's is cut at the end rather than lengthening the film
        if role_of(t) == "broll":
            t["clips"] = [{**c, "duration": min(c["duration"], (length - c["start"]) // ft * ft)} for c in t["clips"] if c["start"] < length]
            t["clips"] = [c for c in t["clips"] if c["duration"] > 0]
    out = {"fps": fps.as_list(), "length": length - length % ft, "next": max(_int(raw.get("next"), 1), 1), "tracks": tracks, "markers": marks, "ranges": ranges}
    if any(role_of(t) == "broll" for t in tracks):
        out = {"version": 2, **out}
    return out


def validate(seq: dict, sources: dict | None = None) -> None:
    """The rules every sequence keeps. Raises SystemExit with a plain reason; an operation that would break one changes nothing.
    `sources` ({id: {"kind", "ticks"}}) is given by the door when it knows the B-roll sources: then every cutaway must name one that exists and fit inside it."""
    ft = fps_of(seq).frame_ticks
    seen = set()
    if len(broll_tracks(seq)) > MAX_BROLL_TRACKS:
        raise SystemExit(f"There can be at most {MAX_BROLL_TRACKS} B-roll tracks.")
    if len({t["id"] for t in seq["tracks"]}) != len(seq["tracks"]):
        raise SystemExit("Two tracks have the same name.")
    for t in seq["tracks"]:
        end = 0
        broll = role_of(t) == "broll"
        for c in t["clips"]:
            if broll and (not c.get("source") or c.get("shot")):
                raise SystemExit("A B-roll clip has to come from a source, not a shot.")
            if not broll and (c.get("source") or not c.get("shot")):
                raise SystemExit("A clip on the film's own track has to be a shot.")
            if broll:
                clean_fx(c.get("fx"), strict=True)
                if c["start"] + c["duration"] > seq["length"]:
                    raise SystemExit("B-roll cannot run past the end of the film. Shorten the clip or move it earlier.")
                if sources is not None:
                    src = sources.get(c["source"])
                    if src is None:
                        raise SystemExit("A B-roll clip uses a source that is not there.")
                    if src["kind"] == "still" and c["source_in"] != 0:
                        raise SystemExit("A still picture has no length of its own: it starts at its beginning.")
                    if src["kind"] == "video" and c["source_in"] + c["duration"] > src["ticks"] // ft * ft:
                        raise SystemExit("The clip would run past the end of its source video.")
            if c["id"] in seen:
                raise SystemExit("Two clips have the same name.")
            seen.add(c["id"])
            if c["start"] < 0 or c["source_in"] < 0 or c["duration"] <= 0:
                raise SystemExit("A clip cannot start before the film, start before its own beginning, or be empty.")
            if c["start"] % ft or c["source_in"] % ft or c["duration"] % ft:
                raise SystemExit("A clip has to start and end on a whole frame.")
            if c["start"] < end:
                raise SystemExit("Two clips would overlap.")
            end = c["start"] + c["duration"]
    if len(seen) > MAX_CLIPS:
        raise SystemExit("There are too many clips.")


def normalise(seq: dict) -> dict:
    """Sorted, with a length that is at least the end of the last clip."""
    for t in seq["tracks"]:
        t["clips"].sort(key=lambda c: c["start"])
    ends = [c["start"] + c["duration"] for t in main_tracks(seq) for c in t["clips"]]          # B-roll never lengthens the film
    seq["length"] = max(seq.get("length", 0), max(ends, default=0))
    return seq


def copy_of(seq: dict) -> dict:
    return copy.deepcopy(seq)


def new_id(seq: dict, prefix: str = "c") -> str:
    n = max(_int(seq.get("next"), 1), 1)
    seq["next"] = n + 1
    return f"{prefix}{n}"


def next_track_id(seq: dict) -> str:
    n = 2
    taken = {t["id"] for t in seq["tracks"]}
    while f"V{n}" in taken:
        n += 1
    return f"V{n}"


def video(seq: dict, track: str = "V1") -> dict:
    t = next((x for x in seq["tracks"] if x["id"] == track), None)
    if not t:
        raise SystemExit("That track is not there.")
    return t


def find(seq: dict, clip_id: str) -> tuple[dict, dict]:
    for t in seq["tracks"]:
        for c in t["clips"]:
            if c["id"] == clip_id:
                return t, c
    raise SystemExit("That clip is not in the film.")


def end_of(c: dict) -> int:
    return c["start"] + c["duration"]


def status(seq: dict, plan_shots: list[str]) -> dict:
    """How the stored sequence and the shot plan agree: shots with no clip (unplaced) and clips whose shot has gone (orphans)."""
    shot_clips = [(t, c) for t in main_tracks(seq) for c in t["clips"]]
    placed = {c["shot"] for _, c in shot_clips}
    plan = set(plan_shots)
    return {"unplaced": [s for s in plan_shots if s not in placed], "orphans": [c["id"] for _, c in shot_clips if c["shot"] not in plan]}
