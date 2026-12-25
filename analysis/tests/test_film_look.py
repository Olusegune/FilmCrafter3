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
    assert [m["id"] for m in o["modes"]] == ["live", "anime", "cartoon", "3d"]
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


def test_stylized_3d_is_a_film_look_that_uses_the_apps_own_3d_styles_and_has_no_drawn_animation_boards(tmp_path):
    from filmcrafter_engine import bible, render
    o = AS.film_look_options()["looks"]["3d"]
    assert len(o) >= 8 and all(x["words"] and ": " not in x["words"][:40] for x in o)
    d = story.create(str(tmp_path), "Fox", "idea", "A clay fox finds a lantern.", film_look={"mode": "3d", "look": "Clay-look 3D"})["dir"]
    fl = AS.film_look(d)
    assert fl["mode"] == "3d" and fl["look"] == "Clay-look 3D" and fl["applied"] and fl["name"] == "Stylized 3D"
    st = bible.load(d)["style"]
    assert st["look"] == "clay-look-3d" and "[3D look] Clay-look 3D" in st["notes"] and render.styles()["clay-look-3d"]["family"] == "3d"
    from filmcrafter_engine import choreography as C
    assert "3d" not in C.types()["recipes"] and "3d" not in C.types()["looks"]                 # the nine-beat boards are for drawn animation


def test_switching_from_stylized_3d_to_anime_takes_the_3d_note_out_and_back_again(tmp_path):
    from filmcrafter_engine import bible
    d = story.create(str(tmp_path), "Fox", "idea", "A clay fox.", film_look={"mode": "3d", "look": "Low-poly 3D"})["dir"]
    AS.set_film_look(d, "anime", "Classic Cel")
    n = bible.load(d)["style"]["notes"]
    assert "[3D look]" not in n and "[Animation look] Classic Cel" in n and AS.film_look(d)["mode"] == "anime"
    AS.set_film_look(d, "3d", "Papercraft 3D")
    n = bible.load(d)["style"]["notes"]
    assert "[Animation look]" not in n and n.count("[3D look]") == 1 and AS.film_look(d)["look"] == "Papercraft 3D"


def test_an_unknown_3d_look_is_refused_and_the_film_keeps_its_look(tmp_path):
    d = story.create(str(tmp_path), "Fox", "idea", "A fox.", film_look={"mode": "anime", "look": "Classic Cel"})["dir"]
    with pytest.raises(SystemExit, match="looks listed for Stylized 3D"):
        AS.set_film_look(d, "3d", "Neon Wireframe")
    assert AS.film_look(d)["mode"] == "anime"


@pytest.mark.parametrize("mode", ["anime", "cartoon", "3d"])
def test_the_film_look_is_the_same_in_simple_and_studio_mode(tmp_path, mode):
    """Mode parity: switching Simple/Studio (either way) never changes the look, the Bible style or the shots' inherited look."""
    from filmcrafter_engine import bible
    look = {"anime": "Classic Cel", "cartoon": "Rubber Hose", "3d": "Clay-look 3D"}[mode]
    d = story.create(str(tmp_path), "T", "idea", "A fox.", film_look={"mode": mode, "look": look})["dir"]
    before = (AS.film_look(d), bible.load(d)["style"])
    for m in ("studio", "simple", "studio"):
        story.set_mode(d, m)
        assert (AS.film_look(d), bible.load(d)["style"]) == before and story.status(d)["film_look"]["look"] == look


def test_live_action_looks_have_pictures_are_written_into_the_bible_and_can_be_left_again(tmp_path):
    looks = AS.film_look_options()["looks"]
    for mode in ("live", "3d"):
        assert len(looks[mode]) >= 10
        for look in looks[mode]:
            assert os.path.isfile(os.path.join(PUBLIC, "..", "looks", look["id"] + ".webp")), look["name"]
    d = film(tmp_path, {"mode": "live", "look": "Film noir"})
    assert story.status(d)["film_look"]["look"] == "Film noir" and story.status(d)["film_look"]["applied"]
    style = bible.load(d)["style"]
    assert style["look"] == "film-noir" and "[Live look] Film noir" in style["notes"]
    AS.set_film_look(d, "anime", "Cyberpunk")
    assert "[Live look]" not in bible.load(d)["style"]["notes"]
    AS.set_film_look(d, "live", "Film noir")
    assert "Cyberpunk" not in bible.load(d)["style"]["notes"]
    assert AS.set_film_look(d, "live")["look"] is None
