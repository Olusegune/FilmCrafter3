"""The picture-model lock and the generation history: policy, baseline, overrides, refusal before anything is queued, and who asked. Nothing is sent or paid (the manifest is faked)."""
import json
import os

import pytest

from filmcrafter_engine import modellock as ML

KEEP = ("kie", "nano/banana")
OTHER = ("kie", "gpt/image")


def job(i, model=KEEP, kind="image", state="ready", created=100, **kw):
    return {"id": f"j{i}", "shot_id": kw.pop("shot_id", "S01-01"), "plan": "production", "provider": model[0], "model": model[1], "kind": kind, "state": state, "created": created,
            "updated": created, "overrides": {}, "fix_notes": [], "cost": kw.pop("cost", None), **kw}


@pytest.fixture
def proj(tmp_path):
    d = tmp_path / "p"
    d.mkdir()
    shots = [{"id": f"S01-0{n}", "scene": 1, "number": n, "start": n, "end": n + 1.0, "beats": ["A man waits."], "performers": [], "framing": "wide", "camera_moves": [], "source_shots": [f"S01-0{n}"]} for n in (1, 2)]
    shots += [{"id": "S02-01", "scene": 2, "number": 1, "start": 3.0, "end": 4.0, "beats": ["He leaves."], "performers": [], "framing": "wide", "camera_moves": [], "source_shots": ["S02-01"]}]
    plan = {"meta": {}, "characters": [], "scenes": [{"number": 1, "heading": "A", "start": 0, "end": 3, "notes": {}, "shots": shots[:2]}, {"number": 2, "heading": "B", "start": 3, "end": 4, "notes": {}, "shots": shots[2:]}]}
    json.dump(plan, open(d / "production.json", "w"))
    json.dump({"title": "T", "song": "song.wav", "aspect_ratio": "16:9", "routing": {"mode": "balanced", "image_policy": "locked"}}, open(d / "project.json", "w"))
    json.dump({"duration": 4.0, "lyrics": [], "sections": [], "beats": []}, open(d / "songmap.json", "w"))
    return d


def put_jobs(d, *jobs):
    json.dump({"jobs": list(jobs)}, open(d / "jobs.json", "w"))


def routing(d, **r):
    p = json.load(open(d / "project.json"))
    p["routing"] = {**p.get("routing", {}), **r}
    json.dump(p, open(d / "project.json", "w"))
    return p


def proj_json(d):
    return json.load(open(d / "project.json"))


# ------------------------------------------------------------------ the rule

def test_the_lock_is_off_until_a_film_turns_it_on_and_a_new_film_is_free_until_its_first_picture(proj, tmp_path):
    p = proj_json(proj)
    assert ML.policy(p) == "locked" and ML.baseline(str(proj), p) is None
    assert ML.decide(str(proj), p, *OTHER)["why"] == "first"
    put_jobs(proj, job(1))
    assert not ML.decide(str(proj), p, *OTHER)["ok"]
    assert ML.policy({}) == "adaptive" and ML.decide(str(proj), {}, *OTHER)["why"] == "adaptive"          # a film that never chose: exactly as before


def test_the_baseline_is_the_pin_else_the_model_that_made_most_pictures(proj):
    put_jobs(proj, job(1), job(2), job(3, model=OTHER), job(4, state="failed", model=OTHER), job(5, model=OTHER, rejected=True), job(6, kind="video", model=OTHER))
    p = proj_json(proj)
    assert ML.baseline(str(proj), p) == {"provider": KEEP[0], "model": KEEP[1], "source": "history"}
    p = routing(proj, pins={"image": {"provider": OTHER[0], "model": OTHER[1]}})
    assert ML.baseline(str(proj), p)["source"] == "pin" and ML.baseline(str(proj), p)["model"] == OTHER[1]


def test_a_picture_from_another_model_is_refused_in_plain_words(proj):
    put_jobs(proj, job(1))
    p = proj_json(proj)
    r = ML.decide(str(proj), p, *OTHER, shot="S01-01")
    assert not r["ok"] and r["why"] == "refused"
    with pytest.raises(SystemExit) as e:
        ML.check(str(proj), p, None, ["S01-01"], *OTHER)
    said = str(e.value)
    assert "Nothing was sent or charged" in said and "Picture look lock" in said and "shot S01-01" in said


def test_a_model_and_its_edit_twin_are_one_model(proj):
    put_jobs(proj, job(1, model=("kie", "nano/banana-edit")))
    p = proj_json(proj)
    assert ML.decide(str(proj), p, "kie", "nano/banana")["ok"]
    assert ML.decide(str(proj), p, "kie", "nano/image-to-image")["ok"] is False
    assert not ML.decide(str(proj), p, "fal", "nano/banana")["ok"]                 # the same name on another provider is not the same model here


def test_adaptive_allows_everything_and_controlled_allows_only_the_list(proj):
    put_jobs(proj, job(1))
    p = routing(proj, image_policy="adaptive")
    assert ML.decide(str(proj), p, *OTHER)["why"] == "adaptive"
    p = routing(proj, image_policy="controlled")
    assert not ML.decide(str(proj), p, *OTHER)["ok"]
    p = routing(proj, image_allowed=[{"provider": OTHER[0], "model": OTHER[1]}])
    assert ML.decide(str(proj), p, *OTHER)["why"] == "allowed"
    p = routing(proj, image_policy="locked")
    assert not ML.decide(str(proj), p, *OTHER)["ok"]                               # the list is only for Controlled


def test_an_override_is_for_that_shot_scene_or_asset_and_no_other(proj):
    put_jobs(proj, job(1))
    p = routing(proj, image_overrides={"shots": {"S01-02": {"provider": OTHER[0], "model": OTHER[1]}}, "scenes": {"2": {"provider": OTHER[0], "model": OTHER[1]}},
                                        "assets": {"hero": {"provider": OTHER[0], "model": OTHER[1]}}})
    d = str(proj)
    assert ML.decide(d, p, *OTHER, shot="S01-02")["why"] == "override:shots"
    assert not ML.decide(d, p, *OTHER, shot="S01-01", scene=1)["ok"]
    assert ML.decide(d, p, *OTHER, shot="S02-01", scene=2)["why"] == "override:scenes"
    assert ML.decide(d, p, *OTHER, asset="hero")["why"] == "override:assets"
    assert not ML.decide(d, p, *OTHER, asset="villain")["ok"]


def test_settings_are_checked_and_never_made_up(proj):
    known = lambda kind, p, m: (p, m) in (KEEP, OTHER)
    r = {}
    ML.apply(r, {"image_policy": "controlled", "image_allow": {"provider": OTHER[0], "model": OTHER[1]},
                 "image_override": {"level": "shot", "id": "S01-01", "provider": KEEP[0], "model": KEEP[1]}}, known)
    assert r == {"image_policy": "controlled", "image_allowed": [{"provider": "kie", "model": "gpt/image"}], "image_overrides": {"shots": {"S01-01": {"provider": "kie", "model": "nano/banana"}}}}
    ML.apply(r, {"image_allow": {"provider": OTHER[0], "model": OTHER[1], "clear": True}, "image_override": {"level": "shot", "id": "S01-01", "clear": True}}, known)
    assert "image_allowed" not in r and "image_overrides" not in r
    for bad in ({"image_policy": "wild"}, {"image_allow": {"provider": "kie", "model": "made/up"}}, {"image_override": {"level": "page", "id": "x"}},
                {"image_override": {"level": "shot", "id": "", "provider": "kie", "model": KEEP[1]}}, {"image_override": {"level": "shot", "id": "S1", "provider": "x", "model": "y"}}):
        with pytest.raises(SystemExit):
            ML.apply({}, bad, known)


def test_a_picture_request_for_another_model_is_refused_before_anything_is_queued_when_on_and_untouched_when_off(proj, monkeypatch):
    from filmcrafter_engine import render as R
    put_jobs(proj, job(1))
    man = {"provider": OTHER[0], "model": OTHER[1], "title": "x", "caps": {}}
    monkeypatch.setattr(R, "manifest", lambda provider, model: man)
    monkeypatch.setattr("filmcrafter_engine.routing.guard", lambda *a, **k: None)
    with pytest.raises(SystemExit) as e:
        R._enqueue_locked(str(proj), ["S01-01"], OTHER[0], OTHER[1], None, None, "image")
    assert "Nothing was sent or charged" in str(e.value)
    assert not [j for j in json.load(open(proj / "jobs.json"))["jobs"] if j["id"] != "j1"]
    routing(proj, image_policy="adaptive")                                      # turned off: the same request is not stopped by the lock
    try:
        R._enqueue_locked(str(proj), ["S01-01"], OTHER[0], OTHER[1], None, None, "image")
    except SystemExit as e2:
        assert "picture-model lock" not in str(e2)


def test_the_lock_is_switched_on_through_the_routing_settings_and_shows_in_its_status(proj):
    from filmcrafter_engine import routing as RT
    st = RT.set_(str(proj), {"image_policy": "adaptive"})
    assert st["picture_lock"]["policy"] == "adaptive"
    st = RT.set_(str(proj), {"image_policy": "locked"})
    assert st["picture_lock"]["policy"] == "locked" and st["picture_lock"]["baseline"] is None
    with pytest.raises(SystemExit):
        RT.set_(str(proj), {"image_policy": "wild"})
    with pytest.raises(SystemExit):
        RT.set_(str(proj), {"image_allow": {"provider": "kie", "model": "made/up"}})
