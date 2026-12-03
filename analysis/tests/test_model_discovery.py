"""New models show up by themselves: what Google and OpenAI list for your key is added to the built-in models, and a provider that can't be reached never empties a list. No network."""
import os
import time

import pytest

from filmcrafter_engine import render as R


class Reply:
    def __init__(self, body):
        self.body = body

    def json(self):
        return self.body

    def raise_for_status(self):
        pass


GOOGLE = {"models": [{"name": "models/veo-9-generate-preview", "displayName": "Veo 9", "supportedGenerationMethods": ["predictLongRunning"]},
                     {"name": "models/gemini-9-flash-image", "displayName": "Nano Banana 9", "supportedGenerationMethods": ["generateContent"]},
                     {"name": "models/gemini-9-flash", "displayName": "Text only", "supportedGenerationMethods": ["generateContent"]},
                     {"name": "models/gemini-9-flash-tts-image", "displayName": "Speech", "supportedGenerationMethods": ["generateContent"]},
                     {"name": "models/veo-3.1-generate-preview", "displayName": "Veo 3.1", "supportedGenerationMethods": ["predictLongRunning"]}]}


@pytest.fixture(autouse=True)
def cache(tmp_path, monkeypatch):
    monkeypatch.setattr(R, "CACHE_DIR", str(tmp_path))
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("FILMCRAFTER_OPENAI_KEY", raising=False)
    return tmp_path


def _ids(provider, kind, refresh=False):
    return [m["model"] for m in R.catalog(provider, kind, refresh)]


def test_without_a_key_nothing_is_asked_and_the_built_in_models_are_listed(monkeypatch):
    monkeypatch.setattr(R, "http_get", lambda *a, **k: pytest.fail("asked without a key"))
    assert "veo-3.1-generate-preview" in _ids("google", "video") and _ids("openai", "image")


def test_new_google_models_appear_and_other_kinds_do_not(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    seen = []
    monkeypatch.setattr(R, "http_get", lambda url, **k: seen.append((url, k["headers"])) or Reply(GOOGLE))
    video, image = _ids("google", "video"), _ids("google", "image")
    assert "veo-9-generate-preview" in video and video.count("veo-3.1-generate-preview") == 1
    assert "gemini-9-flash-image" in image and "gemini-9-flash" not in image and "gemini-9-flash-tts-image" not in image
    assert "key=" not in seen[0][0] and seen[0][1]["x-goog-api-key"] == "k", "the key travels in a header"
    assert len(seen) == 1, "the list is reused for a while"
    assert R.manifest("google", "veo-9-generate-preview")["roles"]["prompt"] == "prompt"


def test_a_key_added_later_is_not_hidden_by_an_older_list(monkeypatch):
    assert "gemini-9-flash-image" not in _ids("google", "image")
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    monkeypatch.setattr(R, "http_get", lambda *a, **k: Reply(GOOGLE))
    assert "gemini-9-flash-image" in _ids("google", "image")


def test_a_failed_check_keeps_what_was_found(monkeypatch, cache):
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    monkeypatch.setattr(R, "http_get", lambda *a, **k: Reply(GOOGLE))
    _ids("google", "image")
    old = time.time() - R.CATALOG_FRESH - 5
    os.utime(cache / "discovered__google.json", (old, old))

    def down(*a, **k):
        raise OSError("offline")

    monkeypatch.setattr(R, "http_get", down)
    assert "gemini-9-flash-image" in _ids("google", "image")
    with pytest.raises(SystemExit, match="couldn't be asked"):
        R.catalog("google", "image", True)


def test_new_openai_picture_models_appear(monkeypatch):
    monkeypatch.setenv("FILMCRAFTER_OPENAI_KEY", "k")
    monkeypatch.setattr(R, "http_get", lambda *a, **k: Reply({"data": [{"id": "gpt-image-3"}, {"id": "gpt-image-3-2027-01-01"}, {"id": "gpt-9"}]}))
    ids = _ids("openai", "image")
    assert "gpt-image-3" in ids and "gpt-image-3-2027-01-01" not in ids and "gpt-9" not in ids
    assert R.openai_flex_sizes("gpt-image-3") and not R.openai_flex_sizes("gpt-image-1.5")


def test_kie_and_fal_keep_yesterdays_list_when_they_cannot_be_reached(monkeypatch, cache):
    found = [{"provider": "kie", "model": "acme/new-image", "category": "image", "title": "Acme"}]
    monkeypatch.setattr(R, "_catalog", lambda p, k="video": list(found))
    assert "acme/new-image" in _ids("kie", "image")
    old = time.time() - R.CATALOG_FRESH - 5
    os.utime(cache / "catalog__kie__image.json", (old, old))

    def down(p, k="video"):
        raise OSError("offline")

    monkeypatch.setattr(R, "_catalog", down)
    assert "acme/new-image" in _ids("kie", "image")
    monkeypatch.setattr(R, "_catalog", lambda p, k="video": [])
    assert "acme/new-image" in _ids("kie", "image"), "an unreadable index does not empty the list"
