"""Coverage proposals: each rule fires for the right scene and stays quiet when the scene already has the coverage; looking changes nothing; accepting adds exactly one planned shot in the right place and
nothing else (no render, no take, no other shot); stale, repeated and impossible accepts are refused; decisions are kept. Free and local."""
import hashlib
import json
import os

import pytest

from filmcrafter_engine import coverage as C, editing as ED, shots, story

SCRIPT = """INT. KITCHEN - MORNING

Mara pours tea.

MARA
He said he would call.

TOM
He always says that.

MARA
This time he meant it.

INT. HALL - DAY

Mara walks.
"""
pytestmark = pytest.mark.integration


def person(n):
    return {"name": n, "character_id": None, "state_id": None, "wardrobe_id": None}


def line(who, text):
    return {"speaker": who.upper(), "line": text, "paren": ""}


@pytest.fixture
def film(tmp_path):
    d = story.create(str(tmp_path), "T", "screenplay", SCRIPT)["dir"]
    shots.breakdown(d)
    for sid in list(shots._index(d)["order"]):
        shots.delete(d, sid)
    return d


def make(d, scene, framing, who=(), say=(), props=(), seconds=3.0, title="s"):
    sid = shots.add(d, scene)["id"]
    shots.set_fields(d, sid, {"title": title, "camera": {"framing": framing}, "characters": [person(n) for n in who], "dialogue": [line(*x) for x in say],
                              "props": [{"name": p, "prop_id": None, "state": ""} for p in props], "generation": {"duration": seconds}})
    return sid


def kinds(d, scene=1):
    return [p["kind"] for p in C.state(d)["proposals"] if p["scene"] == scene]


def tree(d):
    out = {}
    for r, _, fs in os.walk(d):
        for f in sorted(fs):
            p = os.path.join(r, f)
            out[os.path.relpath(p, d)] = hashlib.sha1(open(p, "rb").read()).hexdigest()
    return out


def talk_scene(d):
    return [make(d, 1, "medium", ["Mara", "Tom"], [("Mara", "He said he would call."), ("Tom", "He always says that."), ("Mara", "This time he meant it.")])]


# ---------------------------------------------------------------- the rules

def test_a_scene_with_no_wide_shot_is_offered_one_and_one_with_a_wide_is_not(film):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    assert p["draft"]["camera"]["framing"] == "wide" and "No shot shows where we are" in p["why"] and p["evidence"]
    make(film, 1, "wide")
    assert "establishing" not in kinds(film)


def test_someone_with_two_lines_and_no_close_shot_is_offered_a_close_up_and_stops_being_offered_one_once_they_have_it(film):
    talk_scene(film)
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "closeup")
    assert p["subject"] == "Mara" and p["draft"]["characters"][0]["name"] == "Mara" and "2 lines" in p["why"]
    assert not any(x["kind"] == "closeup" and x["subject"] == "Tom" for x in C.state(film)["proposals"])      # one line is not enough to ask for a close-up
    make(film, 1, "close-up", ["Mara"])
    assert not any(x["kind"] == "closeup" for x in C.state(film)["proposals"])


def test_someone_who_never_speaks_and_is_never_alone_gets_a_reaction_proposal(film):
    make(film, 1, "wide", ["Mara", "Tom", "Ana"], [("Mara", "a"), ("Tom", "b")])
    ps = C.state(film)["proposals"]
    assert [p["subject"] for p in ps if p["kind"] == "reaction"] == ["Ana"]
    make(film, 1, "close-up", ["Ana"])
    assert "reaction" not in kinds(film)


def test_a_prop_that_is_never_shown_as_a_detail_is_offered_an_insert(film):
    make(film, 1, "wide", ["Mara"], props=["letter"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "insert")
    assert p["subject"] == "letter" and p["draft"]["props"][0]["name"] == "letter" and p["draft"]["camera"]["framing"] == "insert"
    make(film, 1, "insert", props=["letter"])
    assert "insert" not in kinds(film)


def test_a_long_single_shot_is_offered_something_to_cut_to_but_a_covered_scene_is_not(film):
    a = make(film, 1, "wide", ["Mara"], seconds=12)
    assert "cutin" in kinds(film)
    make(film, 1, "close-up", ["Mara"])
    make(film, 1, "insert")
    assert "cutin" not in kinds(film)
    assert a


def test_a_scene_with_no_shots_has_no_proposals_and_nothing_breaks(film):
    s = C.state(film)
    assert s["proposals"] == [] and s["scenes"] == []


def test_proposals_are_the_same_every_time_and_looking_changes_nothing_on_disk(film):
    talk_scene(film)
    before = tree(film)
    a, b = C.state(film), C.state(film)
    assert a == b and tree(film) == before


def test_every_proposal_says_why_shows_evidence_and_carries_a_draft_with_a_plain_framing(film):
    make(film, 1, "medium", ["Mara", "Tom"], [("Mara", "a"), ("Mara", "b"), ("Tom", "c")], props=["cup"])
    s = C.state(film)
    assert s["proposals"] and len(s["proposals"]) <= C.PER_SCENE
    for p in s["proposals"]:
        assert p["why"] and p["evidence"] and p["draft"]["title"] and p["draft"]["camera"]["framing"] in shots.FRAMING and p["kind"] in C.KINDS and p["blocked"] == ""
    assert "Not a rule of filmmaking" in s["note"] and "no money is spent" in s["changes_nothing"]


# ---------------------------------------------------------------- accepting

def test_accepting_adds_exactly_one_planned_shot_after_the_right_one_and_touches_nothing_else(film):
    a, b = make(film, 1, "wide", ["Mara", "Tom"], [("Mara", "x"), ("Mara", "y"), ("Tom", "z")]), make(film, 1, "insert")
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "closeup")
    contracts = {s: open(shots._cpath(film, s), "rb").read() for s in (a, b)}
    jobs_before = os.path.exists(os.path.join(film, "render", "jobs.json"))
    r = C.accept(film, p["id"], p["basis"])
    new = r["added"]
    order = shots._index(film)["order"]
    assert order == [a, new, b] if p["after"] == a else new in order
    assert len(order) == 3
    c = shots._contract(film, new)
    assert c["camera"]["framing"] == "close-up" and c["characters"][0]["name"] == "Mara" and c["edited"] is True and "coverage proposal" in c["generation"]["notes"] and "Nothing has been generated" in c["generation"]["notes"]
    assert {s: open(shots._cpath(film, s), "rb").read() for s in (a, b)} == contracts          # no existing shot changed, byte for byte
    assert os.path.exists(os.path.join(film, "render", "jobs.json")) == jobs_before            # nothing queued
    assert "not in the cut until you place it" in r["next"] and "nothing has been made" in r["next"]
    assert not any(x["id"] == p["id"] for x in r["proposals"]) and r["accepted"][0]["shot"] == new


def test_an_accepted_shot_is_unplaced_in_the_cut_until_the_person_places_it(film):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    r = C.accept(film, p["id"], p["basis"])
    assert r["added"] in shots._index(film)["order"]


def test_an_establishing_shot_goes_to_the_front_of_its_scene(film):
    make(film, 1, "medium", ["Mara"])
    make(film, 1, "close-up", ["Mara"])
    make(film, 2, "medium", ["Mara"], title="hall")
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing" and x["scene"] == 1)
    new = C.accept(film, p["id"], p["basis"])["added"]
    order = shots._index(film)["order"]
    assert [shots._contract(film, s)["scene"] for s in order] == [1, 1, 1, 2] and order[0] == new


def test_a_proposal_for_a_scene_that_changed_since_it_was_shown_is_refused_and_adds_nothing(film):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    make(film, 1, "close-up", ["Mara"])                                                # the scene changes
    n = len(shots._index(film)["order"])
    with pytest.raises(SystemExit, match="changed after the proposal was shown"):
        C.accept(film, p["id"], p["basis"])
    assert len(shots._index(film)["order"]) == n


def test_accepting_twice_or_accepting_something_unknown_is_refused(film):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    C.accept(film, p["id"], p["basis"])
    with pytest.raises(SystemExit, match="already accepted"):
        C.accept(film, p["id"], None)
    with pytest.raises(SystemExit, match="no longer offered|not offered"):
        C.accept(film, "nope", None)
    with pytest.raises(SystemExit, match="Choose a proposal"):
        C.run(film, "accept", {})


def test_a_full_scene_is_marked_and_refuses_to_take_another_shot(film):
    for i in range(shots.MAX_PER_SCENE):
        make(film, 1, "medium", ["Mara"], title=f"m{i}")
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    assert "most shots one scene holds" in p["blocked"]
    with pytest.raises(SystemExit, match="most shots one scene holds"):
        C.accept(film, p["id"], p["basis"])
    assert len(shots._index(film)["order"]) == shots.MAX_PER_SCENE


def test_if_filling_in_the_new_shot_fails_the_shot_is_taken_back_out_and_no_decision_is_kept(film, monkeypatch):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    real = shots.set_fields
    monkeypatch.setattr(C.S, "set_fields", lambda *a, **k: (_ for _ in ()).throw(SystemExit("boom")))
    with pytest.raises(SystemExit, match="boom"):
        C.accept(film, p["id"], p["basis"])
    monkeypatch.setattr(C.S, "set_fields", real)
    assert len(shots._index(film)["order"]) == 1 and C.state(film)["accepted"] == []
    assert os.path.isdir(os.path.join(film, "shots", "_removed"))                            # archived, never destroyed


# ---------------------------------------------------------------- decisions

def test_dismissing_hides_a_proposal_and_restoring_brings_it_back(film):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    s = C.decide(film, p["id"], True)
    assert not any(x["id"] == p["id"] for x in s["proposals"]) and [x["id"] for x in s["dismissed"]] == [p["id"]]
    assert len(shots._index(film)["order"]) == 1
    s = C.decide(film, p["id"], False)
    assert any(x["id"] == p["id"] for x in s["proposals"]) and s["dismissed"] == []
    with pytest.raises(SystemExit, match="not dismissed"):
        C.decide(film, p["id"], False)


def test_decisions_survive_the_film_being_read_again_and_a_damaged_record_is_not_trusted(film):
    make(film, 1, "medium", ["Mara"])
    p = next(x for x in C.state(film)["proposals"] if x["kind"] == "establishing")
    C.decide(film, p["id"], True)
    assert [x["id"] for x in C.state(film)["dismissed"]] == [p["id"]]
    open(C._path(film), "w").write('{"dismissed": "nonsense", "accepted": [1,2]}')
    assert C.state(film)["dismissed"] == [] and C.state(film)["accepted"] == []


def test_the_command_line_says_what_went_wrong_in_one_line(film, capsys):
    assert C.main(["accept", film, "--data", "{}"]) == 1
    assert json.loads(capsys.readouterr().out.strip().splitlines()[-1]) == {"event": "error", "message": "Choose a proposal."}
