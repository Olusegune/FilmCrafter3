"""Agent tools: an agent can read and propose, and nothing else. No tool changes the film, spends, signs or decides; hostile arguments are refused; a proposal made from something that has since
changed is not applied; only the person's own yes applies one; the MCP server speaks the protocol and nothing else."""
import hashlib
import io
import json
import os

import pytest
from PIL import Image

from filmcrafter_engine import agenttools as T, agreements as A, coverage as C, editing as ED, make, shots, story

SCRIPT = """INT. KITCHEN - MORNING

Mara pours tea.

MARA
He said he would call.

INT. HALL - DAY

Mara walks.
"""
pytestmark = pytest.mark.integration


@pytest.fixture
def film(tmp_path):
    d = story.create(str(tmp_path), "T", "screenplay", SCRIPT)["dir"]
    shots.breakdown(d)
    make.sync(d)
    return d


def tree(d, skip=("agent",)):
    out = {}
    for r, dirs, fs in os.walk(d):
        dirs[:] = [x for x in dirs if not (r == d and x in skip)]
        for f in sorted(fs):
            p = os.path.join(r, f)
            out[os.path.relpath(p, d)] = hashlib.sha1(open(p, "rb").read()).hexdigest()
    return out


def sid(film, i=0):
    return shots._index(film)["order"][i]


def propose(film, **over):
    return T.call(film, "propose_shot_change", {"shot": sid(film), "title": "Tea", "why": "clearer", **over}, "agent:test")


# ---------------------------------------------------------------- what an agent can do at all

def test_the_tool_list_is_only_reading_and_proposing():
    names = set(T.TOOLS)
    assert {v["tier"] for v in T.TOOLS.values()} == {"read", "propose"}
    assert all(n.startswith(("get_", "list_", "propose_")) for n in names)
    assert not names & {"apply", "approve", "reject", "sign", "reserve", "render", "generate", "delete", "set_shot", "propose_agreement"}
    for t in T.public_tools():
        assert t["inputSchema"]["additionalProperties"] is False and ("read only" in t["description"] or "only proposes" in t["description"])
        assert not any(k in ("path", "dir", "file", "folder", "film") for k in t["inputSchema"]["properties"])          # no tool takes a path


def test_every_read_tool_answers_and_changes_nothing(film):
    before = tree(film, skip=("agent",))
    for name, args in (("get_film", {}), ("list_shots", {"scene": 1}), ("get_shot", {"shot": sid(film)}), ("get_coverage", {}), ("get_cut", {}), ("get_spending", {})):
        assert isinstance(T.call(film, name, args), dict), name
    assert tree(film, skip=("agent",)) == before


def test_proposing_files_a_proposal_and_changes_nothing_else(film):
    before = tree(film)
    r = propose(film)
    assert r["proposed"] == "P0001" and "Nothing has changed" in r["message"]
    assert tree(film) == before
    p = T.listing(film)["pending"][0]
    assert p["changes"] == [{"field": "title", "from": p["changes"][0]["from"], "to": "Tea"}] and p["actor"] == "agent:test" and p["why"] == "clearer"


def test_the_same_proposal_is_not_filed_twice_and_there_is_a_limit(film, monkeypatch):
    propose(film)
    assert propose(film)["duplicate"] is True and len(T.listing(film)["pending"]) == 1
    monkeypatch.setattr(T, "MAX_PENDING", 1)
    with pytest.raises(SystemExit, match="already as many"):
        propose(film, title="Other")


@pytest.mark.parametrize("args,why", [
    ({"shot": "S01-01", "title": "x", "why": "w", "extra": 1}, "Unknown argument"),
    ({"shot": "S01-01", "title": 5, "why": "w"}, "has to be a string"),
    ({"shot": "S01-01", "title": "x" * 500, "why": "w"}, "too long"),
    ({"shot": "S01-01", "duration": 999, "why": "w"}, "from 1 to 30"),
    ({"shot": "S01-01", "duration": float("nan"), "why": "w"}, "has to be a number"),
    ({"shot": "S01-01", "duration": True, "why": "w"}, "has to be a number"),
    ({"shot": "S01-01", "framing": "bird", "why": "w"}, "from the list"),
    ({"shot": "../../x", "title": "x", "why": "w"}, "."),
    ({"shot": "S01-01", "why": "w"}, "Nothing in that proposal"),
    ({"shot": "S01-01", "title": "x"}, "Missing argument: why"),
    ({"shot": "S01-01", "title": "x", "why": "   "}, "Say why"),
])
def test_bad_or_hostile_arguments_are_refused_and_nothing_is_filed(film, args, why):
    before = tree(film)
    with pytest.raises(SystemExit, match=why):
        T.call(film, "propose_shot_change", args)
    assert T.listing(film)["pending"] == [] and tree(film) == before


def test_there_is_no_tool_for_anything_else_and_calls_are_logged(film):
    for name in ("apply", "sign", "queue_render", "__init__"):
        with pytest.raises(SystemExit, match="no such tool"):
            T.call(film, name, {})
    T.call(film, "get_film", {})
    rows = [json.loads(x) for x in open(os.path.join(film, "agent", "log.jsonl"), encoding="utf-8")]
    assert rows[-1]["tool"] == "get_film" and rows[-1]["ok"] is True


def test_an_agent_cannot_touch_the_agreement(film):
    A.propose(film, {"cap_usd": 10.0, "batch_max_usd": 5.0, "providers": ["fal"]})
    A.sign(film, True)
    before = open(os.path.join(film, "spend", "agreement.json"), "rb").read()
    for name, v in T.TOOLS.items():
        assert "agreement" not in name
    T.call(film, "get_spending", {})
    assert open(os.path.join(film, "spend", "agreement.json"), "rb").read() == before and A.binding(film)


# ---------------------------------------------------------------- the person's side

@pytest.mark.parametrize("confirmed", [False, None, "yes", 1])
def test_approving_needs_the_persons_own_yes(film, confirmed):
    propose(film)
    with pytest.raises(SystemExit, match="after you confirm"):
        T.decide(film, "P0001", True, confirmed)
    assert shots.get_shot(film, sid(film))["shot"]["title"] != "Tea" and len(T.listing(film)["pending"]) == 1


def test_approving_applies_once_and_rejecting_changes_nothing(film):
    propose(film)
    r = T.decide(film, "P0001", True, True)
    assert r["outcome"] == "applied" and shots.get_shot(film, sid(film))["shot"]["title"] == "Tea"
    with pytest.raises(SystemExit, match="already applied"):
        T.decide(film, "P0001", True, True)
    propose(film, title="Coffee")
    before = tree(film)
    assert T.decide(film, "P0002", False, None)["outcome"] == "rejected" and tree(film) == before


def test_a_proposal_made_from_something_that_has_changed_is_marked_stale_and_not_applied(film):
    propose(film)
    shots.set_fields(film, sid(film), {"title": "Mine"})
    r = T.decide(film, "P0001", True, True)
    assert r["outcome"] == "stale" and "not applied" in r["message"] and shots.get_shot(film, sid(film))["shot"]["title"] == "Mine"


def test_a_change_the_app_would_refuse_is_recorded_as_failed_and_changes_nothing(film):
    T.call(film, "propose_shot_change", {"shot": sid(film), "framing": "wide" if shots.get_shot(film, sid(film))["shot"]["camera"]["framing"] != "wide" else "medium", "why": "w"})
    c = shots.get_shot(film, sid(film))["shot"]
    path = shots._cpath(film, sid(film))
    c["locks"]["storyboard"] = True
    json.dump(c, open(path, "w"))
    before = open(path, "rb").read()
    r = T.decide(film, "P0001", True, True)
    assert r["outcome"] in ("failed", "stale") and open(path, "rb").read() == before


def test_a_coverage_proposal_adds_the_shot_only_when_approved(film):
    for s in shots._index(film)["order"]:
        shots.set_fields(film, s, {"camera": {"framing": "medium"}})                  # no wide anywhere: the opening-wide suggestion appears
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    n = len(shots._index(film)["order"])
    T.call(film, "propose_coverage_shot", {"proposal": p["id"], "why": "needed"})
    assert len(shots._index(film)["order"]) == n
    assert T.decide(film, "P0001", True, True)["outcome"] == "applied"
    assert len(shots._index(film)["order"]) == n + 1


def test_broll_and_marker_proposals_go_through_the_cut_and_can_be_undone(film, tmp_path):
    Image.new("RGB", (80, 45), (200, 0, 0)).save(tmp_path / "r.png")
    rd = os.path.join(film, "render")
    ED.run(rd, "source_add", {"path": str(tmp_path / "r.png")})
    track = ED.run(rd, "edit", {"op": "broll_track_add"})["sequence"]["tracks"][-1]["id"]
    T.call(film, "propose_broll", {"track": track, "source": "b1", "start": 0, "duration": 1, "why": "w"})
    with pytest.raises(SystemExit, match="existing B-roll track and source"):
        T.call(film, "propose_broll", {"track": "V9", "source": "b1", "start": 0, "duration": 1, "why": "w"})
    assert ED.get(rd)["sequence"]["tracks"][-1]["clips"] == []
    assert T.decide(film, "P0001", True, True)["outcome"] == "applied" and len(ED.get(rd)["sequence"]["tracks"][-1]["clips"]) == 1
    ED.run(rd, "undo", {})
    assert ED.get(rd)["sequence"]["tracks"][-1]["clips"] == []
    T.call(film, "propose_marker", {"at": 1, "name": "look here", "why": "w"})
    assert T.decide(film, "P0002", True, True)["outcome"] == "applied" and ED.get(rd)["sequence"]["markers"]


def test_a_tampered_proposal_file_cannot_smuggle_in_an_action(film):
    propose(film)
    p = T._path(film)
    book = json.load(open(p))
    book["proposals"][0].update(tool="get_film")
    json.dump(book, open(p, "w"))
    assert T.decide(film, "P0001", True, True)["outcome"] == "failed"
    propose(film, title="Two")
    book = json.load(open(p))
    book["proposals"][-1]["args"]["evil"] = "x"
    json.dump(book, open(p, "w"))
    assert T.decide(film, "P0002", True, True)["outcome"] == "failed" and shots.get_shot(film, sid(film))["shot"]["title"] != "Two"


# ---------------------------------------------------------------- the protocol

def test_the_mcp_server_speaks_the_protocol_and_only_answers_requests(film):
    msgs = [{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26"}}, {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "get_film", "arguments": {}}},
            {"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "apply", "arguments": {}}}, {"jsonrpc": "2.0", "id": 5, "method": "resources/list"}]
    out = io.StringIO()
    assert T.serve(film, "agent:x", io.StringIO("\n".join(json.dumps(m) for m in msgs) + "\nnot json\n"), out) == 0
    r = [json.loads(x) for x in out.getvalue().splitlines()]
    assert [x.get("id") for x in r] == [1, 2, 3, 4, 5, None]
    assert r[0]["result"]["protocolVersion"] == "2025-03-26" and len(r[1]["result"]["tools"]) == len(T.TOOLS)
    assert r[2]["result"]["isError"] is False and r[3]["result"]["isError"] is True and r[4]["error"]["code"] == -32601 and r[5]["error"]["code"] == -32700


def test_a_proposal_over_the_protocol_does_not_print_anything_that_would_break_it(film, capsys):
    out = io.StringIO()
    T.serve(film, "a", io.StringIO(json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "get_cut", "arguments": {}}}) + "\n"), out)
    assert capsys.readouterr().out == "" and len(out.getvalue().splitlines()) == 1


# ---------------------------------------------------------------- 3D sets

ROOM = {"name": "Kitchen", "width": 6, "depth": 6, "door": {"wall": "back", "place": "right"}, "pieces": [{"kind": "table", "across": 0, "depth": 3}]}


@pytest.fixture
def kitchen(film):
    from filmcrafter_engine.setkit import boxroom
    return boxroom.build(film, ROOM)


def test_an_agent_sees_a_set_in_words_and_as_a_picture_and_changes_nothing(film, kitchen):
    before = tree(film)
    assert T.call(film, "list_sets", {})["sets"][0]["name"] == "Kitchen"
    assert T.call(film, "get_set", {"set": kitchen["id"]})["room"]["back"] == 6
    r = T.handle(film, {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "get_set_picture", "arguments": {"set": kitchen["id"]}}}, "agent")["result"]
    assert r["content"][1]["type"] == "image" and tree(film) == before


def test_a_set_change_waits_for_the_person_and_an_old_one_is_not_applied(film, kitchen):
    from filmcrafter_engine.setkit import worldlock as WL
    before = tree(film)
    steps = [{"do": "add_thing", "kind": "chair", "by": "Table", "side": "right"}]
    T.call(film, "propose_set_change", {"set": kitchen["id"], "steps": steps, "why": "Somewhere to sit."})
    p = T.listing(film)["pending"][0]
    assert p["changes"] == [{"field": "Kitchen", "from": "", "to": "New: Chair"}] and tree(film) == before
    assert T.decide(film, "P0001", True, True)["outcome"] == "applied" and any(m["name"] == "Chair" for m in WL.get(film, kitchen["id"])["models"])
    T.call(film, "propose_set_change", {"set": kitchen["id"], "steps": [{"do": "remove", "what": "Chair"}], "why": "No."})
    WL.undo(film, kitchen["id"])
    assert T.decide(film, "P0002", True, True)["outcome"] == "stale"


@pytest.mark.parametrize("steps", ["x", [], [{"do": "explode"}], [{"do": "remove", "what": "Piano"}], [{"do": "put", "what": "Table", "file": "C:/x"}]])
def test_a_set_change_that_cannot_be_done_is_refused_at_once(film, kitchen, steps):
    with pytest.raises(SystemExit):
        T.call(film, "propose_set_change", {"set": kitchen["id"], "steps": steps, "why": "w"})
    assert T.listing(film)["pending"] == []


# ---------------------------------------------------------------- the golden path

def test_an_agent_is_told_the_same_next_step_as_the_person_and_who_does_it(film):
    from filmcrafter_engine import readiness
    before = tree(film)
    r, app = T.call(film, "get_next_step", {}), readiness.report(film)
    assert r["next"]["what"] == app["next"]["what"] and r["ready"] == app["ready"] and len(r["also_open"]) == len(app["items"]) - 1
    assert all(i["who"] == ("agent" if i.get("tools") else "filmmaker") for i in [r["next"], *r["also_open"]])
    assert all(t in T.TOOLS for tools in T.HELP.values() for t in tools)
    assert r["waiting_for_the_filmmaker"] == [] and tree(film) == before
    propose(film)
    assert len(T.call(film, "get_next_step", {})["waiting_for_the_filmmaker"]) == 1
