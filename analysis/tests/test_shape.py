"""A character's body and face shape: saved on the character, put into the prompts of the shots they are in, and nowhere else."""
import json

import pytest

from filmcrafter_engine import bible, make, render as R, story
from tests.test_stylebible import FILM_3D, field

WORDS = "Body and face proportions (target, keep the same in every view): very long legs, huge hands."


def film(tmp_path):
    d = story.create(str(tmp_path), "T", "screenplay", chr(10).join(["INT. KITCHEN - DAY", "", "SARAH", "Hello.", ""]))["dir"]
    return d, bible.upsert(d, "character", {"name": "Sarah"})["id"]


def test_a_shape_is_saved_on_the_character_and_a_natural_one_is_removed(tmp_path):
    d, cid = film(tmp_path)
    v = bible.set_shape(d, cid, {"words": "  " + WORDS + "\n", "profile": {"preset": "natural"}})
    assert v["characters"][0]["shape"] == {"schema": 1, "profile": {"preset": "natural"}, "words": WORDS}
    assert bible.set_shape(d, cid, {"words": WORDS, "profile": {"preset": "natural"}})["rev"] == v["rev"], "saving the same shape again changes nothing"
    assert bible.upsert(d, "character", {"id": cid, "role": "lead"})["characters"][0]["shape"]["words"] == WORDS, "other edits keep it"
    assert "shape" not in bible.set_shape(d, cid, {"words": "", "profile": {"preset": "natural"}})["characters"][0]


@pytest.mark.parametrize("data", [{"words": "x" * 2000, "profile": {}}, {"words": WORDS, "profile": None}, {"words": WORDS, "profile": {"a": "x" * 30000}}])
def test_a_shape_that_is_too_big_or_has_no_numbers_is_refused(tmp_path, data):
    d, cid = film(tmp_path)
    with pytest.raises(SystemExit):
        bible.set_shape(d, cid, data)


def test_the_plan_only_mentions_a_shape_when_there_is_one(tmp_path):
    d, cid = film(tmp_path)
    assert "shape" not in make._plan(d, bible.load(d), [])["characters"][0]
    bible.set_shape(d, cid, {"words": WORDS, "profile": {}})
    assert make._plan(d, bible.load(d), [])["characters"][0]["shape"] == WORDS


def test_the_prompt_of_a_shot_carries_the_shape_of_the_people_in_it_only(monkeypatch):
    man = R._finish("fal", "t/img", "Img", "image-to-image", [field("prompt", required=True)])
    sh = {"id": "S01-01", "scene": 1, "number": 1, "start": 0.0, "end": 2.0, "beats": ["She walks."], "performers": ["Sarah"], "framing": "wide", "camera_moves": [], "source_shots": ["S01-01"]}
    people = [{"name": "Sarah", "appearance": "A tall woman"}, {"name": "Tom", "appearance": "A man", "shape": "huge ears."}]
    plan = {"meta": {}, "characters": people, "scenes": [{"number": 1, "heading": "EXT.", "shots": [sh]}]}
    ask = lambda: R.compile_request(sh, {"number": 1}, plan, {"look": FILM_3D, "aspect_ratio": "16:9"}, man, [])["prompt"]
    before = ask()
    assert "Character shape" not in before and "huge ears" not in before
    people[0]["shape"] = WORDS
    after = ask()
    assert "Character shape, deliberate stylisation" in after and "very long legs, huge hands" in after and "huge ears" not in after
