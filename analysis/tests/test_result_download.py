"""A finished result is put in its place once, even when two renderers fetch it at the same time."""
import os

import pytest

from filmcrafter_engine import render


def test_two_renderers_fetching_the_same_picture_do_not_collide(tmp_path, monkeypatch):
    out, a, b = (str(tmp_path / n) for n in ("x.png", "x.png.1.part", "x.png.2.part"))
    for f in (a, b):
        open(f, "wb").write(b"picture")
    render._land(a, out)
    monkeypatch.setattr(render.os, "replace", lambda *x: (_ for _ in ()).throw(PermissionError("open elsewhere")))
    render._land(b, out)
    assert sorted(os.listdir(tmp_path)) == ["x.png"]
    with pytest.raises(OSError):
        render._land(a, str(tmp_path / "missing.png"))
