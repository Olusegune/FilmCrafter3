"""Title case for names of people and places."""
from __future__ import annotations

import re


def titled(s: str) -> str:
    """Like str.title(), but a letter after an apostrophe stays small: MAYA'S BEDROOM -> Maya's Bedroom."""
    return re.sub(r"[^\W\d_]+(?:['\u2019][^\W\d_]+)*", lambda m: _word(m.group(0)), str(s))


def _word(w: str) -> str:
    parts = re.split(r"(['\u2019])", w.lower())
    head = parts[0][:1].upper() + parts[0][1:]
    tail = "".join(parts[1:])
    # O'Brien and D'Angelo keep the capital; 's, 't, 're and the like do not
    if len(parts[0]) == 1 and len(parts) > 2 and len(parts[2]) > 2:
        tail = parts[1] + parts[2][:1].upper() + parts[2][1:] + "".join(parts[3:])
    return head + tail
