"""A project from elsewhere can name any file as a take: only files inside the project are looked at, copied or shown."""
import os

import pytest

from filmcrafter_engine import library, proxies, safe


@pytest.fixture
def p(tmp_path):
    from PIL import Image
    d = tmp_path / "film"
    d.mkdir()
    for where in (tmp_path, d):
        Image.new("RGB", (8, 8), "red").save(where / "a.png")
        (where / "a.mp4").write_bytes(b"x" * 10)
    return str(d), str(tmp_path)


def test_a_take_outside_the_project_is_never_used(p):
    d, out = p
    def job(n, path):
        return {"id": str(n), "shot_id": "S", "plan": "production", "state": "ready", "created": n, "output": path}
    bad = [job(2, "../a.mp4"), job(3, os.path.join(out, "a.mp4")), job(4, "//192.0.2.1/share/a.mp4")]
    assert library.chosen_take(d, "S", "production", [job(1, "a.mp4"), *bad], {})["id"] == "1"
    assert library.chosen_take(d, "S", "production", bad, {"S": {"approved": "2"}}) is None


def test_no_thumbnail_or_preview_copy_of_a_file_outside(p, monkeypatch):
    d, out = p
    monkeypatch.setattr(proxies, "BIG_BYTES", 1)
    assert library.thumbnail(d, "a.png") and proxies.proxy_name(d, "a.mp4") and proxies.is_big(d, "a.mp4")
    for path in ("../a", os.path.join(out, "a")):
        assert library.thumbnail(d, path + ".png") is None
        assert proxies.proxy_name(d, path + ".mp4") is None and not proxies.is_big(d, path + ".mp4")
        with pytest.raises(SystemExit):
            proxies.make(d, path + ".mp4")


def test_a_network_address_is_refused_without_looking_at_it(p, monkeypatch):
    monkeypatch.setattr(os.path, "realpath", lambda *_: pytest.fail("looked at it"))
    for path in ("//192.0.2.1/share/a.mp4", "\\\\192.0.2.1\\share\\a.mp4", "/\\192.0.2.1/share"):
        assert safe.inside(p[0], path) is None
