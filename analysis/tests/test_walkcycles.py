"""A stored walk-cycle library: add once, use on any beat; every picture checked; a bad picture stores nothing; nothing is rendered."""
import json
import os
import tempfile

import pytest
from PIL import Image

from filmcrafter_engine import animation_studio as A, bible, choreography as C, shots, story, walkcycles as W


@pytest.fixture
def film():
    with tempfile.TemporaryDirectory() as tmp:
        d = story.create(tmp, "Studio", "screenplay", "INT. ROOM - DAY\n\nMara and Dov wait.\n\nMARA\nGo!\n\nDOV\nNo!")["dir"]
        bible.seed(d)
        shots.breakdown(d)
        yield d


def _plan(d):
    return C.generate(d, dict(animation="cartoon", scene=1, side_a=["Mara"], side_b=["Dov"], look=next(iter(A.LOOKS["cartoon"])), recipe=next(iter(A.RECIPES["cartoon"]))))


def _pics(tmp, n=4):
    out = []
    for i in range(n):
        p = os.path.join(tmp, f"w{i}.png")
        Image.new("RGB", (32, 32), (i * 40, 90, 200)).save(p)
        out.append(p)
    return out


def test_a_cycle_is_saved_in_the_film_and_listed(film, tmp_path):
    c = W.add(film, "Mara walk", "Walk", _pics(str(tmp_path)))
    lst = W.listing(film)
    assert [x["name"] for x in lst["cycles"]] == ["Mara walk"] and lst["cycles"][0]["count"] == 4 and "Strut" in lst["kinds"]
    assert all(os.path.isfile(os.path.join(film, "choreography", "drawings", n)) for n in c["frames"])


def test_the_same_name_a_bad_kind_and_too_few_or_too_many_drawings_are_refused(film, tmp_path):
    pics = _pics(str(tmp_path))
    W.add(film, "Walk", "Walk", pics)
    for args, msg in (((" walk ", "Walk", pics), "already in the library"), (("Run", "Flying", pics), "what kind"), (("One", "Walk", pics[:1]), "2 to 24"), (("", "Walk", pics), "Give the cycle a name"),
                      (("Many", "Walk", pics * 7), "2 to 24")):
        with pytest.raises(SystemExit, match=msg):
            W.add(film, *args)


def test_one_unreadable_picture_stores_no_cycle(film, tmp_path):
    pics = _pics(str(tmp_path), 3)
    bad = os.path.join(str(tmp_path), "bad.png")
    open(bad, "w").write("not a picture")
    with pytest.raises(SystemExit):
        W.add(film, "Broken", "Walk", pics + [bad])
    assert W.listing(film)["cycles"] == []


def test_using_a_cycle_fills_the_beat_and_the_board_rule_accepts_it(film, tmp_path):
    p = _plan(film)
    c = W.add(film, "Walk", "Walk", _pics(str(tmp_path)))
    out = W.use(film, p["id"], p["revision"], 1, c["id"])
    b = out["beats"][0]
    assert b["cycle"] == c["id"] and b["drawingStarts"][0] == 0 and len(b["drawings"]) == len(b["drawingStarts"]) and b["drawingStarts"][-1] < b["frames"]
    assert b["drawings"][:4] == c["frames"] and out["revision"] == p["revision"] + 1           # the loop repeats from the start
    assert A.drawings_for(film, out)[0]                                                      # the stored pictures are all still there and intact
    assert C.load(film, p["id"])["revision"] == out["revision"]


def test_a_long_beat_never_needs_more_than_48_drawings():
    idx, step = W.spread(4, 720, 1)
    assert len(idx) <= 48 and step == 15 and idx[:5] == [0, 1, 2, 3, 0]
    idx, step = W.spread(3, 10, 2)
    assert (len(idx), step) == (5, 2)


def test_a_stale_plan_a_missing_cycle_and_a_wrong_beat_are_refused_and_nothing_changes(film, tmp_path):
    p = _plan(film)
    c = W.add(film, "Walk", "Walk", _pics(str(tmp_path)))
    for args, msg in (((p["id"], p["revision"] + 1, 1, c["id"]), "latest plan"), ((p["id"], p["revision"], 1, "0123456789"), "isn't in the library"),
                      ((p["id"], p["revision"], 0, c["id"]), "Choose one"), ((p["id"], p["revision"], True, c["id"]), "Choose one")):
        with pytest.raises(SystemExit, match=msg):
            W.use(film, *args)
    assert C.load(film, p["id"])["revision"] == p["revision"] and not C.load(film, p["id"])["beats"][0].get("drawings")


def test_removing_a_cycle_leaves_the_beats_that_used_it_alone(film, tmp_path):
    p = _plan(film)
    c = W.add(film, "Walk", "Walk", _pics(str(tmp_path)))
    out = W.use(film, p["id"], p["revision"], 2, c["id"])
    W.remove(film, c["id"])
    assert W.listing(film)["cycles"] == [] and C.load(film, p["id"])["beats"][1]["drawings"] == out["beats"][1]["drawings"]
    with pytest.raises(SystemExit, match="isn't in the library"):
        W.remove(film, c["id"])


def test_odd_entries_are_ignored_and_a_damaged_file_stops_the_library_rather_than_losing_it(film, tmp_path, capsys):
    from filmcrafter_engine import safeio
    os.makedirs(os.path.join(film, "choreography"), exist_ok=True)
    path = os.path.join(film, "choreography", "cycles.json")
    open(path, "w").write('{"cycles": [{"id": "../x", "frames": []}, 5, {"id": "0123456789", "name": "ok", "kind": "Walk", "frames": ["a"]}]}')
    assert [c["id"] for c in W.load(film)["cycles"]] == ["0123456789"]
    open(path, "w").write("{broken")
    with pytest.raises(safeio.SafeIOError):
        W.load(film)
    with pytest.raises(safeio.SafeIOError):
        W.add(film, "New", "Walk", _pics(str(tmp_path)))                                       # never starts again from nothing over a damaged file
    assert any(n.startswith("cycles.json.corrupt") or "corrupt" in n for n in os.listdir(os.path.dirname(path)))
    assert W.main(["list", film]) == 1 and "damaged" in json.loads(capsys.readouterr().out)["message"]


def test_the_command_line_door(film, tmp_path, capsys):
    p = _plan(film)
    assert W.main(["add", film, "--data", json.dumps({"name": "W", "kind": "Walk", "files": _pics(str(tmp_path))})]) == 0
    cid = json.loads(capsys.readouterr().out)["data"]["id"]
    assert W.main(["use", film, "--data", json.dumps({"plan": p["id"], "revision": p["revision"], "n": 1, "id": cid})]) == 0
    assert json.loads(capsys.readouterr().out)["data"]["beats"][0]["cycle"] == cid
    assert W.main(["list", film]) == 0 and json.loads(capsys.readouterr().out)["data"]["cycles"]
    assert W.main(["remove", film, "--data", json.dumps({"id": "nope"})]) == 1
