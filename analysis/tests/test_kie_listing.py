"""When Kie.ai stops listing a model, or can't be reached: an old saved description is used only when Kie can't be reached, a withdrawn model is never sent, "use Seedance" skips Kie
when Kie no longer lists it, and Simple Mode on Kie uses a model Kie lists. All offline: Kie's site is a stand-in here, and any real network call fails the test."""
import json
import os
import time

import pytest
import requests

from filmcrafter_engine import render, router

LISTED = "\n".join([
    "# docs.kie.ai",
    "- Video Models > Kling [Kling 3.0 Omni Image to Video](https://docs.kie.ai/market/kling/v3-omni-image-to-video.md): x",
    "- Video Models > Wan [Wan 3.0](https://docs.kie.ai/market/wan/3-0-video.md): x",
])


class Resp:
    def __init__(self, text="", status=200):
        self.text, self.status_code = text, status


@pytest.fixture
def kie(tmp_path, monkeypatch):
    """Kie's documentation as a stand-in: `state["index"]` is what docs.kie.ai/llms.txt answers (None: can't be reached), doc pages answer 404 unless listed in `state["docs"]`."""
    state = {"index": LISTED, "index_status": 200, "docs": {}}
    monkeypatch.setattr(render, "CACHE_DIR", str(tmp_path / "cache"))

    def get(url, **kw):
        if url.endswith("/llms.txt"):
            if state["index"] is None:
                raise requests.ConnectionError("offline")
            return Resp(state["index"], state["index_status"])
        if url in state["docs"]:
            return Resp(state["docs"][url])
        raise AssertionError(f"unexpected fetch {url}")

    def head(url, **kw):
        if state["index"] is None:
            raise requests.ConnectionError("offline")
        return Resp(status=200 if url in state["docs"] else 404)

    monkeypatch.setattr(render, "http_get", get)
    monkeypatch.setattr(render.requests, "head", head)
    return state


def _save_old(model, days=10):
    """A description of `model` saved `days` ago, as the app keeps one after a render."""
    os.makedirs(render.CACHE_DIR, exist_ok=True)
    path = os.path.join(render.CACHE_DIR, f"kie__{model.replace('/', '_')}.json")
    m = {"provider": "kie", "model": model, "title": "Seedance 2", "category": "video",
         "inputs": [{"name": "prompt", "type": "string", "required": True, "description": "the prompt"}], "fetched": int(time.time() - days * 86400)}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(m, f)
    old = time.time() - days * 86400
    os.utime(path, (old, old))
    return path


def test_a_withdrawn_model_is_not_sent_and_the_message_says_what_to_do(kie):
    _save_old("bytedance/seedance-2")                 # even with an old description saved: Kie answered, and the model is not there
    with pytest.raises(render.KieModelGone) as e:
        render.manifest("kie", "bytedance/seedance-2")
    msg = str(e.value)
    assert "no longer lists the model bytedance/seedance-2" in msg and "Routing" in msg and "Nothing was sent and nothing was charged" in msg
    assert isinstance(e.value, SystemExit)            # callers that stop on SystemExit still stop


def test_when_kie_cant_be_reached_the_old_description_is_used_and_says_so(kie):
    _save_old("bytedance/seedance-2")
    kie["index"] = None
    m = render.manifest("kie", "bytedance/seedance-2")
    assert m["model"] == "bytedance/seedance-2" and m["stale"] is True
    assert "Kie.ai couldn't be reached" in m["note"] and "more than a week old" in m["note"]


def test_a_broken_or_empty_model_list_is_not_taken_as_every_model_withdrawn(kie):
    _save_old("bytedance/seedance-2")
    kie["index_status"] = 503
    assert render.manifest("kie", "bytedance/seedance-2")["stale"] is True
    kie["index_status"], kie["index"] = 200, "# docs.kie.ai\n(nothing yet)"
    assert render.manifest("kie", "bytedance/seedance-2")["stale"] is True


def test_with_nothing_saved_an_unreachable_kie_still_stops(kie):
    kie["index"] = None
    with pytest.raises(requests.ConnectionError):
        render.manifest("kie", "bytedance/seedance-2")


def test_a_fresh_saved_description_is_used_without_asking(kie):
    p = _save_old("bytedance/seedance-2", days=1)
    os.utime(p, None)
    kie["index"] = None                               # would fail if asked
    m = render.manifest("kie", "bytedance/seedance-2")
    assert m["model"] == "bytedance/seedance-2" and not m.get("stale")


def test_kie_listed_answers_true_false_or_unknown(kie):
    assert render.kie_listed("kling/v3-omni-image-to-video") is True
    assert render.kie_listed("bytedance/seedance-2") is False
    os.remove(os.path.join(render.CACHE_DIR, "kie_index.json"))
    kie["index"] = None
    assert render.kie_listed("bytedance/seedance-2") is None           # offline with nothing saved: not known, so nothing is hidden


def test_asking_for_seedance_by_name_skips_kie_when_kie_no_longer_lists_it(kie, monkeypatch):
    monkeypatch.setattr(router, "available", lambda p: p in ("fal", "kie"))
    r = router.route("seedance")
    assert r["provider"] == "fal" and r["model"] == "bytedance/seedance-2.0/reference-to-video"
    monkeypatch.setattr(router, "available", lambda p: p == "kie")
    with pytest.raises(SystemExit, match="Kie.ai no longer lists Seedance 2.*Add a fal.ai"):
        router.route("seedance")
    with pytest.raises(SystemExit, match="Kie.ai no longer lists Seedance 2"):
        router.route("seedance", provider="kie")


def test_a_family_kie_still_lists_goes_to_kie(kie, monkeypatch):
    monkeypatch.setattr(router, "available", lambda p: p == "kie")
    assert router.route("wan")["model"] == "wan/3-0-video"


def test_unknown_listing_does_not_hide_a_model(kie, monkeypatch):
    kie["index"] = None
    monkeypatch.setattr(router, "available", lambda p: p == "kie")
    assert router.route("seedance")["model"] == "bytedance/seedance-2"   # offline: Kie may still have it; nothing is decided from no answer


def test_simple_mode_on_kie_uses_a_model_kie_lists_and_the_screen_agrees(kie, monkeypatch):
    assert render.AUTO["kie"] == "kling/v3-omni-image-to-video"
    assert render.kie_listed(render.AUTO["kie"]) is True
    monkeypatch.setattr(router, "available", lambda p: p == "kie")
    assert router.route(None, "kie")["model"] == "kling/v3-omni-image-to-video"
    api = open(os.path.join(os.path.dirname(__file__), "..", "..", "src", "api.ts"), encoding="utf-8").read()
    assert 'kie: "kling/v3-omni-image-to-video"' in api


def test_kling_omni_is_treated_as_a_references_model_like_seedance_was():
    from filmcrafter_engine import compose
    assert compose.REFS_RX.search("kling/v3-omni-image-to-video")
