"""Export with the computer's video chip (NVIDIA, Intel, AMD or Apple) when the person asked for it.

Off unless PF_HW_ENCODE=1. Every encoder is tried on two real frames at the film's own size before it is used, so one that is listed but does
not work (no such card, an old driver, a size it cannot do) is skipped. With none, the processor does the work as before. A chip is much faster and
makes a somewhat larger file for the same look.
"""
from __future__ import annotations

import os
import subprocess
import sys

NOWIN = 0x08000000 if sys.platform == "win32" else 0
CHIPS = {   # quality settings chosen to stay close to the processor's -crf 18
    "h264_nvenc": ["-preset", "p5", "-rc", "vbr", "-cq", "20", "-b:v", "0"],
    "h264_videotoolbox": ["-q:v", "65"],
    "h264_qsv": ["-preset", "medium", "-global_quality", "20"],
    "h264_amf": ["-quality", "quality", "-rc", "cqp", "-qp_i", "19", "-qp_p", "21"],
}


def wanted() -> bool:
    return os.environ.get("PF_HW_ENCODE") == "1"


def _works(ffmpeg: str, name: str, w: int, h: int) -> bool:
    try:
        return subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", f"color=c=black:s={w}x{h}:r=24", "-frames:v", "2",
                               "-c:v", name, *CHIPS[name], "-pix_fmt", "yuv420p", "-f", "null", "-"], capture_output=True, timeout=30, creationflags=NOWIN).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def pick(ffmpeg: str, w: int, h: int) -> str | None:
    """The first chip encoder that really works at this size, or None (also when the person did not ask)."""
    if not wanted():
        return None
    return next((n for n in CHIPS if _works(ffmpeg, n, w, h)), None)


def video_args(chip: str | None, software: list[str]) -> list[str]:
    """`software` with its libx264 settings swapped for the chip's; every other setting (colour labels, pixel format, sound) is kept."""
    if not chip:
        return software
    out, i = [], 0
    while i < len(software):
        if software[i] == "-c:v":
            out += ["-c:v", chip, *CHIPS[chip]]
            i += 2
        elif software[i] in ("-preset", "-crf"):
            i += 2
        else:
            out.append(software[i])
            i += 1
    return out
