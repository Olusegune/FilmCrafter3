"""One top-down map per scene: where everyone stands, the props, and which two people make the line of action. Set once; each shot keeps only its camera and any movement.

Saved in <film>/blocking/scenes.json. A shot's plan (blocking.py) keeps `camera`, and `moves` for people who have moved: a move holds from that shot to the end of the scene.
resolve() puts the two together for everything that reads a plan (prompts, the line check, the screen). A shot whose storyboard is locked keeps the plan saved when it was locked.
A scene without a map behaves as it did before maps. Nothing here sends anything anywhere.
"""
from __future__ import annotations

import copy
import os

from . import blocking as BL
from . import safeio
from .textcase import titled


def _path(d: str) -> str:
    return os.path.join(d, "blocking", "scenes.json")


def load(d: str) -> dict:
    """{scene number as text: map}. A damaged file stops with safeio's message rather than being written over."""
    raw = safeio.read_json(_path(d), None)
    scenes = raw.get("scenes") if isinstance(raw, dict) else None
    return {str(k): clean(v) for k, v in scenes.items() if isinstance(v, dict)} if isinstance(scenes, dict) else {}


def _save(d: str, maps: dict) -> None:
    os.makedirs(os.path.dirname(_path(d)), exist_ok=True)
    safeio.write_json(_path(d), {"schema": 1, "scenes": maps})


def clean(m) -> dict:
    if not isinstance(m, dict):
        raise SystemExit("A scene map must be an object.")
    p = BL.clean({"people": m.get("people"), "props": m.get("props")})
    names = [x["name"] for x in p["people"]]
    line = m.get("line") if isinstance(m.get("line"), list) else []
    line = list(dict.fromkeys(n for n in line if n in names))[:2]
    return {"people": p["people"], "props": p["props"], "line": line if len(line) == 2 else names[:2] if len(names) >= 2 else []}


def put(d: str, scene, m) -> None:
    """Save one scene's map, or remove it (None)."""
    maps = load(d)
    if m is None:
        maps.pop(str(scene), None)
    else:
        maps[str(scene)] = clean(m)
    _save(d, maps)


def _people_in(contract: dict) -> list[str]:
    names = [str(c.get("name") or "").strip() for c in contract.get("characters") or []]
    return [titled(n) if n.isupper() else n for n in names if n]


def _find(people: list[dict], name: str) -> dict | None:
    return next((p for p in people if p["name"].lower() == name.lower()), None)


def draft(shots: list[dict]) -> dict:
    """A first map for one scene, from its shots: who is in it (where an existing shot plan put them), its props, and the first two who speak as the line."""
    names = list(dict.fromkeys(n for c in shots for n in _people_in(c)))[:BL.MAX_PEOPLE]
    planned = []
    for c in shots:
        planned += [p for p in (c.get("plan") or {}).get("people") or [] if not _find(planned, p["name"])]
    people = BL._layout(names, {"people": planned})
    props = []
    for c in shots:
        for p in (c.get("plan") or {}).get("props") or []:
            if not _find(props, p["name"]):
                props.append(dict(p))
    for i, p in enumerate(p for c in shots for p in c.get("props") or []):
        nm = str(p.get("name") or "").strip()
        if nm and not _find(props, nm) and len(props) < BL.MAX_PROPS:
            props.append({"name": nm, "x": round(BL.W * (0.2 + 0.15 * (i % 5)), 1), "y": round(BL.H * 0.2, 1)})
    speakers = list(dict.fromkeys(str(x.get("speaker") or "").lower() for c in shots for x in c.get("dialogue") or []))
    line = [p["name"] for s in speakers for p in people if p["name"].lower() == s][:2]
    return clean({"people": people, "props": props, "line": line})


def positions(m: dict, shots: list[dict], upto: str | None = None) -> tuple[list[dict], dict]:
    """Where everyone is at shot `upto` (after its own moves and those before it), and {name: the shot that last moved them}."""
    people = [dict(p) for p in m["people"]]
    moved: dict[str, str] = {}
    for c in shots:
        for mv in (c.get("plan") or {}).get("moves") or []:
            p = _find(people, mv["name"])
            if p:
                p.update({k: mv[k] for k in ("x", "y", "facing")})
                moved[p["name"]] = c["id"]
        if c["id"] == upto:
            break
    return people, moved


def place(contract: dict, m: dict, people: list[dict]) -> list[dict]:
    """The people of one shot, where the scene has them. Someone the map doesn't know yet gets a default spot."""
    names = _people_in(contract)
    spare = BL._layout(names, {"people": people})
    return [dict(_find(people, n) or next(s for s in spare if s["name"].lower() == n.lower())) for n in names]


def with_plan(contract: dict, m: dict, people: list[dict]) -> dict:
    """The contract with its plan filled in from the scene map. A shot with no camera yet has no plan."""
    plan = contract.get("plan")
    if not plan or not plan.get("camera") or (contract.get("locks") or {}).get("storyboard"):
        return contract
    line = [dict(p) for n in m["line"] for p in [_find(people, n)] if p]
    return {**contract, "plan": {**plan, "people": place(contract, m, people), "props": copy.deepcopy(m["props"]), "line": line}}


def resolve(d: str, contracts: list[dict]) -> list[dict]:
    """Copies of the contracts, in order, with each mapped scene's layout put into the plans. Contracts of scenes without a map are returned as they are."""
    maps = load(d)
    if not maps:
        return contracts
    state: dict = {}
    out = []
    for c in contracts:
        m = maps.get(str(c.get("scene")))
        if not m:
            out.append(c)
            continue
        people = state.setdefault(c.get("scene"), [dict(p) for p in m["people"]])
        for mv in (c.get("plan") or {}).get("moves") or []:
            p = _find(people, mv["name"])
            if p:
                p.update({k: mv[k] for k in ("x", "y", "facing")})
        out.append(with_plan(c, m, people))
    return out


def draft_cameras(d: str, scene: int, shots: list[dict]) -> list[dict]:
    """For newly broken down shots: a scene map (unless the scene has one) and a camera for each shot with people, all on one side of the line. Returns the shots it gave a plan."""
    m = load(d).get(str(scene))
    if not m:
        m = draft(shots)
        if not m["people"]:
            return []
        put(d, scene, m)
    side, done = None, []
    for c in shots:
        if not _people_in(c) or c.get("plan"):
            continue
        line = [p for n in m["line"] for p in [_find(m["people"], n)] if p]
        plan = BL.suggest(c, {"people": m["people"], "props": m["props"]}, side, line)
        if len(line) == 2:
            side = side or BL.side_of(plan["camera"], line[0], line[1]) or None
        c["plan"] = plan
        done.append(c)
    return done
