"""A restore point the person names is always made, and automatic snapshots never push it out."""
import json
import os

import pytest

from filmcrafter_engine import filmbackup as B


@pytest.mark.regression
def test_a_named_point_is_made_even_without_changes_and_is_kept(tmp_path, monkeypatch):
    d = str(tmp_path)
    monkeypatch.setattr(B, "_is_film", lambda p: True)
    (tmp_path / "film.json").write_text(json.dumps({"n": 0}), encoding="utf-8")
    assert B.make(d, "open")["made"]
    assert not B.make(d, "auto")["made"], "nothing changed"
    assert B.make(d, "point:before the new ending")["made"], "named: made anyway"
    for n in range(1, B.KEEP + 5):
        (tmp_path / "film.json").write_text(json.dumps({"n": n}), encoding="utf-8")
        B.make(d, "auto")
    reasons = [b["reason"] for b in B.list_backups(d)]
    assert "point:before the new ending" in reasons
    assert len(reasons) == B.KEEP + 1
    assert os.path.isdir(os.path.join(d, "backups"))
