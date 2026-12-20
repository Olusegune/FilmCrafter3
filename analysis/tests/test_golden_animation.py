"""The golden path of an Anime or 2D Cartoon film on the real engine, from an empty folder, with no provider and no spend:
chosen once at creation, then inherited by the Bible, the cast pictures, every shot's request, the nine-beat plan, the timing and the export; and it survives moving the film."""
import json
import os
import subprocess

import pytest

from filmcrafter_engine import animation_studio as A, bible, charpicture, choreography as C, export, make, packer, render as R, shots, story
from filmcrafter_engine import editing as E

pytestmark = pytest.mark.integration

SCRIPT = "INT. ROOF - DAY\n\nMara and Dov face each other.\n\nMARA\nGo!\n\nDOV\nNo!\n"
FIX = os.path.join(os.path.dirname(__file__), "fixtures")


def _ffmpeg():
    from filmcrafter_engine import library
    return library._ffmpeg()


def _clip(path, seconds):
    subprocess.run([_ffmpeg(), "-y", "-loglevel", "error", "-f", "lavfi", "-i", f"testsrc=size=640x360:rate=24:duration={seconds}", "-pix_fmt", "yuv420p", path], check=True)


def _job(rd, sid, jid, rel):
    path = os.path.join(rd, "jobs.json")
    data = json.load(open(path)) if os.path.exists(path) else {"schema_version": 1, "jobs": []}
    data["jobs"].append({"id": jid, "shot_id": sid, "plan": "production", "state": "ready", "kind": "video", "provider": "fal", "model": "m", "output": rel, "created": 100, "updated": 100,
                         "frame": "start", "overrides": {}})
    json.dump(data, open(path, "w"))


@pytest.mark.parametrize("mode", ["anime", "cartoon"])
def test_a_film_made_as_anime_or_cartoon_keeps_its_look_from_creation_to_export_and_to_another_computer(tmp_path, mode):
    look = list(A.LOOKS[mode])[3]
    words = A.LOOKS[mode][look]

    # NEW FILM: chosen once
    d = story.create(str(tmp_path / "films"), "Rooftop", "screenplay", SCRIPT, film_look={"mode": mode, "look": look})["dir"]
    assert A.film_look(d)["mode"] == mode and A.film_look(d)["look"] == look and story.status(d)["film_look"]["look"] == look
    bible.seed(d)
    assert words in bible.load(d)["style"]["notes"]                                  # CAST & WORLD: the style starts from it

    # CAST PICTURES: the prompt for a person's picture carries it
    project = charpicture._project(d, bible.load(d))
    assert words in R.resolve_look(project)["prompt"]

    # SHOTS and the render project: every shot's request carries it
    shots.breakdown(d)
    rd = make.sync(d)["render_dir"]
    proj = json.load(open(os.path.join(rd, "project.json"), encoding="utf-8"))
    plan_json = json.load(open(os.path.join(rd, "production.json"), encoding="utf-8"))
    sc = plan_json["scenes"][0]
    man = json.load(open(os.path.join(FIX, "kling45_kie_manifest.json"), encoding="utf-8"))
    shot = sc["shots"][0]
    req = R.compile_request(shot, sc, plan_json, proj, man, [])
    assert words in json.dumps(req), "the shot's request does not carry the film's look"

    # ANIMATION DIRECTOR: the nine beats start from the same look, and become shots in the film
    p = C.generate(d, dict(animation=mode, scene=1, side_a=["Mara"], side_b=["Dov"], look=look, recipe=next(iter(A.RECIPES[mode]))))
    assert p["look"] == look
    p = C.update(d, p["id"], dict(revision=p["revision"], feel={"personality": "Bouncy" if mode == "cartoon" else "Snappy"}))
    added = C.apply(d, p["id"])["added"]
    assert len(added) == 9
    rd = make.sync(d)["render_dir"]
    os.makedirs(os.path.join(rd, "media"), exist_ok=True)
    plan_after = json.load(open(os.path.join(rd, "production.json"), encoding="utf-8"))
    for i, sid in enumerate([sh["id"] for s in plan_after["scenes"] for sh in s["shots"]]):
        _clip(os.path.join(rd, "media", f"v{i}.mp4"), 4)
        _job(rd, sid, f"v{i}", f"media/v{i}.mp4")
        make.choose(d, sid, "video", f"v{i}")
    with open(os.path.join(rd, "soundtrack.json"), "w") as fh:
        json.dump({"kind": "silence"}, fh)

    # TIMING and EXPORT
    plan = C.load(d, p["id"])
    review = A.conform(d, plan)
    A.conform(d, plan, review["token"])
    out = export.build(rd, "preview")
    assert os.path.isfile(out["path"]) and not out["draft"]
    seq = E.current(rd)[0]
    clips = [c for t in seq["tracks"] for c in t["clips"]]
    assert seq["length"] == max(c["start"] + c["duration"] for c in clips)             # the cut is exactly what is on the timeline
    assert sum(c["duration"] for c in clips if c["shot"] in plan["applied"]) == plan["totalFrames"] * (254016000000 // 24)

    # ANOTHER COMPUTER: pack the film, open it elsewhere, and the look, plan and style are all still there
    packed = packer.pack(d, str(tmp_path / "Rooftop.filmpack"))
    there = tmp_path / "there"
    there.mkdir()
    opened = packer.unpack(packed["path"], str(there))
    d2 = opened.get("dir") or opened.get("path")
    assert A.film_look(d2)["look"] == look and words in bible.load(d2)["style"]["notes"]
    assert C.load(d2, p["id"])["feel"]["personality"] in ("Bouncy", "Snappy")
    assert words in R.resolve_look(charpicture._project(d2, bible.load(d2)))["prompt"]
