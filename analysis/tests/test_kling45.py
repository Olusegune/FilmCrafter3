"""Kling 4.5 Preview: chosen by name, never by default, and nothing a saved project uses changes.

Fixtures only (the two manifests are the providers' own public schemas read on 2026-12-20); no network, no key, no render, no spend.
Nothing here marks the model as verified: that needs a real render."""
import json
import os

import pytest

from filmcrafter_engine import model_audit as A, render as R, router as RT, routing

FIX = os.path.join(os.path.dirname(__file__), "fixtures")
OLD_KLING = {"label": "Kling", "kind": "video", "fal": "fal-ai/kling-video/v3/turbo/pro/image-to-video", "kie": "kling-2.6/image-to-video"}


def manifest(provider):
    with open(os.path.join(FIX, f"kling45_{provider}_manifest.json"), encoding="utf-8") as fh:
        return json.load(fh)


def request(provider, end=False):
    man = manifest(provider)
    refs = list(A.REFS) + ([A.END] if end else [])
    pl = R.compile_request(A.SHOT, None, A.PLAN, A.PROJECT, man, refs)
    pl = R.fill_required(man, pl, refs)
    return man, R.exclusive_inputs(man["provider"], man["model"], pl, man)


# ---- saved projects keep their route

def test_plain_kling_still_means_the_model_saved_projects_use():
    assert RT.FAMILIES["kling"] == OLD_KLING
    assert RT.find_family("regenerate shot 12 using Kling") == "kling"
    assert RT.equivalent("fal", OLD_KLING["fal"], to="kie") is None or RT.equivalent("fal", OLD_KLING["fal"], to="kie")["model"] != RT.FAMILIES["kling-4-5"]["kie"]


@pytest.mark.parametrize("words", ["use Kling 4.5", "render it with kling 4.5 preview", "Kling-4.5 on fal", "kling v4.5"])
def test_kling_45_is_chosen_by_name(words):
    assert RT.find_family(words) == "kling-4-5"


def test_no_preset_picks_kling_45():
    from filmcrafter_engine import forecast
    picked = {fam for prefs in routing.PREFS.values() for fam, _providers in prefs}
    assert "kling-4-5" not in picked and "kling" in picked          # the presets still choose the old Kling
    assert all("kling-4-5" not in p[2] + p[3] for p in forecast.TIERS)


def test_it_is_not_marked_verified_without_a_real_render():
    fam = RT.FAMILIES["kling-4-5"]
    assert fam["preview"] is True
    assert not RT.VERIFIED.get(("fal", fam["fal"])) and not RT.VERIFIED.get(("kie", fam["kie"]))


# ---- which provider gets it

def test_route_picks_the_chosen_provider_and_the_providers_own_id(monkeypatch):
    monkeypatch.setenv("FAL_KEY", "x")
    monkeypatch.setenv("KIE_KEY", "x")
    monkeypatch.setattr(R, "kie_listed", lambda m: True)
    assert RT.route("kling-4-5", "fal")["model"] == "kling/v4.5-preview/image-to-video"
    assert RT.route("kling-4-5", "kie")["model"] == "kling/v4-5-preview-image-to-video"
    assert RT.route("kling-4-5", "kie")["verified"] is None


def test_when_kie_stops_listing_it_the_fal_route_is_used_and_kie_alone_says_so(monkeypatch):
    monkeypatch.setenv("FAL_KEY", "x")
    monkeypatch.setenv("KIE_KEY", "x")
    monkeypatch.setattr(R, "kie_listed", lambda m: False)
    assert RT.route("kling-4-5")["provider"] == "fal"
    monkeypatch.delenv("FAL_KEY")
    with pytest.raises(SystemExit) as e:
        RT.route("kling-4-5")
    assert "no longer lists" in str(e.value)


def test_without_any_key_it_says_which_to_add(monkeypatch):
    monkeypatch.delenv("FAL_KEY", raising=False)
    monkeypatch.delenv("KIE_KEY", raising=False)
    with pytest.raises(SystemExit) as e:
        RT.route("kling-4-5")
    assert "key in Settings" in str(e.value)


def test_the_model_list_offers_it_beside_kling_with_a_preview_warning(monkeypatch):
    monkeypatch.setenv("FAL_KEY", "x")
    rows = [m for m in routing.models("video") if m["family"] == "kling-4-5"]
    assert rows and rows[0]["verified"] is False and "preview" in rows[0]["watch"].lower()
    assert any(m["family"] == "kling" for m in routing.models("video"))


# ---- the request each provider would get (from the providers' own schemas)

@pytest.mark.parametrize("provider,first,last", [("fal", "start_image_url", "end_image_url"), ("kie", "first_frame_url", "last_frame_url")])
def test_the_roles_read_from_each_schema(provider, first, last):
    roles = manifest(provider)["roles"]
    assert roles["first_frame"] == first and roles["last_frame"] == last
    assert roles["duration"] == "duration" and roles["resolution"] == "resolution" and "ref_images" not in roles


@pytest.mark.parametrize("provider,first,last", [("fal", "start_image_url", "end_image_url"), ("kie", "first_frame_url", "last_frame_url")])
def test_first_and_last_frames_duration_resolution_and_nothing_unsupported(provider, first, last):
    man, pl = request(provider)
    assert pl[first] == "https://x/keyframe.png" and last not in pl
    assert 3 <= pl["duration"] <= 45 and isinstance(pl["duration"], int)
    assert pl["resolution"] in ("480p", "1080p")
    assert set(pl) <= {f["name"] for f in man["inputs"]}
    assert not [v for v in pl.values() if isinstance(v, str) and any(x in v for x in ("char_sheet", "home.png", "bell.png"))]   # it takes no reference pictures
    _, with_end = request(provider, end=True)
    assert with_end[first] == "https://x/keyframe.png" and with_end[last] == "https://x/end.png"


@pytest.mark.parametrize("provider", ["fal", "kie"])
def test_the_offline_audit_finds_nothing_wrong(provider):
    assert A.audit_one(manifest(provider)) == [] and A.audit_one(manifest(provider), True) == []


def test_a_request_the_schema_does_not_allow_is_caught():
    man, pl = request("kie")
    assert list(R.validate_request(man, {**pl, "resolution": "4K"}))
    del pl["first_frame_url"]
    assert list(R.validate_request(man, pl))          # Kie requires a first frame: a last frame alone is refused
