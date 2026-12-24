"""Faults found while making a short film in the installed app."""
from filmcrafter_engine.render import kie_title
from filmcrafter_engine.textcase import titled


def test_a_name_with_an_apostrophe_keeps_a_small_s():
    assert titled("MAYA'S BEDROOM") == "Maya's Bedroom"
    assert titled("NEO DUDE") == "Neo Dude"
    assert titled("O'BRIEN") == "O'Brien"
    assert titled("DON'T LOOK") == "Don't Look"


def test_a_model_is_named_without_the_web_page_title():
    assert kie_title("Kling 3.0 API Reference: Endpoints, Parameters, Webhook & Code Examples | Kie.ai Docs") == "Kling 3.0"
    assert kie_title("Seedance 2.5") == "Seedance 2.5"


def test_kie_lip_sync_has_a_price_before_it_has_ever_run(tmp_path, monkeypatch):
    from filmcrafter_engine import render
    monkeypatch.setattr(render, "Store", lambda d: type("S", (), {"jobs": [{"shot_id": "S1", "kind": "video", "state": "ready", "ask_seconds": 10}]})())
    monkeypatch.setattr(render, "_shot", lambda plan, sid: ({"start": 0.0, "end": 8.0}, {}))
    e = render.per_second_estimate(str(tmp_path), {}, ["S1"], "volcengine/video-to-video-lip-sync")
    assert e["kie_credits_est"] == 80 and e["kie_usd_est"] == 0.4


def test_a_five_second_shot_does_not_ask_for_ten_seconds():
    from filmcrafter_engine.render import _duration_value
    field = {"name": "duration", "enum": ["5", "10"]}
    assert _duration_value(field, 5.0) == "5"
    assert _duration_value(field, 4.0) == "5"
    assert _duration_value(field, 8.0) == "10"
    assert _duration_value({"name": "duration", "enum": ["4", "5", "6"]}, 5.0) == "6"     # a short handle is still taken when it is cheap


def test_a_backup_file_is_not_counted_as_a_story_version(tmp_path):
    import json
    from filmcrafter_engine import story
    folder = tmp_path / "script" / "versions"
    folder.mkdir(parents=True)
    rec = {"version": 1, "kind": "screenplay", "note": "", "parent": None, "origin": "written", "created": 1, "fingerprint": "x", "locked": True, "text": "a b"}
    for name in ("v001.json", "v001.json.bak"):
        (folder / name).write_text(json.dumps(rec), encoding="utf-8")
    assert [v["version"] for v in story._versions(str(tmp_path))] == [1]


def test_a_price_per_five_seconds_is_not_the_price_of_a_ten_second_take(monkeypatch):
    from filmcrafter_engine import render, routing
    monkeypatch.setattr(render, "kie_cost_memory", lambda: {"k/v": 126.0, "k/v|t=10": 126.0, "h/v": 30.0, "h/v|t=6": 30.0, "h/v|t=10": 50.0})
    assert routing.shot_price("kie", "k/v") == 0.315
    assert routing.shot_price("kie", "h/v") == 0.15
