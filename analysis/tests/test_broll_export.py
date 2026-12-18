"""B-roll drawn over the film by the real export, checked on the pixels of real frames: it appears on exactly the frames asked for, in the place and size asked for, a video cutaway shows exactly
the source frame asked for, stacking order, hidden tracks, other frame rates, a preview window that starts inside a cutaway, and nothing else about the film (length, sound, the shots' own frames) changes.
Free and local: every picture and video is made here with FFmpeg."""
import json
import os
import subprocess

import pytest
from PIL import Image

from filmcrafter_engine import broll_compose as BC, editing as ED, export as E, grading as G

from .test_editing import build_film, ff, index_at

pytestmark = pytest.mark.integration
RED, BLUE, GREEN = (200, 30, 30), (30, 30, 200), (30, 200, 30)


def near(a, b, tol=22):
    return all(abs(x - y) <= tol for x, y in zip(a, b))


def px(video, frame, at, tmp_path, tag=""):
    """The colour at a point (fractions of width and height) of one frame of an exported film."""
    out = str(tmp_path / f"p{frame}{tag}.png")
    ff("-i", video, "-vf", f"select='eq(n,{frame})'", "-frames:v", "1", out)
    im = Image.open(out).convert("RGB")
    return im.getpixel((int(at[0] * (im.width - 1)), int(at[1] * (im.height - 1))))


@pytest.fixture
def film(tmp_path):
    return build_film(tmp_path)


@pytest.fixture(scope="module")
def media(tmp_path_factory):
    m = tmp_path_factory.mktemp("bm")
    for n, c in (("red", RED), ("blue", BLUE), ("green", GREEN)):
        Image.new("RGB", (160, 90), c).save(m / f"{n}.png")
    Image.new("RGB", (90, 160), RED).save(m / "tall.png")                       # a portrait picture on a wide film: cover crops, contain letterboxes
    ff("-f", "lavfi", "-i", "color=c=black:s=64x64:r=24:d=3", "-vf", "geq=lum='if(lt(X,32),36+25*mod(N,8),36+25*mod(floor(N/8),8))':cb=128:cr=128,format=yuv420p", "-pix_fmt", "yuv420p", str(m / "coded.mp4"))
    ff("-f", "lavfi", "-i", "color=c=black:s=64x64:r=30:d=3", "-vf", "geq=lum='if(lt(X,32),36+25*mod(N,8),36+25*mod(floor(N/8),8))':cb=128:cr=128,format=yuv420p", "-pix_fmt", "yuv420p", str(m / "coded30.mp4"))
    return {k: str(m / v) for k, v in (("red", "red.png"), ("blue", "blue.png"), ("green", "green.png"), ("tall", "tall.png"), ("coded", "coded.mp4"), ("coded30", "coded30.mp4"))}


def setup(film, media, *names):
    for n in names:
        ED.run(film, "source_add", {"path": media[n]})
    return ED.run(film, "edit", {"op": "broll_track_add"})["sequence"]["tracks"][-1]["id"]


def put(film, track, source, start, duration, **x):
    return ED.run(film, "edit", {"op": "broll_place", "track": track, "source": source, "start": start, "duration": duration, **x})


def export(film):
    return E.build(film, "preview")


def test_a_picture_cutaway_appears_on_exactly_its_frames_and_nothing_else_changes(film, media, tmp_path):
    plain = export(film)
    t = setup(film, media, "red")
    put(film, t, "b1", 1.0, 1.0)                                              # film frames 24..47
    got = export(film)
    assert "edit_notes" not in got
    for f, want in ((23, None), (24, RED), (47, RED), (48, None)):
        c = px(got["path"], f, (0.5, 0.5), tmp_path)
        assert near(c, RED) if want else near(c, px(plain["path"], f, (0.5, 0.5), tmp_path), 10), (f, c)
    assert got["duration"] == plain["duration"] and got["width"] == plain["width"]
    n = lambda p: int(subprocess.run([E.ffmpeg(), "-hide_banner", "-i", p], capture_output=True, text=True).stderr.count("Video:"))
    assert n(got["path"]) == 1


def test_the_export_check_does_not_call_a_picture_cutaway_a_frozen_picture(film, media):
    t = setup(film, media, "red")
    put(film, t, "b1", 0.5, 3.0)                                             # a still picture for 3 s: longer than the check's frozen-picture threshold
    got = E.build(film, "youtube")
    what = [(f["level"], f["what"]) for f in got["check"]["findings"]]
    assert not any("does not move" in w for _, w in what), what
    assert any(l == "note" and "B-roll" in w for l, w in what), what


def test_the_shots_own_frames_outside_the_cutaway_are_untouched(film, media, tmp_path):
    plain = export(film)
    t = setup(film, media, "red")
    put(film, t, "b1", 1.0, 1.0)
    got = export(film)
    assert [index_at(got["path"], k, tmp_path) for k in (0, 1, 23, 48, 49, 95)] == [index_at(plain["path"], k, tmp_path) for k in (0, 1, 23, 48, 49, 95)]


def test_the_soundtrack_is_kept(film, media):
    t = setup(film, media, "red")
    put(film, t, "b1", 0, 1.0)
    out = export(film)["path"]
    assert "Audio:" in subprocess.run([E.ffmpeg(), "-hide_banner", "-i", out], capture_output=True, text=True).stderr


def test_opacity_scale_and_position_are_drawn_as_asked(film, media, tmp_path):
    plain = export(film)["path"]
    under_in, under_out = px(plain, 5, (0.75, 0.25), tmp_path, "a"), px(plain, 5, (0.25, 0.75), tmp_path, "b")
    t = setup(film, media, "red")
    put(film, t, "b1", 0, 2.0, fx={"opacity": 50, "scale": 50, "x": 25, "y": -25})
    out = export(film)["path"]
    # half size, its centre a quarter of the frame right and up: it covers the right half of the top half
    inside, outside = px(out, 5, (0.75, 0.25), tmp_path, "c"), px(out, 5, (0.25, 0.75), tmp_path, "d")
    assert near(outside, under_out, 4)                                                    # elsewhere the film is untouched
    for ch in range(3):                                                                   # half way between the film and the red picture, in every channel
        assert abs(inside[ch] - (under_in[ch] + RED[ch]) / 2) <= 14, (inside, under_in)


def test_cover_fills_the_frame_and_contain_shows_the_whole_picture_with_the_film_around_it(film, media, tmp_path):
    t = setup(film, media, "tall")
    put(film, t, "b1", 0, 1.0, fx={"fit": "cover"})
    cover = export(film)["path"]
    assert near(px(cover, 3, (0.02, 0.5), tmp_path), RED) and near(px(cover, 3, (0.98, 0.5), tmp_path, "r"), RED)
    ED.run(film, "edit", {"op": "broll_set", "clip": ED.get(film)["sequence"]["tracks"][1]["clips"][0]["id"], "fx": {"fit": "contain"}})
    contain = export(film)["path"]
    assert near(px(contain, 3, (0.5, 0.5), tmp_path, "c"), RED)
    assert not near(px(contain, 3, (0.02, 0.5), tmp_path, "d"), RED, 40)         # the sides are the film again, not black bars


def test_a_video_cutaway_shows_exactly_the_source_frame_asked_for(film, media, tmp_path):
    t = setup(film, media, "coded")
    put(film, t, "b1", 1.0, 1.0, source_in=0.5)                               # source frame 12 at film frame 24
    out = export(film)["path"]
    assert [index_at(out, k, tmp_path) for k in (24, 25, 47)] == [12, 13, 35]


def test_a_30_fps_video_is_resampled_by_time_not_stretched(film, media, tmp_path):
    t = setup(film, media, "coded30")
    put(film, t, "b1", 0, 1.0)
    out = export(film)["path"]
    got = [index_at(out, k, tmp_path) for k in (0, 12, 23)]
    assert got[0] == 0 and got[1] in (14, 15, 16) and got[2] in (27, 28, 29)       # one film second shows one source second: about 30 source frames, not 24


def test_a_higher_track_is_drawn_over_a_lower_one_and_a_hidden_track_is_not_drawn(film, media, tmp_path):
    t1 = setup(film, media, "red", "blue")
    t2 = ED.run(film, "edit", {"op": "broll_track_add"})["sequence"]["tracks"][-1]["id"]
    put(film, t1, "b1", 0, 2.0)
    put(film, t2, "b2", 0, 2.0)
    assert near(px(export(film)["path"], 5, (0.5, 0.5), tmp_path), BLUE)
    ED.run(film, "edit", {"op": "track_set", "track": t2, "hidden": True})
    assert near(px(export(film)["path"], 5, (0.5, 0.5), tmp_path, "h"), RED)


def test_more_cutaways_than_one_pass_can_hold_are_all_drawn(film, media, tmp_path):
    t = setup(film, media, "red", "green")
    for i in range(BC.BATCH + 3):
        put(film, t, "b1" if i % 2 == 0 else "b2", i * 0.5, 0.5)
    out = export(film)["path"]
    for i in (0, 1, BC.BATCH - 1, BC.BATCH, BC.BATCH + 2):
        want = RED if i % 2 == 0 else GREEN
        assert near(px(out, i * 12 + 6, (0.5, 0.5), tmp_path, f"k{i}"), want), i


def test_a_preview_window_starting_inside_a_cutaway_matches_the_same_frames_of_the_whole_film(film, media, tmp_path):
    t = setup(film, media, "coded")
    put(film, t, "b1", 1.0, 2.0, source_in=0.0)                                   # film 24..71 shows source 0..47
    whole = export(film)["path"]
    part = E.build(film, "preview", window=(2.0, 4.0))["path"]                    # begins one second into the cutaway
    assert index_at(part, 0, tmp_path) == index_at(whole, 48, tmp_path) == 24
    assert index_at(part, 20, tmp_path) == index_at(whole, 68, tmp_path) == 44
    assert near(px(part, 30, (0.5, 0.5), tmp_path, "w"), px(whole, 78, (0.5, 0.5), tmp_path, "x"), 14)      # past the cutaway (71): the film itself again


def test_a_source_that_has_gone_missing_is_left_out_with_a_note_and_the_film_still_exports(film, media, tmp_path):
    t = setup(film, media, "red")
    put(film, t, "b1", 0, 1.0)
    os.remove(os.path.join(G.edit_dir(film), *ED.BS.load(film)["sources"][0]["file"].split("/")))
    got = export(film)
    assert any("missing" in n for n in got["edit_notes"]) and os.path.exists(got["path"])


def test_the_animatic_says_it_is_made_without_broll(film, media):
    t = setup(film, media, "red")
    put(film, t, "b1", 0, 1.0)
    got = E.build(film, "animatic")
    assert any("without B-roll" in n for n in got["edit_notes"])


def test_the_same_cut_is_not_drawn_again(film, media):
    t = setup(film, media, "red")
    put(film, t, "b1", 0, 1.0)
    export(film)
    work = os.path.join(film, "cache", "export")
    first = {os.path.join(r, f): os.path.getmtime(os.path.join(r, f)) for r, _, fs in os.walk(work) for f in fs if f.startswith("broll_")}
    export(film)
    assert first and first == {p: os.path.getmtime(p) for p in first}
