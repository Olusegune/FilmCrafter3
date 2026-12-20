"""Adding the nine shots is all or nothing: a failure part-way takes the added shots out again, so a second try cannot double them."""
import tempfile
import pytest
from filmcrafter_engine import bible, story, shots, choreography as C, animation_studio as A


@pytest.fixture
def film():
    with tempfile.TemporaryDirectory() as tmp:
        d = story.create(tmp, "Studio", "screenplay", "INT. ROOM - DAY\n\nMara and Dov wait.\n\nMARA\nGo!\n\nDOV\nNo!")["dir"]
        bible.seed(d)
        shots.breakdown(d)
        yield d


def plan(d, mode="anime"):
    return C.generate(d, dict(animation=mode, scene=1, side_a=["Mara"], side_b=["Dov"], look=next(iter(A.LOOKS[mode])), recipe=next(iter(A.RECIPES[mode]))))


@pytest.mark.parametrize("mode", ["anime", "cartoon"])
def test_a_failure_on_the_fifth_beat_leaves_the_film_as_it_was_and_a_retry_adds_exactly_nine(film, monkeypatch, mode):
    p = plan(film, mode)
    before = shots._index(film)["order"][:]
    real = shots.set_fields
    n = {"i": 0}

    def flaky(d, sid, patch):
        n["i"] += 1
        if n["i"] == 5:
            raise OSError("disk full")
        return real(d, sid, patch)
    monkeypatch.setattr(shots, "set_fields", flaky)
    with pytest.raises(SystemExit) as e:
        C.apply(film, p["id"])
    assert "taken out again" in str(e.value)
    assert shots._index(film)["order"] == before
    assert not C.load(film, p["id"]).get("applied")
    monkeypatch.setattr(shots, "set_fields", real)
    done = C.apply(film, p["id"])
    assert len(done["added"]) == 9
    assert len(shots._index(film)["order"]) == len(before) + 9


def test_cleanup_does_not_undo_a_render_that_finished_meanwhile(tmp_path):
    """Cleanup sets job states on the file as it is when it writes, under the renderer's lock, so a job another process just finished keeps its state."""
    import json
    from filmcrafter_engine import cleanup
    (tmp_path / "jobs.json").write_text(json.dumps({"jobs": [
        {"id": "a", "state": "ready", "output": "generations/a.png"},
        {"id": "b", "state": "queued", "output": "generations/b.png"}]}))
    (tmp_path / "jobs.json").write_text(json.dumps({"jobs": [
        {"id": "a", "state": "ready", "output": "generations/a.png"},
        {"id": "b", "state": "ready", "output": "generations/b.png"}]}))        # b finished after cleanup looked
    cleanup._change_jobs(str(tmp_path), dismiss=["generations/a.png"])
    rows = {j["id"]: j["state"] for j in json.loads((tmp_path / "jobs.json").read_text())["jobs"]}
    assert rows == {"a": "dismissed", "b": "ready"}
    cleanup._change_jobs(str(tmp_path), revive={"a": "ready"})
    assert {j["id"]: j["state"] for j in json.loads((tmp_path / "jobs.json").read_text())["jobs"]} == {"a": "ready", "b": "ready"}


def test_malformed_drawings_are_refused_whole_and_never_replace_the_saved_list(film, tmp_path):
    from PIL import Image
    good = tmp_path / "good.png"
    Image.new("RGB", (16, 16), (200, 10, 10)).save(good)
    saved = A.import_drawings(film, [str(good)])
    bad = {}
    bad["empty"] = tmp_path / "empty.png"
    bad["empty"].write_bytes(b"")
    bad["junk"] = tmp_path / "junk.png"
    bad["junk"].write_bytes(b"\x89PNG\r\n\x1a\n" + b"not really")
    bad["gif"] = tmp_path / "anim.png"                                   # an animated GIF renamed to .png
    frames = [Image.new("P", (8, 8), i) for i in range(3)]
    frames[0].save(bad["gif"], format="GIF", save_all=True, append_images=frames[1:])
    bad["text"] = tmp_path / "x.png"
    bad["text"].write_text("<svg onload=alert(1)></svg>")
    for name, path in bad.items():
        with pytest.raises(SystemExit):
            A.import_drawings(film, [str(good), str(path)])                 # one bad file refuses the batch
    with pytest.raises(SystemExit):
        A.import_drawings(film, [str(tmp_path)])                            # a folder is not a drawing
    with pytest.raises(SystemExit):
        A.import_drawings(film, ["x"] * 49)
    import os
    stored = sorted(os.listdir(os.path.join(film, "choreography", "drawings")))
    assert stored == sorted(saved)                                           # a refused batch left nothing behind
