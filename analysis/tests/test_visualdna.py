"""Visual DNA: the film's look in one place and the free drift findings. Read-only; nothing is generated, switched or sent."""
import json
import os
import subprocess

import pytest

from filmcrafter_engine import bible, make, shots, story, visualdna as V, animation_studio as A

SCRIPT = "INT. ROOF - DAY\n\nMara and Dov face each other.\n\nMARA\nGo!\n\nDOV\nNo!\n"


def _png(path):
    from filmcrafter_engine import library
    subprocess.run([library._ffmpeg(), "-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x334455:s=64x64", "-frames:v", "1", path], check=True)


@pytest.fixture
def film(tmp_path):
    d = story.create(str(tmp_path / "films"), "Roof", "screenplay", SCRIPT, film_look={"mode": "anime", "look": next(iter(A.LOOKS["anime"]))})["dir"]
    bible.seed(d)
    shots.breakdown(d)
    make.sync(d)
    return d


def test_the_profile_names_the_kind_of_film_the_look_and_what_is_missing(film):
    p = V.profile(film)
    assert p["film_kind"]["mode"] == "anime" and p["look"]["id"] and p["style"]["notes"]
    by = {c["id"]: c for c in p["checklist"]}
    assert by["identity"]["state"] == "missing" and "Mara" in by["identity"]["hint"]          # nobody has a reference picture yet
    assert by["model"]["state"] == "partial" and "AI and advice" in by["model"]["hint"]


def test_a_person_in_a_shot_with_no_picture_is_flagged_until_a_picture_is_added(film, tmp_path):
    f = V.findings(film)
    names = {x["title"] for x in f if x["title"].startswith("No reference picture")}
    assert any("Mara" in n for n in names)
    pic = tmp_path / "mara.png"
    _png(str(pic))
    bible.add_media(film, "character", "c_mara", str(pic), "Master", "master")
    assert not any("Mara" in x["title"] for x in V.findings(film) if x["title"].startswith("No reference picture"))
    assert next(c for c in V.profile(film)["checklist"] if c["id"] == "identity")["state"] in ("missing", "set")


def test_a_keyframe_made_with_another_model_is_flagged_and_an_override_makes_it_information_only(film):
    rd = os.path.join(film, "render")
    sid = json.load(open(os.path.join(rd, "production.json")))["scenes"][0]["shots"][0]["id"]
    jobs = [{"id": f"a{i}", "shot_id": sid, "plan": "production", "kind": "image", "state": "ready", "provider": "kie", "model": "nano/banana", "output": f"media/a{i}.png", "created": i} for i in range(3)]
    jobs.append({"id": "odd", "shot_id": sid, "plan": "production", "kind": "image", "state": "ready", "provider": "kie", "model": "gpt/image", "output": "media/odd.png", "created": 9})
    json.dump({"jobs": jobs}, open(os.path.join(rd, "jobs.json"), "w"))
    json.dump({"production": {sid: "project:media/odd.png"}}, open(os.path.join(rd, "keyframes.json"), "w"))
    f = [x for x in V.findings(film) if x["title"] == "Keyframe made with another picture model"]
    assert len(f) == 1 and f[0]["shot"] == sid and f[0]["severity"] == "info"                        # the lock is off: information, not a problem
    p = json.load(open(os.path.join(rd, "project.json")))
    p["routing"] = {"image_policy": "locked"}
    json.dump(p, open(os.path.join(rd, "project.json"), "w"))
    assert [x for x in V.findings(film) if x["title"].startswith("Keyframe made")][0]["severity"] == "minor"


def test_it_only_reads(film):
    before = {os.path.relpath(os.path.join(r, n), film): open(os.path.join(r, n), "rb").read() for r, _, ns in os.walk(film) for n in ns}
    V.profile(film)
    V.findings(film)
    V.profile(os.path.join(film, "render"))
    after = {os.path.relpath(os.path.join(r, n), film): open(os.path.join(r, n), "rb").read() for r, _, ns in os.walk(film) for n in ns}
    assert after == before


def test_the_command_line_door(film, capsys):
    assert V.main(["profile", film]) == 0 and json.loads(capsys.readouterr().out)["event"] == "result"
    assert V.main(["findings", film]) == 0 and "findings" in json.loads(capsys.readouterr().out)["data"]


def test_the_supervisor_lists_the_drift_findings_and_they_can_be_ignored(film):
    from filmcrafter_engine import supervisor as S
    rd = os.path.join(film, "render")
    items = [i for i in S.collect(rd) if i["source"] == "visual DNA"]
    assert any("Mara" in i["title"] for i in items) and all(i["actions"] == ["accept", "ignore"] for i in items)
    S.decide(rd, items[0]["id"], "ignore")
    by = {i["id"]: i["status"] for i in S.listing(rd)["items"] if i["source"] == "visual DNA"}
    assert by[items[0]["id"]] == "ignore" and list(by.values()).count("open") == len(items) - 1       # one ignored, the rest still open
