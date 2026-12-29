"""The scene map: one layout for a scene, a camera per shot, movement that carries on, and the line checked between the right people."""
import json
import os

import pytest

from filmcrafter_engine import bible, blocking as BL, continuity, make, scenemap, shots, story

SCRIPT = """INT. KITCHEN - MORNING

Sarah pours tea. John watches from the doorway.

SARAH
He said he would call.

JOHN
Did you say something?

SARAH
No. Nothing.

JOHN
All right.
"""


@pytest.fixture
def film(tmp_path):
    d = story.create(str(tmp_path / "films"), "T", "screenplay", SCRIPT)["dir"]
    bible.seed(d)
    shots.breakdown(d)
    return d


def _planned(d):
    return [c for c in scenemap.resolve(d, make._contracts(d)) if c.get("plan")]


def _where(c, name):
    return next((p["x"], p["y"]) for p in c["plan"]["people"] if p["name"] == name)


def test_breaking_down_drafts_a_map_and_cameras_on_one_side_of_the_line(film):
    m = scenemap.load(film)["1"]
    assert sorted(m["line"]) == ["John", "Sarah"] and {p["name"] for p in m["people"]} >= {"John", "Sarah"}
    planned = _planned(film)
    assert planned and all(c["plan"]["camera"] for c in planned)
    assert BL.crossings(planned) == []
    assert len({_where(c, "Sarah") for c in planned if any(p["name"] == "Sarah" for p in c["plan"]["people"])}) == 1          # nobody drifts between shots


def test_moving_someone_on_the_map_moves_them_in_every_shot_and_a_move_carries_on(film):
    ids = [c["id"] for c in _planned(film)]
    m = scenemap.load(film)["1"]
    next(p for p in m["people"] if p["name"] == "Sarah").update({"x": 11, "y": 22})
    shots.blocking_view(film, ids[0], "map_save", m)
    assert all(_where(c, "Sarah") == (11, 22) for c in _planned(film) if any(p["name"] == "Sarah" for p in c["plan"]["people"]))
    c = shots._contract(film, ids[1])
    shots.set_fields(film, ids[1], {"plan": {**c["plan"], "moves": [{"name": "Sarah", "x": 90, "y": 40, "facing": 180}]}})
    after = {c["id"]: c for c in _planned(film)}
    for sid in ids:
        if any(p["name"] == "Sarah" for p in after[sid]["plan"]["people"]):
            assert _where(after[sid], "Sarah") == ((11, 22) if sid == ids[0] else (90, 40)), sid
    assert shots.blocking_view(film, ids[-1])["moved"] == {"Sarah": ids[1]}


def test_the_order_people_are_listed_in_changes_nothing_and_the_talking_pair_is_checked():
    room = [{"name": "Ann", "x": 30, "y": 36, "facing": 0}, {"name": "Ben", "x": 70, "y": 36, "facing": 180}]
    cam = {"x": 50, "y": 60, "aim": 270, "fov": 50}
    same = [{"id": "A", "scene": 1, "plan": {"people": room, "camera": cam}}, {"id": "B", "scene": 1, "plan": {"people": room[::-1], "camera": cam}}]
    assert BL.crossings(same) == []
    three = room + [{"name": "Cy", "x": 50, "y": 15, "facing": 90}]
    talk = [{"speaker": "BEN"}, {"speaker": "CY"}]
    other = {"x": 85, "y": 40, "aim": 190, "fov": 60}                    # crosses Ben to Cy, not Ann to Ben
    found = BL.crossings([{"id": "A", "scene": 1, "dialogue": talk, "plan": {"people": three, "camera": cam}},
                          {"id": "B", "scene": 1, "dialogue": talk, "plan": {"people": three, "camera": other}}])
    assert [x["shot"] for x in found] == ["B"] and "Ben and Cy" in found[0]["message"]


def test_a_single_is_checked_against_the_scenes_line(film):
    ids = [c["id"] for c in _planned(film)]
    shots.set_fields(film, ids[-1], {"characters": [{"name": "Sarah"}]})
    single = next(c for c in _planned(film) if c["id"] == ids[-1])
    assert len(single["plan"]["people"]) == 1
    raw = shots._contract(film, single["id"])
    a, b = single["plan"]["line"]
    x, y = BL._reflect((raw["plan"]["camera"]["x"], raw["plan"]["camera"]["y"]), a, b)
    shots.set_fields(film, single["id"], {"plan": {**raw["plan"], "camera": {**raw["plan"]["camera"], "x": x, "y": y}}})
    assert single["id"] in [f["shot"] for f in shots.blocking_view(film, ids[0])["crossings"]]


def test_a_locked_storyboard_keeps_its_plan_and_clearing_the_map_keeps_what_shots_showed(film):
    ids = [c["id"] for c in _planned(film)]
    before = {c["id"]: c["plan"]["people"] for c in _planned(film)}
    c = shots._contract(film, ids[0])
    c["plan"] = {**c["plan"], "people": before[ids[0]]}
    c["locks"]["storyboard"] = True
    shots._write(shots._cpath(film, ids[0]), c)
    m = scenemap.load(film)["1"]
    for p in m["people"]:
        p["y"] = 10
    scenemap.put(film, 1, m)
    assert _planned(film)[0]["plan"]["people"] == before[ids[0]]
    with pytest.raises(SystemExit):
        shots.blocking_view(film, ids[0], "map_save", m)
    shown = {c["id"]: c["plan"]["people"] for c in _planned(film)}
    shots.blocking_view(film, ids[1], "map_clear")
    assert scenemap.load(film) == {} and {c["id"]: c["plan"]["people"] for c in _planned(film)} == shown


def test_the_floor_plan_replaces_the_automatic_screen_sides(film):
    rd = make.sync(film)["render_dir"]
    production = json.load(open(os.path.join(rd, "production.json"), encoding="utf-8"))
    planned = [s for sc in production["scenes"] for s in sc["shots"] if s.get("floor_plan")]
    assert planned
    for s in planned:
        said = continuity.direction(rd, s)
        assert "screen-left" not in said and "screen-right" not in said
        assert any(n.startswith("Blocking as the camera sees it") for n in s["continuity_notes"])


def test_a_damaged_map_file_stops_rather_than_start_again(film):
    path = os.path.join(film, "blocking", "scenes.json")
    for name in os.listdir(os.path.dirname(path)):
        os.remove(os.path.join(os.path.dirname(path), name))
    with open(path, "w", encoding="utf-8") as f:
        f.write("{not json")
    with pytest.raises(SystemExit):
        scenemap.load(film)
    with pytest.raises(SystemExit):
        scenemap.clean("a map")


def test_saving_without_a_map_is_refused_and_the_map_stays(film):
    sid = make._contracts(film)[0]["id"]
    before = scenemap.load(film)
    with pytest.raises(SystemExit):
        shots.blocking_view(film, sid, "map_save", None)
    assert scenemap.load(film) == before
