"""A full disk, many writers at once, hostile or damaged film files, and large films. The disk is never really filled: the failing write is simulated."""
import errno
import json
import os
import subprocess
import sys
import time
import zipfile

import pytest

from filmcrafter_engine import filmbackup, packer, safeio

pytestmark = pytest.mark.integration
ENGINE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def _full(*_a, **_k):
    raise OSError(errno.ENOSPC, "No space left on device")


def _film(root, extra=0):
    d = root / "Film"
    (d / "shots").mkdir(parents=True)
    (d / "film.json").write_text(json.dumps({"title": "Film"}), encoding="utf-8")
    for i in range(extra):
        (d / "shots" / f"s{i:05d}.json").write_text(json.dumps({"id": i}), encoding="utf-8")
    return str(d)


def _tree(folder):
    return sorted(os.path.relpath(os.path.join(r, f), folder) for r, _, fs in os.walk(folder) for f in fs)


def test_a_full_disk_while_packing_says_so_and_leaves_no_half_file(tmp_path, monkeypatch):
    d = _film(tmp_path, 3)
    out = tmp_path / "out"
    out.mkdir()
    monkeypatch.setattr(zipfile.ZipFile, "write", _full)
    with pytest.raises(SystemExit) as e:
        packer.pack(d, str(out / "Film.filmpack"))
    assert "No space" in str(e.value)
    assert os.listdir(out) == []


def test_a_full_disk_while_packing_keeps_an_earlier_package_of_the_same_name(tmp_path, monkeypatch):
    d = _film(tmp_path, 3)
    dest = tmp_path / "Film.filmpack"
    packer.pack(d, str(dest))
    before = dest.read_bytes()
    monkeypatch.setattr(zipfile.ZipFile, "write", _full)
    with pytest.raises(SystemExit):
        packer.pack(d, str(dest))
    assert dest.read_bytes() == before and not os.path.exists(str(dest) + ".part")


def test_a_full_disk_while_taking_a_film_snapshot_leaves_no_half_file(tmp_path, monkeypatch):
    d = _film(tmp_path)
    monkeypatch.setattr(zipfile.ZipFile, "writestr", _full)
    with pytest.raises((SystemExit, OSError)):
        filmbackup.make(d, "test")
    assert [f for f in _tree(d) if f.endswith(".part")] == []


def test_a_full_disk_while_taking_a_render_snapshot_leaves_no_half_file(tmp_path, monkeypatch):
    d = tmp_path / "Render"
    d.mkdir()
    (d / "project.json").write_text(json.dumps({"title": "R"}), encoding="utf-8")
    monkeypatch.setattr(zipfile.ZipFile, "write", _full)
    with pytest.raises(OSError):
        packer.backup(str(d))
    assert [f for f in _tree(d) if f.endswith(".part")] == []


def test_a_failed_save_keeps_the_old_file_and_no_temporary_one(tmp_path, monkeypatch):
    path = tmp_path / "film.json"
    safeio.write_json(str(path), {"title": "kept"})
    monkeypatch.setattr(os, "fsync", _full)
    with pytest.raises(OSError):
        safeio.write_json(str(path), {"title": "lost"})
    assert json.loads(path.read_text(encoding="utf-8")) == {"title": "kept"}
    assert [f for f in os.listdir(tmp_path) if f.endswith(".tmp")] == []


def test_eight_processes_adding_to_one_record_lose_nothing(tmp_path):
    path = tmp_path / "n.json"
    code = ("import sys\nfrom filmcrafter_engine import safeio\n"
            "for i in range(15):\n    safeio.update_json(sys.argv[1], lambda d: d.__setitem__('n', d['n'] + 1), {'n': 0})\n")
    safeio.write_json(str(path), {"n": 0})
    ps = [subprocess.Popen([sys.executable, "-c", code, str(path)], cwd=ENGINE, stderr=subprocess.PIPE) for _ in range(8)]
    errors = [p.communicate(timeout=300)[1].decode(errors="replace")[-300:] for p in ps]
    assert [p.returncode for p in ps] == [0] * 8, errors
    assert json.loads(path.read_text(encoding="utf-8"))["n"] == 120


@pytest.mark.parametrize("damage", ["truncated", "not a zip"])
def test_a_damaged_film_file_is_refused_and_leaves_no_folder(tmp_path, damage):
    d = _film(tmp_path, 20)
    pack = tmp_path / "Film.filmpack"
    packer.pack(d, str(pack))
    data = pack.read_bytes()
    pack.write_bytes(data[: len(data) // 2] if damage == "truncated" else b"hello")
    home = tmp_path / "home"
    home.mkdir()
    with pytest.raises(SystemExit):
        packer.unpack(str(pack), str(home))
    assert os.listdir(home) == []


@pytest.mark.parametrize("title", ["..", "../../escape", "C:\\escape", "."])
def test_a_film_files_title_cannot_choose_where_it_is_unpacked(tmp_path, title):
    pack = tmp_path / "x.filmpack"
    with zipfile.ZipFile(pack, "w") as z:
        z.writestr("filmpack.json", json.dumps({"format": 1, "title": title}))
        z.writestr("project/film.json", json.dumps({"title": title}))
    home = tmp_path / "a" / "home"
    home.mkdir(parents=True)
    got = packer.unpack(str(pack), str(home))
    assert os.path.dirname(os.path.realpath(got["dir"])) == os.path.realpath(home)


def test_a_large_film_packs_and_unpacks_complete(tmp_path, capsys):
    d = _film(tmp_path, 5000)
    pack, home = tmp_path / "Film.filmpack", tmp_path / "home"
    home.mkdir()
    t = time.time()
    packer.pack(d, str(pack))
    packed = time.time() - t
    t = time.time()
    got = packer.unpack(str(pack), str(home))
    unpacked = time.time() - t
    capsys.readouterr()
    print(f"5,000 files: pack {packed:.1f}s, unpack {unpacked:.1f}s")
    assert len(_tree(got["dir"])) == 5001
    assert packed < 120 and unpacked < 120


def test_an_export_that_fails_while_writing_the_film_keeps_the_last_one_and_leaves_no_half_film(tmp_path, monkeypatch):
    """The first version of this guard called safeio in export.py without importing it, so every export failed."""
    from filmcrafter_engine import export
    from tests import test_golden_film as G
    d = G.story.create(str(tmp_path / "films"), "Quiet", "screenplay", G.SCRIPT)["dir"]
    G.bible.seed(d)
    ids = [s["id"] for s in G.shots.breakdown(d)["shots"]]
    G.make.sync(d)
    rd = G.make.render_dir(d)
    os.makedirs(os.path.join(rd, "media"), exist_ok=True)
    for i, sid in enumerate(ids):
        G._clip(os.path.join(rd, "media", f"v{i}.mp4"), 2)
        G._job(d, sid, f"v{i}", "video", f"media/v{i}.mp4")
    first = export.build(rd, "preview")["path"]
    good = open(first, "rb").read()
    real = export._run

    def fail_on_the_film(args):
        if args[-1].endswith(".part.mp4"):
            open(args[-1], "wb").write(b"half")
            raise RuntimeError("No space left on device")
        real(args)

    monkeypatch.setattr(export, "_run", fail_on_the_film)
    with pytest.raises(RuntimeError):
        export.build(rd, "preview")
    assert open(first, "rb").read() == good
    assert [f for f in _tree(d) if ".part" in f] == []


def test_a_damaged_clip_is_named_with_what_to_do_about_it(tmp_path):
    from filmcrafter_engine import export
    from tests import test_golden_film as G
    d = G.story.create(str(tmp_path / "films"), "Quiet", "screenplay", G.SCRIPT)["dir"]
    G.bible.seed(d)
    ids = [s["id"] for s in G.shots.breakdown(d)["shots"]]
    G.make.sync(d)
    rd = G.make.render_dir(d)
    os.makedirs(os.path.join(rd, "media"), exist_ok=True)
    for i, sid in enumerate(ids):
        G._clip(os.path.join(rd, "media", f"v{i}.mp4"), 2)
        G._job(d, sid, f"v{i}", "video", f"media/v{i}.mp4")
    with open(os.path.join(rd, "media", "v1.mp4"), "w", encoding="utf-8") as f:
        f.write("not a video")
    with pytest.raises(SystemExit) as e:
        export.build(rd, "preview")
    assert ids[1] in str(e.value) and "v1.mp4" in str(e.value) and "another take" in str(e.value)
