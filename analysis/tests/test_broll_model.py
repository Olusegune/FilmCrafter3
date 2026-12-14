"""B-roll (cutaways) in the film's cut: the data model, its rules, compatibility with films that never had any, and undo. Free and local. Drawing is tested in test_broll_export.py."""
import json
import os
import subprocess

import pytest
from PIL import Image

from filmcrafter_engine import broll_sources as BS, edit_time as T, editing as ED, export as E, grading as G, sequence as Q

from .test_editing import build_film, ff

pytestmark = pytest.mark.integration
FT = T.FPS_24.frame_ticks
F = lambda n: n * FT                       # n frames, in ticks
SEC = lambda s: s                          # seconds, as the door takes them


@pytest.fixture
def film(tmp_path):
    return build_film(tmp_path)


@pytest.fixture(scope="module")
def media_files(tmp_path_factory):
    m = tmp_path_factory.mktemp("broll")
    png = m / "a.png"
    Image.new("RGB", (80, 45), (200, 30, 30)).save(png)
    png2 = m / "b.png"
    Image.new("RGB", (80, 45), (30, 30, 200)).save(png2)
    mp4 = m / "v.mp4"
    ff("-f", "lavfi", "-i", "color=c=green:s=64x36:r=24:d=2", "-pix_fmt", "yuv420p", str(mp4))
    junk = m / "junk.png"
    junk.write_bytes(b"not a picture at all")
    return {"png": str(png), "png2": str(png2), "mp4": str(mp4), "junk": str(junk)}


def run(d, action, **x):
    return ED.run(d, action, x)


def op(d, op_name, **x):
    return ED.run(d, "edit", {"op": op_name, **x})


def stored(d):
    return json.load(open(os.path.join(G.edit_dir(d), "edit.json")))["sequence"]


def with_track(d):
    r = op(d, "broll_track_add")
    return r["sequence"]["tracks"][-1]["id"]


# ---------------------------------------------------------------- sources

def test_adding_a_source_copies_it_and_leaves_the_original_alone(film, media_files):
    before = open(media_files["png"], "rb").read()
    r = run(film, "source_add", path=media_files["png"], name="Red")
    s = r["sources"][0]
    assert (s["id"], s["kind"], s["name"], s["w"], s["h"]) == ("b1", "still", "Red", 80, 45)
    assert open(os.path.join(G.edit_dir(film), *s["file"].split("/")), "rb").read() == before
    assert open(media_files["png"], "rb").read() == before


def test_a_video_source_knows_its_length_and_never_claims_more_than_it_has(film, media_files):
    s = run(film, "source_add", path=media_files["mp4"])["sources"][0]
    assert s["kind"] == "video" and 1.9 <= s["seconds"] <= 2.0 and s["ticks"] % FT == 0


@pytest.mark.parametrize("what", ["junk", "missing", "wrong_type"])
def test_a_file_that_is_not_media_is_refused_and_nothing_is_kept(film, media_files, tmp_path, what):
    path = {"junk": media_files["junk"], "missing": str(tmp_path / "nope.png"), "wrong_type": str(tmp_path / "x.txt")}[what]
    (tmp_path / "x.txt").write_text("hi")
    with pytest.raises(SystemExit):
        run(film, "source_add", path=path)
    assert run(film, "sources")["sources"] == []
    assert not os.path.isdir(os.path.join(G.edit_dir(film), "sources")) or os.listdir(os.path.join(G.edit_dir(film), "sources")) == []


def test_the_same_file_is_not_added_twice(film, media_files):
    run(film, "source_add", path=media_files["png"])
    with pytest.raises(SystemExit, match="already a source"):
        run(film, "source_add", path=media_files["png"])


def test_a_source_that_a_clip_uses_cannot_be_removed_but_an_unused_one_can(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    op(film, "broll_place", track=t, source="b1", start=0, duration=1)
    with pytest.raises(SystemExit, match="uses this source"):
        run(film, "source_remove", source="b1")
    op(film, "broll_delete", clip=ED.get(film)["sequence"]["tracks"][-1]["clips"][0]["id"])
    r = run(film, "source_remove", source="b1")
    assert r["sources"] == []


# ---------------------------------------------------------------- placing

def test_placing_a_cutaway_never_changes_the_films_length_or_its_shots(film, media_files):
    run(film, "source_add", path=media_files["png"])
    plain = ED.get(film)["sequence"]
    t = with_track(film)
    r = op(film, "broll_place", track=t, source="b1", start=1, duration=2, fx={"opacity": 80, "scale": 50, "x": 25})
    seq = r["sequence"]
    assert seq["length"] == plain["length"]
    assert seq["tracks"][0]["clips"] == plain["tracks"][0]["clips"]
    c = seq["tracks"][-1]["clips"][0]
    assert (c["source"], c["shot"], c["start_s"], c["duration_s"]) == ("b1", "", 1.0, 2.0)
    assert c["fx"] == {"opacity": 80, "scale": 50, "x": 25}
    assert stored(film)["version"] == 2


def test_a_cutaway_cannot_run_past_the_end_of_the_film(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    with pytest.raises(SystemExit, match="past the end of the film"):
        op(film, "broll_place", track=t, source="b1", start=5, duration=2)
    op(film, "broll_place", track=t, source="b1", start=4, duration=2)


def test_cutaways_on_one_track_cannot_overlap_but_two_tracks_can_stack(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t1 = with_track(film)
    t2 = with_track(film)
    op(film, "broll_place", track=t1, source="b1", start=0, duration=2)
    with pytest.raises(SystemExit, match="overlap"):
        op(film, "broll_place", track=t1, source="b1", start=1, duration=2)
    op(film, "broll_place", track=t2, source="b1", start=1, duration=2)


def test_a_video_cutaway_stays_inside_its_source_and_a_still_has_no_in_point(film, media_files):
    run(film, "source_add", path=media_files["mp4"])
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    with pytest.raises(SystemExit, match="end of its source"):
        op(film, "broll_place", track=t, source="b1", start=0, duration=3)
    op(film, "broll_place", track=t, source="b1", start=0, duration=1, source_in=0.5)
    with pytest.raises(SystemExit, match="no length of its own"):
        op(film, "broll_place", track=t, source="b2", start=2, duration=1, source_in=1)


def test_a_source_that_does_not_exist_is_refused(film):
    t = with_track(film)
    with pytest.raises(SystemExit, match="not there"):
        op(film, "broll_place", track=t, source="b9", start=0, duration=1)


@pytest.mark.parametrize("fx", [{"opacity": 101}, {"opacity": 50.5}, {"scale": 5}, {"x": 500}, {"fit": "stretch"}, {"blend": "multiply"}, {"spin": 3}, {"opacity": True}])
def test_compositing_the_app_cannot_draw_is_refused_not_stored(film, media_files, fx):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    with pytest.raises(SystemExit):
        op(film, "broll_place", track=t, source="b1", start=0, duration=1, fx=fx)
    assert not ED.get(film)["sequence"]["tracks"][-1]["clips"]


def test_changing_a_cutaway_keeps_what_was_not_named(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t1, t2 = with_track(film), with_track(film)
    op(film, "broll_place", track=t1, source="b1", start=0, duration=1, fx={"opacity": 60, "scale": 80})
    cid = ED.get(film)["sequence"]["tracks"][1]["clips"][0]["id"]
    r = op(film, "broll_set", clip=cid, fx={"opacity": 90}, start=2)["sequence"]
    got = r["tracks"][1]["clips"][0]
    assert got["fx"] == {"opacity": 90, "scale": 80} and got["start_s"] == 2.0 and got["duration_s"] == 1.0
    r = op(film, "broll_set", clip=cid, track=t2)["sequence"]
    assert r["tracks"][1]["clips"] == [] and r["tracks"][2]["clips"][0]["id"] == cid


def test_the_films_own_edits_refuse_a_cutaway_and_say_where_to_go(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    op(film, "broll_place", track=t, source="b1", start=0, duration=2)
    cid = ED.get(film)["sequence"]["tracks"][1]["clips"][0]["id"]
    for name, x in (("split", {"at": 1, "clip": cid, "track": t}), ("trim", {"clip": cid, "edge": "out", "to": 1}), ("delete", {"clip": cid}), ("move", {"clip": cid, "to": 1}), ("place", {"shot": "S01-01", "duration": 1, "track": t})):
        with pytest.raises(SystemExit, match="B-roll"):
            op(film, name, **x)


def test_a_locked_track_refuses_changes(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    cid = op(film, "broll_place", track=t, source="b1", start=0, duration=1) and ED.get(film)["sequence"]["tracks"][1]["clips"][0]["id"]
    op(film, "track_set", track=t, locked=True)
    for name, x in (("broll_set", {"clip": cid, "start": 1}), ("broll_delete", {"clip": cid}), ("broll_place", {"track": t, "source": "b1", "start": 3, "duration": 1})):
        with pytest.raises(SystemExit, match="locked"):
            op(film, name, **x)


def test_a_track_with_clips_cannot_be_removed_and_the_last_removal_returns_to_a_plain_film(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    cid = op(film, "broll_place", track=t, source="b1", start=0, duration=1) and ED.get(film)["sequence"]["tracks"][1]["clips"][0]["id"]
    with pytest.raises(SystemExit, match="still has clips"):
        op(film, "broll_track_remove", track=t)
    with pytest.raises(SystemExit, match="Only a B-roll"):
        op(film, "broll_track_remove", track="V1")
    op(film, "broll_delete", clip=cid)
    op(film, "broll_track_remove", track=t)
    assert "version" not in stored(film) and [x["id"] for x in stored(film)["tracks"]] == ["V1"]


def test_there_is_a_limit_to_how_many_tracks(film):
    for _ in range(Q.MAX_BROLL_TRACKS):
        with_track(film)
    with pytest.raises(SystemExit, match="at most"):
        op(film, "broll_track_add")


# ---------------------------------------------------------------- the film itself, and old films

def test_shortening_the_film_under_a_cutaway_is_refused_until_the_cutaway_moves(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    op(film, "broll_place", track=t, source="b1", start=4, duration=2)
    last = ED.get(film)["sequence"]["tracks"][0]["clips"][-1]["id"]
    with pytest.raises(SystemExit, match="past the end of the film"):
        op(film, "delete", clip=last, ripple=True)


def test_cutaways_are_not_counted_as_shots_so_nothing_looks_missing_or_orphaned(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    op(film, "broll_place", track=t, source="b1", start=0, duration=1)
    r = ED.get(film)
    assert r["orphans"] == [] and r["unplaced"] == []


def test_a_film_that_never_had_broll_is_stored_exactly_as_before(film):
    op(film, "marker_set", at=1, name="m")
    s = stored(film)
    assert "version" not in s and all("role" not in t for t in s["tracks"]) and all("source" not in c for t in s["tracks"] for c in t["clips"])


def test_an_old_file_with_no_roles_reads_as_main_tracks_unchanged(film):
    old = {"fps": [24, 1], "length": F(48), "next": 3, "tracks": [{"id": "V1", "kind": "video", "locked": False, "hidden": False, "muted": False,
           "clips": [{"id": "c1", "shot": "S01-01", "start": 0, "source_in": 0, "duration": F(24), "take": None}, {"id": "c2", "shot": "S01-02", "start": F(24), "source_in": 0, "duration": F(24), "take": None}]}],
           "markers": [], "ranges": []}
    assert Q.clean(old) == old


def test_damaged_broll_in_a_file_is_dropped_or_cut_not_trusted():
    base = {"fps": [24, 1], "length": F(48), "next": 9, "markers": [], "ranges": []}
    mk = lambda clips, role="broll": {**base, "tracks": [{"id": "V1", "kind": "video", "locked": False, "hidden": False, "muted": False, "clips": [{"id": "c1", "shot": "S1", "start": 0, "source_in": 0, "duration": F(48), "take": None}]},
                                                      {"id": "V2", "kind": "video", "role": role, "locked": False, "hidden": False, "muted": False, "clips": clips}]}
    cl = lambda **o: {"id": "b1", "shot": "", "source": "b1", "start": 0, "source_in": 0, "duration": F(10), "take": None, **o}
    assert Q.clean(mk([cl(source=None)]))["tracks"][1]["clips"] == []                       # a cutaway with no source
    assert Q.clean(mk([cl(shot="S1")]))["tracks"][1]["clips"] == []                         # a cutaway that also names a shot
    assert Q.clean(mk([cl(start=F(40), duration=F(20))]))["tracks"][1]["clips"][0]["duration"] == F(8)     # cut at the end of the film, which it never lengthens
    assert Q.clean(mk([cl(fx={"opacity": 900, "spin": 1})]))["tracks"][1]["clips"][0]["fx"] == {}
    assert Q.clean(mk([cl(start=F(60))]))["tracks"][1]["clips"] == []
    assert Q.clean(mk([cl()], role="weird"))["tracks"][1]["clips"] == []                    # a film clip with a source is not valid either


def test_undo_and_redo_take_back_a_cutaway_and_a_track(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    op(film, "broll_place", track=t, source="b1", start=0, duration=1)
    assert ED.get(film)["sequence"]["tracks"][1]["clips"]
    ED.run(film, "undo", {})
    assert ED.get(film)["sequence"]["tracks"][1]["clips"] == []
    ED.run(film, "undo", {})
    got = ED.get(film)
    assert len(got["sequence"]["tracks"]) == 1 and got["stored"] is False                  # back to a film that was never edited: nothing stored
    ED.run(film, "redo", {})
    assert len(ED.get(film)["sequence"]["tracks"]) == 2


def test_handoff_files_say_they_do_not_carry_broll(film, media_files):
    run(film, "source_add", path=media_files["png"])
    t = with_track(film)
    op(film, "broll_place", track=t, source="b1", start=0, duration=1)
    assert "B-roll" in ED.hand_off_note(film) and "not these files" in ED.hand_off_note(film)


def test_an_older_filmcrafter_is_told_to_update_only_while_there_is_broll_to_lose(tmp_path, monkeypatch):
    """Version 2 is what FilmCrafter 0.62.1 reads. It would rewrite a cut without its B-roll, so a film that has any (even only in undo) is marked 3, which it refuses."""
    import json as J
    from filmcrafter_engine import editing, grading, make, shots, story
    d = story.create(str(tmp_path), "T", "screenplay", "INT. KITCHEN - DAY\n\nMara pours tea.\n")["dir"]
    shots.breakdown(d)
    make.sync(d)
    rd = d + "/render"
    schema = lambda: J.load(open(d + "/edit/edit.json", encoding="utf-8"))["schema"]
    editing.run(rd, "edit", {"op": "marker_set", "at": 0.5, "name": 'a name with "role": "broll" in it'})
    assert schema() == 2
    editing.run(rd, "edit", {"op": "broll_track_add"})
    assert schema() == 3
    editing.run(rd, "undo", {})
    assert schema() == 3                                              # redo could bring the track back
    assert grading.load(d)["_extra"]["sequence"]["markers"]
    monkeypatch.setattr(grading, "BROLL_SCHEMA", grading.SCHEMA)      # as 0.62.1 sees it
    try:
        grading.load(d)
        raise AssertionError("an older version read a film with B-roll")
    except SystemExit as e:
        assert "newer FilmCrafter" in str(e)
