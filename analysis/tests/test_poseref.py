"""Pose and stance pictures: attached to the shot a beat became, checked like any drawing, sent with that one shot only, and removable."""
import json
import os
import tempfile

import pytest
from PIL import Image

from filmcrafter_engine import animation_studio as A, bible, choreography as C, library, make, poseref as P, shots, story


@pytest.fixture
def film():
    with tempfile.TemporaryDirectory() as tmp:
        d = story.create(tmp, "Studio", "screenplay", "INT. ROOM - DAY\n\nMara and Dov wait.\n\nMARA\nGo!\n\nDOV\nNo!")["dir"]
        bible.seed(d)
        shots.breakdown(d)
        yield d


def _plan(d):
    p = C.generate(d, dict(animation="anime", scene=1, side_a=["Mara"], side_b=["Dov"], look=next(iter(A.LOOKS["anime"])), recipe=next(iter(A.RECIPES["anime"]))))
    return p["id"]


def _pic(tmp, name="pose.png", size=(64, 64)):
    path = os.path.join(tmp, name)
    Image.new("RGB", size, (200, 30, 30)).save(path)
    return path


def _applied(d):
    pid = _plan(d)
    C.apply(d, pid)
    make.sync(d)
    return pid


def test_a_plan_that_is_not_in_the_film_yet_has_no_shot_to_attach_to(film, tmp_path):
    pid = _plan(film)
    with pytest.raises(SystemExit, match="Add this plan to the film first"):
        P.attach(film, pid, 1, _pic(str(tmp_path)))


def test_the_picture_goes_to_that_beats_shot_only_and_says_match_the_stance_not_the_look(film, tmp_path):
    pid = _applied(film)
    rd = os.path.join(film, "render")
    sid = C.load(film, pid)["applied"][2]
    P.attach(film, pid, 3, _pic(str(tmp_path)))
    _, lib = library.load(rd)
    it = next(i for i in lib["items"] if i["id"] == f"fc-pose-{sid}")
    assert "stance only" in it["notes"] and all(os.path.exists(os.path.join(rd, f)) for f in it["files"])
    plan = json.load(open(os.path.join(rd, "production.json")))
    shot = lambda x: next(s for sc in plan["scenes"] for s in sc["shots"] if s["id"] == x)       # noqa: E731
    mine = [r["label"] for r in library.reference_files(rd, json.load(open(os.path.join(rd, "project.json"))), {**shot(sid), "scene": 1}, 1)]
    other = C.load(film, pid)["applied"][3]
    theirs = [r["label"] for r in library.reference_files(rd, json.load(open(os.path.join(rd, "project.json"))), {**shot(other), "scene": 1}, 1)]
    assert any("Pose for" in x for x in mine) and not any("Pose for" in x for x in theirs)


def test_it_survives_making_the_film_again_and_can_be_taken_away(film, tmp_path):
    pid = _applied(film)
    rd = os.path.join(film, "render")
    sid = C.load(film, pid)["applied"][0]
    P.attach(film, pid, 1, _pic(str(tmp_path)))
    make.sync(film)
    assert any(i["id"] == f"fc-pose-{sid}" for i in library.load(rd)[1]["items"])
    assert P.status(film, pid)["poseRefs"] == {"1": next(iter(P.status(film, pid)["poseRefs"].values()))}
    P.remove(film, pid, 1)
    assert not any(i["id"] == f"fc-pose-{sid}" for i in library.load(rd)[1]["items"]) and P.status(film, pid)["poseRefs"] == {}


@pytest.mark.parametrize("bad", ["missing", "text", "huge"])
def test_a_bad_picture_is_refused_and_nothing_is_attached(film, tmp_path, bad):
    pid = _applied(film)
    path = os.path.join(str(tmp_path), "x.png")
    if bad == "text":
        open(path, "w").write("not a picture")
    elif bad == "huge":
        Image.new("L", (6000, 6000)).save(path)                    # 36 megapixels
    with pytest.raises(SystemExit):
        P.attach(film, pid, 1, path)
    assert P.status(film, pid)["poseRefs"] == {}
    assert not any(str(i["id"]).startswith("fc-pose-") for i in library.load(os.path.join(film, "render"))[1]["items"])


def test_a_beat_that_is_not_in_the_plan_is_refused(film, tmp_path):
    pid = _applied(film)
    for n in (0, 10, "1", True):
        with pytest.raises(SystemExit, match="Choose one of the plan's beats"):
            P.attach(film, pid, n, _pic(str(tmp_path)))


def test_the_command_line_door(film, tmp_path, capsys):
    pid = _applied(film)
    assert P.main(["attach", film, "--data", json.dumps({"id": pid, "n": 2, "file": _pic(str(tmp_path))})]) == 0
    assert json.loads(capsys.readouterr().out)["data"]["shot"]
    assert P.main(["status", film, "--data", json.dumps({"id": pid})]) == 0 and json.loads(capsys.readouterr().out)["data"]["poseRefs"]
    assert P.main(["attach", film, "--data", json.dumps({"id": pid, "n": 99, "file": "x"})]) == 1
