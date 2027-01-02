"""Typed tools an AI agent can use on ONE film, under one rule: it can look, and it can PROPOSE. It cannot change the film, spend money, sign anything or decide on its own proposals.

  read     looks and writes nothing (besides the call log)
  propose  files a proposal (what, why, what would change) for the filmmaker to approve or reject in Agent Studio. Nothing about the film changes until they approve.

There is deliberately no tool that queues a render or generation, changes the spending agreement, reserves money, applies or rejects a proposal, deletes anything, or takes a file path. The film is
fixed when the server starts. Approving goes through the same engine functions the app uses (shots, coverage, editing), so there is one behaviour and one undo history for the cut.
A proposal remembers what it was made from; if that has changed, approving it is refused and it is marked stale. Text written by an agent is data: it is limited, stored and shown, never run or
followed.

  python -m filmcrafter_engine.agenttools serve <film> [--actor agent:name]       an MCP server on stdin/stdout (tools only)
  python -m filmcrafter_engine.agenttools tools                                    the tools, as JSON
  python -m filmcrafter_engine.agenttools call <film> <tool> --data '{...}'        one call, as an agent
  python -m filmcrafter_engine.agenttools list|apply|reject <film> --data '{...}'  the filmmaker's side (the app uses these)
"""
from __future__ import annotations

import argparse
import base64
import contextlib
import hashlib
import io
import json
import os
import re
import sys
import time

from . import agreements as A
from . import coverage as C
from . import editing as ED
from . import grading as G
from . import paidops as P
from . import safeio
from . import shots as S
from .setkit import arrange as SA
from .setkit import common as SC
from .setkit import worldlock as WL

PROTOCOL = "2025-06-18"
PROTOCOLS = ("2025-06-18", "2025-03-26", "2024-11-05")
MAX_PENDING = 100
MAX_KEPT = 500
MAX_ARGS_BYTES = 20_000
MAX_LINE = 1_000_000
LOG_MAX = 1_000_000
ACTOR = re.compile(r"[A-Za-z0-9_.\-: ]{1,40}")


def _path(d: str) -> str:
    return os.path.join(d, "agent", "proposals.json")


def _film(d: str) -> dict:
    m = safeio.read_json(os.path.join(d, "film.json"), None)
    if not isinstance(m, dict) or "story" not in m:
        raise SystemExit("That isn't a FilmCrafter film.")
    return m


def _load(d: str) -> dict:
    raw = safeio.read_json(_path(d), None)
    if not isinstance(raw, dict) or not isinstance(raw.get("proposals"), list):
        return {"schema": 1, "next": 1, "proposals": []}
    return raw


def _log(d: str, **row) -> None:
    try:
        p = os.path.join(d, "agent", "log.jsonl")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        if os.path.exists(p) and os.path.getsize(p) > LOG_MAX:
            os.replace(p, p + ".old")
        with open(p, "a", encoding="utf-8") as f:
            f.write(json.dumps({"at": int(time.time()), **row}, ensure_ascii=False) + "\n")
    except OSError:
        pass                                     # the log never stops the work


@contextlib.contextmanager
def _quiet():
    """Engine calls print progress lines; on a protocol stream those would corrupt it."""
    with contextlib.redirect_stdout(io.StringIO()):
        yield


def _render_dir(d: str) -> str:
    return os.path.join(d, "render")


def _hash(value) -> str:
    return hashlib.sha1(json.dumps(value, sort_keys=True, ensure_ascii=False).encode("utf-8"), usedforsecurity=False).hexdigest()[:12]


def _text(v, n: int) -> str:
    return " ".join(str(v).split())[:n]


# ---------------------------------------------------------------- reading

def _t_summary(d: str, a: dict) -> dict:
    m = _film(d)
    v = S.view(d)
    return {"title": m.get("title"), "shots": len(v["shots"]), "seconds": v["seconds"], "scenes": v["scenes"]}


# What an agent can do about each open item; everything else is the filmmaker's, in the place the app's own "Next" button opens.
HELP = {"fix": ["get_shot", "propose_shot_change"], "export": ["get_cut", "get_coverage"]}
WHERE = {"shots": "Shots", "portraits": "Cast & World", "voice": "Make > Voices", "make": "Make (the price is shown first)", "soundplan": "Shots > Sound plan", "export": "Export"}


def _t_next(d: str, a: dict) -> dict:
    """The same list and the same next step as the line under the film's title, with who does it."""
    from . import readiness
    _film(d)
    r = readiness.report(d)

    def told(i: dict) -> dict:
        tools = HELP.get(i["step"], [])
        return {"step": i["step"], "what": i["what"], "why": i["why"], **({"shot": i["shot"]} if i.get("shot") else {}), "who": "agent" if tools else "filmmaker",
                **({"tools": tools} if tools else {}), "where_in_the_app": WHERE.get(i["go"], i["go"])}
    return {"ready": r["ready"], "next": told(r["next"]) if r["next"] else None, "also_open": [told(i) for i in r["items"] if i is not r["next"]][:20],
            "waiting_for_the_filmmaker": [p["summary"] for p in listing(d)["pending"]][:20], "not_read": r["unread"]}


def _t_shots(d: str, a: dict) -> dict:
    rows = S.view(d)["shots"]
    if a.get("scene") is not None:
        rows = [s for s in rows if s["scene"] == a["scene"]]
    return {"shots": rows[:200]}


def _t_shot(d: str, a: dict) -> dict:
    return S.get_shot(d, a["shot"])


def _t_coverage(d: str, a: dict) -> dict:
    return C.state(d)


def _t_cut(d: str, a: dict) -> dict:
    g = ED.get(_render_dir(d))
    return {k: g[k] for k in ("stored", "sequence", "sources", "unplaced", "orphans")}


def _t_spending(d: str, a: dict) -> dict:
    return A.status(d, save=False)


# ---------------------------------------------------------------- proposing: each returns (summary, changes, basis, stored arguments)

def _shot_basis(d: str, sid: str) -> str:
    return _hash(S.get_shot(d, sid)["shot"])


FIELDS = {"title": None, "story_purpose": None, "action": None, "framing": "camera", "angle": "camera", "movement": "camera", "lens": "camera", "duration": "generation"}


def _p_shot_fields(d: str, a: dict):
    sid = a["shot"]
    c = S.get_shot(d, sid)["shot"]
    changes = []
    for k, group in FIELDS.items():
        if k not in a:
            continue
        was = c[group][k] if group else c[k]
        if a[k] != was:
            changes.append({"field": k, "from": was, "to": a[k]})
    if not changes:
        raise SystemExit("Nothing in that proposal would change the shot.")
    for ch in changes:                                                  # the same limits the app has, checked now so a bad proposal is never filed
        allowed = {"framing": S.FRAMING, "angle": S.ANGLE, "movement": S.MOVEMENT, "lens": S.LENS}.get(ch["field"])
        if allowed and ch["to"] not in allowed:
            raise SystemExit(f"Choose a {ch['field']} from the list: {', '.join(allowed)}.")
    return f"Change shot {sid}", changes, _shot_basis(d, sid), a


def _a_shot_fields(d: str, a: dict):
    patch: dict = {}
    for k, group in FIELDS.items():
        if k in a:
            if group:
                patch.setdefault(group, {})[k] = a[k]
            else:
                patch[k] = a[k]
    S.set_fields(d, a["shot"], patch)
    return f"Shot {a['shot']} changed."


def _p_coverage(d: str, a: dict):
    st = C.state(d)
    p = next((x for x in st["proposals"] if x["id"] == a["proposal"]), None)
    if p is None:
        raise SystemExit("That coverage suggestion is not offered. Read the coverage first.")
    if p["blocked"]:
        raise SystemExit(p["blocked"])
    return (f"Add a shot to scene {p['scene']}: {p['title']}", [{"field": "new shot", "from": "", "to": f"{p['draft']['camera']['framing']}, about {p['draft']['generation']['duration']} s"}],
            p["basis"], a)


def _a_coverage(d: str, a: dict, basis: str):
    r = C.accept(d, a["proposal"], basis)
    return f"Added {r['added']}. It has no picture and is not in the cut until you place it."


def _cut_basis(d: str) -> str:
    g = ED.get(_render_dir(d))
    return _hash([g["sequence"], [s["id"] for s in g["sources"]]])


def _p_broll(d: str, a: dict):
    g = ED.get(_render_dir(d))
    src = next((s for s in g["sources"] if s["id"] == a["source"]), None)
    if src is None or not any(t["id"] == a["track"] and t.get("role") == "broll" for t in g["sequence"]["tracks"]):
        raise SystemExit("Name an existing B-roll track and source (read the cut first). Adding files and tracks is the filmmaker's to do.")
    return (f"Lay '{src['name']}' over the film", [{"field": f"track {a['track']}", "from": "", "to": f"{src['name']} from {a['start']:g} s for {a['duration']:g} s"}], _cut_basis(d), a)


def _a_broll(d: str, a: dict):
    ED.edit(_render_dir(d), "broll_place", {"track": a["track"], "source": a["source"], "start": a["start"], "duration": a["duration"]})
    return "Placed. Undo in the Cut bar takes it back."


def _p_marker(d: str, a: dict):
    return (f"Put a marker at {a['at']:g} s", [{"field": "marker", "from": "", "to": _text(a["name"], 60)}], _cut_basis(d), a)


def _a_marker(d: str, a: dict):
    ED.edit(_render_dir(d), "marker_set", {"at": a["at"], "name": _text(a["name"], 60)})
    return "Marker placed. Undo in the Cut bar takes it back."


# ---------------------------------------------------------------- 3D sets

def _t_sets(d: str, a: dict) -> dict:
    return {"sets": [{k: s.get(k) for k in ("id", "name", "version", "locked")} for s in WL.list_sets(d)["sets"]]}


def _t_set(d: str, a: dict) -> dict:
    return SA.describe(d, a["set"])


def _t_see(d: str, a: dict) -> dict:
    s = WL._load(d, a["set"])
    cam = SA._find(s, a["camera"], ("cameras",))[1]["id"] if a.get("camera") else None
    v = WL.render(d, a["set"], {"camera": cam, "people": True, "size": [768, 432], "shot": a.get("shot")}, s, "agent/set-view.png")
    return {"picture": v["file"], "camera": v["camera"], "warnings": v["warnings"]}


def _set_basis(d: str, sid: str) -> str:
    return _hash([sid, WL._load(d, sid).get("version", 1)])


def _p_set(d: str, a: dict):
    p = SA.preview(d, a["set"], {"steps": a["steps"]})                # worked out now, so the agent hears at once what can't be done
    if not p["changes"]:
        raise SystemExit("It is already like that, so there is nothing to suggest.")
    name = WL._load(d, a["set"])["name"]
    return f"Change the 3D set {name}", [{"field": name, "from": "", "to": SA.in_words(c)} for c in p["changes"]], _set_basis(d, a["set"]), a


def _a_set(d: str, a: dict):
    SA.arrange(d, a["set"], {"steps": a["steps"]})
    return "The set is changed. Undo in the set builder takes it back."


def _picture(d: str, name, out) -> list[dict]:
    """The picture get_set_picture just drew, for the agent to look at. Only ever that one: the file that tool writes."""
    if name != "get_set_picture":
        return []
    with open(SC.inside(d, out["picture"]), "rb") as f:
        return [{"type": "image", "data": base64.b64encode(f.read()).decode(), "mimeType": "image/png"}]


def _s(n=200):
    return {"type": "string", "maxLength": n}


NUM = {"type": "number", "minimum": 0, "maximum": 36000}
WHY = {**_s(500), "description": "Why, in words the filmmaker will read."}


def _schema(props: dict, required: list[str]) -> dict:
    return {"type": "object", "properties": props, "required": required, "additionalProperties": False}


TOOLS: dict[str, dict] = {
    "get_next_step": {"tier": "read", "run": _t_next, "description": "Start here. What is still open on the way to a finished film, the one next step, who does it (you or the filmmaker) and with which tools, and which of your suggestions are still waiting for an answer.", "schema": _schema({}, [])},
    "get_film": {"tier": "read", "run": _t_summary, "description": "The film's title, scenes, number of shots and planned length.", "schema": _schema({}, [])},
    "list_shots": {"tier": "read", "run": _t_shots, "description": "The shot list, optionally for one scene.", "schema": _schema({"scene": {"type": "integer", "minimum": 1, "maximum": 999}}, [])},
    "get_shot": {"tier": "read", "run": _t_shot, "description": "One shot's full contract.", "schema": _schema({"shot": _s(16)}, ["shot"])},
    "get_coverage": {"tier": "read", "run": _t_coverage, "description": "What each scene may be missing, with reasons.", "schema": _schema({}, [])},
    "get_cut": {"tier": "read", "run": _t_cut, "description": "The film's cut: tracks, clips, B-roll sources.", "schema": _schema({}, [])},
    "get_spending": {"tier": "read", "run": _t_spending, "description": "The spending agreement and how much room is left. Read only: you cannot change it.", "schema": _schema({}, [])},
    "list_sets": {"tier": "read", "run": _t_sets, "description": "The film's 3D sets: places with real positions and cameras that shots can be seen from.", "schema": _schema({}, [])},
    "get_set": {"tier": "read", "run": _t_set, "description": "One 3D set in words and metres: the room, who and what stands where, the cameras, which shot uses which, and what moves during the story.",
                "schema": _schema({"set": _s(20)}, ["set"])},
    "get_set_picture": {"tier": "read", "run": _t_see, "description": "Look at a 3D set through one of its cameras (an id or name): returns a picture of it. People are plain coloured figures. `shot` shows it as it stands then.",
                "schema": _schema({"set": _s(20), "camera": _s(64), "shot": _s(16)}, ["set"])},
    "propose_set_change": {"tier": "propose", "make": _p_set, "apply": _a_set, "description": "Suggest a change to what stands in a 3D set, or to its cameras. " + SA.HOW,
                           "schema": _schema({"set": _s(20), "steps": SA.STEPS, "why": WHY}, ["set", "steps", "why"])},
    "propose_shot_change": {"tier": "propose", "make": _p_shot_fields, "apply": _a_shot_fields, "description": "Suggest changing a shot's title, purpose, action, camera words or planned length.",
                            "schema": _schema({"shot": _s(16), "title": _s(120), "story_purpose": _s(1000), "action": _s(2000), "framing": _s(40), "angle": _s(40), "movement": _s(40), "lens": _s(40),
                                               "duration": {"type": "number", "minimum": 1, "maximum": 30}, "why": WHY}, ["shot", "why"])},
    "propose_coverage_shot": {"tier": "propose", "make": _p_coverage, "apply": _a_coverage, "description": "Suggest adding the shot from one coverage suggestion (get_coverage gives the ids).",
                              "schema": _schema({"proposal": _s(20), "why": WHY}, ["proposal", "why"])},
    "propose_broll": {"tier": "propose", "make": _p_broll, "apply": _a_broll, "description": "Suggest laying an existing B-roll source on an existing B-roll track (get_cut gives both).",
                      "schema": _schema({"track": _s(10), "source": _s(10), "start": NUM, "duration": {"type": "number", "minimum": 0.1, "maximum": 3600}, "why": WHY}, ["track", "source", "start", "duration", "why"])},
    "propose_marker": {"tier": "propose", "make": _p_marker, "apply": _a_marker, "description": "Suggest a marker on the cut, for example where something should be looked at.",
                       "schema": _schema({"at": NUM, "name": _s(60), "why": WHY}, ["at", "name", "why"])},
}


def public_tools() -> list[dict]:
    note = {"read": " (read only)", "propose": " (only proposes: the filmmaker must approve)"}
    return [{"name": k, "description": v["description"] + note[v["tier"]], "inputSchema": v["schema"]} for k, v in TOOLS.items()]


def check_args(schema: dict, args) -> dict:
    """The small part of JSON Schema these tools use. Anything not asked for is refused."""
    if not isinstance(args, dict):
        raise SystemExit("The arguments must be an object.")
    if len(json.dumps(args, default=str)) > MAX_ARGS_BYTES:
        raise SystemExit("The arguments are too long.")
    props = schema["properties"]
    extra = [k for k in args if k not in props]
    if extra:
        raise SystemExit(f"Unknown argument: {', '.join(map(str, extra))[:80]}.")
    for k in schema["required"]:
        if k not in args:
            raise SystemExit(f"Missing argument: {k}.")
    for k, v in args.items():
        p = props[k]
        if p["type"] == "array":                      # the only list: a set's steps, which have a check of their own
            SA.clean(v)
            continue
        ok = {"string": isinstance(v, str), "number": isinstance(v, (int, float)) and not isinstance(v, bool), "integer": isinstance(v, int) and not isinstance(v, bool)}[p["type"]]
        if not ok or (p["type"] != "string" and v != v):
            raise SystemExit(f"{k} has to be a {p['type']}.")
        if p["type"] == "string" and len(v) > p["maxLength"]:
            raise SystemExit(f"{k} is too long (at most {p['maxLength']}).")
        if p["type"] != "string" and not p["minimum"] <= v <= p["maximum"]:
            raise SystemExit(f"{k} has to be from {p['minimum']} to {p['maximum']}.")
    return args


def call(d: str, name: str, args, actor: str = "agent") -> dict:
    """One tool call from an agent. Never changes the film."""
    _film(d)
    actor = actor if isinstance(actor, str) and ACTOR.fullmatch(actor) else "agent"
    tool = TOOLS.get(name)
    if tool is None:
        raise SystemExit("There is no such tool.")
    try:
        args = check_args(tool["schema"], args)
        with _quiet():
            if tool["tier"] == "read":
                out = tool["run"](d, args)
            else:
                out = _file(d, name, tool, args, actor)
    except SystemExit as e:
        _log(d, actor=actor, tool=name, ok=False, message=str(e)[:200])
        raise
    _log(d, actor=actor, tool=name, ok=True)
    return out


def _file(d: str, name: str, tool: dict, args: dict, actor: str) -> dict:
    why = _text(args["why"], 500)
    if not why:
        raise SystemExit("Say why.")
    core = {k: v for k, v in args.items() if k != "why"}
    with safeio.locked(_path(d)):
        book = _load(d)
        pending = [p for p in book["proposals"] if p["status"] == "pending"]
        same = next((p for p in pending if p["tool"] == name and p["args"] == core), None)
        if same:
            return {"proposed": same["id"], "duplicate": True, "message": "Already waiting for the filmmaker."}
        if len(pending) >= MAX_PENDING:
            raise SystemExit("There are already as many proposals waiting as the filmmaker can be asked to look at.")
        summary, changes, basis, stored = tool["make"](d, core)
        pid = f"P{book['next']:04d}"
        book["next"] += 1
        book["proposals"].append({"id": pid, "tool": name, "args": stored, "summary": _text(summary, 200), "changes": changes, "why": why, "actor": actor, "basis": basis,
                                  "status": "pending", "created": int(time.time()), "decided": None, "message": ""})
        if len(book["proposals"]) > MAX_KEPT:
            live = [p for p in book["proposals"] if p["status"] == "pending"]
            book["proposals"] = [p for p in book["proposals"] if p["status"] != "pending"][-(MAX_KEPT // 2):] + live
        safeio.write_json(_path(d), book, already_locked=True)
    return {"proposed": pid, "duplicate": False, "message": "Filed. Nothing has changed; the filmmaker decides."}


# ---------------------------------------------------------------- the filmmaker's side

def listing(d: str) -> dict:
    _film(d)
    rows = _load(d)["proposals"]
    return {"pending": [p for p in rows if p["status"] == "pending"], "decided": [p for p in rows if p["status"] != "pending"][-20:][::-1],
            "note": "An agent can only look and propose. Nothing changes until you approve, and no tool it has can spend money."}


def _current_basis(d: str, p: dict) -> str | None:
    if p["tool"] == "propose_shot_change":
        return _shot_basis(d, p["args"]["shot"])
    if p["tool"] == "propose_coverage_shot":
        x = next((x for x in C.state(d)["proposals"] if x["id"] == p["args"]["proposal"]), None)
        return x["basis"] if x else None
    if p["tool"] == "propose_set_change":
        return _set_basis(d, p["args"]["set"])
    return _cut_basis(d)


def decide(d: str, pid: str, approve: bool, confirmed) -> dict:
    """Approve or reject one waiting proposal. Approving needs the person's own yes."""
    _film(d)
    if approve:
        P.require_authorised(confirmed, "approve an agent's proposal")
    with safeio.locked(_path(d)):
        book = _load(d)
        p = next((x for x in book["proposals"] if x["id"] == pid), None)
        if p is None:
            raise SystemExit("That proposal is not there.")
        if p["status"] != "pending":
            raise SystemExit(f"That proposal was already {p['status']}.")
        p["decided"] = int(time.time())
        if not approve:
            p["status"] = "rejected"
        else:
            tool = TOOLS.get(p["tool"])
            try:
                with _quiet():
                    if tool is None or tool["tier"] != "propose":
                        raise SystemExit("This proposal is of a kind this version cannot apply.")
                    args = check_args({**tool["schema"], "required": [k for k in tool["schema"]["required"] if k != "why"]}, p["args"])
                    if _current_basis(d, p) != p["basis"]:
                        p["status"], p["message"] = "stale", "What it was made from has changed since, so it was not applied. Ask for it again if you still want it."
                    else:
                        p["message"] = tool["apply"](d, args, p["basis"]) if p["tool"] == "propose_coverage_shot" else tool["apply"](d, args)
                        p["status"] = "applied"
            except SystemExit as e:
                p["status"], p["message"] = "failed", str(e)[:300]
        safeio.write_json(_path(d), book, already_locked=True)
    _log(d, actor="filmmaker", tool="decide", ok=p["status"] in ("applied", "rejected"), proposal=pid, outcome=p["status"])
    return {**listing(d), "outcome": p["status"], "message": p["message"]}


# ---------------------------------------------------------------- MCP over stdin/stdout

def handle(d: str, msg, actor: str) -> dict | None:
    """One JSON-RPC message to one reply (None for a notification)."""
    if not isinstance(msg, dict) or not isinstance(msg.get("method"), str):
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Not a request."}}
    method, mid, params = msg["method"], msg.get("id"), msg.get("params") if isinstance(msg.get("params"), dict) else {}
    if mid is None:
        return None
    ok = lambda result: {"jsonrpc": "2.0", "id": mid, "result": result}
    if method == "initialize":
        asked = params.get("protocolVersion")
        return ok({"protocolVersion": asked if asked in PROTOCOLS else PROTOCOL, "capabilities": {"tools": {}}, "serverInfo": {"name": "filmcrafter", "version": "1"},
                   "instructions": "Call get_next_step first. You can read the film and propose changes. You cannot change anything, spend money or approve your own proposals."})
    if method == "ping":
        return ok({})
    if method == "tools/list":
        return ok({"tools": public_tools()})
    if method == "tools/call":
        try:
            out = call(d, str(params.get("name")), params.get("arguments") or {}, actor)
            return ok({"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False, default=str)}, *_picture(d, params.get("name"), out)], "isError": False})
        except SystemExit as e:
            return ok({"content": [{"type": "text", "text": str(e)}], "isError": True})
        except Exception as e:                    # noqa: BLE001
            return ok({"content": [{"type": "text", "text": f"The tool failed ({type(e).__name__})."}], "isError": True})
    return {"jsonrpc": "2.0", "id": mid, "error": {"code": -32601, "message": "Unknown method."}}


def serve(d: str, actor: str, inp=None, out=None) -> int:
    _film(d)
    inp, out = inp or sys.stdin, out or sys.stdout
    while True:
        line = inp.readline(MAX_LINE + 1)
        if not line:
            return 0
        if len(line) > MAX_LINE:
            return 1
        if not line.strip():
            continue
        try:
            msg = json.loads(line)
        except ValueError:
            reply = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Not JSON."}}
        else:
            reply = handle(d, msg, actor)
        if reply is not None:
            out.write(json.dumps(reply, ensure_ascii=False) + "\n")
            out.flush()


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-agenttools")
    ap.add_argument("action", choices=["serve", "tools", "call", "list", "apply", "reject"])
    ap.add_argument("film", nargs="?")
    ap.add_argument("tool", nargs="?")
    ap.add_argument("--data", default="{}")
    ap.add_argument("--actor", default="agent")
    a = ap.parse_args(argv)
    try:
        if a.action == "tools":
            res = {"tools": public_tools()}
        elif not a.film:
            raise SystemExit("Name the film folder.")
        elif a.action == "serve":
            return serve(a.film, a.actor)
        else:
            x = json.loads(a.data)
            x = x if isinstance(x, dict) else {}
            if a.action == "call":
                res = call(a.film, a.tool or "", x, a.actor)
            elif a.action == "list":
                res = listing(a.film)
            else:
                res = decide(a.film, str(x.get("id", "")), a.action == "apply", x.get("confirmed"))
        print(json.dumps({"event": "result", "data": res}, ensure_ascii=False, default=str), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
