"""Animation Personality and the real controls: squash, anticipation, overshoot, smear, comic pauses, faces, cadence, walks, stance and pace."""
import tempfile
import pytest
from filmcrafter_engine import animation_feel as F, animation_studio as A, bible, story, shots, choreography as C


@pytest.fixture
def film():
    with tempfile.TemporaryDirectory() as tmp:
        d = story.create(tmp, "Studio", "screenplay", "INT. ROOM - DAY\n\nMara and Dov wait.\n\nMARA\nGo!\n\nDOV\nNo!")["dir"]
        bible.seed(d)
        shots.breakdown(d)
        yield d


def plan(d, mode="cartoon"):
    return C.generate(d, dict(animation=mode, scene=1, side_a=["Mara"], side_b=["Dov"], look=next(iter(A.LOOKS[mode])), recipe=next(iter(A.RECIPES[mode]))))


def patch(d, p, **kw):
    return C.update(d, p["id"], dict(revision=p["revision"], **kw))


def test_a_plan_without_a_feel_reads_exactly_as_before(film):
    p = plan(film)
    assert "feel" not in p and F.words(p, p["beats"][0]) == []
    assert "squash" not in A.direction(p, p["beats"][0]).lower().replace("squash and stretch, then settle", "")


def test_every_personality_is_complete_and_valid():
    for name, vals in F.PERSONALITIES.items():
        c = F.clean({"personality": name})
        assert c["personality"] == name and set(vals) <= set(c)
        assert all(0 <= c[k] <= 3 for k in F.CONTROLS) and c["cadence"] in (1, 2, 3)


def test_changing_one_number_after_a_personality_makes_it_custom_and_keeps_the_rest():
    c = F.clean({"personality": "Bouncy", "squash": 1})
    assert c["personality"] == "Custom" and c["squash"] == 1 and c["overshoot"] == F.PERSONALITIES["Bouncy"]["overshoot"]


@pytest.mark.parametrize("bad", [{"personality": "Nope"}, {"squash": 4}, {"squash": -1}, {"squash": "1"}, {"squash": True}, {"cadence": 4}, {"cadence": 0}, "x", None])
def test_bad_settings_are_refused(bad):
    with pytest.raises(SystemExit):
        F.clean(bad)


def test_the_settings_reach_the_words_a_model_is_given(film):
    p = patch(film, plan(film), feel={"personality": "Rubbery"})
    text = " ".join(A.direction(p, b) for b in p["beats"])
    for k in ("squash", "smear", "face", "anticipation", "overshoot"):
        assert F.CONTROLS[k][1][F.PERSONALITIES["Rubbery"][k]] in text
    off = patch(film, p, feel={"squash": 0, "smear": 0, "face": 0, "anticipation": 0, "overshoot": 0, "comic_pause": 0})
    assert F.CONTROLS["squash"][1][3] not in " ".join(A.direction(off, b) for b in off["beats"])


def test_cadence_sets_every_beats_exposure(film):
    p = patch(film, plan(film), feel={"cadence": 3})
    assert {b["exposure"] for b in p["beats"]} == {3}
    p = patch(film, p, feel={"cadence": 1})
    assert {b["exposure"] for b in p["beats"]} == {1}


def test_comic_pauses_hold_the_reaction_beats_and_taking_them_off_gives_the_length_back(film):
    p0 = plan(film)
    base = {b["n"]: b["frames"] for b in p0["beats"]}
    p = patch(film, p0, feel={"comic_pause": 2})
    held = [b for b in p["beats"] if b["kind"] in F.PAUSE_KINDS]
    assert held and all(b["frames"] == base[b["n"]] + 2 * F.PAUSE_FRAMES for b in held)
    assert all(b["frames"] == base[b["n"]] for b in p["beats"] if b["kind"] not in F.PAUSE_KINDS)
    assert p["totalFrames"] == sum(b["frames"] for b in p["beats"]) and p["totalFrames"] > 240
    p = patch(film, p, feel={"comic_pause": 0})
    assert {b["n"]: b["frames"] for b in p["beats"]} == base and p["totalFrames"] == 240


def test_a_length_the_person_typed_is_not_taken_back(film):
    p = patch(film, plan(film), feel={"comic_pause": 3})
    n = next(b["n"] for b in p["beats"] if b["kind"] in F.PAUSE_KINDS)
    p = patch(film, p, beats=[{"n": n, "frames": 77}])
    p = patch(film, p, feel={"comic_pause": 0})
    assert next(b for b in p["beats"] if b["n"] == n)["frames"] == 77


def test_comic_pause_wording_only_goes_to_the_reaction_beats_and_faces_skip_wide_shots(film):
    p = patch(film, plan(film), feel={"comic_pause": 3, "face": 3})
    for b in p["beats"]:
        w = " ".join(F.words(p, b))
        assert (F.CONTROLS["comic_pause"][1][3] in w) == (b["kind"] in F.PAUSE_KINDS)
        assert (F.CONTROLS["face"][1][3] in w) == (b["kind"] not in ("establish", "insert"))


def test_stance_pace_and_walk_are_per_beat_and_checked(film):
    p = patch(film, plan(film, "anime"), beats=[{"n": 4, "stance": "Attack", "pace": "Accelerate", "walk": "Run"}])
    w = " ".join(F.words(p, next(b for b in p["beats"] if b["n"] == 4)))
    assert F.STANCES["Attack"] in w and F.PACES["Accelerate"] in w and F.WALKS["Run"] in w
    with pytest.raises(SystemExit):
        patch(film, p, beats=[{"n": 4, "stance": "Dance"}])
    p = patch(film, p, beats=[{"n": 4, "stance": ""}])
    assert "stance" not in next(b for b in p["beats"] if b["n"] == 4)


def test_pacing_is_only_suggested_until_applied(film):
    p = plan(film, "anime")
    s = {x["title"]: x["pace"] for x in F.suggest_pacing(p)}
    assert s["Impact"] == "Hold" and s["Rush"] == "Accelerate" and s["Anticipation"] == "Slow"
    assert not any("pace" in b for b in p["beats"])
    p = patch(film, p, pacing="suggested")
    assert next(b for b in p["beats"] if b["title"] == "Impact")["pace"] == "Hold"
    assert "pace" not in next(b for b in p["beats"] if b["title"] == "Face-off")


def test_a_feel_survives_a_new_cut_and_the_options_reach_the_screen(film):
    p = patch(film, plan(film), feel={"personality": "Bouncy"})
    alt = A.alternate(p, "Comedy")
    assert alt["feel"]["personality"] == "Bouncy" and [b["frames"] for b in alt["beats"]] != [b["frames"] for b in p["beats"]]
    assert alt["totalFrames"] == p["totalFrames"]                      # the cut moves frames between beats, the length stays
    assert "Bouncy" in C.types()["feel"]["personalities"] and len(C.types()["feel"]["controls"]) == 6


def test_an_applied_plan_cannot_be_given_a_feel(film):
    p = plan(film)
    C.apply(film, p["id"])
    with pytest.raises(SystemExit):
        patch(film, p, feel={"personality": "Bouncy"})


@pytest.mark.parametrize("effect", ["Energy blast", "Debris"])
def test_the_new_board_effects_draw_something_that_changes_over_time_and_is_repeatable(film, effect):
    raw = bytes(960 * 540 * 3)
    a = A.effect_frame(raw, effect, 2, 24, 80)
    assert a != raw and len(a) == len(raw)
    assert A.effect_frame(raw, effect, 2, 24, 80) == a                      # the same frame twice is the same picture
    assert A.effect_frame(raw, effect, 14, 24, 80) != a                     # and it moves
    assert A.effect_frame(raw, effect, 2, 24, 0) == raw                     # intensity zero draws nothing


def test_the_new_effects_are_accepted_for_a_beat_and_named_in_its_direction(film):
    p = plan(film, "anime")
    p = patch(film, p, beats=[{"n": 6, "effect": "Energy blast", "energy": 90}])
    assert "Energy blast" in A.direction(p, next(b for b in p["beats"] if b["n"] == 6))
    p = patch(film, p, beats=[{"n": 6, "effect": "Debris"}])
    with pytest.raises(SystemExit):
        patch(film, p, beats=[{"n": 6, "effect": "Laser eyes"}])
