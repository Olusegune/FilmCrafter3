"""A box room is a set that holds from every side: the same door, window and furniture seen from the front, the sides, the far end and above. Free and local."""
import os

import numpy as np
import pytest
from PIL import Image

from filmcrafter_engine import boxroom as B
from filmcrafter_engine import make, setview as SV
from filmcrafter_engine import worldlock as WL
from tests.test_worldlock import film, shot_ids          # noqa: F401  (film is a fixture)

ROOM = {"name": "Sitting room", "width": 8, "depth": 7, "height": 3, "door": {"wall": "back", "place": "right", "colour": "#2040c0"}, "window": {"wall": "back", "place": "left"},
        "pieces": [{"kind": "table", "across": 0.5, "depth": 4.0, "colour": "#e01010"}, {"kind": "armchair", "name": "Green chair", "across": -1.8, "depth": 5.0}]}


def test_the_plan_puts_each_thing_where_it_was_asked_and_refuses_bad_input():
    room = B.plan(ROOM)
    by = {t["name"]: t for t in room["things"]}
    assert set(by) == {"Back wall", "Front wall", "Left wall", "Right wall", "Door", "Window", "Table", "Green chair"}
    assert by["Door"]["x"] > 0 > by["Window"]["x"] and by["Door"]["z"] == pytest.approx(6.96) and by["Table"]["z"] == 4.0
    assert [c["name"] for c in room["cameras"]] == ["Front", "From the left", "From the right", "Opposite side", "From the top"]
    far = B.plan({"door": {"wall": "front", "place": "left"}})["things"][-1]
    assert far["x"] > 0 and far["yaw"] == 180                       # "left" is as seen facing that wall
    wild = B.plan({"width": 999, "height": "no", "wall_colour": "red", "pieces": [{"kind": "box", "across": 500}]})
    assert wild["width"] == 30 and wild["height"] == 3 and wild["things"][0]["boxes"][0][0] == "#e7d6b8" and wild["things"][-1]["x"] == pytest.approx(14.7)
    with pytest.raises(SystemExit):
        B.plan({"pieces": [{"kind": "dragon"}]})
    with pytest.raises(SystemExit):
        B.plan({"pieces": [{"kind": "box"}] * 21})


def test_the_built_room_is_seen_from_every_side_with_its_things_in_it(film):
    s = B.build(film, ROOM)
    assert s["name"] == "Sitting room" and len(s["models"]) == 8 and len(s["cameras"]) == 5
    red = lambda a: (a[..., 0] > 0.3) & (a[..., 1] < 0.2) & (a[..., 2] < 0.2)
    make.sync(film)
    rd = make.render_dir(film)
    shot = shot_ids(film)[0]
    for cam in s["cameras"]:
        SV.camera(rd, shot, s["id"], cam["id"])
        v = SV.look_up(rd, shot)
        assert v["file"], (cam["name"], v["reason"])
        a = np.asarray(Image.open(os.path.join(rd, v["file"])).convert("RGB"), dtype=np.float32) / 255.0
        assert red(a).mean() > 0.001, f"the table is not seen from {cam['name']}"
    SV.camera(rd, shot, s["id"], s["cameras"][3]["id"])             # opposite: the door and window are behind it, and walls are never named
    assert SV.look_up(rd, shot)["unseen"] == ["Door", "Window"]


def test_the_command_line_builds_it(film, capsys):
    assert WL.main(["box_room", film, "--data", '{"name": "Cell", "width": 3, "depth": 3}']) == 0
    assert '"Cell"' in capsys.readouterr().out


def test_the_open_ceiling_is_not_a_gap_from_any_camera_and_a_box_room_never_gets_the_flat_picture_warning(film):
    s = B.build(film, ROOM)
    for cam in s["cameras"]:
        r = WL.render(film, s["id"], {"camera": cam["id"], "size": [480, 270]})
        assert not [w for w in r["warnings"] if "nothing the set has" in w or "flat pictures" in w], (cam["name"], r["warnings"])
    WL.sky_set(film, s["id"], {"top": None, "horizon": None})                       # with no ceiling or sky colour the same hole is a gap again
    r = WL.render(film, s["id"], {"camera": s["cameras"][0]["id"], "size": [480, 270]})
    assert r["uncovered"] > 0.02 and "nothing the set has" in r["warnings"][0] and "flat pictures" not in r["warnings"][0]


def test_a_wall_is_drawn_in_the_colour_that_was_chosen(film):
    """The colour went from sRGB to linear twice, so a tan wall came out dark brown."""
    s = B.build(film, {"width": 6, "depth": 5, "wall_colour": "#a98a68"})
    v = WL.render(film, s["id"], {"camera": s["cameras"][0]["id"]})
    got = Image.open(os.path.join(film, v["file"])).convert("RGB").getpixel((480, 200))
    assert all(abs(g - w) <= 25 for g, w in zip(got, (0xa9, 0x8a, 0x68))), got
