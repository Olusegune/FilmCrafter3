"""Delivery: quality presets, platform profiles, the sound that is never touched, the crop and blur fill, and the export command's new choices.
Real ffmpeg on tiny synthetic films; no provider, nothing paid. Adapted from PulseFrame 1.126's tests to FilmCrafter's frame shapes."""
import itertools
import json
import os
import subprocess

import numpy as np
import pytest
import soundfile as sf
from PIL import Image

from filmcrafter_engine import deliver, export, media

FF = export.ffmpeg()


def run(*args):
    p = subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    assert p.returncode == 0, p.stderr


@pytest.fixture(scope="module")
def made(tmp_path_factory):
    d = tmp_path_factory.mktemp("deliver")
    t = np.arange(48000 * 2) / 48000
    tone = np.stack([0.5 * np.sin(2 * np.pi * 440 * t), 0.3 * np.sin(2 * np.pi * 660 * t)], axis=1)
    wav = str(d / "mix.wav")
    sf.write(wav, tone, 48000, subtype="PCM_24")
    film = str(d / "film.mp4")      # built the way the export builds one: H.264 at 24 fps, AAC 320
    run("-f", "lavfi", "-i", "testsrc=size=640x360:rate=24:duration=2", "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "320k", "-t", "2", film)
    return {"dir": d, "film": film, "wav": wav, "tone": tone}


def test_every_platform_and_quality_points_at_something_real():
    p = deliver.profiles()
    for q in p["qualities"].values():
        assert q["audio"] in p["audio"]
        assert q["container"] in ("mp4", "mov")
    for pid, plat in p["platforms"].items():
        assert plat["quality"] in p["qualities"], pid
        assert plat["preset"] in set(export.PRESETS) | {"natural", "natural16"}, pid
        assert plat["note"], pid
    assert {"youtube", "youtube_shorts", "tiktok", "reels", "instagram_feed", "facebook", "cinematic", "presentation", "post"} <= set(p["platforms"])


def test_platform_shapes_follow_the_film():
    assert deliver.platform("post", "ultratall")["preset"] == "ultratall"            # professional post: the film's own shape
    assert deliver.platform("youtube", "vertical")["preset"] == "youtube"           # a vertical film is not YouTube's 16:9: the YouTube shape is used
    assert deliver.platform("youtube", "cinema")["preset"] == "cinema"
    assert deliver.platform("presentation", "widescreen")["preset"] == "widescreen"
    assert deliver.platform("tiktok", "widescreen")["preset"] == "vertical"


def test_unknown_names_are_refused_not_guessed():
    for bad in (lambda: deliver.resolve("huge"), lambda: deliver.resolve("small", "mp3"), lambda: deliver.platform("myspace", "youtube")):
        with pytest.raises(SystemExit):
            bad()


def test_nothing_levels_compresses_or_limits_the_dialogue_or_music():
    for q, a in itertools.product(deliver.profiles()["qualities"], deliver.profiles()["audio"]):
        args = " ".join(deliver.plan("f.mp4", __file__, "o.mov", q, a, 10))
        for banned in ("-af", "-filter:a", "loudnorm", "acompressor", "alimiter", "dynaudnorm", "volume=", "-ar "):
            assert banned not in args, (q, a, banned)


def test_the_sound_does_not_depend_on_the_picture():
    for a in deliver.profiles()["audio"]:
        sound = set()
        for q in deliver.profiles()["qualities"]:
            args = deliver.plan("f.mp4", __file__, "o.mov", q, a, 10)
            i = args.index("-c:a")
            sound.add(tuple(args[i:i + 4] if args[i + 1] == "aac" else args[i:i + 2]))
        assert len(sound) == 1, (a, sound)


def test_a_compressed_copy_is_encoded_from_the_sound_mix_not_from_the_films_aac():
    args = deliver.plan("f.mp4", __file__, "o.mp4", "medium", None, 10)
    assert args.count("-i") == 2 and __file__ in args and "1:a:0" in args
    assert "0:a:0" in deliver.plan("f.mp4", None, "o.mp4", "medium", None, 10)       # no mix file: the film's own sound, said in the result


def test_estimates_grow_with_quality_and_say_a_range():
    sizes = [deliver.estimate(1920, 1080, 180, q) for q in ("small", "medium", "large", "master")]
    assert [s["high_mb"] for s in sizes] == sorted(s["high_mb"] for s in sizes)
    assert all(s["low_mb"] < s["high_mb"] for s in sizes)
    assert sizes[3]["container"] == "mov" and sizes[3]["video_codec"] == "ProRes 422 HQ" and sizes[0]["container"] == "mp4"
    assert deliver.estimate(2520, 1080, 180, "medium")["high_mb"] > sizes[1]["high_mb"]
    assert deliver.estimate(1920, 1080, 180, "small", "pcm24")["container"] == "mov"          # lossless sound goes in a .mov


def test_each_quality_makes_the_file_it_says_and_the_film_is_untouched(made):
    film = made["film"]
    before = (os.path.getsize(film), os.path.getmtime(film))
    want = deliver.probe(film)["seconds"]
    got = {}
    for q in ("small", "medium", "large", "master"):
        r = deliver.make(film, made["wav"], q, None, 2.0)
        got[q] = (r, deliver.probe(r["path"]))
    assert got["large"][0]["same_as_film"] and got["large"][0]["path"] == film
    assert got["small"][1]["video"] == "h264" and got["small"][1]["audio"] == "aac" and got["small"][0]["path"].endswith("film - Small.mp4")
    assert got["medium"][1]["video"] == "h264" and got["medium"][1]["audio"] == "aac"
    assert got["master"][1]["video"] == "prores" and got["master"][1]["audio"] == "pcm_s24le" and got["master"][0]["path"].endswith("film - Master.mov")
    assert got["master"][0]["audio_from"] == "the film's sound mix"
    for q, (r, info) in got.items():
        assert abs(info["seconds"] - want) <= 2 / 24, q                    # the length and so the sync are kept
        assert (info["w"], info["h"]) == (640, 360), q
    assert (os.path.getsize(film), os.path.getmtime(film)) == before
    again = deliver.make(film, made["wav"], "master", None, 2.0)               # a name already there is never replaced
    assert again["path"].endswith("film - Master (2).mov") and os.path.exists(got["master"][0]["path"])
    assert not [n for n in os.listdir(made["dir"]) if ".making." in n]       # nothing half-made is left behind


def test_the_master_keeps_the_mix_sample_for_sample(made):
    r = deliver.make(made["film"], made["wav"], "master", "pcm24", 2.0)
    out = str(made["dir"] / "decoded.wav")
    run("-i", r["path"], "-vn", "-c:a", "pcm_s24le", out)
    back, rate = sf.read(out, dtype="float64")
    assert rate == 48000
    n = min(len(back), len(made["tone"]))
    assert n >= 48000 * 2 - 1024
    assert np.max(np.abs(back[:n] - made["tone"][:n])) < 1e-5                # 24-bit: the same samples, not a re-encode


def test_pcm_in_a_small_copy_goes_in_a_mov(made):
    r = deliver.make(made["film"], made["wav"], "small", "pcm24", 2.0)
    assert r["path"].endswith(".mov") and deliver.probe(r["path"])["audio"] == "pcm_s24le"


def test_a_failed_check_leaves_no_file_and_says_the_film_is_fine(made, monkeypatch):
    real = deliver.probe
    monkeypatch.setattr(deliver, "probe", lambda p: {**real(p), "audio": None} if ".making." in p else real(p))
    with pytest.raises(RuntimeError, match="The film itself is fine"):
        deliver.make(made["film"], made["wav"], "medium", None, 2.0)
    assert not [n for n in os.listdir(made["dir"]) if ".making." in n]


def _halves(tmp):
    out = str(tmp / "halves.mp4")
    run("-f", "lavfi", "-i", "color=c=red:size=320x360:rate=24:duration=1", "-f", "lavfi", "-i", "color=c=blue:size=320x360:rate=24:duration=1", "-filter_complex", "[0][1]hstack", "-pix_fmt", "yuv420p", out)
    return out


def _frame(path, tmp, name):
    out = str(tmp / f"{name}.png")
    run("-i", path, "-frames:v", "1", out)
    return Image.open(out).convert("RGB")


def test_the_crop_slides_sideways_and_blur_keeps_the_whole_picture(made):
    src = _halves(made["dir"])
    frames = {}
    for name, (fit, focus) in {"left": ("fill", 0.0), "right": ("fill", 1.0), "blur": ("blur", 0.5)}.items():
        out = str(made["dir"] / f"{name}.mp4")
        run("-i", src, "-vf", deliver.reframe_filter(360, 640, fit, focus) + ",format=yuv420p", "-frames:v", "1", out)
        frames[name] = _frame(out, made["dir"], name)
    assert all(f.size == (360, 640) for f in frames.values())
    mid = lambda f: f.getpixel((180, 320))
    assert mid(frames["left"])[0] > 200 and mid(frames["left"])[2] < 60           # the left of the picture is red
    assert mid(frames["right"])[2] > 200 and mid(frames["right"])[0] < 60         # the right is blue
    row = [frames["blur"].getpixel((x, 320)) for x in (20, 340)]                 # blur: the whole picture, red left of centre, blue right of it
    assert row[0][0] > 150 and row[1][2] > 150
    assert frames["blur"].getpixel((180, 20)) != (0, 0, 0)                         # the bars are filled, not black
    with pytest.raises(SystemExit):
        deliver.reframe_filter(360, 640, "stretch")


def test_the_middle_crop_is_the_filter_films_were_always_made_with():
    """So the parts of films exported before keep their cache and are not made again."""
    assert deliver.reframe_filter(1080, 1920) == "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1"


def test_latest_finds_the_film_and_its_delivery_files_but_not_previews(tmp_path):
    ex = tmp_path / "exports"
    (ex / "previews").mkdir(parents=True)
    old, new = ex / "T - YouTube - 2026-01-01 1000.mp4", ex / "T - YouTube - 2026-01-02 1000.mp4"
    for p in (old, new, ex / "T - YouTube - 2026-01-02 1000 - Master.mov", ex / "previews" / "preview 0.0-2.0 s.mp4", ex / "T - x.mp4.making.mp4"):
        p.write_bytes(b"x")
    os.utime(old, (1, 1))
    r = deliver.latest(str(tmp_path))
    assert r["path"] == str(new) and r["delivery"] == [str(ex / "T - YouTube - 2026-01-02 1000 - Master.mov")] and not r["draft"]
    assert deliver.latest(str(tmp_path / "nothing")) is None


def _project(tmp_path):
    d = tmp_path / "Song"
    d.mkdir()
    (d / "project.json").write_text(json.dumps({"title": "Song", "song": "song.wav"}))
    (d / "songmap.json").write_text(json.dumps({"duration": 4.0, "bpm": 120, "downbeats": [0, 2], "sections": [{"start": 0, "end": 4, "label": "INTRO"}]}))
    (d / "jobs.json").write_text(json.dumps({"jobs": []}))
    media.plan_from_song(str(d), bars=1)
    run("-f", "lavfi", "-i", "sine=frequency=440:duration=4", str(d / "song.wav"))
    img = tmp_path / "wide.png"
    Image.new("RGB", (640, 360), (200, 30, 30)).save(img)
    media.import_media(str(d), "S01-01", str(img), "none")
    return str(d)


def test_a_real_export_makes_a_master_beside_the_film_and_a_blurred_vertical(tmp_path, capsys):
    """The command line, as the app calls it: the film, then a Master file read back as ProRes with 24-bit sound from the mix; and a vertical made with the blur fill."""
    d = _project(tmp_path)
    assert export.main([d, "--preset", "square", "--quality", "master"]) == 0
    out = [json.loads(line) for line in capsys.readouterr().out.splitlines() if line.startswith("{")]
    r = next(e["data"] for e in out if e.get("event") == "result")
    assert r["audio_source"] and r["audio_source"].endswith(".wav")
    m = r["delivery"]
    assert m["path"].endswith(" - Master.mov") and not m["same_as_film"] and os.path.exists(r["path"])
    assert m["info"]["video"] == "prores" and m["info"]["audio"] == "pcm_s24le" and (m["info"]["w"], m["info"]["h"]) == (1080, 1080)
    assert abs(m["info"]["seconds"] - deliver.probe(r["path"])["seconds"]) <= 2 / 24
    assert export.main([d, "--preset", "vertical", "--fit", "blur"]) == 0
    v = next(json.loads(line)["data"] for line in capsys.readouterr().out.splitlines() if '"event": "result"' in line)
    assert v["fit"] == "blur" and "delivery" not in v
    frame = _frame(v["path"], tmp_path, "vert")
    assert frame.size == (1080, 1920)
    assert frame.getpixel((540, 960))[0] > 150                                     # the red still is in the middle, whole
    assert frame.getpixel((540, 80)) != (0, 0, 0)                                  # and above it a blurred copy, not black bars


def test_the_command_line_refuses_odd_delivery_choices(tmp_path):
    d = str(tmp_path)
    for bad in (["--quality", "huge"], ["--audio", "mp3"], ["--fit", "stretch"], ["--platform", "myspace"]):
        with pytest.raises(SystemExit):
            export.main([d, *bad])


def test_the_profiles_ship_with_the_app():
    conf = open(os.path.join(os.path.dirname(__file__), "..", "..", "src-tauri", "tauri.conf.json"), encoding="utf-8").read()
    assert "filmcrafter_engine/delivery_profiles.json" in conf
