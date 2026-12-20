"""AI governance: the registry is complete (a new paid or networked module must be listed), and the read-only answers change nothing."""
import json
import os
import re

import pytest

from filmcrafter_engine import governance as G

ENGINE = os.path.join(os.path.dirname(__file__), "..", "filmcrafter_engine")


def _modules():
    return {f[:-3]: open(os.path.join(ENGINE, f), encoding="utf-8").read() for f in os.listdir(ENGINE) if f.endswith(".py")}


def test_every_module_that_can_queue_paid_work_is_in_the_registry():
    listed = set(G.registry()["modules"])
    queue = {m for m, s in _modules().items() if re.search(r"(?<![A-Za-z_])(R\.|render\.)?(enqueue|_enqueue_locked)\(", s) and m not in ("render", "governance")}
    assert not (queue - listed), f"add these to governance.REGISTRY: {sorted(queue - listed)}"


def test_every_module_that_talks_to_a_provider_is_listed_with_where_it_goes():
    known = set(G.NETWORK) | set(G.OTHER_NETWORK)
    net = {m for m, s in _modules().items() if re.search(r"^\s*(import requests|from requests|import urllib\.request|from urllib\.request|import httpx)|requests\.(get|post|put|delete)\(", s, re.M)}
    assert not (net - known), f"add these to governance.NETWORK or OTHER_NETWORK: {sorted(net - known)}"


def test_every_listed_module_exists_and_every_part_is_complete():
    mods = _modules()
    for part in G.REGISTRY:
        assert not [m for m in part["modules"] if m not in mods], part["id"]
        for k in ("what", "sends", "changes", "spends", "spend_note", "approval", "undo", "log", "label"):
            assert part.get(k), (part["id"], k)
        assert part["spends"] in ("never", "price first", "automatic, inside the budget", "free (runs on this computer)")
    assert len({p["id"] for p in G.REGISTRY}) == len(G.REGISTRY)


def test_nothing_that_spends_is_described_as_automatic_without_a_budget():
    for p in G.REGISTRY:
        assert p["spends"] != "automatic, inside the budget" or "budget" in p["spend_note"].lower()


@pytest.fixture
def film(tmp_path):
    f = tmp_path / "film"
    r = f / "render"
    r.mkdir(parents=True)
    (f / "film.json").write_text(json.dumps({"title": "T"}))
    (r / "project.json").write_text(json.dumps({"title": "T", "routing": {"budget_usd": 5}}))
    (r / "jobs.json").write_text(json.dumps({"jobs": [
        {"id": "a", "shot_id": "S01-01", "kind": "image", "provider": "kie", "model": "m", "state": "ready", "created": 10, "cost": 0.04},
        {"id": "b", "shot_id": "S01-01", "kind": "video", "provider": "fal", "model": "v", "state": "failed", "created": 20, "cost": None},
        {"id": "c", "shot_id": "S01-02", "kind": "video", "provider": "fal", "model": "v", "state": "ready", "created": 30, "cost": 0.5, "cost_unit": "credits"}]}))
    (f / "agent-studio.json").write_text(json.dumps({"current": "shots", "activity": [{"at": 25, "kind": "stage", "text": "moved to shots"}]}))
    return f


def test_activity_is_newest_first_prices_only_where_recorded_and_credits_are_not_dollars(film):
    a = G.activity(str(film))
    assert [r["t"] for r in a["rows"]] == [30, 25, 20, 10]
    assert a["rows"][0]["usd"] is None and a["rows"][2]["usd"] is None and a["rows"][3]["usd"] == 0.04
    assert a["recorded_usd"] == 0.04 and "not zero" in a["note"]
    assert G.activity(str(film / "render"))["total"] == 4                          # the render folder reads the same film


def test_standing_reads_the_agreement_the_lock_and_the_stage_and_changes_nothing(film):
    before = {p: (film / p).read_bytes() for p in ("film.json", "agent-studio.json", "render/project.json", "render/jobs.json")}
    s = G.standing(str(film))
    assert s["agreement"]["signed"] is False and s["picture_lock"]["policy"] == "adaptive" and s["agent_studio"]["current"] == "shots" and s["budget_usd"] == 5
    assert {p: (film / p).read_bytes() for p in before} == before
    assert sorted(os.listdir(film / "render")) == ["jobs.json", "project.json"]            # no reservation book or lock file was written by looking


def test_the_command_line_door_answers_and_refuses_cleanly(film, capsys):
    assert G.main(["registry", str(film)]) == 0 and json.loads(capsys.readouterr().out)["event"] == "result"
    assert G.main(["activity", str(film), "--data", '{"limit": 1}']) == 0 and len(json.loads(capsys.readouterr().out)["data"]["rows"]) == 1
    with pytest.raises(SystemExit):
        G.run(str(film), "nope", {})
