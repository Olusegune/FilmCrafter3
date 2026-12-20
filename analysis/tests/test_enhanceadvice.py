"""Enhancement advisor: flags shots that are small, much softer or much grainier than the film's own median, names the tool, never runs anything."""
import json
import os
import subprocess

import pytest

from filmcrafter_engine import enhanceadvice as A, export as E

SRC = "testsrc2=s=640x360:r=24:d=2"


def make(path, vf="", size="640x360"):
    cmd = [E.ffmpeg(), "-y", "-loglevel", "error", "-f", "lavfi", "-i", SRC.replace("640x360", size) if size != "640x360" else SRC]
    if vf:
        cmd += ["-vf", vf]
    subprocess.run(cmd + ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "12", path], check=True, creationflags=E.NO_WINDOW)


@pytest.fixture
def film(tmp_path):
    d = tmp_path / "film"
    (d / "generations").mkdir(parents=True)
    names = {"S01-01": "", "S01-02": "", "S01-03": "", "S01-04": "", "S01-05": "boxblur=6:3", "S01-06": "noise=alls=60:allf=t", "S01-07": "SMALL"}
    shots, jobs = [], []
    for i, (sid, vf) in enumerate(names.items()):
        out = d / "generations" / f"{sid}.mp4"
        if vf == "SMALL":
            make(str(out), size="160x90")
        else:
            make(str(out), vf)
        shots.append({"id": sid, "start": float(i * 2), "end": float(i * 2 + 2), "beats": ["x"], "performers": []})
        jobs.append({"id": f"j{i}", "shot_id": sid, "plan": "production", "state": "ready", "output": f"generations/{sid}.mp4", "created": 1, "kind": "video", "provider": "fal"})
    json.dump({"scenes": [{"number": 1, "heading": "INT.", "shots": shots}]}, open(d / "production.json", "w"))
    json.dump({"title": "T"}, open(d / "project.json", "w"))
    json.dump({"jobs": jobs}, open(d / "jobs.json", "w"))
    return str(d)


def test_the_blurred_the_grainy_and_the_small_shot_are_flagged_and_the_rest_are_left_alone(film):
    r = A.advise(film, "640x360")
    by = {f["shot"]: f for f in r["findings"]}
    assert "soft" in by["S01-05"]["problems"] and "noisy" in by["S01-06"]["problems"] and "small" in by["S01-07"]["problems"]
    assert not {"S01-01", "S01-02", "S01-03", "S01-04"} & set(by)
    assert r["measured"] == 7 and r["compared"]


def test_each_finding_names_a_tool_a_factor_and_why_and_only_tools_with_a_key(film):
    r = A.advise(film, "640x360", ready=["fal-seedvr-video"])
    by = {f["shot"]: f for f in r["findings"]}
    assert by["S01-05"]["tool"]["id"] == "fal-seedvr-video" and by["S01-05"]["why"]
    assert by["S01-07"]["tool"] is None and by["S01-07"]["needs_key"]               # no key for a size upscale among those ready: said, not guessed
    assert by["S01-07"]["factor"] in (2, 4)


def test_no_price_is_guessed_the_findings_are_counted_as_unpriced_and_the_sheet_shows_it_when_you_start(film):
    r = A.advise(film, "640x360", ready=["kie-topaz-video"])
    assert r["findings"] and all(f["usd"] is None and f["basis"] is None for f in r["findings"])
    assert r["total_usd"] == 0 and r["unpriced"] == len(r["findings"])


def test_it_only_reads_nothing_is_written_or_changed(film):
    before = {p: os.path.getmtime(os.path.join(film, p)) for p in os.listdir(film) if p.endswith(".json")}
    files = sorted(os.listdir(os.path.join(film, "generations")))
    A.advise(film, "640x360")
    assert {p: os.path.getmtime(os.path.join(film, p)) for p in before} == before
    assert sorted(os.listdir(os.path.join(film, "generations"))) == files and not os.path.exists(os.path.join(film, "upscales.json"))


def test_a_clean_film_gets_nothing_flagged(film):
    r = A.advise(film, "160x90")                  # every take is at least this big
    assert not any("small" in f["problems"] for f in r["findings"])


def test_with_fewer_than_four_shots_only_the_size_is_checked():
    rows = [{"shot": "a", "w": 160, "h": 90, "sharp": 1.0, "noise": 9.0}, {"shot": "b", "w": 1920, "h": 1080, "sharp": 900.0, "noise": 0.1}]
    f = A.flags(rows, (1920, 1080))
    assert f["flags"] == {"a": ["small"]} and f["median"]["sharp"] is None


def test_factor_is_two_when_two_is_enough_and_four_otherwise():
    assert A.factor_for(960, 540, (1920, 1080)) == 2 and A.factor_for(480, 270, (1920, 1080)) == 4


def test_originals_are_checked_so_a_revert_is_known_to_work(film):
    from filmcrafter_engine import upscale as U
    json.dump([{"id": "r1", "kind": "take", "shot": "S01-05", "state": "ready", "source": "j4"}, {"id": "r2", "kind": "take", "shot": "S01-06", "state": "ready", "source": "gone"}],
              open(os.path.join(film, "upscales.json"), "w"))
    o = A.originals(film)
    assert o == {"kept": 1, "missing": ["S01-06"]}
    assert U.load(film)                              # the run record itself is untouched
