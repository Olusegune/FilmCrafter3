"""Export: assemble rendered takes on the song's timeline into one finished video (PRD §31, §71 EXPORT).

The master song is the clock. Every shot occupies exactly [start, end) of the song, converted to
whole frames from absolute times (not by summing durations), so cuts never drift off the beat.
Each take is trimmed from its head to the shot length and crop-filled to the preset frame. Shots
without a finished take become storyboard slates, so a draft cut can be exported at any time.
The song is muxed untouched (re-encoded once to AAC) and the video is cut to the song's length.
"""
from __future__ import annotations

import argparse
import hashlib
from .safe import sha1 as _sha1
from . import safeio
from . import transitions
import json
import os
import subprocess
import sys
import time
import textwrap

FPS = 24
ENCODING = 2        # raise when how the parts are encoded changes, so parts made earlier are made again (2: all parts carry the same colour labels)
PRESETS = {
    "youtube": {"label": "YouTube 16:9", "w": 1920, "h": 1080},
    "vertical": {"label": "TikTok / Reels 9:16", "w": 1080, "h": 1920},
    "square": {"label": "Square 1:1", "w": 1080, "h": 1080},
    "cinema": {"label": "Cinema 2.39:1", "w": 1920, "h": 804},
    "widescreen": {"label": "Ultra-wide 21:9", "w": 2520, "h": 1080},
    "standard": {"label": "Classic 4:3", "w": 1440, "h": 1080},
    "portrait": {"label": "Portrait 4:5", "w": 1080, "h": 1350},
    "tall": {"label": "Tall portrait 3:4", "w": 1080, "h": 1440},
    "ultratall": {"label": "Ultra-tall 9:21", "w": 1080, "h": 2520},
    "animatic": {"label": "Animatic (storyboard pictures)", "w": 960, "h": 540},       # takes the film's own shape (see build)
    "preview": {"label": "Preview 16:9", "w": 640, "h": 360},          # small and quick, for checking a piece of the film
}
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
PRESET_FOR_ASPECT = {"16:9": "youtube", "21:9": "widescreen", "2.39:1": "cinema", "4:3": "standard", "1:1": "square", "4:5": "portrait", "3:4": "tall", "9:16": "vertical", "9:21": "ultratall"}


def preset_for(aspect: str | None) -> str:
    """The export format that matches a project's shape (one for each shape a film can take), YouTube otherwise."""
    return PRESET_FOR_ASPECT.get(aspect or "", "youtube")


def animatic_size(aspect: str | None) -> tuple[int, int]:
    """The film's own shape with its long side 960, both sides even."""
    p = PRESETS[preset_for(aspect)]
    k = 960 / max(p["w"], p["h"])
    return int(p["w"] * k) // 2 * 2, int(p["h"] * k) // 2 * 2


def stills(d: str, plan_name: str, jobs: list[dict]) -> dict[str, dict]:
    """For each shot the still that stands for it: its chosen keyframe, else its newest picture (a keyframe before a storyboard panel)."""
    chosen = (_read(os.path.join(d, "keyframes.json"), {}) or {}).get(plan_name, {})
    out: dict[str, dict] = {}
    pictures = [j for j in jobs if j.get("plan") == plan_name and j.get("kind") == "image" and j.get("state") == "ready" and not j.get("rejected")
                and j.get("output") and os.path.isfile(os.path.join(d, j["output"]))]
    for j in sorted(pictures, key=lambda j: (j.get("purpose") != "storyboard", j.get("created") or 0)):
        out[j["shot_id"]] = {"output": j["output"], "media_kind": "image", "id": j.get("id")}
    for sid, ref in chosen.items():
        rel = str(ref or "").removeprefix("project:")
        if rel and os.path.isfile(os.path.join(d, rel)):
            out[sid] = {"output": rel, "media_kind": "image", "id": None}
    return out


def emit(**kw) -> None:
    try:
        print(json.dumps(kw, ensure_ascii=False), flush=True)
    except (OSError, ValueError):   # the app went away: nobody to tell
        pass


def ffmpeg() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def last_frame_png(src: str, out: str) -> bool:
    """Save the final frame of a video as a picture. Asking for "the last 0.08 s" finds nothing in a clip whose frames are longer than that (a 12 fps take), so it asks again for a little more each
    time. True when a picture was written."""
    for back in ("-0.1", "-0.3", "-1.0", "-3.0"):
        if os.path.exists(out):
            os.remove(out)
        p = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-sseof", back, "-i", src, "-frames:v", "1", "-update", "1", out],
                           capture_output=True, text=True, creationflags=NO_WINDOW)
        if p.returncode == 0 and os.path.exists(out):
            return True
    return False


def _run(args: list[str]) -> None:
    p = subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", *args],
                       capture_output=True, text=True, creationflags=NO_WINDOW)
    if p.returncode != 0:
        raise RuntimeError(p.stderr.strip().splitlines()[-1] if p.stderr.strip() else "ffmpeg failed")


def _read(path: str, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def slate(path: str, w: int, h: int, shot: dict, scene: dict | None) -> None:
    """Storyboard card for a shot that has no finished take yet."""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new("RGB", (w, h), (12, 15, 20))
    d = ImageDraw.Draw(im)

    def font(size, bold=False):
        for name in (("segoeuib.ttf" if bold else "segoeui.ttf"), "arial.ttf", "DejaVuSans.ttf"):
            try:
                return ImageFont.truetype(name, size)
            except OSError:
                continue
        return ImageFont.load_default()

    u = min(w, h) / 1080
    pad = int(90 * u)
    y = int(h * 0.30)
    d.text((pad, pad), shot["id"], font=font(int(34 * u), True), fill=(138, 201, 255))
    if scene:
        d.text((pad, y), scene["heading"].upper(), font=font(int(26 * u)), fill=(104, 114, 129))
        y += int(56 * u)
    text = shot.get("visual_prompt") or " ".join(shot.get("beats", [])) or shot.get("description", "")
    chars = max(20, int((w - 2 * pad) / (22 * u)))
    for line in textwrap.wrap(text, chars)[:8]:
        d.text((pad, y), line, font=font(int(40 * u)), fill=(244, 247, 250))
        y += int(56 * u)
    d.text((pad, h - pad - int(30 * u)), "Not rendered yet", font=font(int(26 * u)), fill=(232, 180, 92))
    im.save(path)


FADE_S = 0.3


def _fades(tin: str, tout: str, frames: int, tin_s=None, tout_s=None) -> str:
    """How a shot enters (and the next one leaves it): a dip to black or a flash of white (0.3 s unless a length was chosen)."""
    return transitions.fades(tin, tout, frames, FPS, tin_s, tout_s)


DISSOLVE_S = 0.5


def _dissolve(prev: str, cur: str, frames: int, enc: list[str]) -> None:
    """The previous shot's final frame fades out over the start of this one (a cross-dissolve that keeps every cut
    exactly on its frame: nothing is shifted or overlapped in time)."""
    n = max(2, min(round(DISSOLVE_S * FPS), frames // 2))
    last = cur + ".last.png"
    _run(["-sseof", "-0.1", "-i", prev, "-frames:v", "1", "-update", "1", last])
    tmp = cur + ".dx.mp4"
    _run(["-i", cur, "-loop", "1", "-framerate", str(FPS), "-i", last, "-filter_complex",
          f"[1:v]format=rgba,fade=t=out:s=0:n={n}:alpha=1,trim=end_frame={n}[ov];[0:v][ov]overlay=eof_action=pass,format=yuv420p",
          "-frames:v", str(frames), *enc, tmp])
    os.replace(tmp, cur)
    os.remove(last)


def _enter(prev: str, cur: str, frames: int, enc: list[str], kind: str, chosen, w: int, h: int) -> None:
    """Every transition except the cut and the two dips: the previous shot's last frame is taken away over the start of this one."""
    transitions.enter(_run, prev, cur, frames, enc, kind, chosen, w, h, FPS)


def ken_burns(motion: str | None, frames: int, w: int, h: int, drift: dict | None = None) -> str:
    """A slow camera move over a still: zoom in/out or pan, ending exactly on the shot's last frame.
    drift (performance micro-animation): a gentle breathing push and sway, sized by the performance profile."""
    n = max(1, frames - 1)
    W, H = w * 2, h * 2   # work at double size so the move stays smooth
    pre = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1"
    cx, cy = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    z, x, y = "1", cx, cy
    if motion == "zoom_in":
        z = f"1+0.18*on/{n}"
    elif motion == "zoom_out":
        z = f"1.18-0.18*on/{n}"
    elif motion in ("pan_left", "pan_right", "pan_up", "pan_down"):
        z = "1.18"
        t = f"on/{n}" if motion in ("pan_right", "pan_down") else f"(1-on/{n})"
        if motion in ("pan_left", "pan_right"):
            x = f"(iw-iw/zoom)*{t}"
        else:
            y = f"(ih-ih/zoom)*{t}"
    if drift:
        a, per = float(drift["amp"]), max(0.5, float(drift["period"])) * FPS
        z = f"({z})+{a}*(1+sin(2*PI*on/{per}))/2"          # breathing: never below the move's own zoom
        x = f"({x})+iw*{a / 3:.5f}*sin(2*PI*on/{per * 1.7:.1f})"   # a slow sway at a different rhythm
    return (f"{pre},zoompan=z='{z}':x='{x}':y='{y}':d=1:s={w}x{h}:fps={FPS},"
            f"setsar=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p")       # a picture is converted with the HD colour matrix the file is labelled with


NATIVE_RATE = 44100
NATIVE_FADE = 0.04          # seconds: a clip's edges fade so a cut never clicks
NATIVE_TARGET_RMS = 0.08    # about -22 dBFS: every shot's speech is brought near the same loudness


def _has_audio(path: str) -> bool:
    err = subprocess.run([ffmpeg(), "-hide_banner", "-i", path], capture_output=True, text=True, creationflags=NO_WINDOW).stderr
    return "Audio:" in err


def native_track(d: str, clips: list[tuple[float, float, str]], duration: float, out: str) -> dict:
    """The soundtrack of a scene the video model spoke itself: each rendered shot's own sound, cut to its shot and laid at its start,
    brought to a common loudness, with silence where a shot has no sound (a still, a model without sound, a gap).
    clips: [(start_s, end_s, take_path)]. Returns {"path", "with_sound", "silent"}."""
    import numpy as np
    import soundfile as sf
    from .shotsound import _rms, decode
    total = int(round(duration * NATIVE_RATE))
    track = np.zeros(total, dtype=np.float32)
    used = 0
    for a, b, src in clips:
        if not _has_audio(src):
            continue
        x = decode(src, 1)[:, 0]                  # mono; a file that cannot be read gives nothing and the shot stays silent
        i0, i1 = int(round(a * NATIVE_RATE)), min(total, int(round(b * NATIVE_RATE)))
        x = x[: max(0, i1 - i0)].copy()
        if len(x) < 2 or _rms(x) < 0.003:       # nothing audible: leave the shot silent
            continue
        x *= min(3.0, max(0.4, NATIVE_TARGET_RMS / _rms(x)))
        n = min(len(x) // 2, int(NATIVE_FADE * NATIVE_RATE))
        if n:
            ramp = np.linspace(0, 1, n, dtype=np.float32)
            x[:n] *= ramp
            x[-n:] *= ramp[::-1]
        track[i0:i0 + len(x)] += x
        used += 1
    peak = float(np.max(np.abs(track))) if total else 0.0
    if peak > 0.95:
        track *= 0.95 / peak
    sf.write(out, np.stack([track, track], axis=1), NATIVE_RATE, subtype="PCM_16")
    return {"path": out, "with_sound": used, "silent": len(clips) - used}


def build(d: str, preset_key: str, window: tuple[float, float] | None = None, cut_override: dict | None = None, fit: str = "fill", focus: float = 0.5, clean: bool = False) -> dict:
    """The film. `window` (seconds, start and end): only that part, drawn with its layers, captions and the sound for it (a preview).
    `fit` and `focus`: how a take that is not the frame's shape is shaped to it (deliver.reframe_filter): cropped to fill, the crop placed sideways by `focus` (a shot's own reframe in a
    portrait version comes first), or kept whole over a blurred copy of itself ("blur")."""
    from . import deliver
    if fit not in ("fill", "blur"):
        raise SystemExit("Choose how to fit the picture: fill or blur.")
    look_at = min(1.0, max(0.0, float(focus)))               # the whole film's crop position (each shot's own is `focus` in the loop below)
    preset = PRESETS[preset_key]
    project = _read(os.path.join(d, "project.json"), {})
    animatic = preset_key == "animatic"
    w, h = animatic_size(project.get("aspect_ratio")) if animatic else (preset["w"], preset["h"])
    song_map = _read(os.path.join(d, "songmap.json"))
    plan_name = "directed" if os.path.exists(os.path.join(d, "directed.json")) else "production"
    plan = _read(os.path.join(d, f"{plan_name}.json"))
    if not song_map or not plan:
        raise SystemExit("This project needs a song map and a shot plan before it can be exported.")
    jobs = _read(os.path.join(d, "jobs.json"), {"jobs": []})["jobs"]
    from .library import chosen_take, shot_state
    state = shot_state(d)  # the approved take per shot; otherwise the latest finished take
    takes: dict[str, dict] = {}
    for sid in {j["shot_id"] for j in jobs}:
        t = chosen_take(d, sid, plan_name, jobs, state)
        if t:
            takes[sid] = t
    if animatic:
        takes = stills(d, plan_name, jobs)                  # stills only, video takes left aside: this is the film as planned, to judge its timing and sound

    duration = song_map["duration"]
    total_frames = round(duration * FPS)
    shots = sorted(((sh, sc) for sc in plan["scenes"] for sh in sc["shots"]), key=lambda x: x[0]["start"])
    work = os.path.join(d, "cache", "export", preset_key)
    os.makedirs(work, exist_ok=True)

    # Timeline of segments in whole frames; gaps (if any) are filled with black.
    from . import editing as _editing
    cut, edited = (cut_override, True) if cut_override else _editing.current(d)      # the film's own cut when it has been edited (trims, splits, moves); otherwise the plan, laid out as ever. `cut_override`: a cut not saved yet, to preview a suggestion
    edit_notes: list[str] = []
    segments, cursor = [], 0
    if edited:
        by_id = {sh["id"]: (sh, sc) for sh, sc in shots}
        ft = _editing.Q.fps_of(cut).frame_ticks
        total_frames = cut["length"] // ft
        duration = total_frames / FPS
        for track in _editing.Q.main_tracks(cut):
            if track["hidden"]:
                continue
            for c in track["clips"]:
                f0, f1 = c["start"] // ft, (c["start"] + c["duration"]) // ft
                if c["shot"] not in by_id:
                    edit_notes.append(f"A clip of {c['shot']} was left out: that shot is no longer in the plan.")
                    continue
                if f0 > cursor:
                    segments.append(("gap", None, None, f0 - cursor, None))
                segments.append(("shot", by_id[c["shot"]][0], by_id[c["shot"]][1], f1 - f0, {"src_in": c["source_in"] // ft, "clip": c["id"], "muted": track["muted"]}))
                cursor = f1
        if cursor < total_frames:
            segments.append(("gap", None, None, total_frames - cursor, None))
        placed = {c["shot"] for t in _editing.Q.main_tracks(cut) for c in t["clips"]}
        gone = [sh["id"] for sh, _ in shots if sh["id"] not in placed]
        if gone:
            edit_notes.append(f"{len(gone)} shot{'s are' if len(gone) != 1 else ' is'} not in the cut ({', '.join(gone[:4])}{'...' if len(gone) > 4 else ''}): place {'them' if len(gone) != 1 else 'it'} to put {'them' if len(gone) != 1 else 'it'} in the film.")
    else:
        for sh, sc in shots:
            f0, f1 = max(cursor, round(sh["start"] * FPS)), min(total_frames, round(sh["end"] * FPS))
            if f0 > cursor:
                segments.append(("gap", None, None, f0 - cursor, None))
            if f1 > f0:
                segments.append(("shot", sh, sc, f1 - f0, None))
            cursor = max(cursor, f1)
        if cursor < total_frames:
            segments.append(("gap", None, None, total_frames - cursor, None))

    base = 0                                   # in a preview: the frame the assembled pieces start at
    win = None
    if window:
        lo, hi = max(0.0, float(window[0])), min(float(duration), float(window[1]))
        if hi - lo < 0.5:
            raise SystemExit("A preview needs at least half a second of the film.")
        win = (lo, hi)
        fa, fb = round(lo * FPS), round(hi * FPS)
        kept, pos = [], 0
        for seg in segments:
            end = pos + seg[3]
            if end > fa and pos < fb:
                if not kept:
                    base = pos
                kept.append(seg)
            pos = end
        segments = kept
    transition_of = {sh["id"]: state.get(sh["id"], {}).get("transition", "cut") for sh, _ in shots}
    transition_len = {sh["id"]: state.get(sh["id"], {}).get("transition_s") for sh, _ in shots}
    shot_segs = [s for s in segments if s[0] == "shot"]
    next_of = {a[1]["id"]: b[1]["id"] for a, b in zip(shot_segs, shot_segs[1:])}
    portrait = h > w
    from . import presets as _presets
    def focus_of(sid: str) -> float:                        # a portrait version of a wide film keeps the part of each shot you chose; otherwise where the export was asked to look (the middle by default)
        own = _presets.reframe_for(d, sid) if portrait else 0.5
        return own if abs(own - 0.5) >= 0.0005 else look_at
    fill_for = lambda f: deliver.reframe_filter(w, h, fit, f) + f",fps={FPS},format=yuv420p"
    vf_fill = fill_for(0.5)
    # every part is labelled the same way (HD colour, studio range): parts labelled differently made players and ffmpeg re-set themselves where one met the next
    enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-an"]
    from . import hwenc
    chip = hwenc.pick(ffmpeg(), w, h)     # the video chip, only when the person asked and it really works
    enc = hwenc.video_args(chip, enc)
    # A one- or two-frame cut has no B-frame reorder delay. Mixing it with
    # delayed segments can push DTS backwards at the next join and lead a
    # constant-rate decoder to duplicate a frame. Keep the whole cut uniform.
    short_cut = any(segment[3] < 3 for segment in segments)
    if short_cut:
        enc.extend(["-bf", "0"])
    parts, rendered = [], 0
    mix_items: list[dict] = []                            # each shot's take and where its shot sits on the film: its own sound is mixed from this (Sound layers)
    vo_items: list[dict] = []                             # where each shot sits on the film, for the person's own recordings (a shot with no picture yet still speaks)
    from .render import native_mode
    native = native_mode(d)
    for i, (kind, sh, sc, frames, clip) in enumerate(segments):
        emit(event="progress", stage="assembling", progress=round(i / max(1, len(segments)) * 0.9, 3),
             detail=sh["id"] if sh else "gap")
        take = takes.get(sh["id"]) if sh else None
        src = os.path.join(d, take["output"]) if take else None
        if src and not os.path.exists(src):
            src = None
        tin = transition_of.get(sh["id"], "cut") if sh else "cut"
        tout = transition_of.get(next_of.get(sh["id"]), "cut") if sh else "cut"
        tin_s = transition_len.get(sh["id"]) if sh else None
        tout_s = transition_len.get(next_of.get(sh["id"])) if sh else None
        if edited and sh:                                               # in an edited cut the neighbours are read from the cut itself: a shot cut in two does not dissolve into itself
            before = segments[i - 1] if i else None
            after = segments[i + 1] if i + 1 < len(segments) else None
            if not (before and before[0] == "shot" and before[1]["id"] != sh["id"]):
                tin, tin_s = "cut", None
            if after and after[0] == "shot" and after[1]["id"] != sh["id"]:
                tout, tout_s = transition_of.get(after[1]["id"], "cut"), transition_len.get(after[1]["id"])
            else:
                tout, tout_s = "cut", None
        src_in = (clip or {}).get("src_in", 0)                          # frames of the take given up at the start of this clip (a trim)
        focus = focus_of(sh["id"]) if sh else 0.5
        fill = fill_for(focus) if focus != 0.5 else vf_fill
        motion = take.get("motion") if take and take.get("media_kind") == "image" else None
        from .performance import drift_for
        drift = drift_for(project, sh) if motion is not None else None
        own_clip = bool(take and take.get("provider") == "own" and take.get("media_kind") != "image")
        from . import colormatch
        grade = colormatch.filter_for(d, sh["id"]) if sh else ""        # a colour correction for this shot (Colour match), applied here and never to the take itself
        if sh:                                                          # then the creative grade (Colour Studio: the film's, the scene's, the shot's, and any LUT), on top of the correction
            from . import grading
            creative = grading.filter_for(d, sh["id"], sc.get("number") if sc else None)
            grade = ",".join(x for x in (grade, creative) if x)
        key = _sha1(json.dumps([ENCODING, *([chip] if chip else []), *(["no-bframes"] if short_cut else []), grade, kind, sh and sh["id"], src, src and os.path.getmtime(src), frames, w, h, tin, tout, tin_s, tout_s, motion, own_clip, drift, parts[-1] if tin not in ("cut", "black", "white") and parts else None,
                                       sh and (sh.get("visual_prompt") or sh.get("beats")), *(["trim", src_in] if src_in else []), *(["focus", focus] if focus != 0.5 else []), *(["fit", fit] if fit != "fill" else [])], default=str).encode()).hexdigest()[:12]
        out = os.path.join(work, f"{i:04d}_{key}.mp4")
        if not os.path.exists(out):
            try:
                fades = _fades(tin, tout, frames, tin_s, tout_s)
                if src and take.get("media_kind") == "image":
                    _run(["-loop", "1", "-framerate", str(FPS), "-i", src, "-vf", ken_burns(motion, frames, w, h, drift) + (f",{grade}" if grade else "") + fades,
                          "-frames:v", str(frames), *enc, out + ".tmp.mp4"])
                elif src:
                    loop = ["-stream_loop", "-1"] if own_clip else []   # your own short clip repeats to fill the shot
                    hold = "" if own_clip else ",tpad=stop_mode=clone:stop=-1"   # a take shorter than its shot holds its last frame
                    cut_in = f",trim=start_frame={src_in},setpts=PTS-STARTPTS" if src_in else ""     # frame-exact, counted on the film's own 24 frames, not a time that could land half a frame off
                    _run([*loop, "-i", src, "-vf", fill + cut_in + (f",{grade}" if grade else "") + hold + fades, "-frames:v", str(frames), *enc, out + ".tmp.mp4"])
                else:
                    img = out + ".png"
                    if sh:
                        slate(img, w, h, sh, sc)
                    else:
                        from PIL import Image
                        Image.new("RGB", (w, h), (0, 0, 0)).save(img)
                    _run(["-loop", "1", "-framerate", str(FPS), "-i", img, "-vf", f"setsar=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                          "-frames:v", str(frames), *enc, out + ".tmp.mp4"])
                    os.remove(img)
                if tin not in ("cut", "black", "white") and parts:   # dissolve, wipe, slide, whip or zoom from the end of the previous shot
                    _enter(parts[-1], out + ".tmp.mp4", frames, enc, tin, tin_s, w, h)
                _check_frames(out + ".tmp.mp4", frames)
                os.replace(out + ".tmp.mp4", out)
            except RuntimeError as e:                     # say which shot and which file, not only what ffmpeg said
                if not src:
                    raise
                raise SystemExit(f"Shot {sh['id']} could not be put into the film: its file {os.path.basename(src)} can't be read (it may be damaged). "
                                 f"Choose another take for that shot, or make it again, then export. ({e})")
        rendered += 1 if src else 0
        if sh:
            at = (base + sum(s[3] for s in segments[:i])) / FPS
            vo_items.append({"shot": sh["id"], "start": at, "end": at + frames / FPS, "lead": float(sh.get("dialogue_lead") or 0.0), "tail": float(sh.get("dialogue_tail") or 0.0), "offset": src_in / FPS})
        if src and sh and take.get("media_kind") != "image" and take.get("provider") != "own" and not (clip or {}).get("muted"):
            start = (base + sum(s[3] for s in segments[:i])) / FPS      # the shot's place on the whole song, in whole frames like its picture
            mix_items.append({"shot": sh["id"], "start": start, "end": start + frames / FPS, "take": take, "offset": src_in / FPS})
        parts.append(out)

    emit(event="progress", stage="adding the song", progress=0.93)
    listfile = os.path.join(work, "concat.txt")
    with open(listfile, "w", encoding="utf-8") as f:
        for p in parts:
            f.write(f"file '{p.replace(os.sep, '/')}'\n")
    title = "".join(c for c in project.get("title", "FilmCrafter") if c.isalnum() or c in " -_").strip() or "FilmCrafter"
    stamp = time.strftime("%Y-%m-%d %H%M")
    status = "" if rendered == sum(1 for s in segments if s[0] == "shot") else " (draft)"
    out_path = os.path.join(d, "exports", *(["animatic"] if animatic else []), f"{title} - {preset['label'].split(' ')[0]} - {stamp}{status}.mp4")
    if win:
        out_path = os.path.join(d, "exports", "previews", f"preview {win[0]:.1f}-{win[1]:.1f} s {stamp}.mp4")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    song = os.path.join(d, project.get("song", "song.wav"))
    sound = {}
    from . import shotsound   # the song plus any of the shots' own sound the person has switched on (a native-dialogue scene: only the shots' own sound)
    emit(event="progress", stage="mixing the sound", progress=0.92)
    mixed = shotsound.mix_track(d, mix_items, duration, None if native else song, os.path.join(work, "mix.wav"))
    if mixed:
        sound, song = mixed, mixed["path"]
    from . import voiceover                                   # the person's own recorded voices are laid on the film: they, not the video model's sound, are heard
    voiced = voiceover.mix_into(d, song, vo_items, duration, os.path.join(work, "voiced.wav"))
    if voiced:
        song = voiced["path"]
    planned = None
    try:                                                      # the planned soundscape (approved audio cues) is laid on top; a film with none is not touched
        from . import audiomix
        emit(event="progress", stage="adding the planned sound", progress=0.945)
        planned = audiomix.mix_cues(d, song, _shot_ranges(vo_items), duration, os.path.join(work, "cues.wav"))
        if planned and planned.get("path"):
            song = planned["path"]
    except SystemExit:
        raise
    except Exception as e:                                    # never lose the film over its extra sound: say so and carry on with the soundtrack as it was
        planned = {"error": f"The planned sound could not be mixed ({type(e).__name__}); the film was made without it."}
    length = sum(s[3] for s in segments) / FPS if win else duration
    vin = ["-f", "concat", "-safe", "0", "-i", listfile]
    still_spans: list[tuple[float, float]] = []               # where a picture cutaway stands still on purpose (told to the export check)
    if edited and _editing.Q.broll_tracks(cut) and not animatic:           # the film's cutaways, laid over the assembled picture (broll_compose.py: the same for the finished film and every preview)
        from . import broll_compose
        emit(event="progress", stage="laying B-roll over the film", progress=0.925)
        assembled = os.path.join(work, f"assembled_{_sha1(json.dumps([parts, base]).encode()).hexdigest()[:10]}.mp4")
        if not os.path.exists(assembled):
            _run([*vin, "-c:v", "copy", assembled + ".tmp.mp4"])
            os.replace(assembled + ".tmp.mp4", assembled)
        composed = broll_compose.compose(d, cut, assembled, w, h, FPS, base, sum(s[3] for s in segments), work, enc, _run, edit_notes)
        still_spans = [(L["f0"] / FPS, (L["f0"] + L["frames"]) / FPS) for L in broll_compose.layers(d, cut, base, sum(s[3] for s in segments), [], FPS) if L["kind"] == "still"]
        if composed != assembled:
            vin = ["-i", composed]
    elif edited and _editing.Q.broll_tracks(cut):
        edit_notes.append("The animatic (stills only) is made without B-roll.")
    with safeio.staged(out_path, out_path + ".part.mp4") as part:   # B-roll from the integration, the guarded write from 0.63.0
        _run(vin + (["-ss", f"{base / FPS:.4f}"] if win else []) + ["-i", song,
              "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k",
              "-t", f"{length:.3f}", "-movflags", "+faststart", part])
    from . import overlays   # on-screen text, drawn over the finished picture (one more pass, only when there is any)
    from . import captions
    # `clean` draws no on-screen text and no captions; the captions file is still written and nothing in the project is switched off
    if not clean and (any(o.get("enabled", True) for o in overlays.load(d)) or captions.load(d)["enabled"]):
        emit(event="progress", stage="adding on-screen text", progress=0.97)
    ov = {"count": 0, "captions": 0} if clean else overlays.burn(d, out_path, w, h, FPS, length, origin=base / FPS, safe_bottom=_presets.delivery_safe_bottom(d) if portrait else 0.0)
    if win:                                    # cut the assembled pieces down to exactly the part asked for
        cut = out_path + ".cut.mp4"
        _run(["-ss", f"{win[0] - base / FPS:.4f}", "-i", out_path, "-t", f"{win[1] - win[0]:.3f}", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p",
              "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", cut])
        os.replace(cut, out_path)
        emit(event="progress", stage="done", progress=1.0)
        return {"path": out_path, "preset": preset["label"], "width": w, "height": h, "fps": FPS, "duration": win[1] - win[0], "window": list(win), "shots": 0, "rendered": 0, "draft": True,
                "loudness": measure_loudness(out_path),
                "overlays": ov.get("count", 0), "captions": ov.get("captions", 0), "subtitles": None, "preview": True, **({"edit_notes": edit_notes} if edit_notes else {}), **({"overlay_error": ov["error"]} if ov.get("error") else {})}
    srt = captions.write_srt(d, out_path)
    loud = measure_loudness(out_path)
    shot_count = sum(1 for s in segments if s[0] == "shot")
    check = None
    try:                                                      # the finished file is read back once and compared with what was asked for; a check that cannot run never costs the film
        from . import exportcheck
        emit(event="progress", stage="checking the finished film", progress=0.99)
        check = exportcheck.verify(out_path, duration, fps=FPS, expect_sound=bool(song and os.path.isfile(song)), draft=rendered < shot_count, stills=still_spans)
    except Exception as e:
        check = {"ok": None, "checked": False, "findings": [{"level": "note", "what": f"The finished film could not be checked ({type(e).__name__})."}]}
    emit(event="progress", stage="done", progress=1.0)
    return {"path": out_path, "audio_source": song if song and os.path.isfile(song) else None, "fit": fit, "preset": preset["label"], "width": w, "height": h, "fps": FPS,
            "duration": duration, "shots": shot_count, "rendered": rendered, "draft": rendered < shot_count, "loudness": loud, "check": check,
            **({"voiceovers": voiced["recordings"]} if voiced else {}),
            **({"audio_cues": planned["cues"], "audio_cues_skipped": planned.get("skipped", []), "audio_ducked": planned.get("ducked", False)} if planned and planned.get("path") else {}),
            **({"audio_cues_error": planned["error"]} if planned and planned.get("error") else {}),
            **({"native_sound": sound["with_sound"], "native_silent": sound["silent"]} if sound and native else {}),
            **({"shot_sound": sound["with_sound"], "sound_layers": sound["layers"]} if sound and not native else {}),
            "overlays": ov.get("count", 0), "captions": ov.get("captions", 0), "subtitles": srt, **({"edit_notes": edit_notes} if edit_notes else {}),
            **({"overlay_error": ov["error"]} if ov.get("error") else {})}


def _shot_ranges(items: list[dict]) -> dict:
    """Where each shot sits on the film for the planned sound: from where its own time starts (a trimmed head still counts, so a cue keeps its place in the shot) to where its last clip ends."""
    out: dict = {}
    for it in items:
        lo, hi = it["start"] - float(it.get("offset") or 0.0), it["end"]
        a, b = out.get(it["shot"], (lo, hi))
        out[it["shot"]] = (min(a, lo), max(b, hi))
    return out


def measure_loudness(path: str) -> dict | None:
    """How loud the finished film sounds: integrated loudness (LUFS, the unit streaming sites level to), loudness range (LU) and true peak (dBFS).
    None when the film has no sound or it is silent."""
    import re
    p = subprocess.run([ffmpeg(), "-hide_banner", "-nostats", "-i", path, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, creationflags=NO_WINDOW)
    tail = p.stderr.split("Summary:")[-1] if "Summary:" in p.stderr else ""
    num = lambda label, unit: (lambda m: float(m.group(1)) if m else None)(re.search(label + r":\s+(-?[\d.]+|-inf)\s+" + unit, tail))
    i, lra, peak = num("I", "LUFS"), num("LRA", "LU"), num("Peak", "dBFS")
    if i is None or i < -69:                                  # -70 is what the meter reads for silence
        return None
    return {"lufs": round(i, 1), "range_lu": round(lra, 1) if lra is not None else None, "true_peak_db": round(peak, 1) if peak is not None else None}


def _check_frames(path: str, want: int) -> None:
    """Guard against off-by-one-frame drift, which would accumulate into lost sync."""
    p = subprocess.run([ffmpeg(), "-hide_banner", "-i", path, "-map", "0:v:0", "-c", "copy", "-f", "null", "-"],
                       capture_output=True, text=True, creationflags=NO_WINDOW)
    import re
    m = re.findall(r"frame=\s*(\d+)", p.stderr)
    got = int(m[-1]) if m else want
    if got != want:
        raise RuntimeError(f"Segment has {got} frames, expected {want}.")


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(prog="filmcrafter-export")
    p.add_argument("project")
    p.add_argument("--preset", choices=list(PRESETS), default="youtube")
    p.add_argument("--window", help="start,end in seconds: export only that part (a preview)")
    from . import deliver
    p.add_argument("--quality", choices=list(deliver.profiles()["qualities"]), help="the delivery quality: small, medium, large (the film as made) or master (ProRes with lossless sound)")
    p.add_argument("--audio", choices=list(deliver.profiles()["audio"]), help="the sound quality of the delivery file (its own choice, whatever the picture's quality)")
    p.add_argument("--platform", choices=list(deliver.profiles()["platforms"]), help="a platform's profile (youtube, tiktok, reels...): its frame shape and quality, unless you give them")
    p.add_argument("--fit", choices=["fill", "blur"], default="fill", help="fill: crop to the frame; blur: keep the whole picture over a blurred copy")
    p.add_argument("--clean", action="store_true", help="leave out all on-screen text and captions; the project is not changed")
    p.add_argument("--focus", type=float, default=0.5, help="where a crop sits sideways, 0 (left) to 1 (right)")
    a = p.parse_args(argv)
    try:
        win = tuple(float(x) for x in a.window.split(",")) if a.window else None
        if win and len(win) != 2:
            raise SystemExit("Give the preview as start,end in seconds.")
        if not 0.0 <= a.focus <= 1.0:
            raise SystemExit("The crop position must be between 0 and 1.")
        quality, preset = a.quality, a.preset
        if a.platform:
            prof = deliver.platform(a.platform, preset_for((_read(os.path.join(a.project, "project.json"), {}) or {}).get("aspect_ratio")))
            quality = quality or prof["quality"]
            preset = prof["preset"] if "--preset" not in argv else preset
        try:
            result = build(a.project, "preview" if win and preset == "youtube" else preset, win, fit=a.fit, focus=a.focus, clean=a.clean)
        except RuntimeError:
            from . import hwenc
            if not hwenc.wanted():
                raise
            os.environ["PF_HW_ENCODE"] = "0"       # a chip that fails part-way: make the whole film again on the processor, never a mix of the two
            emit(event="progress", stage="the video chip stopped, using the processor", progress=0.01)
            result = build(a.project, "preview" if win and preset == "youtube" else preset, win, fit=a.fit, focus=a.focus, clean=a.clean)
        if (quality or a.audio) and not win and preset not in ("animatic", "preview"):
            emit(event="progress", stage="making the delivery file", progress=0.995)
            try:
                result["delivery"] = deliver.make(result["path"], result.get("audio_source"), quality or "large", a.audio, result["duration"])
            except Exception as e:                             # noqa: BLE001  (the film itself is made: a failed delivery file does not undo that)
                result["delivery_error"] = f"The {quality or 'large'} file could not be made ({type(e).__name__}: {e}). The film itself is fine."
        emit(event="result", data=result)
    except SystemExit as e:
        emit(event="error", message=str(e))
        return 1
    except Exception as e:
        emit(event="error", message=__import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
