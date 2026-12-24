"""Only project files are ever uploaded, and a short prompt limit keeps the shot."""
from __future__ import annotations

import os

import pytest

from filmcrafter_engine import render as R
from filmcrafter_engine import safe


class Spy:
    name = "kie"

    def __init__(self):
        self.sent: list[str] = []

    def upload(self, path: str) -> str:
        self.sent.append(path)
        return "https://example.invalid/x"


def _project(tmp_path):
    d = tmp_path / "film"
    (d / "assets").mkdir(parents=True)
    (d / "assets" / "ok.png").write_bytes(b"\x89PNG ok")
    (tmp_path / "private.png").write_bytes(b"\x89PNG private")
    return str(d)


@pytest.mark.parametrize("bad", ["../private.png", "assets/../../private.png", "ABSOLUTE", "", "a\0b"])
def test_a_path_outside_the_project_is_never_sent(tmp_path, bad):
    d, spy = _project(tmp_path), Spy()
    if bad == "ABSOLUTE":
        bad = str(tmp_path / "private.png")
    assert safe.inside(d, bad) is None
    with pytest.raises(SystemExit):
        R._resolve_project_media(d, spy, {"image_url": R.PROJECT_MEDIA + bad})
    with pytest.raises(SystemExit):
        R._uploaded(d, spy, [{"label": "", "path": os.path.join(d, bad)}])
    assert spy.sent == []


def test_one_bad_file_stops_the_whole_set_before_anything_goes(tmp_path):
    d, spy = _project(tmp_path), Spy()
    with pytest.raises(SystemExit):
        R._uploaded(d, spy, [{"label": "", "path": os.path.join(d, "assets", "ok.png")}, {"label": "", "path": str(tmp_path / "private.png")}])
    assert spy.sent == []


def test_a_project_file_is_sent_and_an_expired_link_is_not_reused(tmp_path):
    d, spy = _project(tmp_path), Spy()
    f = [{"label": "", "path": os.path.join(d, "assets", "ok.png")}]
    R._uploaded(d, spy, f)
    R._uploaded(d, spy, f)
    assert len(spy.sent) == 1
    R._write(os.path.join(d, "jobs.json"), {"jobs": [{"provider": "kie", "error_kind": "expired_input", "updated": 2 ** 40}]})
    R._uploaded(d, spy, f)
    assert len(spy.sent) == 2


ACTION = "Mira leaps across the broken bridge clutching the red lantern"


@pytest.mark.parametrize("limit", [500, 800, 1200])
@pytest.mark.parametrize("style", ["anime", "cartoon"])
@pytest.mark.parametrize("kind", ["image", "video"])
def test_a_short_prompt_limit_keeps_the_shot_its_framing_and_the_look(limit, style, kind):
    look = next(k for k, v in R.styles().items() if style in (k + " " + str(v.get("label", "")) + " " + str(v.get("prompt", ""))).lower())
    roles = {"prompt": "prompt"}
    inputs = [{"name": "prompt", "type": "string", "max_length": limit}]
    if kind == "video":
        roles["duration"] = "duration"
        inputs.append({"name": "duration", "type": "string", "enum": ["5"]})
    shot = {"id": "S01-01", "start": 0.0, "end": 5.0, "visual_prompt": ACTION + ". " + "Dust hangs in the air. " * 30, "framing": "Wide shot",
            "performers": ["Mira"], "environment": "a gorge at dusk " * 20, "lighting": "low orange sun " * 20}
    payload = R.compile_request(shot, None, {"meta": {}}, {"look": {"style": look}}, {"model": "x", "roles": roles, "inputs": inputs}, [])
    text = payload["prompt"]
    name = R.resolve_look({"look": {"style": look}}, None, "S01-01")["prompt"].split(":")[0].rstrip(".")
    assert len(text.encode("utf-8")) <= limit
    assert ACTION in text and "wide shot" in text.lower() and name in text


def test_a_chapter_title_is_drawn_and_an_upscale_edit_model_is_not_a_lip_sync():
    from filmcrafter_engine import overlays as O
    im = O.render_image(".", {"kind": "chapter", "text": "I\nThe bridge\nWhere it starts", "size": 0.075}, 1280, 720)
    assert im.width > 50 and im.height > 30
    assert R.capabilities([{"name": "video_url"}, {"name": "prompt"}], {"src_video": "video_url", "prompt": "prompt"})["kind"] == "edit"


def test_a_take_outside_the_project_is_not_reviewed_or_sent(tmp_path, monkeypatch):
    from filmcrafter_engine import lipsync_check, review
    d = _project(tmp_path)
    looked: list = []
    monkeypatch.setattr(review, "technical", lambda *a: looked.append(a) or [])
    with pytest.raises(SystemExit):
        review.review_job(d, {"output": "../private.png"}, {}, {"start": 0, "end": 1})
    monkeypatch.setattr(lipsync_check, "_frame", lambda *a: looked.append(a))
    lipsync_check.check_shot(d, {"start": 0, "end": 1}, {}, {"output": "../private.png"}, None, "m")
    assert looked == []
