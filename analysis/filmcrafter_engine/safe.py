"""Names that come from outside (a shot id typed in the app, written by the language model or read from an imported package) are never trusted as file names or paths.

`file_part` turns any text into something that is safe inside one file name; `check_id` refuses an id that is not a plain shot or item id.
"""
from __future__ import annotations

import os
import re

ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")


def file_part(text: object, limit: int = 60) -> str:
    """Safe to put inside a file name: letters, digits, dot, dash and underscore only, never starting with a dot, never empty."""
    s = re.sub(r"[^A-Za-z0-9._-]+", "_", str(text or "")).lstrip(".")[:limit]
    return s or "x"


def file_name(name: object, limit: int = 60) -> str:
    """A safe file name that is never cut through its extension: a long name loses the end of its stem (and gains a short tag so two long names stay different), the extension stays."""
    import hashlib
    base = str(name or "")
    stem, ext = os.path.splitext(base)
    ext = "." + file_part(ext[1:], 7) if len(ext) > 1 else ""
    room = max(8, limit - len(ext))
    s = file_part(stem, 10 ** 6)
    if len(s) > room:
        s = s[:room - 7].rstrip("._-") + "-" + hashlib.sha1(stem.encode("utf-8", "replace"), usedforsecurity=False).hexdigest()[:6]
    return s + ext


def check_id(text: object, what: str = "shot") -> str:
    """The id itself when it is a plain id (S01-02, ov_1a2b3c4d), otherwise a plain refusal."""
    s = str(text or "")
    if not ID.match(s) or ".." in s:
        raise SystemExit(f"That {what} id is not valid.")
    return s


def sha1(data: bytes = b""):
    """SHA-1 for naming cache files and ids (never for anything secret): marked as not for security so scanners know it is only a fingerprint."""
    import hashlib
    return hashlib.sha1(data, usedforsecurity=False)


def inside(project: str, rel: object) -> str | None:
    """The full path of a file the project names, only if it really is inside the project folder (a project from elsewhere may name any path: an absolute one, or one that climbs out
    with ..). None otherwise."""
    import os
    if not isinstance(rel, str) or not rel or "\0" in rel:
        return None
    if rel.replace("/", "\\").startswith("\\\\"):
        return None                         # a network address: even looking at it would make Windows sign in to that computer
    if os.name != "nt" and len(rel) > 1 and rel[1] == ":" and rel[0].isalpha():
        return None                         # "C:/..." from a Windows computer: off Windows it would pass for a folder called "C:" inside the project
    base = os.path.realpath(project)
    full = os.path.realpath(os.path.join(project, rel))
    try:
        return full if os.path.commonpath([base, full]) == base and full != base else None
    except ValueError:                      # another drive
        return None
