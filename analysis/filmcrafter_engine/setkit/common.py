"""What every part of the set code shares: cleaning text and numbers that come from the screen, and staying inside the project's folder."""
from __future__ import annotations

import hashlib
import json
import os
import re

EXTS = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff")
MAX_FILE = 120 * 1024 * 1024
MAX_SIDE = 8192


def emit(**kw) -> None:
    try:
        print(json.dumps(kw, ensure_ascii=False), flush=True)
    except (OSError, ValueError):
        pass


def text(v, limit: int) -> str:
    return " ".join(str(v if v is not None else "").replace("\x00", "").split())[:limit]


def number(v, lo: float, hi: float, default: float) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError):
        return default
    if x != x or x in (float("inf"), float("-inf")):
        return default
    return min(hi, max(lo, x))


def inside(d: str, rel: str) -> str:
    """The full path of a file written relative to the project, refusing anything that leads outside it."""
    if not isinstance(rel, str) or "\0" in rel or rel.startswith(("/", "\\")) or ":" in rel:
        raise SystemExit("That file is not inside the project.")      # before the disk is touched: even looking at a network address makes Windows sign in to that computer
    base = os.path.realpath(d)
    full = os.path.realpath(os.path.join(d, rel))
    if not (full == base or full.startswith(base + os.sep)):
        raise SystemExit("That file is not inside the project.")
    return full


def file_part(name: object, limit: int = 30) -> str:
    """A name someone typed, as part of a file name: letters, digits, - and _ only."""
    return re.sub(r"[^\w-]+", "-", text(name, limit)).strip("-") or "view"


def mark(raw: bytes) -> str:
    """A short name for some content. Not for security."""
    return hashlib.sha1(raw, usedforsecurity=False).hexdigest()
