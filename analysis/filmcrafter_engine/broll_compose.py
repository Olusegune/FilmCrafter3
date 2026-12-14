"""Drawing B-roll (cutaways) over the film: one place, used by the finished film and by every preview, so they cannot disagree.

`layers(...)` turns the cut's visible B-roll clips into whole-frame placements on the film (counted on the film's own 24 frames, exactly as the shots are); `compose(...)` lays them over the
assembled picture with one ffmpeg overlay chain and returns the new video. Every clip is conformed first: the source is put on the film's frame grid (`fps=24`, so a 30 fps video is resampled by
time, never stretched), cut frame-exactly (`trim=start_frame`), fitted to the frame (cover crops, contain letterboxes), scaled, moved, faded by its opacity, and labelled with the same HD colour as
the film. Only these controls exist (sequence.FX_RANGE); a clip is never drawn with something the preview cannot show. A track listed top to bottom is drawn bottom to top: V2 under V3.
A source file that is missing or no longer matches its checksum is left out with a note, never drawn from a wrong file and never fatal. Nothing here changes a take, the cut or a source.
"""
from __future__ import annotations

import hashlib
import os
from typing import Callable

from . import broll_sources as BS
from . import edit_time as T
from . import grading as G
from . import sequence as Q

BATCH = 8                       # clips per ffmpeg pass: a long chain would pass the length a command line may have
ENC_MID = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "10", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-an"]


def layers(d: str, cut: dict, base: int, kept: int, notes: list[str], fps: int = 24) -> list[dict]:
    """The cutaways to draw, bottom first: {"path", "kind", "f0", "frames", "src_in", "fx", "key"}, in frames of the picture that is being made (`base` = the film frame it starts at, `kept` = its length)."""
    srcs = BS.by_id(d)
    ft = Q.fps_of(cut).frame_ticks
    out: list[dict] = []
    missing: set[str] = set()
    for t in Q.broll_tracks(cut):
        if t["hidden"]:
            continue
        for c in sorted(t["clips"], key=lambda x: x["start"]):
            f0, f1, sin = c["start"] // ft - base, (c["start"] + c["duration"]) // ft - base, c["source_in"] // ft
            if f1 <= 0 or f0 >= kept:
                continue
            if f0 < 0:                                              # a preview that starts inside the clip: its first frames are before the window
                sin, f0 = sin - f0, 0
            f1 = min(f1, kept)
            s = srcs.get(c["source"])
            path = os.path.join(G.edit_dir(d), *s["file"].split("/")) if s else ""
            if not s or not os.path.isfile(path):
                missing.add(c["source"])
                continue
            if s["kind"] == "video" and sin + (f1 - f0) > s["ticks"] // ft + 1:
                notes.append(f"A B-roll clip ran past the end of '{s['name']}': its last frame is held.")
            out.append({"path": path, "kind": s["kind"], "f0": f0, "frames": f1 - f0, "src_in": sin if s["kind"] == "video" else 0, "fx": {**Q.FX_DEFAULT, **c.get("fx", {})}, "sha": s["sha256"], "name": s["name"]})
    if missing:
        notes.append(f"B-roll left out because its picture or video is missing from the film: {', '.join(sorted(missing))}.")
    return out


def _chain(i: int, L: dict, w: int, h: int, fps: int) -> str:
    fx = L["fx"]
    cut = f"fps={fps},tpad=stop_mode=clone:stop=-1,trim=start_frame={L['src_in']}:end_frame={L['src_in'] + L['frames']}" if L["kind"] == "video" else f"trim=end_frame={L['frames']}"
    fit = (f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}" if fx["fit"] == "cover" else f"scale={w}:{h}:force_original_aspect_ratio=decrease")
    sc = fx["scale"]
    resize = "" if sc == 100 else f",scale='max(2,trunc(iw*{sc}/200)*2)':'max(2,trunc(ih*{sc}/200)*2)'"
    alpha = "" if fx["opacity"] == 100 else f",colorchannelmixer=aa={fx['opacity'] / 100:.4f}"
    return (f"[{i + 1}:v]{cut},setpts=PTS-STARTPTS+{L['f0']}/({fps}*TB),{fit}{resize},setsar=1,format=rgba{alpha},"
            f"scale=out_color_matrix=bt709:out_range=tv,format=yuva420p[b{i}]")


def _pass(base_in: str, group: list[dict], w: int, h: int, fps: int, out: str, enc: list[str], run: Callable[[list[str]], None]) -> None:
    args: list[str] = ["-i", base_in]
    for L in group:
        args += (["-loop", "1", "-framerate", str(fps)] if L["kind"] == "still" else []) + ["-i", L["path"]]
    parts, cur = [], "0:v"
    for i, L in enumerate(group):
        fx = L["fx"]
        parts.append(_chain(i, L, w, h, fps))
        x = f"(W-w)/2+W*({fx['x']})/100"
        y = f"(H-h)/2+H*({fx['y']})/100"
        nxt = f"o{i}"
        parts.append(f"[{cur}][b{i}]overlay=x='{x}':y='{y}':eof_action=pass:repeatlast=0:format=yuv420:enable='between(n,{L['f0']},{L['f0'] + L['frames'] - 1})'[{nxt}]")
        cur = nxt
    run([*args, "-filter_complex", ";".join(parts), "-map", f"[{cur}]", *enc, out])


def compose(d: str, cut: dict, main_video: str, w: int, h: int, fps: int, base: int, kept: int, work: str, enc: list[str], run: Callable[[list[str]], None], notes: list[str]) -> str:
    """The film's picture with its B-roll laid over it: the path of the new video, or `main_video` itself when there is nothing to draw. Made once per distinct cut and sources (cached by what it was made from)."""
    L = layers(d, cut, base, kept, notes, fps)
    if not L:
        return main_video
    key = hashlib.sha1(repr([main_video, os.path.getmtime(main_video), os.path.getsize(main_video), w, h, fps, [(x["sha"], x["f0"], x["frames"], x["src_in"], sorted(x["fx"].items()), x["kind"]) for x in L], enc]).encode(), usedforsecurity=False).hexdigest()[:12]
    out = os.path.join(work, f"broll_{key}.mp4")
    if os.path.exists(out):
        return out
    cur = main_video
    groups = [L[i:i + BATCH] for i in range(0, len(L), BATCH)]
    for gi, g in enumerate(groups):
        last = gi == len(groups) - 1
        dst = out + ".tmp.mp4" if last else os.path.join(work, f"broll_{key}_{gi}.mid.mp4")
        _pass(cur, g, w, h, fps, dst, enc if last else ENC_MID, run)
        if cur != main_video:
            os.remove(cur)
        cur = dst
    os.replace(cur, out)
    return out
