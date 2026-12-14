"""Incoming shot packages: hostile and damaged files are refused and leave nothing behind, a good one becomes a numbered revision that is only reviewed by a person, and nothing here spends money.
The rough video is made by the real FFmpeg; nothing is sent to any provider."""
import hashlib
import json
import os
import stat
import subprocess
import zipfile

import pytest

from filmcrafter_engine import bible, shotpackage as SP, shots, story
from filmcrafter_engine.export import ffmpeg

SCRIPT = """INT. KITCHEN - MORNING

Sarah pours tea.

SARAH
He said he would call.

INT. HALL - DAY

Sarah walks.
"""
FRAMES = 12


@pytest.fixture(scope="session")
def rough(tmp_path_factory):
    """A real 12-frame, 24 fps, 160x90 mp4."""
    p = tmp_path_factory.mktemp("rough") / "rough.mp4"
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"testsrc=size=160x90:rate=24:duration={FRAMES / 24}", "-pix_fmt", "yuv420p", str(p)], check=True)
    return p.read_bytes()


@pytest.fixture
def film(tmp_path):
    d = story.create(str(tmp_path), "T", "screenplay", SCRIPT)["dir"]
    bible.seed(d)
    shots.breakdown(d)
    return d


def _sid(d, i=0):
    return shots._index(d)["order"][i]


def _camera(start=1, end=FRAMES):
    return {"name": "Camera", "sensorWidthMm": 36, "frames": [{"frame": f, "matrix": [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, f / 10, 0, 1], "focalLengthMm": 35} for f in range(start, end + 1)]}


def manifest(video: bytes, **over):
    m = {"format": "filmcrafter-shotbridge", "schemaVersion": 1, "packageId": "pk-1", "shot": {"id": "S01-01", "name": "Kettle"}, "createdBy": {"tool": "FilmCrafter Blender add-on", "blenderVersion": "5.2.1"},
         "video": {"file": "rough.mp4", "sha256": hashlib.sha256(video).hexdigest(), "size": len(video)}, "resolution": {"width": 160, "height": 90, "pixelAspect": {"num": 1, "den": 1}},
         "frameRate": {"num": 24, "den": 1}, "frames": {"start": 1, "end": FRAMES}, "camera": _camera(),
         "assignments": [{"objectName": "Sarah_rig", "assetId": "c_sarah", "role": "character"}, {"objectName": "Teapot", "assetId": "p_unknown", "role": "prop"}], "cues": [{"frame": 3, "text": "She pours"}]}
    m.update(over)
    return m


def build(path, video: bytes, m=None, extra=None, replace=None):
    """Write a package. `extra`: {name: bytes}. `replace`: {"rough.mp4": bytes} to put other bytes under a listed name."""
    m = m if m is not None else manifest(video)
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("manifest.json", json.dumps(m))
        z.writestr("rough.mp4", (replace or {}).get("rough.mp4", video))
        for name, data in (extra or {}).items():
            z.writestr(name, data)
    return str(path)


def snapshot(d):
    return sorted(os.path.relpath(os.path.join(r, f), d) for r, _, fs in os.walk(d) for f in fs)


def test_looking_inside_a_package_changes_nothing(film, tmp_path, rough):
    p = build(tmp_path / "a.shotbridge", rough)
    before = snapshot(film)
    out = SP.a_check(film, {"path": p})
    assert out["timing"]["frames"] == FRAMES and out["timing"]["seconds"] == 0.5 and out["camera"]
    assert "No model here takes a camera path" in out["note"] or "camera path as data" in out["note"]
    assert snapshot(film) == before


def test_a_good_package_becomes_a_revision_that_waits_for_a_person(film, tmp_path, rough):
    sid = _sid(film)
    p = build(tmp_path / "a.shotbridge", rough)
    st = SP.a_import(film, {"path": p, "shot": sid})
    r = st["revisions"][0]
    assert st["imported"] == 1 and r["status"] == "imported" and st["accepted"] is None and r["camera"] and r["video_checked"]
    folder = os.path.join(film, "shotpackages", sid, "r1")
    assert open(os.path.join(folder, "rough.mp4"), "rb").read() == rough
    assert json.load(open(os.path.join(folder, "camera.json")))["frames"][0]["frame"] == 1, "camera data is kept as given"
    assert [a["known"] for a in r["assignments"]] == [True, False] and r["unknown_assets"] == ["p_unknown"]
    assert r["archive_sha256"] == hashlib.sha256(open(p, "rb").read()).hexdigest() and r["created_by"]["tool"].startswith("FilmCrafter")


def test_importing_never_queues_a_render_or_touches_a_take(film, tmp_path, rough):
    SP.a_import(film, {"path": build(tmp_path / "a.shotbridge", rough), "shot": _sid(film)})
    assert not os.path.exists(os.path.join(film, "render")), "no render folder, so nothing was queued or sent"
    assert not any(f.startswith(("render/", "takes/")) for f in snapshot(film)) and not any("jobs.json" in f for f in snapshot(film))


BAD = {
    "wrong format": lambda m: m.update(format="other-format"),
    "future version": lambda m: m.update(schemaVersion=2),
    "unknown field": lambda m: m.update(surprise=1),
    "missing frames": lambda m: m.pop("frames"),
    "last before first": lambda m: m.update(frames={"start": 5, "end": 2}),
    "a whole film in one shot": lambda m: m.update(frames={"start": 1, "end": 20000}),
    "camera short of a frame": lambda m: m["camera"]["frames"].pop(),
    "camera out of order": lambda m: m["camera"]["frames"].reverse(),
    "camera nan": lambda m: m["camera"]["frames"][0]["matrix"].__setitem__(0, float("nan")),
    "frame rate zero": lambda m: m.update(frameRate={"num": 0, "den": 1}),
    "frame rate huge": lambda m: m.update(frameRate={"num": 1000, "den": 1}),
    "bad shot id": lambda m: m["shot"].update(id="../x"),
    "bad role": lambda m: m["assignments"][0].update(role="wizard"),
    "cue outside the range": lambda m: m["cues"][0].update(frame=999),
    "bad checksum text": lambda m: m["video"].update(sha256="xyz"),
    "video name with a path": lambda m: m["video"].update(file="../rough.mp4"),
    "video that is not mp4": lambda m: m["video"].update(file="rough.exe"),
}


@pytest.mark.parametrize("name", list(BAD))
def test_a_bad_manifest_is_refused_and_leaves_nothing(film, tmp_path, rough, name):
    m = manifest(rough)
    BAD[name](m)
    before = snapshot(film)
    with pytest.raises(SP.Refused, match="not opened"):
        SP.a_import(film, {"path": build(tmp_path / "b.shotbridge", rough, m), "shot": _sid(film)})
    assert snapshot(film) == before


def test_a_file_that_does_not_match_its_checksum_or_size_is_refused(film, tmp_path, rough):
    sid = _sid(film)
    with pytest.raises(SP.Refused, match="checksum"):
        SP.a_import(film, {"path": build(tmp_path / "x.shotbridge", rough, replace={"rough.mp4": rough[:-1] + bytes([rough[-1] ^ 1])}), "shot": sid})
    with pytest.raises(SP.Refused, match="size"):
        SP.a_import(film, {"path": build(tmp_path / "y.shotbridge", rough, replace={"rough.mp4": rough + b"x"}), "shot": sid})
    assert not os.path.exists(os.path.join(film, "shotpackages", sid, "r1")), "a refused package leaves no folder"


def test_a_file_that_is_not_what_its_name_says_is_refused(film, tmp_path):
    fake = b"this is a text file pretending to be a video"
    with pytest.raises(SP.Refused, match="not what its name says"):
        SP.a_import(film, {"path": build(tmp_path / "f.shotbridge", fake), "shot": _sid(film)})


def test_hostile_archives_are_refused(film, tmp_path, rough):
    sid = _sid(film)
    cases = {}
    cases["slip"] = build(tmp_path / "slip.shotbridge", rough, extra={"../evil.txt": b"x"})
    cases["absolute"] = build(tmp_path / "abs.shotbridge", rough, extra={"/etc/evil": b"x"})
    cases["backslash"] = build(tmp_path / "bs.shotbridge", rough, extra={"a\\b.png": b"x"})
    cases["unlisted"] = build(tmp_path / "unl.shotbridge", rough, extra={"extra.txt": b"x"})
    cases["blend"] = build(tmp_path / "bl.shotbridge", rough, extra={"scene.blend": b"BLENDER"})
    p = tmp_path / "link.shotbridge"
    with zipfile.ZipFile(p, "w") as z:
        z.writestr("manifest.json", json.dumps(manifest(rough)))
        z.writestr("rough.mp4", rough)
        info = zipfile.ZipInfo("lnk.png")
        info.external_attr = (stat.S_IFLNK | 0o777) << 16
        z.writestr(info, "target")
    cases["symlink"] = str(p)
    for label, path in cases.items():
        with pytest.raises(SP.Refused, match="not opened"):
            SP.a_import(film, {"path": path, "shot": sid})
    assert not os.path.exists(os.path.join(film, "shotpackages", sid, "r1"))
    assert not os.path.exists(os.path.join(tmp_path, "evil.txt")) and not os.path.exists(os.path.join(os.path.dirname(film), "evil.txt"))


def test_damaged_or_missing_or_manifestless_files_are_refused(film, tmp_path, rough):
    sid = _sid(film)
    junk = tmp_path / "junk.shotbridge"
    junk.write_bytes(b"not a zip at all")
    empty = tmp_path / "empty.shotbridge"
    with zipfile.ZipFile(empty, "w") as z:
        z.writestr("rough.mp4", rough)
    bad_json = tmp_path / "bj.shotbridge"
    with zipfile.ZipFile(bad_json, "w") as z:
        z.writestr("manifest.json", "{not json")
    for path in (junk, empty, bad_json, tmp_path / "nowhere.shotbridge"):
        with pytest.raises(SP.Refused, match="not opened"):
            SP.a_import(film, {"path": str(path), "shot": sid})


def test_a_video_that_is_not_what_the_manifest_says_is_refused(film, tmp_path, rough):
    sid = _sid(film)
    with pytest.raises(SP.Refused, match="160x90"):
        SP.a_import(film, {"path": build(tmp_path / "r.shotbridge", rough, manifest(rough, resolution={"width": 1920, "height": 1080, "pixelAspect": {"num": 1, "den": 1}})), "shot": sid})
    with pytest.raises(SP.Refused, match="frames a second"):
        SP.a_import(film, {"path": build(tmp_path / "f.shotbridge", rough, manifest(rough, frameRate={"num": 60, "den": 1}, frames={"start": 1, "end": 30}, camera=_camera(1, 30), cues=[])), "shot": sid})
    with pytest.raises(SP.Refused, match="long"):
        SP.a_import(film, {"path": build(tmp_path / "l.shotbridge", rough, manifest(rough, frames={"start": 1, "end": 48}, camera=_camera(1, 48), cues=[])), "shot": sid})
    assert not os.path.exists(os.path.join(film, "shotpackages", sid, "r1"))


def test_a_shot_that_is_not_in_the_film_is_refused(film, tmp_path, rough):
    with pytest.raises(SystemExit, match="isn't in this film"):
        SP.a_import(film, {"path": build(tmp_path / "a.shotbridge", rough), "shot": "S99-99"})
    with pytest.raises(SystemExit, match="not valid"):
        SP.a_import(film, {"path": build(tmp_path / "a.shotbridge", rough), "shot": "../x"})


def test_revisions_are_kept_and_only_a_person_accepts_one(film, tmp_path, rough):
    sid = _sid(film)
    SP.a_import(film, {"path": build(tmp_path / "1.shotbridge", rough), "shot": sid})
    st = SP.a_import(film, {"path": build(tmp_path / "2.shotbridge", rough, manifest(rough, packageId="pk-2", cues=[])), "shot": sid})
    assert [r["n"] for r in st["revisions"]] == [1, 2] and st["accepted"] is None
    st = SP.a_review(film, {"shot": sid, "revision": 1, "decision": "accept", "note": "good timing"})
    assert st["accepted"] == 1 and st["revisions"][0]["note"] == "good timing"
    st = SP.a_review(film, {"shot": sid, "revision": 2, "decision": "accept"})
    assert st["accepted"] == 2 and [r["status"] for r in st["revisions"]] == ["superseded", "accepted"]
    assert all(r["video_exists"] for r in st["revisions"]), "the earlier revision stays on disk"
    with pytest.raises(SystemExit, match="replaced"):
        SP.a_review(film, {"shot": sid, "revision": 1, "decision": "accept"})
    with pytest.raises(SystemExit, match="accepted"):
        SP.a_review(film, {"shot": sid, "revision": 2, "decision": "reject"})
    with pytest.raises(SystemExit, match="not there"):
        SP.a_review(film, {"shot": sid, "revision": 9, "decision": "accept"})


def test_the_same_package_twice_is_refused(film, tmp_path, rough):
    sid = _sid(film)
    p = build(tmp_path / "1.shotbridge", rough)
    SP.a_import(film, {"path": p, "shot": sid})
    with pytest.raises(SystemExit, match="already imported"):
        SP.a_import(film, {"path": p, "shot": sid})


def test_a_different_frame_rate_is_shown_and_never_stretched(film, tmp_path, rough):
    sid = _sid(film)
    os.makedirs(os.path.join(film, "edit"), exist_ok=True)
    json.dump({"sequence": {"fps": [25, 1], "tracks": []}}, open(os.path.join(film, "edit", "edit.json"), "w"))
    st = SP.a_import(film, {"path": build(tmp_path / "1.shotbridge", rough), "shot": sid})
    r = st["revisions"][0]
    assert r["timing"]["film_fps"] == [25, 1] and r["timing"]["package_fps"] == [24, 1] and r["timing"]["seconds"] == 0.5
    assert any("Nothing is stretched" in w for w in r["warnings"])


def test_a_package_for_another_shot_says_so(film, tmp_path, rough):
    st = SP.a_import(film, {"path": build(tmp_path / "1.shotbridge", rough), "shot": _sid(film, 1)})
    assert any("attached to" in w for w in st["revisions"][0]["warnings"])


def test_the_pulseframe_format_and_its_song_fields_are_read(film, tmp_path, rough):
    m = manifest(rough, format="pulseframe-shotbridge", song={"startSeconds": 12.5, "title": "Song"})
    st = SP.a_import(film, {"path": build(tmp_path / "pf.shotbridge", rough, m), "shot": _sid(film)})
    assert st["revisions"][0]["format"] == "pulseframe-shotbridge"
    with pytest.raises(SP.Refused):
        SP.a_import(film, {"path": build(tmp_path / "pf2.shotbridge", rough, manifest(rough, packageId="pk-3", song={"startSeconds": -1})), "shot": _sid(film)})


def test_a_package_without_camera_data_says_so_and_still_imports(film, tmp_path, rough):
    m = manifest(rough)
    m.pop("camera")
    st = SP.a_import(film, {"path": build(tmp_path / "nc.shotbridge", rough, m), "shot": _sid(film)})
    r = st["revisions"][0]
    assert not r["camera"] and any("No camera data" in w for w in r["warnings"]) and not os.path.exists(os.path.join(film, r["dir"], "camera.json"))


def test_the_impact_lists_takes_and_other_shots_with_the_same_assets_and_changes_nothing(film, tmp_path, rough):
    a, b = _sid(film, 0), _sid(film, 1)
    SP.a_import(film, {"path": build(tmp_path / "b.shotbridge", rough), "shot": b})
    SP.a_review(film, {"shot": b, "revision": 1, "decision": "accept"})
    rd = os.path.join(film, "render")
    os.makedirs(rd)
    json.dump({"jobs": [{"id": "j1", "shot_id": a, "state": "ready", "created": 1}, {"id": "j2", "shot_id": a, "state": "failed", "created": 2}, {"id": "j3", "shot_id": b, "state": "ready", "created": 3}]}, open(os.path.join(rd, "jobs.json"), "w"))
    SP.a_import(film, {"path": build(tmp_path / "a.shotbridge", rough), "shot": a})
    before = snapshot(film)
    imp = SP.impact(film, {"shot": a, "revision": 1})
    assert [t["job"] for t in imp["takes"]] == ["j1"] and imp["shots_sharing_assets"] == [b] and "Nothing is regenerated" in imp["changes_nothing"]
    assert snapshot(film) == before


def test_guidance_never_claims_the_camera_is_followed(film):
    g = SP.a_guidance(film, {"shot": _sid(film), "provider": "kie", "model": "some/model"})
    assert g["enforced"] is False and any(u["input"] == "camera_path" and u["status"] == "not supported" for u in g["uses"])
    assert "never made to follow" in g["summary"] or "camera path as data" in g["summary"]


def test_the_cli_reports_a_refusal_as_an_error_line(film, tmp_path, rough, capsys):
    rc = SP.main(["import", film, "--data", json.dumps({"path": str(tmp_path / "none.shotbridge"), "shot": _sid(film)})])
    assert rc == 1 and '"event": "error"' in capsys.readouterr().out
