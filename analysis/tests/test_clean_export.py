"""A clean export draws no text and changes nothing in the project."""
from filmcrafter_engine import export


def test_the_clean_switch_reaches_the_film_builder(monkeypatch, tmp_path):
    seen = {}

    def fake_build(*a, **kw):
        seen.update(kw)
        return {"path": "x.mp4"}

    monkeypatch.setattr(export, "build", fake_build)
    assert export.main([str(tmp_path), "--clean"]) == 0 and seen["clean"] is True
    assert export.main([str(tmp_path)]) == 0 and seen["clean"] is False
