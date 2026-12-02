"""Faults a real render showed: the drawn-in-live-action look was told to draw everything, drawn looks were asked for skin pores, and the sample's sketches carried lettering."""
from filmcrafter_engine import picturecare as PC, render, sample


def test_drawn_people_are_not_asked_for_skin_pores_and_photographed_ones_are():
    shot = {"performers": ["Mara"], "beats": ["A room."]}
    assert "pores" in PC.guard(shot, {})["text"]
    assert "pores" not in PC.guard(shot, {}, "", True)["text"] and "skin" not in PC.guard(shot, {}, "", True)["text"].lower()
    assert "waxy skin" not in PC.negative("text", shot, {}, "", True) and "waxy skin" in PC.negative("text", shot, {})


def test_the_mixed_look_is_marked():
    assert render.styles()["paper-characters-real-world"]["mixed"] is True


def test_the_sample_sketch_has_no_lettering_and_one_figure_per_person(tmp_path):
    from PIL import Image
    a, b = str(tmp_path / "a.png"), str(tmp_path / "b.png")
    sample.sketch(a, "EXT. HARBOUR - NIGHT", 1, 1)
    sample.sketch(b, "INT. KITCHEN - NIGHT", 1, 1)
    assert Image.open(a).tobytes() == Image.open(b).tobytes(), "the words of the heading are not drawn"
    sample.sketch(b, "EXT. HARBOUR - NIGHT", 1, 2)
    assert Image.open(a).tobytes() != Image.open(b).tobytes()
