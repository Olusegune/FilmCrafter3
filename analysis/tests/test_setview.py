"""The set from a shot's camera as a picture job's layout guide: the same shot gives the same view, events move things, nothing changes without a camera, and the request that would be sent carries it.
Free and local: nothing is sent."""
import json
import os

import numpy as np
import pytest
from PIL import Image

from filmcrafter_engine import make, setview as SV
from filmcrafter_engine import worldlock as WL
from tests.test_worldlock import film, market, shot_ids          # noqa: F401  (film is a fixture)


def prepared(film, tmp_path):
    sid, ids = market(film, tmp_path)
    make.sync(film)
    rd = make.render_dir(film)
    cam = WL.get(film, sid)["cameras"][0]["id"]
    first, second = shot_ids(film)[:2]
    for s in (first, second):
        SV.camera(rd, s, sid, cam)
    return rd, sid, ids, cam, first, second


def pixels(rd, v):
    return np.asarray(Image.open(os.path.join(rd, v["file"])).convert("RGB"), dtype=np.float32) / 255.0


def test_a_shot_with_no_camera_gets_nothing(film, tmp_path):
    market(film, tmp_path)
    make.sync(film)
    rd = make.render_dir(film)
    assert SV.look_up(rd, shot_ids(film)[0]) is None and SV.reference(rd, shot_ids(film)[0]) == ([], "", None)
    assert SV.status(str(tmp_path), "S01-01")["film"] is False


def test_the_same_shot_gives_the_same_view_and_a_prop_moved_earlier_is_in_its_new_place(film, tmp_path):
    rd, sid, ids, _, first, second = prepared(film, tmp_path)
    WL.event_set(film, sid, {"shot": first, "asset": ids["basket"], "kind": "move", "to": {"x": -1.6}, "state": "on the floor"})
    a, b = SV.look_up(rd, first), SV.look_up(rd, second)
    assert a["file"] == SV.look_up(rd, first)["file"] and a["words"] == "" and b["words"] == "Basket: on the floor" and "Basket" in a["told"]
    red = (230 / 255, 30 / 255, 30 / 255)
    across = lambda v: np.nonzero((np.abs(pixels(rd, v) - np.array(red)) < 0.18).all(axis=-1))[1].mean()       # which column the basket is in
    assert across(b) < across(a) - 100


def test_something_taken_away_is_said_so(film, tmp_path):
    rd, sid, ids, _, first, second = prepared(film, tmp_path)
    WL.event_set(film, sid, {"shot": first, "asset": ids["basket"], "kind": "remove"})
    assert SV.look_up(rd, second)["words"] == "Basket is no longer there"


def test_switched_off_and_mostly_empty_views_are_left_out(film, tmp_path):
    rd, sid, _, cam, first, _ = prepared(film, tmp_path)
    SV.use(rd, first, False)
    assert SV.look_up(rd, first) is None
    SV.use(rd, first, True)
    away = WL.camera_set(film, sid, {"name": "Away", "x": 0, "y": 1.6, "z": 0, "yaw": 180, "pitch": 0, "fov": 40})["id"]
    SV.camera(rd, first, sid, away)
    v = SV.look_up(rd, first)
    assert v["file"] is None and "past the edges" in v["reason"] and SV.reference(rd, first)[0] == []


def test_the_request_that_would_be_sent_carries_the_view_and_the_words(film, tmp_path, monkeypatch):
    from filmcrafter_engine import render as R
    rd, sid, ids, _, first, second = prepared(film, tmp_path)
    WL.event_set(film, sid, {"shot": first, "asset": ids["basket"], "kind": "move", "state": "tipped over"})
    refs, words, record = SV.reference(rd, second)
    assert refs[0]["kind"] == "setview" and os.path.isfile(refs[0]["path"]) and record["set"] == sid
    seen = {}

    def fake_compile(shot, scene, plan, project, man, references, *a, **k):
        seen.update(state=shot.get("_set_state"), kinds=[r.get("label") for r in references])
        raise SystemExit("stop before anything else")
    monkeypatch.setattr(R, "compile_request", fake_compile)
    monkeypatch.setattr(R, "manifest", lambda p, m: {"model": m, "title": m, "roles": {"prompt": "prompt", "ref_images": "image_urls"}, "inputs": {},
                                                     "caps": {"image_refs": 4, "video_refs": 0, "audio_refs": 0, "first_frame": False, "last_frame": False}})
    try:
        R.preview(rd, second, "fal", "any/model", None, "image")
    except SystemExit:
        pass
    assert seen["state"].endswith("Basket: tipped over") and SV.LABEL in seen["kinds"]


def test_a_picture_made_from_a_set_that_has_changed_is_marked(film, tmp_path):
    rd, sid, ids, _, first, _ = prepared(film, tmp_path)
    mark = SV.look_up(rd, first)["fingerprint"]
    json.dump({"jobs": [{"id": "j1", "shot_id": first, "kind": "image", "output": "media/a.png", "set_ref": {"fingerprint": mark}}]}, open(os.path.join(rd, "jobs.json"), "w"))
    assert SV.status(rd, first)["changed"] is False
    WL.camera_set(film, sid, {"name": "Other", "x": 1, "y": 1.6, "z": 0})          # something this shot does not see: not out of date
    assert SV.status(rd, first)["changed"] is False
    WL.asset_set(film, sid, {"id": ids["near"], "x": 2.0})
    assert SV.status(rd, first)["changed"] is True


def test_a_place_picture_never_sets_the_layout_of_a_shot_from_another_angle(film, tmp_path):
    rd, sid, _, main, first, second = prepared(film, tmp_path)
    side = WL.camera_set(film, sid, {"name": "Side", "x": 1.5, "y": 1.6, "z": 0, "yaw": -12, "pitch": 0, "fov": 50})["id"]
    SV.camera(rd, second, sid, side)
    Image.new("RGB", (70, 50), "tan").save(tmp_path / "p.png")
    place = {"label": "set / location reference: Market", "kind": "set", "path": str(tmp_path / "p.png"), "media": "image"}
    person = {"label": "reference for Maya", "kind": "character", "path": "m.png", "media": "image"}
    sent = lambda shot, limit=4, copies=False: SV.fit([person, place, *SV.reference(rd, shot)[0]], {"image": limit}, copies)[0]
    kinds = lambda refs: [r["kind"] for r in refs]
    near = WL.camera_set(film, sid, {"name": "Wide", "x": 0.2, "y": 1.5, "z": 1.5, "yaw": 4, "pitch": -3, "fov": 58})["id"]
    SV.camera(rd, first, sid, near)                                               # closer and barely turned: still the same angle
    assert SV.status(rd, second)["picture_camera"] == main                       # the first camera unless said otherwise
    assert kinds(sent(first)) == ["character", "set", "setview"]                  # the picture's own angle: it goes as before
    assert kinds(sent(second)) == ["character", "setview"]                        # another angle: left out
    looks = sent(second, copies=True)                                             # the film copies its pictures' look: close-ups go, never the whole picture
    assert kinds(looks) == ["character", "setview", "closeups"] and looks[2]["label"] == SV.CLOSEUP_LABEL
    assert kinds(sent(second, limit=1)) == ["character"]                          # no room for the view: nothing is taken away for it
    SV.picture(rd, second, sid, side)
    assert kinds(sent(second)) == ["character", "set", "setview"] and kinds(sent(first)) == ["character", "setview"]
    SV.picture(rd, second, sid, "any")
    assert kinds(sent(first)) == kinds(sent(second)) == ["character", "set", "setview"]
    with pytest.raises(SystemExit):
        SV.picture(rd, second, sid, "wk-nothing")


def test_things_behind_the_camera_or_outside_the_frame_are_named_so_they_are_not_painted_in(film, tmp_path):
    rd, sid, _, main, first, _ = prepared(film, tmp_path)
    s = WL.get(film, sid)
    cam = next(c for c in s["cameras"] if c["id"] == main)
    assert SV.unseen(s, s["assets"], cam, (1280, 720)) == []
    back = {**cam, "yaw": 180}
    assert set(SV.unseen(s, s["assets"], back, (1280, 720))) == {a["name"] for a in s["assets"]}
    assert "do not show them" not in SV.look_up(rd, first)["words"]
    away = WL.camera_set(film, sid, {"name": "Back", "x": 0, "y": 1.6, "z": 0, "yaw": 180, "pitch": 0, "fov": 40})["id"]
    SV.camera(rd, first, sid, away)
    refs, words, _ = SV.reference(rd, first)
    assert "Basket" in words and "do not show them" in words


def test_walls_are_never_named_as_out_of_view(film, tmp_path):
    box = lambda name, x, w, h, d: {"name": name, "x": x, "y": 0, "z": -3, "summary": {"bbox": [[-w / 2, 0, -d / 2], [w / 2, h, d / 2]]}}
    s = {"models": [box("Front wall", 0, 11, 3.2, 0.12), box("Side wall", 5, 0.12, 3.2, 9), box("Door", 1, 1.2, 2.4, 0.08)], "groups": []}
    cam = {"x": 0, "y": 1.6, "z": 0, "yaw": 0, "pitch": 0, "fov": 50}
    assert SV.unseen(s, [], cam, (1280, 720)) == ["Door"]


def test_the_keyframe_check_is_told_what_the_camera_cannot_see(film, tmp_path, monkeypatch):
    from filmcrafter_engine import director, llm, stills
    rd, sid, _, _, first, _ = prepared(film, tmp_path)
    away = WL.camera_set(film, sid, {"name": "Back", "x": 0, "y": 1.6, "z": 0, "yaw": 180, "pitch": 0, "fov": 40})["id"]
    SV.camera(rd, first, sid, away)
    hidden = SV.look_up(rd, first)["unseen"]
    assert "Basket" in hidden
    Image.new("RGB", (64, 36)).save(os.path.join(rd, "still.png"))
    asked = []

    class Brain:
        class responses:
            @staticmethod
            def create(**kw):
                asked.append(kw["input"])
                return type("R", (), {"output_text": json.dumps({"ok": True, "problems": [], "fix": ""})})()
    monkeypatch.setattr(llm, "client", lambda: Brain())
    monkeypatch.setattr(director, "resolve_model", lambda *a, **k: "m")
    job = {"shot_id": first, "plan": "production", "output": "still.png"}
    stills.check(rd, {**job, "set_ref": {"unseen": hidden}})
    stills.check(rd, job)
    said = [next(c["text"] for c in q[1]["content"] if c.get("text", "").startswith("The shot: ")) for q in asked]
    assert json.loads(said[0][10:])["not_in_view"] == hidden and "not_in_view" not in said[1]
    assert "never ask for one" in " ".join(asked[0][0]["content"].split())


def test_flat_pictures_seen_from_a_wrong_side_are_warned_about_before_a_picture_is_made(film, tmp_path):
    rd, sid, _, _, first, _ = prepared(film, tmp_path)
    assert SV.look_up(rd, first)["warning"] == ""
    WL.ground_set(film, sid, {"visible": True})
    WL.sky_set(film, sid, {"top": "#88aaff", "horizon": "#ddeeff"})
    for name, pose, word in (("Side", {"x": -6, "z": 6, "yaw": 80}, "from the side"), ("Top", {"y": 9, "z": 5, "pitch": -80}, "looks down"), ("Back", {"z": 12, "yaw": 180}, "from behind")):
        cam = WL.camera_set(film, sid, {"name": name, "fov": 60, **pose})["id"]
        SV.camera(rd, first, sid, cam)
        v = SV.look_up(rd, first)
        assert v["file"] and word in v["warning"], name
        assert v["warning"] in WL.render(film, sid, {"camera": cam, "size": [320, 180]})["warnings"]


def test_a_set_with_a_sky_still_reports_a_view_with_none_of_its_things(film, tmp_path):
    sid, _ = market(film, tmp_path)
    WL.sky_set(film, sid, {"top": "#88aaff", "horizon": "#ddeeff"})
    WL.ground_set(film, sid, {"visible": False})
    r = WL.render(film, sid, {"view": {"x": 0, "y": 1.6, "z": 0, "yaw": 180, "pitch": 0, "fov": 40}, "size": [320, 180]})
    assert r["uncovered"] == 1.0 and "nothing the set has" in r["warnings"][0]


def test_a_person_in_the_shot_is_drawn_and_one_who_is_not_is_left_out(film, tmp_path):
    rd, sid, _, _, first, _ = prepared(film, tmp_path)
    plan = json.load(open(os.path.join(rd, "production.json"), encoding="utf-8"))
    here = next(s for sc in plan["scenes"] for s in sc["shots"] if s["id"] == first)["performers"]
    assert here and set(here) <= set(WL.get(film, sid)["cast"])
    empty = pixels(rd, SV.look_up(rd, first))
    WL.character_set(film, sid, {"name": "Nobody Known", "x": 0, "z": 4})
    assert np.array_equal(empty, pixels(rd, SV.look_up(rd, first)))
    WL.character_set(film, sid, {"name": here[0], "x": 0, "z": 4})
    v = SV.look_up(rd, first)
    assert v["people"] == [here[0]] and f"{here[0]} stands exactly where" in v["told"] and not np.array_equal(empty, pixels(rd, v))
