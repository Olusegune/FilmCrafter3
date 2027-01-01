"""A 3D thing in a set can be moved, turned or taken away by a story event, and from the next shot on the set is seen that way. The set as built is never changed."""
import os

import pytest

from filmcrafter_engine import boxroom as B
from filmcrafter_engine import make, setcontinuity as SC, setview as SV
from filmcrafter_engine import worldlock as WL
from filmcrafter_engine import worldmath as WM
from tests.test_worldlock import film, shot_ids          # noqa: F401  (film is a fixture)

ROOM = {"name": "Room", "width": 6, "depth": 6, "height": 3, "door": {"wall": "back", "place": "right"},
        "pieces": [{"kind": "table", "across": 0, "depth": 4}, {"kind": "item", "name": "Red basket", "across": 0, "depth": 4, "lift": 0.8}]}


def test_models_follow_events_and_keep_their_place_without_them():
    models = [{"id": "m", "x": 1.0, "y": 0.8, "z": 4.0, "yaw": 0.0, "visible": True}]
    assert WM.models_at(models, [], ["a", "b"], "b") is models
    moved = WM.models_at(models, [{"model": "m", "shot": "a", "kind": "move", "to": {"y": 0.0, "facing": 90}, "state": "on the floor"}], ["a", "b"], "b")[0]
    assert (moved["y"], moved["yaw"], moved["state"]) == (0.0, 90, "on the floor") and models[0]["y"] == 0.8
    assert WM.models_at(models, [{"model": "m", "shot": "a", "kind": "remove", "to": {}}], ["a", "b"], "b")[0]["visible"] is False


def test_a_prop_moves_in_the_views_the_words_and_the_continuity_report(film):
    s = B.build(film, ROOM)
    basket = next(m for m in s["models"] if m["name"] == "Red basket")
    assert basket["y"] == 0.8
    make.sync(film)
    rd = make.render_dir(film)
    one, two = shot_ids(film)[:2]
    for shot in (one, two):
        SV.camera(rd, shot, s["id"], s["cameras"][0]["id"])
    before = SV.look_up(rd, two)
    WL.event_set(film, s["id"], {"shot": one, "model": basket["id"], "kind": "move", "to": {"x": 1.5, "y": 0, "z": 2}, "state": "on the floor"})
    after = SV.look_up(rd, two)
    assert after["fingerprint"] != before["fingerprint"] and "Red basket: on the floor" in after["words"]
    assert "Red basket: on the floor" not in SV.look_up(rd, one)["words"]            # it moves from the next shot on
    assert open(os.path.join(rd, before["file"]), "rb").read() != open(os.path.join(rd, after["file"]), "rb").read()
    rows = {r["shot"]: r for r in SC.inspect(film, s["id"])["timeline"]}
    assert [t["name"] for t in rows[two]["things"]] == ["Red basket"] and rows[two]["things"][0]["x"] == 1.5
    assert rows[one]["events"] == ["Red basket: on the floor"]
    WL.event_set(film, s["id"], {"shot": one, "model": basket["id"], "kind": "remove", "order": 1})
    gone = SV.look_up(rd, two)
    assert "Red basket is no longer there" in gone["words"] and "Red basket" not in gone["unseen"]
    assert WL.check(film, s["id"])["ok"]


def test_an_event_names_one_thing_that_is_in_the_set(film):
    s = B.build(film, ROOM)
    one = shot_ids(film)[0]
    with pytest.raises(SystemExit):
        WL.event_set(film, s["id"], {"shot": one, "model": "nope", "kind": "remove"})
    with pytest.raises(SystemExit):
        WL.event_set(film, s["id"], {"shot": one, "kind": "remove"})
