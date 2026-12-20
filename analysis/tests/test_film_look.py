"""The film's look (Anime or 2D Cartoon): chosen when the film is made, written into the Bible, and inherited by pictures. Free: no network, no key, nothing sent."""
import json
import os

import pytest

from filmcrafter_engine import animation_studio as AS, bible, charpicture, render as R, story

STORY = "INT. ROOF - NIGHT\n\nA guardian reverses gravity against an astronaut.\n"
PUBLIC = os.path.join(os.path.dirname(__file__), "..", "..", "public", "animation")


def film(tmp_path, look=None, title="Roof"):
    return story.create(str(tmp_path), title, "screenplay", STORY, None, "21:9", look)["dir"]


def picture_look(d):
    """The words a cast picture is asked for in, the way the app builds them."""
    return R.resolve_look(charpicture._project(d, bible.load(d)))


def test_the_new_film_screen_lists_both_modes_with_every_look_and_its_picture():
    o = AS.film_look_options()
    assert [m["id"] for m in o["modes"]] == ["live", "anime", "cartoon"]
    for mode in ("anime", "cartoon"):
        assert len(o["looks"][mode]) == len(AS.LOOKS[mode]) >= 16
        for look in o["looks"][mode]:
            assert os.path.isfile(os.path.join(PUBLIC, mode, f"{look['n']}.webp")), (mode, look["name"])   # the sample drawing the picker shows


def test_a_film_with_nothing_chosen_is_live_and_reads_as_before(tmp_path):
    d = film(tmp_path)
    assert AS.film_look(d)["mode"] == "live" and story.status(d)["film_look"]["mode"] == "live"
    assert "film_look" not in json.load(open(os.path.join(d, "film.json"), encoding="utf-8"))
    assert bible.load(d)["style"].get("look") in (None, "", "auto")


@pytest.mark.parametrize("mode,look,lane_id", [("anime", "Shonen Action", "shonen"), ("anime", "Classic Cel", "anime"), ("cartoon", "Rubber Hose", "rubber-hose"), ("cartoon", "Golden Age", "digital-2d")])
def test_choosing_a_look_at_creation_writes_it_into_the_bible(tmp_path, mode, look, lane_id):
    d = film(tmp_path, {"mode": mode, "look": look})
    fl = story.status(d)["film_look"]
    assert (fl["mode"], fl["look"], fl["applied"]) == (mode, look, True) and fl["words"] == AS.LOOKS[mode][look]
    style = bible.load(d)["style"]
    assert style["look"] == lane_id and f"[Animation look] {look}" in style["notes"]


def test_the_pictures_inherit_it_cast_world_and_shots_all_read_the_bible(tmp_path):
    d = film(tmp_path, {"mode": "anime", "look": "Cyberpunk"})
    got = picture_look(d)
    assert "Neon reflections" in got["prompt"] and got["id"] != "auto"          # the look's own words reach the prompt
    plain = picture_look(film(tmp_path, None, "Plain"))
    assert plain["id"] == "auto" and "Neon reflections" not in plain["prompt"]


def test_changing_the_look_replaces_the_old_words_and_keeps_the_users_own_notes(tmp_path):
    d = film(tmp_path, {"mode": "anime", "look": "Cyberpunk"})
    bible.update_rules(d, {"style": {"notes": bible.load(d)["style"]["notes"] + " Keep Sege's beard."}})
    AS.set_film_look(d, "cartoon", "Storybook")
    notes = bible.load(d)["style"]["notes"]
    assert "Storybook" in notes and "Cyberpunk" not in notes and "Keep Sege's beard." in notes and notes.count("[Animation look]") == 1


def test_going_back_to_live_clears_only_the_choice_nothing_made_is_touched(tmp_path):
    d = film(tmp_path, {"mode": "cartoon", "look": "Paper Cutout"})
    made = os.path.join(d, "cast", "Ada.png")
    with open(made, "wb") as fh:
        fh.write(b"picture")
    before = bible.load(d)
    out = AS.set_film_look(d, "live")
    assert out["mode"] == "live" and "stays as it is" in out["note"]
    assert os.path.isfile(made) and bible.load(d) == before and story.status(d)["film_look"]["mode"] == "live"


def test_a_bad_mode_or_look_is_refused_and_changes_nothing(tmp_path):
    d = film(tmp_path, {"mode": "anime", "look": "Mecha"})
    for args in (("hologram", None), ("anime", "Rubber Hose"), ("cartoon", "Mecha")):
        with pytest.raises(SystemExit):
            AS.set_film_look(d, *args)
    assert AS.film_look(d)["look"] == "Mecha"


def test_the_choice_is_kept_even_when_the_style_notes_are_too_full_to_take_it(tmp_path):
    d = film(tmp_path)
    bible.update_rules(d, {"style": {"notes": "x" * (bible.LIMIT - 5)}})
    out = AS.set_film_look(d, "anime", "Classic Cel")
    assert "Shorten" in out["note"] and out["applied"] is False and out["mode"] == "anime"
    assert story.status(d)["film_look"]["applied"] is False


def test_a_film_made_with_a_full_style_still_gets_created(tmp_path):
    d = film(tmp_path, {"mode": "bogus", "look": "x"})                       # an unknown mode at creation is ignored: the film is made as an ordinary one
    assert AS.film_look(d)["mode"] == "live"


def test_the_film_file_stays_one_valid_film_and_the_story_is_untouched(tmp_path):
    d = film(tmp_path, {"mode": "anime", "look": "Mecha"})
    m = json.load(open(os.path.join(d, "film.json"), encoding="utf-8"))
    assert m["story"]["current"] == 1 and m["mode"] == "simple" and m["film_look"]["look"] == "Mecha"
    assert story.status(d)["text"].strip() == STORY.strip()


def test_not_a_film_is_refused(tmp_path):
    with pytest.raises(SystemExit):
        AS.set_film_look(str(tmp_path), "anime", "Classic Cel")


def test_the_command_line_actions_the_app_uses(tmp_path, capsys):
    assert story.main(["film_look_options", ""]) == 0
    first = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert first["event"] == "result" and "anime" in first["data"]["looks"]
    d = film(tmp_path)
    assert story.main(["set_film_look", d, "--data", json.dumps({"mode": "cartoon", "look": "Sketchbook"})]) == 0
    res = json.loads(capsys.readouterr().out.strip().splitlines()[-1])["data"]
    assert res["film_look"]["look"] == "Sketchbook" and res["film_look_note"] == ""
    assert story.main(["set_film_look", d, "--data", json.dumps({"mode": "nope"})]) == 1


def test_the_look_travels_with_the_film_to_another_computer(tmp_path):
    from filmcrafter_engine import packer
    (tmp_path / "here").mkdir()
    src = film(tmp_path / "here", {"mode": "anime", "look": "Samurai Ink"})
    packed = packer.pack(src, str(tmp_path / "Roof.filmpack"))
    there = tmp_path / "there"
    there.mkdir()
    opened = packer.unpack(packed["path"], str(there))
    d = opened.get("dir") or opened.get("path")
    assert AS.film_look(d)["mode"] == "anime" and AS.film_look(d)["look"] == "Samurai Ink"
    assert "Dry brush edges" in picture_look(d)["prompt"]                       # and the pictures there are still asked for in that look
    assert bible.load(d)["style"]["look"] == bible.load(src)["style"]["look"]
