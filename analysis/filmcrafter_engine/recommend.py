"""Recommended models: which AI models "Auto" uses, published as a small signed file so installed copies move to newer models without a new app release.

  where     https://raw.githubusercontent.com/Olusegune/FilmCrafter3/models/recommended.json and recommended.json.sig (the `models` branch of the public repository)
  signed    Ed25519 over the exact bytes of recommended.json; the public key is below, the private key is a secret of the publishing workflow
  kept in   ~/.filmcrafter/ (NOT in a film and NOT with the app), with the signature, and checked again every time it is read

What the file may say: new model families (who offers them, with which model id) and, for Balanced and Premium, the order "Auto" tries them in. Nothing else.

Rules this keeps:
  * the built-in lists (routing.PREFS, router.FAMILIES) are always the fallback: no network, a bad download, a bad or missing signature, a file older than the
    one kept, an expired file, or one meant for a newer app all change nothing (and say why);
  * nothing here changes a film: which model an existing film uses, and asking before it moves to a newer one, is routing.pick's job;
  * a check runs at most once a day unless forced.

  python -m filmcrafter_engine.recommend <status|check|follow|unfollow> [--force]
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import os
import re
import sys
import time

from . import ed25519, safeio

SCHEMA = 1
URL = "https://raw.githubusercontent.com/Olusegune/FilmCrafter3/models/recommended.json"
URL_ENV = "FILMCRAFTER_RECOMMEND_URL"            # tests and staging point the check elsewhere
DIR_ENV = "FILMCRAFTER_RECOMMEND_DIR"
PUBLIC_KEY = bytes.fromhex("71ba9424629537d402e3a4c61f1c3ae2fc485fb1753db812fbe010f9a224e967")
CHECK_EVERY = 24 * 3600
MAX_BYTES = 256 * 1024
MODES = ("balanced", "premium")
KINDS = ("image", "video")
LIPSYNC_PROVIDERS = ("fal", "kie")             # the providers whose lip-sync models the render path can drive
PROVIDERS = ("fal", "kie", "google", "openai", "byteplus")
MODEL_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,159}$")
FAMILY_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")


def _dir() -> str:
    return os.environ.get(DIR_ENV) or os.path.join(os.path.expanduser("~"), ".filmcrafter")


def _paths() -> tuple[str, str, str]:
    d = _dir()
    return os.path.join(d, "recommended.json"), os.path.join(d, "recommended.json.sig"), os.path.join(d, "recommend-state.json")


def _ver(s: str) -> tuple:
    return tuple(int(x) for x in re.findall(r"\d+", s or "0")[:3])


def _date(s) -> dt.date | None:
    try:
        return dt.date.fromisoformat(str(s))
    except ValueError:
        return None


def problems(doc) -> list[str]:
    """Everything wrong with a recommendations document (empty when it can be used)."""
    from .router import FAMILIES
    if not isinstance(doc, dict):
        return ["not a JSON object"]
    out = []
    if doc.get("schema") != SCHEMA:
        out.append(f"schema is not {SCHEMA}")
    if not isinstance(doc.get("sequence"), int) or doc["sequence"] < 1:
        out.append("sequence must be a whole number from 1")
    if not _date(doc.get("published")) or not _date(doc.get("expires")):
        out.append("published and expires must be dates (YYYY-MM-DD)")
    if "min_app" in doc and not re.fullmatch(r"\d+\.\d+\.\d+", str(doc["min_app"])):
        out.append("min_app must look like 0.62.1")
    fams = doc.get("families") or {}
    if not isinstance(fams, dict):
        return out + ["families must be an object"]
    for fid, f in fams.items():
        if not FAMILY_ID.fullmatch(str(fid)) or not isinstance(f, dict):
            out.append(f"family {fid!r} is not valid")
            continue
        if not isinstance(f.get("label"), str) or not 0 < len(f["label"]) <= 60:
            out.append(f"family {fid}: label missing")
        if f.get("kind") not in KINDS:
            out.append(f"family {fid}: kind must be image or video")
        ids = {p: m for p, m in f.items() if p not in ("label", "kind")}
        if not ids:
            out.append(f"family {fid}: no provider")
        for p, m in ids.items():
            if p not in PROVIDERS or not isinstance(m, str) or not MODEL_ID.fullmatch(m):
                out.append(f"family {fid}: {p!r} is not a provider with a valid model id")
    lips = doc.get("lipsync", {})
    if not isinstance(lips, dict):
        out.append("lipsync must be an object")
    else:
        for p, m in lips.items():
            if p not in LIPSYNC_PROVIDERS or not isinstance(m, str) or not MODEL_ID.fullmatch(m):
                out.append(f"lipsync: {p!r} is not fal or kie with a valid model id")
    prefs = doc.get("prefs") or {}
    if not isinstance(prefs, dict):
        return out + ["prefs must be an object"]
    for key, order in prefs.items():
        mode, _, kind = str(key).partition("/")
        if mode not in MODES or kind not in KINDS:
            out.append(f"prefs {key!r}: use balanced/image, balanced/video, premium/image or premium/video")
            continue
        if not isinstance(order, list) or not order:
            out.append(f"prefs {key}: empty")
            continue
        for item in order:
            ok = isinstance(item, list) and len(item) == 2 and isinstance(item[1], list) and item[1]
            fam = (fams.get(item[0]) or FAMILIES.get(item[0])) if ok else None
            if not fam or fam.get("kind") != kind or not all(p in PROVIDERS for p in item[1]):
                out.append(f"prefs {key}: {item!r} is not a known {kind} family with providers")
    return out


def accept(body: bytes, sig: bytes, have: dict | None = None, today: dt.date | None = None) -> dict:
    """The document in `body` if it may replace `have`; ValueError saying why not otherwise."""
    if len(body) > MAX_BYTES:
        raise ValueError("the file is too large")
    try:
        raw = base64.b64decode(sig.strip(), validate=True)
    except ValueError:
        raise ValueError("the signature is not readable")
    if not ed25519.verify(PUBLIC_KEY, body, raw):
        raise ValueError("the signature does not match: the file was not published by FilmCrafter, or was changed")
    try:
        doc = json.loads(body.decode("utf-8"))
    except ValueError:
        raise ValueError("the file is not valid JSON")
    bad = problems(doc)
    if bad:
        raise ValueError("the file is not valid: " + "; ".join(bad[:3]))
    if _date(doc["expires"]) < (today or dt.date.today()):
        raise ValueError(f"the file expired on {doc['expires']}")
    app = os.environ.get("FILMCRAFTER_APP_VERSION")
    if app and doc.get("min_app") and _ver(app) < _ver(doc["min_app"]):
        raise ValueError(f"it is meant for FilmCrafter {doc['min_app']} or later")
    if have and doc["sequence"] < have["sequence"]:
        raise ValueError(f"it is older ({doc['sequence']}) than the one kept ({have['sequence']})")
    return doc


def current(today: dt.date | None = None) -> dict | None:
    """The kept, still valid recommendations, checked again (a file changed on this computer is ignored); None means use the built-in lists."""
    body_p, sig_p, _ = _paths()
    try:
        with open(body_p, "rb") as f:
            body = f.read()
        with open(sig_p, "rb") as f:
            sig = f.read()
        return accept(body, sig, today=today)
    except (OSError, ValueError):
        return None


def _state() -> dict:
    return safeio.read_json(_paths()[2], {}) or {}


def _save_state(s: dict) -> None:
    os.makedirs(_dir(), exist_ok=True)
    safeio.write_json(_paths()[2], s)


def _fetch(url: str) -> bytes:
    import requests
    r = requests.get(url, timeout=15, stream=True)
    r.raise_for_status()
    data = r.raw.read(MAX_BYTES + 1, decode_content=True)
    if len(data) > MAX_BYTES:
        raise ValueError("the file is too large")
    return data


def _why(e: Exception) -> tuple[str | None, bool]:
    """(what went wrong in plain words, whether the list simply has not been published yet). Not published yet is not a fault."""
    code = getattr(getattr(e, "response", None), "status_code", None)
    if code == 404:
        return None, True
    if isinstance(e, ValueError):
        return str(e)[:200], False
    name = type(e).__name__
    if code:
        return f"the download failed (the site answered {code})", False
    if "Timeout" in name or "Connection" in name:
        return "no internet connection, or the site did not answer", False
    return f"could not download the recommendations ({name})", False


def check(force: bool = False, fetch=None, now: float | None = None) -> dict:
    """Download, check and keep the recommendations (at most once a day unless forced). Never raises: a failure is reported and changes nothing."""
    now = time.time() if now is None else now
    st = _state()
    if not following() or (not force and now - st.get("checked", 0) < CHECK_EVERY):
        return status()
    url = os.environ.get(URL_ENV) or URL
    have = current()
    try:
        body = (fetch or _fetch)(url)
        sig = (fetch or _fetch)(url + ".sig")
        doc = accept(body, sig, have)
        if have and doc["sequence"] == have["sequence"]:
            st.update(checked=int(now), error=None, unpublished=False)
        else:
            body_p, sig_p, _ = _paths()
            os.makedirs(_dir(), exist_ok=True)
            with safeio.staged(sig_p) as tmp:
                with open(tmp, "wb") as f:
                    f.write(sig)
            with safeio.staged(body_p) as tmp:
                with open(tmp, "wb") as f:
                    f.write(body)
            st.update(checked=int(now), error=None, updated=int(now), unpublished=False)
    except Exception as e:      # no network, a refused file, nothing published yet: keep what was there
        why, unpublished = _why(e)
        st.update(checked=int(now), error=why, unpublished=unpublished)
    _save_state(st)
    return status()


def families() -> dict:
    """Built-in model families, with any the recommendations add or update."""
    from .router import FAMILIES
    doc = current()
    return {**FAMILIES, **((doc or {}).get("families") or {})}


def following() -> bool:
    """Settings > Recommended models. On unless switched off; off, Auto uses the lists built into this version and nothing is downloaded."""
    return _state().get("follow", True) is not False


def set_following(on: bool) -> dict:
    st = _state()
    st["follow"] = bool(on)
    _save_state(st)
    return status()


def prefs() -> dict:
    """The order Auto tries model families in, per (mode, kind): built-in, replaced where the recommendations say otherwise (when they are followed)."""
    from .routing import PREFS
    out = dict(PREFS)
    for key, order in (((current() if following() else None) or {}).get("prefs") or {}).items():
        mode, _, kind = key.partition("/")
        out[(mode, kind)] = [(fam, list(provs)) for fam, provs in order]
    return out


def lipsync() -> dict:
    """The lip-sync model per provider: built-in, replaced where the recommendations name a newer one (when they are followed)."""
    from .render import AUTO_LIPSYNC
    return {**AUTO_LIPSYNC, **((((current() if following() else None) or {}).get("lipsync")) or {})}


def reviewed(provider: str, model: str) -> bool:
    """The followed recommendations name this model (in Auto's order or for lip-sync): a person checked it before it was signed. Cheapest may then pick it
    although this version of the app has not proven it."""
    doc = current() if following() else None
    if not doc:
        return False
    if (doc.get("lipsync") or {}).get(provider) == model:
        return True
    fams = families()
    return any((fams.get(fam) or {}).get(provider) == model and provider in provs
               for order in (doc.get("prefs") or {}).values() for fam, provs in order)


def sequence() -> int:
    return (current() or {}).get("sequence", 0) if following() else 0


def _shown_error(st: dict) -> str | None:
    """0.63.0 saved every failed download as "could not download the recommendations (HTTPError)", which also covers "nothing published yet".
    Its wording is not shown again; the next check says what really happened."""
    e = st.get("error")
    if "unpublished" not in st and isinstance(e, str) and e.startswith("could not download the recommendations ("):
        return None
    return e


def status() -> dict:
    doc, st = current(), _state()
    return {"source": "published" if doc else "built-in", "sequence": (doc or {}).get("sequence", 0), "published": (doc or {}).get("published"),
            "expires": (doc or {}).get("expires"), "notes": (doc or {}).get("notes", ""), "checked": st.get("checked"), "updated": st.get("updated"),
            "error": _shown_error(st), "unpublished": bool(st.get("unpublished")) and not doc, "follow": following()}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter_engine.recommend")
    ap.add_argument("action", choices=["status", "check", "follow", "unfollow"])
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args(argv)
    res = check(force=a.force) if a.action == "check" else set_following(a.action == "follow") if a.action in ("follow", "unfollow") else status()
    print(json.dumps({"event": "result", "data": res}), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
