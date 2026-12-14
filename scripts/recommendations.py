"""Keep the signed list of recommended models (filmcrafter_engine/recommend.py) up to date. Used by the two GitHub workflows; also runs by hand.

  python scripts/recommendations.py init              write models/recommended.json from the lists built into the app (sequence 1)
  python scripts/recommendations.py propose           read the providers' public model lists; when a newer version of a model the list uses is offered, or the list
                                                      expires within 30 days, write a new version of models/recommended.json and a summary for the pull request
  python scripts/recommendations.py sign              sign models/recommended.json with RECOMMEND_SIGNING_KEY (hex), after checking it as the app will
  python scripts/recommendations.py check-published   refuse to publish a list that is not newer than the one already published

Reading the lists is free: nothing is rendered and nothing is paid. The key is read from the environment and never printed.
"""
from __future__ import annotations

import base64
import datetime as dt
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "analysis"))

from filmcrafter_engine import ed25519, recommend  # noqa: E402

FILE = os.path.join(ROOT, "models", "recommended.json")
SUMMARY = os.path.join(ROOT, "models", "proposal.md")
LIFETIME_DAYS = 90
RENEW_WITHIN_DAYS = 30
GENERIC = {"fal", "ai", "fal-ai", "edit", "image", "images", "video", "to", "text", "i2v", "t2v", "img2img", "image-to-video", "text-to-video", "standard",
           "google", "bytedance", "kwaivgi", "minimax", "openai", "wan", "v", "preview"}
TIERS = ("pro", "ultra", "max", "plus")


def load(path: str = FILE) -> dict:
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(doc: dict, path: str = FILE) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, indent=2, ensure_ascii=False)
        f.write("\n")


def built_in(today: dt.date) -> dict:
    from filmcrafter_engine.render import AUTO_LIPSYNC
    from filmcrafter_engine.routing import PREFS
    return {"schema": recommend.SCHEMA, "sequence": 1, "published": today.isoformat(), "expires": (today + dt.timedelta(days=LIFETIME_DAYS)).isoformat(),
            "min_app": "0.62.1", "notes": "", "families": {}, "lipsync": dict(AUTO_LIPSYNC),
            "prefs": {f"{m}/{k}": [[fam, list(p)] for fam, p in order] for (m, k), order in PREFS.items() if m in recommend.MODES}}


def _words(model: str) -> tuple[set[str], tuple]:
    parts = [p for p in re.split(r"[/_\-.\s]+", model.lower()) if p]
    version = tuple(int(x) for p in parts for x in re.findall(r"^v?(\d+)$", p))
    words = {p for p in parts if not re.fullmatch(r"v?\d+[a-z]?", p) and p not in GENERIC}
    return words, version


def _mode(model: str) -> set[str]:
    """What a model is given: a picture to edit, or a picture to animate. A newer model must take the same, or it cannot stand in for the old one."""
    m = model.lower()
    return {x for x, pat in (("edit", r"edit|img2img|image-to-image"), ("i2v", r"image-to-video|i2v|reference-to-video")) if re.search(pat, m)}


def newer(current: str, candidates: list[str]) -> list[str]:
    """Model ids that look like a newer version of `current`: the same name words and the same inputs, with a higher version number or a pro/ultra/max/plus tier."""
    words, ver = _words(current)
    if not words:
        return []
    out = []
    for c in candidates:
        if c == current or _mode(c) != _mode(current):
            continue
        w, v = _words(c)
        extra = w - words
        if not words <= w or extra - set(TIERS):
            continue
        if (extra and v >= ver) or (not extra and v > ver):
            out.append(c)
    return sorted(set(out))


def provider_lists() -> dict[str, list[str]]:
    """Each provider's public list of picture and video model ids (empty when it cannot be read: a list that is not there proposes nothing)."""
    from filmcrafter_engine import render
    lists: dict[str, list[str]] = {}
    try:
        lists["kie"] = [str(r["doc"]).split("/market/", 1)[-1].removesuffix(".md") for r in render._kie_index()]
    except Exception as e:
        print(f"Kie.ai list not read: {type(e).__name__}", file=sys.stderr)
    try:
        lists["fal"] = [m["model"] for k in ("image", "video") for m in render._catalog("fal", k)]
    except Exception as e:
        print(f"fal list not read: {type(e).__name__}", file=sys.stderr)
    return lists


def _name(model: str) -> str:
    """A readable name from a model id: fal-ai/nano-banana-2/edit -> Nano Banana 2."""
    keep = [seg for seg in model.split("/") if seg.lower() not in GENERIC and not set(re.split(r"[-_.]", seg.lower())) <= GENERIC]
    return " ".join(w.capitalize() if not re.search(r"\d", w) else w for w in re.split(r"[-_\s]+", " ".join(keep or [model]))).strip()[:60]


def _family_id(model: str, taken: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", _name(model).lower()).strip("-")[:36] or "model"
    fid, n = base, 2
    while fid in taken:
        fid, n = f"{base[:33]}-{n}", n + 1
    return fid


def propose(doc: dict, lists: dict[str, list[str]], today: dt.date) -> tuple[dict | None, str]:
    """A new version of `doc` and a summary, or (None, why not). Newer models go first in the order of the family they would replace; the people reviewing the pull
    request decide whether they really are better."""
    from filmcrafter_engine.router import FAMILIES
    fams = {**FAMILIES, **doc.get("families", {})}
    new = json.loads(json.dumps(doc))
    found = []
    for key, order in doc.get("prefs", {}).items():
        mode, _, kind = key.partition("/")
        additions = []
        for fam, provs in order:
            for p in provs:
                cur = (fams.get(fam) or {}).get(p)
                for cand in newer(cur, lists.get(p, [])) if cur else []:
                    known = next((fid for fid, f in {**fams, **new["families"]}.items() if f.get(p) == cand), None)
                    fid = known or _family_id(cand, set(fams) | set(new["families"]))
                    if not known:
                        new["families"][fid] = {"label": _name(cand), "kind": kind, p: cand}
                    if all(fid != a[0] for a in additions) and all(fid != o[0] for o in order):
                        additions.append([fid, [p]])
                        found.append(f"- **{key}**: `{p}` `{cand}` (newer than `{cur}`)")
        if additions:
            new["prefs"][key] = additions + order
    from filmcrafter_engine.render import AUTO_LIPSYNC
    for p, cur in {**AUTO_LIPSYNC, **doc.get("lipsync", {})}.items():          # lip-sync: one model per provider, the newest version replaces it
        cands = newer(cur, lists.get(p, []))
        if cands:
            best = max(cands, key=lambda c: _words(c)[1])
            new.setdefault("lipsync", {})[p] = best
            found.append(f"- **lip-sync**: `{p}` `{best}` (newer than `{cur}`)")
    expiring = dt.date.fromisoformat(doc["expires"]) - today <= dt.timedelta(days=RENEW_WITHIN_DAYS)
    if not found and not expiring:
        return None, "Nothing newer was found and the list does not expire soon."
    new["sequence"] = doc["sequence"] + 1
    new["published"] = today.isoformat()
    new["expires"] = (today + dt.timedelta(days=LIFETIME_DAYS)).isoformat()
    bad = recommend.problems(new)
    if bad:
        return None, "The proposal would not be valid: " + "; ".join(bad[:3])
    lines = [f"Recommended models, version {new['sequence']} (expires {new['expires']}).", ""]
    if found:
        lines += ["Newer models found in the providers' public lists, put first in Auto's order:", "", *found, "",
                  "Check each one before merging: is it really better, and what does it cost? Remove or reorder lines in `models/recommended.json` as needed.",
                  "Installed apps only offer a newer model to films that already have pictures or videos; a dearer one asks first."]
    else:
        lines += ["No newer models. This renews the list so installed apps keep using it (an expired list is ignored)."]
    lines += ["", "Merging publishes the signed list to the `models` branch; installed apps read it within a day."]
    return new, "\n".join(lines)


def _secret() -> bytes:
    raw = os.environ.get("RECOMMEND_SIGNING_KEY", "").strip()
    if not re.fullmatch(r"[0-9a-fA-F]{64}", raw):
        raise SystemExit("RECOMMEND_SIGNING_KEY is missing or is not 64 hex characters.")
    return bytes.fromhex(raw)


def sign(path: str = FILE) -> str:
    with open(path, "rb") as f:
        body = f.read()
    bad = recommend.problems(json.loads(body))
    if bad:
        raise SystemExit("models/recommended.json is not valid: " + "; ".join(bad))
    secret = _secret()
    if ed25519.public_key(secret) != recommend.PUBLIC_KEY:
        raise SystemExit("RECOMMEND_SIGNING_KEY does not match the public key built into the app.")
    sig = base64.b64encode(ed25519.sign(secret, body)).decode()
    with open(path + ".sig", "w", encoding="ascii", newline="\n") as f:
        f.write(sig + "\n")
    recommend.accept(body, sig.encode())        # exactly the check every installed app makes
    return path + ".sig"


def check_published(path: str = FILE) -> None:
    import requests
    doc = load(path)
    r = requests.get(recommend.URL, timeout=15)
    if r.status_code == 404:
        print("Nothing is published yet.")
        return
    r.raise_for_status()
    live = r.json().get("sequence", 0)
    if doc["sequence"] <= live:
        raise SystemExit(f"Version {doc['sequence']} is not newer than the published version {live}: raise the sequence number.")
    print(f"Publishing version {doc['sequence']} (published: {live}).")


def main(argv: list[str]) -> int:
    action = argv[0] if argv else ""
    today = dt.date.today()
    if action == "init":
        if os.path.exists(FILE):
            raise SystemExit("models/recommended.json already exists.")
        save(built_in(today))
    elif action == "propose":
        new, summary = propose(load(), provider_lists(), today)
        out = os.environ.get("GITHUB_OUTPUT")
        if new:
            save(new)
            with open(SUMMARY, "w", encoding="utf-8", newline="\n") as f:
                f.write(summary + "\n")
        print(summary)
        if out:
            with open(out, "a", encoding="utf-8") as f:
                f.write(f"changed={'true' if new else 'false'}\n")
    elif action == "sign":
        print("Signed:", os.path.relpath(sign(), ROOT))
    elif action == "check-published":
        check_published()
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
