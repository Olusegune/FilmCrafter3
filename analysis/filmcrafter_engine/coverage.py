"""Coverage proposals: what a scene is missing, as plain-rule suggestions a person accepts or dismisses. Free and local; nothing is generated, queued, paid for or sent.

FilmCrafter's story is the authority: a scene's shots (shots/<id>/contract.json) are read as they stand and compared with what a director would normally want from the scene's own people, words and props:

  establishing   the scene has no wide or establishing shot
  closeup        someone with two or more lines never has a close shot of their own
  reaction       someone who is in the scene but never speaks and is never on their own
  insert         a prop the scene names is never shown as a detail
  cutin          one shot runs ten seconds or more with nothing to cut to

Every proposal says why, shows the evidence it came from, and carries a DRAFT shot (framing, people, place, props, a planned length). Accepting adds that draft as an ordinary planned shot after the right
shot, marked as edited and noted as coming from a proposal; it renders nothing and changes no existing shot, take or approval. A proposal is worked out again from the scene each time it is looked at
(nothing stale is stored); what the person decided is kept: dismissed stays out of the way until it is restored, accepted is not offered again. If the scene changed since the proposal was shown, accepting
it is refused rather than guessed at.

  python -m filmcrafter_engine.coverage <state|accept|dismiss|restore> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys

from . import safeio
from . import shots as S
from .textcase import titled

CLOSE = ("close-up", "extreme close-up")
WIDE = ("establishing", "wide")
DETAIL = ("insert", "extreme close-up")
LONG_SHOT = 10.0
PER_SCENE = 4
KINDS = ("establishing", "closeup", "reaction", "insert", "cutin")
NOTE = "Not a rule of filmmaking: a starting point from the scene's own words. Accept what helps, dismiss what does not."


def _path(d: str) -> str:
    return os.path.join(d, "coverage", "coverage.json")


def _decisions(d: str) -> dict:
    raw = safeio.read_json(_path(d), None)
    if not isinstance(raw, dict):
        return {"schema": 1, "dismissed": [], "accepted": {}}
    return {"schema": 1, "dismissed": [x for x in (raw["dismissed"] if isinstance(raw.get("dismissed"), list) else []) if isinstance(x, str)][:500], "accepted": {k: v for k, v in (raw["accepted"] if isinstance(raw.get("accepted"), dict) else {}).items() if isinstance(k, str) and isinstance(v, dict)}}


def _pid(scene: int, kind: str, subject: str) -> str:
    return hashlib.sha1(f"{scene}|{kind}|{subject.lower()}".encode(), usedforsecurity=False).hexdigest()[:10]


def _contracts(d: str) -> list[dict]:
    idx = S._index(d)
    out = []
    for sid in idx["order"]:
        c = S._read(S._cpath(d, sid))
        if isinstance(c, dict):
            out.append(c)
    return out


def _basis(shots: list[dict]) -> str:
    """What the scene's shots are, as far as coverage is concerned: a change to any of it makes an earlier proposal stale."""
    raw = json.dumps([[c["id"], c["camera"].get("framing"), [x["name"] for x in c["characters"]], [x["speaker"] for x in c["dialogue"]], [p["name"] for p in c["props"]], c["generation"]["duration"]]
                      for c in shots]).encode()
    return hashlib.sha1(raw, usedforsecurity=False).hexdigest()[:12]


def _names(c: dict) -> list[str]:
    return [x["name"] for x in c["characters"]]


def _alone(c: dict, who: str) -> bool:
    """A shot that is about this person alone: nobody else is named in it, and it is not a wide."""
    return [n.lower() for n in _names(c)] == [who.lower()] and c["camera"].get("framing") not in WIDE


def _speakers(shots: list[dict]) -> dict[str, int]:
    n: dict[str, int] = {}
    for c in shots:
        for x in c["dialogue"]:
            if x.get("speaker") and x.get("ext") != "V.O.":
                n[titled(x["speaker"])] = n.get(titled(x["speaker"]), 0) + 1
    return n


def _find(shots: list[dict], who: str) -> list[dict]:
    return [c for c in shots if who.lower() in (n.lower() for n in _names(c))]


def _draft(scene: int, base: dict, framing: str, people: list[dict], props: list[dict], purpose: str, seconds: float, title: str) -> dict:
    return {"scene": scene, "title": title, "story_purpose": purpose, "camera": {"framing": framing}, "characters": people, "props": props,
            "environment": {k: base["environment"].get(k) for k in ("id", "name", "state_id")}, "generation": {"duration": seconds}}


def _person(shots: list[dict], who: str) -> dict:
    for c in shots:
        for x in c["characters"]:
            if x["name"].lower() == who.lower():
                return {k: x.get(k) for k in ("name", "character_id", "state_id", "wardrobe_id")}
    return {"name": titled(who), "character_id": None, "state_id": None, "wardrobe_id": None}


def propose_scene(scene: int, shots: list[dict]) -> list[dict]:
    """The proposals for one scene (all of them, before decisions are applied). Pure: the same shots give the same proposals."""
    if not shots:
        return []
    first, out = shots[0], []

    def add(kind: str, subject: str, title: str, why: str, evidence: list[str], after: str | None, draft: dict) -> None:
        out.append({"id": _pid(scene, kind, subject), "scene": scene, "kind": kind, "subject": subject, "title": title, "why": why, "evidence": evidence, "after": after, "draft": draft})

    if not any(c["camera"].get("framing") in WIDE for c in shots):
        place = first["environment"].get("name") or "the place"
        add("establishing", "scene", "A wide shot to open the scene",
            f"No shot shows where we are. The scene is in {place}, and everything so far is closer than a wide.", [f"{c['id']}: {c['camera'].get('framing') or 'no framing'}" for c in shots[:6]],
            None, _draft(scene, first, "wide", [], [], f"Show where we are: {place}.", 4.0, f"Wide: {place}"))
    for who, lines in sorted(_speakers(shots).items()):
        if lines < 2:
            continue
        mine = _find(shots, who)
        if any(_alone(c, who) or (c["camera"].get("framing") in CLOSE and _names(c)[:1] and _names(c)[0].lower() == who.lower()) for c in mine):
            continue
        last = mine[-1]["id"] if mine else shots[-1]["id"]
        add("closeup", who, f"A close-up of {who}", f"{who} has {lines} lines in this scene and is never the main subject of a close or medium shot.",
            [f"{who}: {lines} lines", *[f"{c['id']}: {c['camera'].get('framing') or 'no framing'}, with {', '.join(_names(c)) or 'nobody named'}" for c in mine[:4]]], last,
            _draft(scene, first, "close-up", [_person(shots, who)], [], f"See {who}'s face as they speak.", 3.0, f"Close-up: {who}"))
    speakers = set(n.lower() for n in _speakers(shots))
    if len(speakers) >= 2:
        for who in sorted({n for c in shots for n in _names(c)}, key=str.lower):
            if who.lower() in speakers or any(_alone(c, who) or (_names(c)[:1] == [who] and c["camera"].get("framing") in CLOSE) for c in shots):
                continue
            mine = _find(shots, who)
            add("reaction", who, f"{who} reacts", f"{who} is in the scene while others talk, but is never shown on their own, so their reaction is never seen.",
                [f"{c['id']}: {c['camera'].get('framing') or 'no framing'}" for c in mine[:4]], mine[0]["id"],
                _draft(scene, first, "close-up", [_person(shots, who)], [], f"See how {who} takes it.", 2.0, f"Reaction: {who}"))
    shown = {p["name"].lower() for c in shots if c["camera"].get("framing") in DETAIL for p in c["props"]}
    for c in shots:
        for p in c["props"]:
            if p["name"].lower() in shown:
                continue
            shown.add(p["name"].lower())
            add("insert", p["name"], f"A detail shot of the {p['name']}", f"The {p['name']} is in {c['id']} but is never shown close up.", [f"{c['id']}: {c['camera'].get('framing') or 'no framing'}, props: {', '.join(x['name'] for x in c['props'])}"], c["id"],
                _draft(scene, first, "insert", [], [{"name": p["name"], "prop_id": p.get("prop_id"), "state": p.get("state", "")}], f"Show the {p['name']}.", 2.0, f"Detail: {p['name']}"))
    for c in shots:
        if c["generation"]["duration"] >= LONG_SHOT and len(shots) < 3:
            who = _names(c)[0] if _names(c) else ""
            add("cutin", c["id"], f"Something to cut to in {c['id']}", f"{c['id']} runs {c['generation']['duration']:g} seconds and the scene has only {len(shots)} shot{'s' if len(shots) != 1 else ''}, so there is nothing to cut to.",
                [f"{c['id']}: {c['generation']['duration']:g} s, {c['camera'].get('framing') or 'no framing'}"], c["id"],
                _draft(scene, first, "close-up" if who else "insert", [_person(shots, who)] if who else [], [], "A cut-in to break up the long shot.", 2.0, "Cut-in"))
    rank = {k: i for i, k in enumerate(KINDS)}
    out.sort(key=lambda p: (rank[p["kind"]], p["subject"]))
    return out


def state(d: str) -> dict:
    S._film(d)
    dec = _decisions(d)
    by_scene: dict[int, list[dict]] = {}
    for c in _contracts(d):
        by_scene.setdefault(int(c["scene"]), []).append(c)
    scenes, shown, dismissed = [], [], []
    for n in sorted(by_scene):
        shots = by_scene[n]
        basis = _basis(shots)
        props = propose_scene(n, shots)
        full = len(shots) >= S.MAX_PER_SCENE
        keep = []
        for p in props:
            p = {**p, "basis": basis, "blocked": f"This scene already has the most shots one scene holds ({S.MAX_PER_SCENE}). Take one out or merge two first." if full else ""}
            if p["id"] in dec["accepted"]:
                pass
            elif p["id"] in dec["dismissed"]:
                dismissed.append(p)
            else:
                keep.append(p)
        shown += keep[:PER_SCENE]
        scenes.append({"scene": n, "shots": len(shots), "seconds": round(sum(c["generation"]["duration"] for c in shots), 1), "basis": basis,
                       "framings": sorted({c["camera"].get("framing") or "none" for c in shots}), "more": max(0, len(keep) - PER_SCENE),
                       "grid": [{"id": c["id"], "framing": c["camera"].get("framing") or "", "people": _names(c), "seconds": c["generation"]["duration"]} for c in shots]})
    accepted = [{"id": k, **v} for k, v in dec["accepted"].items()]
    return {"scenes": scenes, "proposals": shown, "dismissed": dismissed, "accepted": accepted, "note": NOTE,
            "changes_nothing": "Looking at coverage changes nothing. Accepting adds one planned shot; no picture or video is made and no money is spent."}


def _find_proposal(d: str, pid: str, basis: str | None) -> dict:
    S._film(d)
    scene_shots: dict[int, list[dict]] = {}
    for c in _contracts(d):
        scene_shots.setdefault(int(c["scene"]), []).append(c)
    for n, shots in scene_shots.items():
        for p in propose_scene(n, shots):
            if p["id"] == pid:
                if basis is not None and basis != _basis(shots):
                    raise SystemExit("This scene changed after the proposal was shown, so nothing was added. Look at the proposals again.")
                return {**p, "shots": len(shots)}
    raise SystemExit("That proposal is not offered any more (the scene changed). Look at the proposals again.")


def accept(d: str, pid: str, basis: str | None) -> dict:
    with safeio.locked(_path(d)):
        dec = _decisions(d)
        if pid in dec["accepted"]:
            raise SystemExit("That proposal was already accepted.")
        p = _find_proposal(d, pid, basis)
        if p["shots"] >= S.MAX_PER_SCENE:
            raise SystemExit(f"This scene already has the most shots one scene holds ({S.MAX_PER_SCENE}). Take one out or merge two first.")
        after = p["after"]
        d0 = p["draft"]
        res = S.add(d, p["scene"], after)
        sid = res["id"]
        try:
            S.set_fields(d, sid, {"title": d0["title"], "story_purpose": d0["story_purpose"], "camera": d0["camera"], "characters": d0["characters"], "props": d0["props"], "environment": d0["environment"],
                                  "generation": {**d0["generation"], "notes": f"Added from a coverage proposal ({pid}). Nothing has been generated for it."}})
            if after is None:
                order = S._index(d)["order"]
                first_of_scene = next(s for s in order if S._contract(d, s)["scene"] == p["scene"])
                S.move(d, sid, order.index(first_of_scene) - order.index(sid))
        except BaseException:
            S.delete(d, sid)                                      # moved to shots/_removed, never destroyed
            raise
        dec["accepted"][pid] = {"shot": sid, "kind": p["kind"], "title": p["title"]}
        safeio.write_json(_path(d), dec, already_locked=True)
    out = state(d)
    return {**out, "added": sid, "next": f"{sid} is a planned shot with no picture yet. It is not in the cut until you place it, and nothing has been made for it."}


def decide(d: str, pid: str, dismiss: bool) -> dict:
    with safeio.locked(_path(d)):
        dec = _decisions(d)
        if dismiss:
            _find_proposal(d, pid, None)
            if pid not in dec["dismissed"]:
                dec["dismissed"].append(pid)
        else:
            if pid not in dec["dismissed"]:
                raise SystemExit("That proposal was not dismissed.")
            dec["dismissed"].remove(pid)
        safeio.write_json(_path(d), dec, already_locked=True)
    return state(d)


def run(d: str, action: str, x: dict) -> dict:
    if action == "state":
        return state(d)
    pid = x.get("id")
    if not isinstance(pid, str) or len(pid) > 20:
        raise SystemExit("Choose a proposal.")
    if action == "accept":
        return accept(d, pid, x.get("basis") if isinstance(x.get("basis"), str) else None)
    if action in ("dismiss", "restore"):
        return decide(d, pid, action == "dismiss")
    raise SystemExit("Unknown action.")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-coverage")
    ap.add_argument("action", choices=["state", "accept", "dismiss", "restore"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        print(json.dumps({"event": "result", "data": run(a.film, a.action, x if isinstance(x, dict) else {})}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
