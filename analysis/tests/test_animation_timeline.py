"""Animation timing on a film that has already been edited: what moves, what is refused, and that every step can be undone."""
import json
from pathlib import Path
import pytest
from filmcrafter_engine import animation_studio as A, editing as E, grading as G, safeio, sequence as Q
from tests.test_editing import build_film

IDS = [f"S01-{i+1:02d}" for i in range(9)]


def make(tmp_path, mode="anime"):
    src = Path(build_film(tmp_path, [(sid, 1, 3 * i, 3 * i + 3) for i, sid in enumerate(IDS)], 27))
    rd = src.rename(tmp_path / "render")
    (rd / "soundtrack.json").write_text(json.dumps({"kind": "silence"}))
    plan = A.build(dict(scene=1, place="Bridge", sides={"a": ["Mara"], "b": ["Dov"]}, id="ch-t"),
                   dict(animation=mode, look=next(iter(A.LOOKS[mode])), recipe=next(iter(A.RECIPES[mode]))))
    plan["applied"] = IDS
    return str(tmp_path), str(rd), plan


def seq(rd):
    return E.current(rd)[0]


def test_an_edited_film_is_retimed_with_its_markers_ranges_and_cutaways_moving_up(tmp_path):
    d, rd, plan = make(tmp_path)
    E.edit(rd, "marker_set", {"at": 26.0, "name": "late"})         # after the last shot's trim point
    E.edit(rd, "marker_set", {"at": 0.5, "name": "early"})
    E.edit(rd, "range_set", {"start": 24.5, "end": 26.5, "name": "tail"})
    before = seq(rd)
    review = A.conform(d, plan)
    assert review["edited"] is True and review["moved"]["markers"] >= 1 and review["moved"]["ranges"] == 1
    A.conform(d, plan, review["token"])
    after = seq(rd)
    names = {m["name"]: m["at"] for m in after["markers"]}
    old = {m["name"]: m["at"] for m in before["markers"]}
    assert names["early"] == old["early"]                       # before the first trim: untouched
    assert names["late"] < old["late"]                          # after the trims: moved up with the film
    ft = Q.fps_of(after).frame_ticks
    assert after["length"] == before["length"] - review["shortened"] * ft
    assert Q.validate(after) is None


def test_a_cutaway_over_a_trimmed_part_is_refused_and_nothing_changes(tmp_path):
    d, rd, plan = make(tmp_path)
    ft = Q.fps_of(seq(rd)).frame_ticks
    review = A.conform(d, plan)
    short = next(r for r in review["clips"] if r["frames"] < r["before"])             # a clip that really loses frames
    first = next(c for c in seq(rd)["tracks"][0]["clips"] if c["shot"] == short["shot"])
    broll = {"id": "t2", "kind": "video", "role": "broll", "locked": False, "hidden": False, "muted": False,
             "clips": [{"id": "c99", "shot": "", "source": "b1", "start": first["start"] + (short["frames"] + 1) * ft, "source_in": 0, "duration": 2 * ft, "take": None}]}

    def put(cur):
        s = Q.copy_of(seq(rd))
        s["tracks"].append(broll)
        cur["_extra"]["sequence"] = s
    G._save(rd, put, "test cutaway")
    stored = json.dumps(seq(rd), sort_keys=True)
    with pytest.raises(SystemExit) as e:
        A.conform(d, plan)
    assert "cutaway" in str(e.value)
    assert json.dumps(seq(rd), sort_keys=True) == stored


def test_a_preview_goes_stale_when_the_film_is_edited_in_between(tmp_path):
    d, rd, plan = make(tmp_path)
    review = A.conform(d, plan)
    E.edit(rd, "marker_set", {"at": 1.0, "name": "new"})
    with pytest.raises(SystemExit) as e:
        A.conform(d, plan, review["token"])
    assert "Preview again" in str(e.value)
    assert not any(c["duration"] == 0 for c in seq(rd)["tracks"][0]["clips"])


def test_undo_and_redo_put_the_retime_back_exactly(tmp_path):
    d, rd, plan = make(tmp_path)
    E.edit(rd, "marker_set", {"at": 20.0, "name": "m"})
    base = json.dumps(seq(rd), sort_keys=True)
    A.conform(d, plan, A.conform(d, plan)["token"])
    done = json.dumps(seq(rd), sort_keys=True)
    assert done != base
    G.undo(rd)
    assert json.dumps(seq(rd), sort_keys=True) == base
    G.redo(rd)
    assert json.dumps(seq(rd), sort_keys=True) == done


def test_an_interrupted_save_leaves_the_edit_as_it_was_and_it_can_be_done_again(tmp_path, monkeypatch):
    d, rd, plan = make(tmp_path)
    E.edit(rd, "marker_set", {"at": 20.0, "name": "m"})
    base = json.dumps(seq(rd), sort_keys=True)
    review = A.conform(d, plan)
    real = safeio._swap_in

    def dying(path, data):
        raise OSError("disk went away")
    monkeypatch.setattr(safeio, "_swap_in", dying)
    with pytest.raises(BaseException):
        A.conform(d, plan, review["token"])
    monkeypatch.setattr(safeio, "_swap_in", real)
    assert json.dumps(seq(rd), sort_keys=True) == base                       # nothing half-written
    A.conform(d, plan, A.conform(d, plan)["token"])                           # and doing it again works
    assert json.dumps(seq(rd), sort_keys=True) != base


def test_reopening_reads_the_same_retimed_cut(tmp_path):
    d, rd, plan = make(tmp_path)
    A.conform(d, plan, A.conform(d, plan)["token"])
    first = E.get(rd)["sequence"]
    again = E.get(rd)["sequence"]
    assert first == again and E.get(rd)["stored"] is True
    second = A.conform(d, plan)                                              # retiming a retimed cut changes nothing more
    assert second["shortened"] == 0


def test_recorded_dialogue_or_a_song_stops_the_retime_so_lip_and_cue_timing_cannot_drift(tmp_path):
    d, rd, plan = make(tmp_path, "cartoon")
    safeio.write_json(str(Path(rd, "voiceover.json")), dict(shots={IDS[3]: [dict(seconds=2)]}))
    with pytest.raises(SystemExit) as e:
        A.conform(d, plan)
    assert "recorded audio" in str(e.value)
    safeio.write_json(str(Path(rd, "voiceover.json")), dict(shots={}))
    safeio.write_json(str(Path(rd, "soundtrack.json")), dict(kind="file"))
    with pytest.raises(SystemExit):
        A.conform(d, plan)


@pytest.mark.parametrize("mode", ["anime", "cartoon"])
def test_the_real_export_of_an_edited_cut_lands_every_beat_on_its_first_drawing(tmp_path, mode):
    from filmcrafter_engine import export as X
    from tests.test_editing import index_at
    d, rd, plan = make(tmp_path, mode)
    E.edit(rd, "marker_set", {"at": 20.0, "name": "edited first"})            # the film is already an edited cut
    A.conform(d, plan, A.conform(d, plan)["token"])
    path = X.build(rd, "preview")["path"]
    for beat in plan["beats"]:
        assert index_at(path, beat["startFrame"], tmp_path) == 0
    if mode == "anime":
        assert [index_at(path, i, tmp_path) for i in (131, 132, 133, 134)] == [23, 0, 1, 0]
