"""The shared set code is the same in both apps, takes only `sethost` from the app around it, and is packed with the installer."""
import importlib.util
import json
import re
from pathlib import Path

from filmcrafter_engine import setkit, worldlock
from filmcrafter_engine.setkit import setview, worldlock as shared

ROOT = Path(__file__).resolve().parents[2]
KIT = Path(setkit.__file__).parent
spec = importlib.util.spec_from_file_location("setkit_sync", ROOT / "scripts" / "setkit_sync.py")
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


def test_a_change_to_the_shared_code_is_meant_for_both_apps():
    assert setkit.FINGERPRINT == sync.fingerprint(KIT), "The shared set code changed: run scripts/setkit_sync.py with the other app's folder, so both stay the same."


def test_the_package_takes_nothing_from_the_app_but_its_host_file():
    for f in KIT.glob("*.py"):
        text = f.read_text(encoding="utf-8")
        assert set(re.findall(r"^\s*from \.\.(\S*) import (.+)$", text, re.M)) <= {("", "sethost as host")}, f.name
        assert not re.search(r"^\s*(?:from|import) (?:filmcrafter_engine|pulseframe_analysis)", text, re.M), f.name


def test_the_installer_carries_the_package():
    files = json.loads((ROOT / "src-tauri" / "tauri.conf.json").read_text(encoding="utf-8"))["bundle"]["resources"]
    assert f"../analysis/{KIT.parent.name}/setkit/*.py" in files


def test_the_old_names_are_the_shared_code():
    assert worldlock is shared


def test_the_copy_script_copies_and_notices_a_difference(tmp_path):
    other = tmp_path / "analysis" / "pulseframe_analysis"
    other.mkdir(parents=True)
    assert sync.main([str(tmp_path)]) == 0 and sync.main([str(tmp_path), "--check"]) == 0
    with open(other / "setkit" / "boxroom.py", "a", encoding="utf-8") as f:
        f.write("# changed in one app only\n")
    assert sync.main([str(tmp_path), "--check"]) == 1


def test_the_view_takes_any_film_shape():
    assert [round(setview._ratio(x), 3) for x in ("21:9", "2.39:1", "9:16", "4:5", None, "0:0", "auto", "99:1")] == [2.333, 2.39, 0.562, 0.8, 1.778, 1.778, 1.778, 1.778]


def test_a_project_cannot_point_the_set_code_outside_itself(tmp_path, monkeypatch):
    """A network address is refused before the disk is asked about it: asking alone makes Windows sign in to that computer."""
    from filmcrafter_engine.setkit import common
    import pytest
    monkeypatch.setattr(common.os.path, "realpath", lambda p: pytest.fail("the path was looked up"))
    for bad in ("\\\\host\\share\\a.png", "//host/share/a.png", "C:/Windows/a.png", "C:a.png", "/etc/passwd", "a\0b", None, 3):
        with pytest.raises(SystemExit, match="not inside"):
            common.inside(str(tmp_path), bad)
    monkeypatch.undo()
    with pytest.raises(SystemExit, match="not inside"):
        common.inside(str(tmp_path), "../a.png")
    assert common.inside(str(tmp_path), "worldlock/a.png").endswith("a.png")


def test_a_camera_may_have_any_name():
    from filmcrafter_engine.setkit import common
    assert [common.file_part(x) for x in ("Close-up: table", "1/2", "../../x", "", "창문 쪽", "CON?")] == ["Close-up-table", "1-2", "x", "view", "창문-쪽", "CON"]
