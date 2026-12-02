"""The cost forecast prices what is still to be made, and says plainly what it cannot price."""
import pytest

from filmcrafter_engine import forecast, render, sample

pytestmark = pytest.mark.integration


def test_the_forecast_prices_only_what_is_missing(tmp_path, monkeypatch):
    d = sample.create(str(tmp_path / "films"))["dir"]
    asked = []

    def priced(rd, ids, provider, model, kind="video"):
        asked.append((kind, len(ids)))
        return {"usd": round(0.5 * len(ids), 2), "unknown": 0}
    monkeypatch.setattr(render, "estimate", priced)
    r = forecast.forecast(d)
    assert [t["id"] for t in r["tiers"]] == ["cheap", "balanced", "best"]
    assert r["need_video"] == r["shots"] and r["need_keyframes"] == 0
    assert r["tiers"][0]["usd"] == 0.5 * r["shots"] and all(k == "video" for k, _ in asked)


def test_an_unpriced_model_is_counted_not_guessed(tmp_path, monkeypatch):
    d = sample.create(str(tmp_path / "films"))["dir"]
    monkeypatch.setattr(render, "estimate", lambda *a, **k: (_ for _ in ()).throw(SystemExit("no price")))
    tier = forecast.forecast(d)["tiers"][1]
    assert tier["video"]["usd"] is None and tier["unknown"] > 0
