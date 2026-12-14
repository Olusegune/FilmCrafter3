"""The publishing side of recommended models (scripts/recommendations.py): what a weekly proposal may change, and that a signed list is exactly what the app accepts."""
import datetime as dt
import importlib.util
import json
import os

import pytest

from filmcrafter_engine import ed25519, recommend

pytestmark = [pytest.mark.regression]
_spec = importlib.util.spec_from_file_location("recs", os.path.join(os.path.dirname(__file__), "..", "..", "scripts", "recommendations.py"))
S = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(S)
TODAY = dt.date(2026, 12, 13)
SECRET = bytes(range(32))


def test_newer_versions_take_the_same_inputs():
    lists = ["fal-ai/nano-banana-pro/edit", "fal-ai/nano-banana-pro", "fal-ai/nano-banana-2/edit", "fal-ai/flux/dev", "fal-ai/nano-banana/edit"]
    assert S.newer("fal-ai/nano-banana/edit", lists) == ["fal-ai/nano-banana-2/edit", "fal-ai/nano-banana-pro/edit"]
    assert S.newer("fal-ai/kling-video/v2.1/standard/image-to-video",
                   ["fal-ai/kling-video/v3/pro/image-to-video", "fal-ai/kling-video/v3/pro/text-to-video", "fal-ai/kling-video/v2/standard/image-to-video"]) \
        == ["fal-ai/kling-video/v3/pro/image-to-video"]


def test_the_built_in_list_is_valid_and_proposals_put_newer_models_first():
    doc = S.built_in(TODAY)
    assert recommend.problems(doc) == []
    new, summary = S.propose(doc, {"fal": ["fal-ai/nano-banana-2/edit"]}, TODAY)
    assert new["sequence"] == 2 and recommend.problems(new) == []
    fam = new["prefs"]["balanced/image"][0][0]
    assert fam == "nano-banana-2" and new["families"][fam] == {"label": "Nano Banana 2", "kind": "image", "fal": "fal-ai/nano-banana-2/edit"}
    assert "fal-ai/nano-banana-2/edit" in summary and "Check each one" in summary


def test_readable_names():
    assert S._name("fal-ai/kling-video/v3/pro/image-to-video") == "Kling Video v3 Pro"
    assert S._name("google/nano-banana-pro-edit") == "Nano Banana Pro Edit"


def test_nothing_new_and_not_expiring_proposes_nothing():
    assert S.propose(S.built_in(TODAY), {}, TODAY)[0] is None


def test_a_list_close_to_expiry_is_renewed():
    new, summary = S.propose(S.built_in(TODAY - dt.timedelta(days=70)), {}, TODAY)
    assert new["expires"] == "2027-03-13" and new["prefs"] == S.built_in(TODAY)["prefs"] and "renews" in summary


def test_signing_needs_the_matching_key(tmp_path, monkeypatch):
    path = str(tmp_path / "recommended.json")
    S.save(S.built_in(TODAY), path)
    monkeypatch.setenv("RECOMMEND_SIGNING_KEY", SECRET.hex())
    with pytest.raises(SystemExit, match="does not match"):
        S.sign(path)
    monkeypatch.setattr(recommend, "PUBLIC_KEY", ed25519.public_key(SECRET))
    sig = open(S.sign(path), "rb").read()
    assert recommend.accept(open(path, "rb").read(), sig, today=TODAY)["sequence"] == 1


def test_signing_refuses_a_broken_list_and_a_missing_key(tmp_path, monkeypatch):
    path = str(tmp_path / "recommended.json")
    S.save({**S.built_in(TODAY), "prefs": {"premium/image": [["nope", ["fal"]]]}}, path)
    monkeypatch.setenv("RECOMMEND_SIGNING_KEY", SECRET.hex())
    with pytest.raises(SystemExit, match="not valid"):
        S.sign(path)
    S.save(S.built_in(TODAY), path)
    monkeypatch.delenv("RECOMMEND_SIGNING_KEY")
    with pytest.raises(SystemExit, match="missing"):
        S.sign(path)


def test_the_committed_list_is_valid():
    with open(S.FILE, encoding="utf-8") as f:
        assert recommend.problems(json.load(f)) == []


def test_the_built_in_list_names_the_lipsync_models_and_finds_newer_ones():
    from filmcrafter_engine.render import AUTO_LIPSYNC
    doc = S.built_in(TODAY)
    assert doc["lipsync"] == AUTO_LIPSYNC
    new, summary = S.propose(doc, {"fal": ["fal-ai/sync-lipsync/v4", "fal-ai/sync-lipsync/v2"]}, TODAY)
    assert new["lipsync"]["fal"] == "fal-ai/sync-lipsync/v4" and new["lipsync"]["kie"] == AUTO_LIPSYNC["kie"] and "lip-sync" in summary
    assert recommend.problems(new) == []
