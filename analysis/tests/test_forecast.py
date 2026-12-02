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


def test_only_providers_you_have_are_used_and_the_lowest_level_is_the_cheapest_known(monkeypatch):
    from filmcrafter_engine import router, routing
    monkeypatch.setattr(router, "available", lambda p: p == "kie")
    prices = {router.FAMILIES["hailuo-fast"]["kie"]: 0.15, router.FAMILIES["pixverse"]["kie"]: 0.14, router.FAMILIES["wan"]["kie"]: 0.35}
    monkeypatch.setattr(routing, "shot_price", lambda p, m: prices.get(m))
    assert forecast._choose(["vidu-turbo", "hailuo-fast", "pixverse"], True)[:2] == ("pixverse", "kie")
    assert forecast._choose(["hailuo", "wan"], False)[:2] == ("wan", "kie"), "a model with a known price before one without"
    monkeypatch.setattr(router, "available", lambda p: False)
    assert forecast._choose(["vidu-turbo"], True)[:2] == ("vidu-turbo", "fal")
