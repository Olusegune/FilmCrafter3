"""A stylised film keeps one style across scenes: its first approved keyframe goes with each new picture as a style-only reference. Local files only."""
import json
import os

import pytest

from filmcrafter_engine import render as R

pytestmark = [pytest.mark.regression]


def shot(sid, start, people):
    return {"id": sid, "start": start, "end": start + 2, "performers": people}


@pytest.fixture
def film(tmp_path):
    d = tmp_path / "film"
    (d / "keyframes").mkdir(parents=True)
    for n in ("a", "b"):
        (d / "keyframes" / f"{n}.png").write_bytes(b"\x89PNG fake")
    plan = {"scenes": [{"number": 1, "shots": [shot("S01-01", 0, ["Ada"]), shot("S01-02", 2, ["Ada"])]},
                       {"number": 2, "shots": [shot("S02-01", 4, ["Ben"])]}]}
    (d / "keyframes.json").write_text(json.dumps({"production": {"S01-01": "project:keyframes/a.png", "S01-02": "project:keyframes/b.png"}}))
    return str(d), plan


def look(style, **kw):
    return {"look": {"style": style, **kw}}


def test_a_shot_in_another_scene_gets_the_films_first_approved_frame_as_style_only(film):
    d, plan = film
    ref = R._style_anchor_ref(d, "production", plan, "S02-01", look("feature-3d"), [])
    assert len(ref) == 1 and ref[0]["path"].endswith("a.png") and ref[0]["label"].startswith("style reference only")
    assert "do not copy its people" in ref[0]["label"]


def test_the_shot_itself_and_pictures_already_sent_are_skipped(film):
    d, plan = film
    assert R._style_anchor_ref(d, "production", plan, "S01-01", look("feature-3d"), [])[0]["path"].endswith("b.png")
    sent = [{"path": os.path.join(d, "keyframes", "a.png")}]
    assert R._style_anchor_ref(d, "production", plan, "S02-01", look("feature-3d"), sent)[0]["path"].endswith("b.png")


@pytest.mark.parametrize("project", [look("live-action"), look("auto"), look("feature-3d", anchor=False), look("feature-3d", guard=False)])
def test_not_for_real_looks_or_when_switched_off(film, project):
    d, plan = film
    assert R._style_anchor_ref(d, "production", plan, "S02-01", project, []) == []


def test_nothing_approved_yet_sends_nothing(film):
    d, plan = film
    os.remove(os.path.join(d, "keyframes.json"))
    assert R._style_anchor_ref(d, "production", plan, "S02-01", look("feature-3d"), []) == []


def test_it_is_the_first_reference_dropped_when_the_model_takes_few(film):
    from filmcrafter_engine import library
    d, plan = film
    refs = [{"label": "reference for Ben", "path": "ben.png", "media": "image", "names": ["Ben"]}] + R._style_anchor_ref(d, "production", plan, "S02-01", look("feature-3d"), [])
    kept, dropped = library.fit_to_model(refs, {"image": 1})
    assert [r["label"] for r in kept] == ["reference for Ben"] and dropped
