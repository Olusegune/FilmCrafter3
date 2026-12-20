"""Video Director: each shot judged against what a provider documents; advises only, never swaps a model, never hides what a model drops."""
import json
import os

import pytest

from filmcrafter_engine import router, videodirector as V

KLING45_FAL = ("fal", "kling/v4.5-preview/image-to-video")


def _film(tmp_path, seconds=(2.0, 12.0), pin=None, performers=("Mara",), aspect="21:9", end_picture=False):
    d = tmp_path / "render"
    d.mkdir()
    shots = [{"id": f"S01-0{i + 1}", "start": float(sum(seconds[:i])), "end": float(sum(seconds[:i + 1])), "beats": ["x"], "performers": list(performers), **({"end_picture": True} if end_picture else {})}
             for i in range(len(seconds))]
    json.dump({"scenes": [{"number": 1, "heading": "INT.", "shots": shots}]}, open(d / "production.json", "w"))
    proj = {"title": "T", "aspect_ratio": aspect}
    if pin:
        proj["routing"] = {"pins": {"video": {"provider": pin[0], "model": pin[1]}}}
    json.dump(proj, open(d / "project.json", "w"))
    return str(d)


def test_the_capability_file_in_the_engine_is_the_same_as_the_one_the_screens_ship():
    here = json.load(open(V.CAPS_FILE, encoding="utf-8"))
    ui = json.load(open(os.path.join(os.path.dirname(V.CAPS_FILE), "..", "..", "src", "video-capabilities.json"), encoding="utf-8"))
    assert here == ui


def test_every_callable_video_model_is_listed_and_an_undocumented_one_says_so(tmp_path):
    r = V.recommend(_film(tmp_path), "S01-01")
    ids = {(m["provider"], m["model"]) for m in r["models"]}
    assert KLING45_FAL in ids and ("fal", router.FAMILIES["kling"]["fal"]) in ids
    undoc = next(m for m in r["models"] if not m["documented"])
    assert undoc["unknown"] and undoc["usd"] is None and undoc["price_basis"] == "unknown"      # no price is guessed


def test_a_shot_longer_than_the_longest_take_says_it_would_be_joined(tmp_path):
    m = next(x for x in V.recommend(_film(tmp_path, seconds=(60.0,)), "S01-01")["models"] if (x["provider"], x["model"]) == KLING45_FAL)
    assert any("joined" in s for s in m["soft"]) and m["fits"]                                    # soft: it still works, in two takes


def test_reference_pictures_a_model_would_drop_are_named(tmp_path, monkeypatch):
    monkeypatch.setattr(V, "_references", lambda *a, **k: ["Mara", "Roof", "Axe"])
    m = next(x for x in V.recommend(_film(tmp_path), "S01-01")["models"] if (x["provider"], x["model"]) == KLING45_FAL)
    assert any("3 would be left out" in s and "Mara" in s for s in m["soft"])


def test_a_shot_that_needs_an_end_picture_rules_out_a_model_that_takes_none(tmp_path):
    model = {"provider": "x", "model": "m", "label": "X", "status": "documented", "connected": True, "duration": [2, 10], "last_frame": False, "reference_images": 3, "aspect_ratios": ["16:9"]}
    j = V.judge(model, {"kinds": [], "hard": ["end_frame"], "seconds": 4.0, "refs": [], "aspect": "21:9"})
    assert j["hard"] == ["takes no end picture"] and any("21:9" in s for s in j["soft"])


def test_a_preview_is_shown_but_never_chosen_as_best_and_the_pinned_model_is_never_changed(tmp_path):
    d = _film(tmp_path, pin=KLING45_FAL)
    r = V.recommend(d, "S01-01")
    assert r["current"]["model"] == KLING45_FAL[1] and next(m for m in r["models"] if m["current"])["preview"]
    assert r["best"] is None or r["best"]["model"] != KLING45_FAL[1]
    assert r["note"].startswith("This only advises")
    assert json.load(open(os.path.join(d, "project.json")))["routing"]["pins"]["video"]["model"] == KLING45_FAL[1]


def test_models_not_connected_are_listed_apart_and_never_ranked(tmp_path):
    r = V.recommend(_film(tmp_path), "S01-01")
    assert all(m["model"] != "muse-video-2.0" for m in r["models"])
    assert any(n["model"] == "muse-video-2.0" for n in r["not_connected"])
    assert any(p["provider"] == "runninghub" for p in r["platforms"])


def test_a_model_without_a_key_is_marked_and_ranked_after(tmp_path):
    r = V.recommend(_film(tmp_path), "S01-01", providers=["kie"])
    assert all(m["key"] == (m["provider"] == "kie") for m in r["models"])


def test_the_price_is_the_documented_dearest_resolution_times_the_seconds_the_app_asks_for(tmp_path):
    # the app asks for the shot plus a half-second trimming handle, rounded up: a 4 s shot is asked as 5 s (a real Kling 4.5 take of a 3 s shot was asked as 4 s and billed for 4 s)
    m = next(x for x in V.recommend(_film(tmp_path, seconds=(4.0,)), "S01-01")["models"] if (x["provider"], x["model"]) == KLING45_FAL)
    assert m["usd"] == pytest.approx(round(0.197 * 5, 2)) and m["price_basis"] == "documented"


def test_the_whole_film_flags_only_shots_where_the_model_in_use_leaves_something_out(tmp_path):
    d = _film(tmp_path, seconds=(4.0, 60.0), pin=KLING45_FAL)
    r = V.direct(d)
    flagged = {s["shot"] for s in r["shots"] if s["current_hard"] or s["current_soft"]}
    assert flagged == {"S01-02"} and r["flagged"] == 1 and r["caps_checked"]


def test_it_only_reads_and_the_film_folder_is_accepted_as_well_as_the_render_folder(tmp_path):
    film = tmp_path / "film"
    film.mkdir()
    json.dump({"title": "T"}, open(film / "film.json", "w"))
    rd = _film(film)                                            # film/render
    assert V.recommend(str(film), "S01-01")["models"]          # the film folder finds its render project
    before = {n: open(os.path.join(rd, n), "rb").read() for n in os.listdir(rd)}
    V.direct(rd)
    V.recommend(rd, "S01-01")
    assert {n: open(os.path.join(rd, n), "rb").read() for n in os.listdir(rd)} == before
    assert V.recommend(rd, "nope")["note"] == "That shot is not in the plan."


def test_the_command_line_door(tmp_path, capsys):
    d = _film(tmp_path)
    assert V.main(["direct", d]) == 0 and json.loads(capsys.readouterr().out)["data"]["shots"]
    assert V.main(["shot", d, "--data", json.dumps({"shot": "S01-01", "providers": ["fal"]})]) == 0 and json.loads(capsys.readouterr().out)["data"]["models"]
