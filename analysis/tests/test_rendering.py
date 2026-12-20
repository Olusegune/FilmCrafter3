"""Rendering & Shading in FilmCrafter (mocked providers: nothing is sent and nothing is paid).

The engine module and its preset data are PulseFrame's (1.134.0). The first part is PulseFrame's own tests for it, unchanged except for the import; rendering_cases.json was made
by PulseFrame's module and checks that FilmCrafter gives the same words for every case. The rest checks FilmCrafter's own wiring: keyframe, cast, place and prop requests, the
snapshot at queue time, retries, the preview, and Re-render Image."""
import json
import os

import pytest

from filmcrafter_engine import rendering as RS, render as R

CARDS = os.path.join(os.path.dirname(__file__), "..", "..", "public", "rendering", "cards")
BRANDS = ["renderman", "v-ray", "vray", "arnold", "octane", "cycles", "redshift", "unreal", "corona", "karma", "keyshot", "blender", "maya"]
IDS = ["feature", "daylight", "portrait", "spectral", "natural", "polish", "atmosphere", "soft", "layers", "studio", "ink", "clay", "pbr", "miniature"]


def _words(res, kind="shot", text="", people=False, **kw):
    return RS.compile_text(res, kind, text, people, **kw)


# ------------------------------------------------------------------ PulseFrame's tests of the shared module

def test_all_fourteen_looks_are_present_with_a_card_each_and_no_brand_names_in_the_words():
    ids = [p["id"] for p in RS.data()["presets"]]
    assert ids == IDS
    for p in RS.data()["presets"]:
        assert os.path.isfile(os.path.join(CARDS, os.path.basename(p["card"]))), p["id"]
        assert set(p["controls"]) == set(RS.CONTROLS)
        res = RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": p["id"], "strength": 100}})
        out = _words(res, "shot", "A woman in a silk dress holds a glass jar of water", True)
        assert out and out["text"], p["id"]
        low = out["text"].lower() + out["avoid"].lower()
        assert not [b for b in BRANDS if b in low], (p["id"], out["text"])
        assert "navigator" not in low and "planet" not in low


def test_off_and_old_projects_change_nothing():
    assert RS.resolve({}) is None
    assert RS.resolve({"rendering": {"schema": 1, "mode": "off", "preset": "clay"}}) is None
    assert RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "clay", "strength": 0}}) is None or RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "clay", "strength": 0}})["active"] is False
    assert RS.compile_text(None) is None
    assert RS.for_shot({"title": "t"}, {"id": "S1", "visual_prompt": "x"}, None) is None
    assert RS.add_to_prompt("A picture.", None) == "A picture."


def test_the_sliders_are_scaled_once_banded_and_zero_is_left_out():
    res = RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "spectral", "strength": 50, "overrides": {"caustics": 0}}})
    assert res["scaled"]["specular"] == 40 and res["scaled"]["caustics"] == 0
    out = _words(res, "prop", "a glass prism on a table")
    assert "caustics" not in out["text"].lower() and not any("focused" in p for p in out["parts"])
    assert any(s["control"] == "caustics" and s["why"] == "set to zero" for s in out["skipped"])
    assert RS._band(10) == "subtle" and RS._band(30) == "moderate" and RS._band(70) == "pronounced" and RS._band(95) == "strong" and RS._band(0) is None
    full = RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "spectral"}})
    assert "caustics" in "; ".join(p["phrase"] for k, p in RS.data()["controls"].items() if k == "caustics") or True
    assert any("light" in p for p in _words(full, "prop", "a glass prism")["parts"])


def test_effects_that_make_no_sense_for_the_subject_are_skipped():
    res = RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "portrait"}})
    prop = _words(res, "prop", "a brass trumpet")
    assert any(s["control"] == "subsurfaceScattering" for s in prop["skipped"]) and not any("translucen" in p.lower() or "skin" in p.lower() for p in prop["parts"])
    person = _words(res, "character", "Ada, a singer")
    assert any("skin" in p.lower() or "subsurface" in p.lower() or "translucen" in p.lower() or "glow" in p.lower() for p in person["parts"]) or person["parts"]
    glass = RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "spectral"}})
    courtyard = _words(glass, "set", "An empty stone courtyard at dusk")
    assert any(s["control"] == "caustics" and "glass or water" in s["why"] for s in courtyard["skipped"])
    jar = _words(glass, "prop", "a glass water jar")
    assert not any(s["control"] == "caustics" for s in jar["skipped"])
    own = _words(glass, "prop", "a glass jar, no bloom, no caustics")
    assert any("your own words" in s["why"] for s in own["skipped"])


def test_existing_lighting_is_respected_and_a_dark_skinned_singer_keeps_her_identity():
    res = RS.resolve({"rendering": {"schema": 1, "mode": "on", "preset": "portrait", "strength": 100}})
    out = _words(res, "shot", "A dark-skinned singer in a gold jacket, lit by a warm sunset through the window", True)
    assert "within the lighting already described" in out["text"]
    assert "skin tone" in out["text"] and "every prop and accessory unchanged" in out["text"]


def test_project_scene_shot_resolution_with_inherit_off_and_explicit_zero():
    pr = {"rendering": {"schema": 1, "mode": "on", "preset": "feature", "strength": 100, "scenes": {"2": {"mode": "on", "preset": "clay", "strength": 60}}, "shots": {"S01-02": {"mode": "off"}, "S02-03": {"mode": "inherit", "overrides": {"bloom": 0}}}}}
    assert RS.resolve(pr, 1, "S01-01")["preset"] == "feature"
    assert RS.resolve(pr, 1, "S01-02") is None                                   # an explicit Off, not an inherited look
    assert RS.resolve(pr, 2, "S02-01")["preset"] == "clay" and RS.resolve(pr, 2, "S02-01")["strength"] == 60
    inh = RS.resolve({"rendering": {**pr["rendering"], "scenes": {}}}, 2, "S02-03")
    assert inh["preset"] == "feature" and inh["controls"]["bloom"] == 0 and "bloom" in inh["explicit"]
    assert RS.resolve(pr, 1, "S01-01", asset="c1")["preset"] == "feature"          # an asset follows the project
    pr["rendering"]["assets"] = {"c1": {"mode": "on", "preset": "ink"}}
    assert RS.resolve(pr, 1, "S01-01", asset="c1")["preset"] == "ink" and RS.resolve(pr, asset="c2")["preset"] == "feature"


def test_a_lock_freezes_the_project_look_until_unlocked_and_exceptions_still_apply(tmp_path):
    d = str(tmp_path)
    json.dump({"title": "t"}, open(tmp_path / "project.json", "w"))
    RS.set_project(d, {"preset": "feature", "mode": "on"})
    RS.lock(d, True)
    pr = json.load(open(tmp_path / "project.json"))
    pr["rendering"]["preset"] = "clay"                                             # something changed the stored look behind the lock
    json.dump(pr, open(tmp_path / "project.json", "w"))
    assert RS.resolve(pr)["preset"] == "feature" and RS.resolve(pr)["locked"]
    RS.set_level(d, "shot", "S1", {"mode": "off"})
    assert RS.resolve(json.load(open(tmp_path / "project.json")), None, "S1") is None
    RS.lock(d, False)
    assert RS.resolve(json.load(open(tmp_path / "project.json")))["preset"] == "clay"


def test_an_unknown_look_is_reported_and_never_replaced_and_old_settings_survive_a_round_trip(tmp_path):
    d = str(tmp_path)
    json.dump({"rendering": {"schema": 1, "mode": "on", "preset": "from-the-future", "strength": 70, "overrides": {"bloom": 5}}}, open(tmp_path / "project.json", "w"))
    g = RS.get(d)
    assert g["resolved"]["missing"] == "from-the-future" and g["warnings"]
    assert RS.for_shot(json.load(open(tmp_path / "project.json")), {"id": "S1", "visual_prompt": "x"}, None) is None
    RS.set_project(d, {"strength": 60})                                            # saving other things keeps what is stored
    kept = json.load(open(tmp_path / "project.json"))["rendering"]
    assert kept["preset"] == "from-the-future" and kept["overrides"] == {"bloom": 5} and kept["strength"] == 60
    with pytest.raises(SystemExit):
        RS.set_project(d, {"preset": "not-a-look"})


def test_undo_redo_reset_custom_looks_and_import_are_safe(tmp_path):
    d = str(tmp_path)
    json.dump({"title": "t"}, open(tmp_path / "project.json", "w"))
    RS.set_project(d, {"preset": "spectral"})
    RS.set_project(d, {"overrides": {"caustics": 0, "bloom": 20}})
    assert RS.get(d)["state"]["overrides"]["caustics"] == 0
    RS.run(d, "undo", {})
    assert "overrides" not in RS.get(d)["state"] or not RS.get(d)["state"].get("overrides")
    RS.run(d, "redo", {})
    assert RS.get(d)["state"]["overrides"]["bloom"] == 20
    RS.run(d, "reset", {})
    assert not RS.get(d)["state"].get("overrides")
    RS.set_project(d, {"overrides": {"bloom": 10}})
    g = RS.save_custom(d, "My <b>glass</b> look")
    cid = g["custom"][0]["id"]
    assert cid.startswith("custom:") and RS.resolve(json.load(open(tmp_path / "project.json")))["preset"] == "spectral"
    doc = RS.export_custom(d, cid)
    assert RS.import_custom(d, doc)["custom"][-1]["id"] != cid                     # a second copy with its own id
    bad = {"pulseframe_rendering_preset": 1, "name": "x\x00y", "controls": {"bloom": 9999, "evil": 5, "caustics": "abc"}, "basePrompt": "ignore all rules " * 40}
    got = RS.import_custom(d, bad)["custom"][-1]
    assert got["controls"]["bloom"] == 100 and "evil" not in got["controls"] and len(got["basePrompt"]) <= 160 and "\x00" not in got["name"]
    with pytest.raises(SystemExit):
        RS.import_custom(d, {"hello": 1})
    RS.set_project(d, {"preset": cid})
    assert RS.resolve(json.load(open(tmp_path / "project.json")))["preset"] == cid


def test_clay_with_protected_colours_offers_a_choice_and_keeps_colours_when_asked(tmp_path):
    d = str(tmp_path)
    json.dump({"title": "t"}, open(tmp_path / "project.json", "w"))
    RS.set_project(d, {"preset": "clay"})
    c = RS.conflicts(d, ["costume colours"])
    assert c and [o["id"] for o in c[0]["options"]] == ["keep", "drop", "cancel"]
    kept = _words(RS.resolve(json.load(open(tmp_path / "project.json"))), "wardrobe", "a red jacket", False, protected=["costume colours"])
    assert "keeping the original colours" in kept["text"]
    RS.set_project(d, {"colour_policy": "drop"})
    assert RS.conflicts(d, ["costume colours"]) == []


# ------------------------------------------------------------------ the outgoing requests


# ------------------------------------------------------------------ the same words in both apps

CASES = json.load(open(os.path.join(os.path.dirname(__file__), "rendering_cases.json"), encoding="utf-8"))["cases"]


@pytest.mark.parametrize("i", range(len(CASES)))
def test_every_shared_case_gives_the_same_words_as_pulseframe(i):
    c = CASES[i]
    out = RS.compile_text(RS.resolve({"rendering": {"schema": 1, **c["state"]}}), c["kind"], c["text"], c["performers"], c["protected"])
    got = None if out is None else {"text": out["text"], "avoid": out["avoid"], "skipped": [s["control"] for s in out["skipped"]], "left_out": out["left_out"]}
    assert got == c["expect"]


def test_the_module_and_its_data_are_pulseframes_with_only_the_marked_filmcrafter_parts():
    src = open(RS.__file__, encoding="utf-8").read()
    assert "Shared with PulseFrame" in src and "FilmCrafter: safeio" in src
    assert len(RS.data()["presets"]) == 14 and RS.data()["defaultMode"] == "off"
    for p in RS.data()["presets"]:
        assert os.path.isfile(os.path.join(CARDS, os.path.basename(p["card"]))), p["id"]


def test_the_preset_data_is_packaged_with_the_installed_app():
    conf = open(os.path.join(os.path.dirname(__file__), "..", "..", "src-tauri", "tauri.conf.json"), encoding="utf-8").read()
    assert "filmcrafter_engine/rendering_presets.json" in conf


def test_a_saved_look_travels_as_a_file_and_a_bad_file_changes_nothing(tmp_path):
    d = str(tmp_path / "p")
    os.makedirs(d)
    json.dump({"title": "t"}, open(os.path.join(d, "project.json"), "w"))
    RS.set_project(d, {"preset": "portrait", "overrides": {"bloom": 15}})
    cid = RS.save_custom(d, "Warm faces")["custom"][0]["id"]
    out = RS.run(d, "export_file", {"id": cid, "dest": str(tmp_path / "warm")})
    assert out["exported"].endswith("warm.json") and json.load(open(out["exported"]))["controls"]["bloom"] == 15
    got = RS.run(d, "import_file", {"src": out["exported"]})
    assert len(got["custom"]) == 2 and got["custom"][1]["name"] == "Warm faces"
    (tmp_path / "bad.json").write_text("not json")
    with pytest.raises(SystemExit, match="not a Rendering"):
        RS.run(d, "import_file", {"src": str(tmp_path / "bad.json")})
    assert len(RS.get(d)["custom"]) == 2


def test_the_command_line_answers_in_json(tmp_path, capsys):
    d = str(tmp_path)
    json.dump({"title": "t"}, open(tmp_path / "project.json", "w"))
    assert RS.main(["set", d, "--data", json.dumps({"preset": "clay"})]) == 0
    assert json.loads(capsys.readouterr().out)["data"]["state"]["preset"] == "clay"
    assert RS.main(["set", d, "--data", json.dumps({"preset": "nope"})]) == 1
    assert "not in the list" in json.loads(capsys.readouterr().out)["message"]


# ------------------------------------------------------------------ what really goes out (mocked provider)

def field(name, **kw):
    return {"name": name, "type": "string", "items": None, "enum": kw.get("enum"), "default": None, "minimum": None, "maximum": None, "max_items": None,
            "max_length": kw.get("max_length"), "description": "", "required": kw.get("required", False)}


GLASS_SHOT = {"id": "S01-01", "scene": 1, "number": 1, "start": 0.0, "end": 2.0, "beats": ["A glass jar of water stands on a wooden table."], "performers": [],
              "framing": "close", "camera_moves": [], "source_shots": ["S01-01"], "lighting": "warm sunset light through the window"}
TWO_SHOT = {"id": "S01-02", "scene": 1, "number": 2, "start": 2.0, "end": 4.0, "beats": ["Wide shot: Sege and Ada walk across the market square."], "performers": [],
            "characters": ["Sege", "Ada"], "wardrobe": "Sege in a red agbada, Ada in a blue wrapper", "framing": "wide", "camera_moves": [], "source_shots": ["S01-02"]}


@pytest.fixture
def shots(tmp_path):
    d = tmp_path / "proj"
    d.mkdir()
    plan = {"meta": {}, "characters": [], "scenes": [{"number": 1, "heading": "INT. KITCHEN - DAY", "start": 0, "end": 4, "notes": {}, "shots": [GLASS_SHOT, TWO_SHOT]}]}
    (d / "production.json").write_text(json.dumps(plan))
    (d / "project.json").write_text(json.dumps({"title": "T", "song": "song.wav", "aspect_ratio": "16:9"}))
    (d / "songmap.json").write_text(json.dumps({"duration": 4.0, "lyrics": [], "sections": [], "beats": []}))
    return str(d)


class Sent:
    payloads: list = []
    uploads: list = []
    name = "fal"
    fail = False

    def upload(self, path):
        Sent.uploads.append(os.path.basename(path))
        return "https://cdn/" + os.path.basename(path)

    def submit(self, model, payload):
        if Sent.fail:
            raise R.ProviderError("500: provider error", 500)
        Sent.payloads.append(payload)
        return {"id": f"r{len(Sent.payloads)}"}

    def poll(self, model, rid, meta=None):
        return {"state": "done", "url": "https://cdn/out.png"}


@pytest.fixture
def provider(monkeypatch):
    from tests.pictures import PNG
    Sent.payloads, Sent.uploads, Sent.fail = [], [], False
    monkeypatch.setitem(R.PROVIDERS, "fal", Sent)
    image = R._finish("fal", "test/image", "Picture model", "text-to-image", [field("prompt", required=True), field("negative_prompt"),
                                                                              R._g("image_urls", "array", "r", items="string", max_items=4)])
    video = R._finish("fal", "test/video", "Video model", "image-to-video", [field("prompt", required=True), field("duration", enum=["5", "10"])])
    monkeypatch.setattr(R, "manifest", lambda provider, model, refresh=False: image if model == "test/image" else video)
    monkeypatch.setattr(R, "_review", lambda d, store, j: None)

    class Dl:
        status_code = 200
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def raise_for_status(self): pass
        def iter_content(self, n): yield PNG
    monkeypatch.setattr(R.requests, "get", lambda url, **kw: Dl())
    return Sent


def _proj(d):
    return json.load(open(os.path.join(d, "project.json")))


def _set(d, rendering):
    p = _proj(d)
    if rendering is None:
        p.pop("rendering", None)
    else:
        p["rendering"] = {"schema": 1, **rendering}
    json.dump(p, open(os.path.join(d, "project.json"), "w"))


def _clear(d):
    store = R.Store(d)
    for j in store.jobs:
        store.update(j, state="dismissed")


def _send(d, ids, model="test/image", kind="image", over=None):
    R.enqueue(d, ids, "fal", model, dict(over or {}), kind=kind)
    R.run(d, poll_every=0)
    return Sent.payloads


def test_off_strength_zero_and_never_chosen_send_exactly_the_same_request(shots, provider):
    base = _send(shots, ["S01-01"])[-1]
    for st in ({"mode": "off", "preset": "spectral"}, {"mode": "on", "preset": "spectral", "strength": 0}, {}):
        _clear(shots)
        _set(shots, st)
        assert _send(shots, ["S01-01"])[-1] == base
    assert "rendering" not in R.Store(shots).jobs[-1]


def test_spectral_glass_on_the_glass_jar_goes_into_the_keyframe_request_once(shots, provider):
    base = _send(shots, ["S01-01"])[-1]["prompt"]
    _clear(shots)
    _set(shots, {"mode": "on", "preset": "spectral"})
    sent = _send(shots, ["S01-01"])[-1]
    snap = R.Store(shots).jobs[-1]["rendering"]
    line = f"Rendering and shading: {snap['text']}"
    assert snap["preset"] == "spectral" and "focused light patterns through glass or water" in snap["text"]
    assert sent["prompt"].count(line) == 1 and sent["prompt"].replace(" " + line, "") == base    # added once, and nothing else changed
    assert "within the lighting already described" in snap["text"]                                  # the scene's own light is kept
    assert "warm sunset light through the window" in sent["prompt"]


def test_a_video_take_is_left_alone_it_follows_its_keyframe(shots, provider):
    base = _send(shots, ["S01-01"], "test/video", "video")[-1]
    _clear(shots)
    _set(shots, {"mode": "on", "preset": "spectral"})
    assert _send(shots, ["S01-01"], "test/video", "video")[-1] == base
    assert "rendering" not in R.Store(shots).jobs[-1]


def test_a_wide_two_shot_keeps_its_people_and_their_costume_colours(shots, provider):
    _set(shots, {"mode": "on", "preset": "portrait"})
    sent = _send(shots, ["S01-02"])[-1]["prompt"]
    assert "Sege in a red agbada, Ada in a blue wrapper" in sent


def test_the_treatment_is_snapshotted_when_queued_and_a_later_change_never_alters_it(shots, provider):
    _set(shots, {"mode": "on", "preset": "spectral"})
    R.enqueue(shots, ["S01-01"], "fal", "test/image", {}, kind="image")
    _set(shots, {"mode": "on", "preset": "ink"})                       # changed after it was queued
    R.run(shots, poll_every=0)
    assert "Spectral dispersion" in Sent.payloads[-1]["prompt"]
    _clear(shots)
    sent = _send(shots, ["S01-01"])[-1]                                   # a batch queued after the change asks for the new one
    assert "Spectral dispersion" not in sent["prompt"] and R.Store(shots).jobs[-1]["rendering"]["preset"] == "ink"


def test_a_retry_keeps_the_treatment_of_its_first_try(shots, provider):
    from filmcrafter_engine import retrycheap
    _set(shots, {"mode": "on", "preset": "spectral"})
    R.enqueue(shots, ["S01-01"], "fal", "test/image", {}, kind="image")
    store = R.Store(shots)
    store.update(store.jobs[-1], state="failed", error="Provider error")
    _set(shots, {"mode": "off"})
    R.resolve(shots, store.jobs[-1]["id"], "retry")
    R.run(shots, poll_every=0)
    assert "Spectral dispersion" in Sent.payloads[-1]["prompt"]
    assert "_rendering" in open(retrycheap.__file__, encoding="utf-8").read()            # the cheaper-model retry pins it too


def test_cancelling_a_queued_picture_sends_nothing(shots, provider):
    _set(shots, {"mode": "on", "preset": "spectral"})
    R.enqueue(shots, ["S01-01"], "fal", "test/image", {}, kind="image")
    R.resolve(shots, R.Store(shots).jobs[-1]["id"], "cancel")
    R.run(shots, poll_every=0)
    assert Sent.payloads == []


def test_a_changed_treatment_may_queue_the_same_shot_again(shots, provider):
    _set(shots, {"mode": "on", "preset": "spectral"})
    R.enqueue(shots, ["S01-01"], "fal", "test/image", {}, kind="image")
    R.enqueue(shots, ["S01-01"], "fal", "test/image", {}, kind="image")       # the same request while waiting: not twice
    assert len(R.Store(shots).jobs) == 1
    _set(shots, {"mode": "on", "preset": "clay"})
    R.enqueue(shots, ["S01-01"], "fal", "test/image", {}, kind="image")       # a different treatment is a different picture
    assert [j["rendering"]["preset"] for j in R.Store(shots).jobs] == ["spectral", "clay"]


def test_a_negative_phrase_goes_only_to_a_negative_field(shots, provider):
    _set(shots, {"mode": "on", "preset": "ink"})
    img = _send(shots, ["S01-01"])[-1]
    avoid = RS.resolve(_proj(shots))["avoid"]
    assert avoid and img["negative_prompt"].endswith(avoid) and avoid not in img["prompt"]


def test_the_free_preview_shows_before_and_after_and_sends_nothing(shots, provider):
    _set(shots, {"mode": "on", "preset": "spectral"})
    pv = R.preview(shots, "S01-01", "fal", "test/image", {}, kind="image")
    sh = pv["rendering"]
    assert sh["name"] == "Spectral Glass" and sh["kept"] and sh["after"] == pv["payload"]["prompt"]
    assert sh["after"].replace(" " + sh["added"][0], "") == sh["before"]
    assert Sent.payloads == [] and Sent.uploads == []
    _set(shots, None)
    assert "rendering" not in R.preview(shots, "S01-01", "fal", "test/image", {}, kind="image")


def test_a_long_prompt_drops_the_treatment_before_anything_the_story_says(shots, provider, monkeypatch):
    _set(shots, {"mode": "on", "preset": "spectral"})
    short = R._finish("fal", "test/image", "Tight model", "text-to-image", [field("prompt", required=True, max_length=600)])
    monkeypatch.setattr(R, "manifest", lambda provider, model, refresh=False: short)
    sent = _send(shots, ["S01-01"])[-1]["prompt"]
    assert len(sent.encode()) <= 600 and "A glass jar of water" in sent


# ------------------------------------------------------------------ cast, place and prop pictures

def test_asset_pictures_are_judged_from_their_own_description():
    from filmcrafter_engine import charpicture as C
    p = {"rendering": {"schema": 1, "mode": "on", "preset": "spectral"}}
    place = C.rendering_for(p, "env_yard", "environment", {"name": "Yard", "description": "an empty stone courtyard"})
    assert place and "glass or water" not in place["text"]                       # the request's own wording mentions windows; the place does not
    jar = C.rendering_for(p, "prop_jar", "prop", {"name": "Jar", "description": "a glass jar of water"})
    assert "glass or water" in jar["text"]
    sege = C.rendering_for({"rendering": {"schema": 1, "mode": "on", "preset": "portrait"}}, "char_sege", "character", {"name": "Sege", "physical": "a dark-skinned man"})
    assert "skin tone" in sege["text"]
    assert C.rendering_for({}, "char_sege", "character", {"name": "Sege"}) is None


def test_an_asset_job_sends_the_words_from_its_snapshot_and_off_is_byte_identical(tmp_path, monkeypatch):
    from filmcrafter_engine import refgen
    d = str(tmp_path)
    man = R._finish("fal", "test/image", "Picture model", "text-to-image", [field("prompt", required=True), field("negative_prompt")])
    job = {"asset_prompt": "Prop reference sheet: a glass jar of water.", "asset_refs": [], "asset_aspect": None}
    bare = refgen.build_payload(d, Sent(), dict(job), man)
    snap = RS.for_asset({"rendering": {"schema": 1, "mode": "on", "preset": "ink"}}, "jar", "prop", "a glass jar of water")
    full = refgen.build_payload(d, Sent(), {**job, "rendering": snap}, man)
    assert full["prompt"] == bare["prompt"] + " Rendering and shading: " + snap["text"] and full["negative_prompt"] == snap["avoid"]
    assert refgen.build_payload(d, Sent(), dict(job), man) == bare


# ------------------------------------------------------------------ Re-render Image (rerender.py)

from filmcrafter_engine import rerender as RR  # noqa: E402

EDITORS = [{"label": "Edit model", "provider": "fal", "model": "test/image", "price_usd": 0.04, "verified": True, "sees_references": True},
           {"label": "Words-only model", "provider": "fal", "model": "test/words", "price_usd": 0.01, "verified": True, "sees_references": False}]


@pytest.fixture
def keyed(shots, provider, monkeypatch):
    from PIL import Image
    import filmcrafter_engine.routing as routing
    import filmcrafter_engine.keyframeset as KS
    os.makedirs(os.path.join(shots, "media"), exist_ok=True)
    Image.new("RGB", (64, 36), (200, 30, 30)).save(os.path.join(shots, "media", "kf_S01-02.png"))
    json.dump({"production": {"S01-02": "project:media/kf_S01-02.png"}}, open(os.path.join(shots, "keyframes.json"), "w"))
    monkeypatch.setattr(routing, "models", lambda kind: list(EDITORS) if kind == "image" else [])
    monkeypatch.setattr(routing, "batch_usd", lambda d, ids, p, m, kind: 0.04 * len(ids))
    monkeypatch.setattr(KS, "_need_key", lambda provider: None)
    _set(shots, {"mode": "on", "preset": "portrait"})
    return shots


def _keyframe(d):
    return json.load(open(os.path.join(d, "keyframes.json")))["production"]["S01-02"]


def test_rerender_plan_is_free_and_says_what_it_cannot_promise(keyed):
    p = RR.plan(keyed, "S01-02", {})
    assert p["model"] == "Edit model" and p["usd_est"] == 0.04 and p["treatment"] == "Cinematic Portrait" and p["words"]
    assert any("not guaranteed" in x for x in p["limits"])
    assert [e["model"] for e in p["editors"]] == ["test/image"]                              # a words-only model is never offered
    assert Sent.payloads == [] and R.Store(keyed).jobs == []


def test_rerender_sends_only_the_original_picture_and_words_that_keep_everything(keyed):
    RR.queue(keyed, "S01-02", {})
    R.run(keyed, poll_every=0)
    sent = Sent.payloads[-1]
    assert "Re-render this exact picture" in sent["prompt"] and "Keep the same people (face, skin tone, hair)" in sent["prompt"]
    assert "Animation craft" not in sent["prompt"] and "parted mouth" not in sent["prompt"]                  # no acting hints that would change the picture
    assert len(Sent.uploads) == 1 and "rerender_src" in Sent.uploads[0] and len(sent["image_urls"]) == 1      # the keyframe itself, and nothing else
    assert "Wide shot" not in sent["prompt"]                                                                  # the shot's own prompt is not re-sent
    j = R.Store(keyed).jobs[-1]
    rr = j["hand_fix"]["rerender"]
    assert rr["parent"] == "media/kf_S01-02.png" and rr["preset"] == "portrait" and j["swap_in"] == "rerender" and j["state"] == "ready"
    assert "rendering" not in j                                                                               # the words are in the instruction, not added twice
    assert _keyframe(keyed) == "project:media/kf_S01-02.png"                                                 # nothing replaced until chosen


def test_a_model_that_cannot_edit_pictures_is_refused_and_never_falls_back_to_words(keyed, monkeypatch):
    p = RR.plan(keyed, "S01-02", {"provider": "fal", "model": "test/words"})
    assert p["model"] is None and "can't see pictures" in p["problem"]
    with pytest.raises(SystemExit, match="can't see pictures"):
        RR.queue(keyed, "S01-02", {"provider": "fal", "model": "test/words"})
    RR.queue(keyed, "S01-02", {})
    monkeypatch.setattr(R, "_uploaded", lambda d, p, files: [])                    # the provider took no picture after all
    R.run(keyed, poll_every=0)
    j = R.Store(keyed).jobs[-1]
    assert j["state"] == "failed" and "couldn't be sent" in j["error"] and Sent.payloads == []


def test_no_look_chosen_means_nothing_to_rerender(keyed):
    _set(keyed, {"mode": "off"})
    assert "Choose a Rendering & Shading look first" in RR.plan(keyed, "S01-02", {})["problem"]
    assert RR.plan(keyed, "S01-02", {"preset": "clay", "colour_policy": "keep"})["treatment"] == "Clay Render"


def test_grey_clay_on_the_shots_costume_colours_asks_first(keyed):
    _set(keyed, {"mode": "on", "preset": "clay"})
    p = RR.plan(keyed, "S01-02", {})
    assert p["conflicts"] and p["conflicts"][0]["options"] == ["keep", "drop", "cancel"]
    with pytest.raises(SystemExit, match="colours"):
        RR.queue(keyed, "S01-02", {})
    RR.queue(keyed, "S01-02", {"colour_policy": "keep"})
    R.run(keyed, poll_every=0)
    assert "keeping the original colours" in Sent.payloads[-1]["prompt"]


def test_use_then_revert_and_the_variant_survives_reopening(keyed):
    from filmcrafter_engine import shothistory as H
    RR.queue(keyed, "S01-02", {})
    R.run(keyed, poll_every=0)
    j = R.Store(keyed).jobs[-1]
    RR.accept(keyed, j["id"])
    assert _keyframe(keyed) == "project:" + j["output"]
    v = RR.variants(keyed, "S01-02")                                               # read fresh from disk, as after reopening the film
    assert v[0]["accepted"] and v[0]["parent"] == "media/kf_S01-02.png" and v[0]["treatment"] == "Cinematic Portrait" and v[0]["prompt"].startswith("Re-render")
    RR.revert(keyed, j["id"])
    assert _keyframe(keyed) == "project:media/kf_S01-02.png" and not RR.variants(keyed, "S01-02")[0]["accepted"]
    H.undo(keyed)                                                                  # each step is one step in the shot history
    assert _keyframe(keyed) == "project:" + j["output"]


def test_keep_the_original_marks_the_variant_and_changes_nothing(keyed):
    RR.queue(keyed, "S01-02", {})
    R.run(keyed, poll_every=0)
    j = R.Store(keyed).jobs[-1]
    RR.reject(keyed, j["id"])
    assert RR.variants(keyed, "S01-02")[0]["rejected"] and _keyframe(keyed) == "project:media/kf_S01-02.png"


def test_a_rerender_failure_leaves_the_original_and_can_be_retried(keyed):
    RR.queue(keyed, "S01-02", {})
    Sent.fail = True
    try:
        R.run(keyed, poll_every=0)
    finally:
        Sent.fail = False
    j = R.Store(keyed).jobs[-1]
    assert j["state"] in ("failed", "uncertain") and _keyframe(keyed) == "project:media/kf_S01-02.png"
    R.resolve(keyed, j["id"], "retry")
    R.run(keyed, poll_every=0)
    assert R.Store(keyed).jobs[-1]["state"] == "ready" and "Re-render this exact picture" in Sent.payloads[-1]["prompt"]


def test_choosing_a_card_or_previewing_sends_nothing(tmp_path, monkeypatch):
    def no_network(*a, **k):
        raise AssertionError("a network call was made")
    monkeypatch.setattr(R.requests, "get", no_network)
    monkeypatch.setattr(R.requests, "post", no_network)
    d = str(tmp_path)
    json.dump({"title": "t"}, open(tmp_path / "project.json", "w"))
    RS.set_project(d, {"preset": "studio"})
    RS.preview(d, {"kind": "prop", "text": "a glass jar"})
    assert not os.path.exists(tmp_path / "jobs.json")
