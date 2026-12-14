"""Supervised spending: an agreement only binds when the person signs it (in this folder), reservations never go past the cap even from many threads or processes at once, unknown prices are never free,
uncertain money stays held until the person says, and nothing here sends or charges anything (there is no provider in this module at all)."""
import json
import os
import shutil
import subprocess
import sys
import threading
import time

import pytest

from filmcrafter_engine import agreements as A

TERMS = {"cap_usd": 10.0, "batch_max_usd": 5.0, "retry_limit": 1, "providers": ["fal", "kie"], "kinds": ["image", "video"], "margin": 1.0}


@pytest.fixture
def film(tmp_path):
    d = tmp_path / "film"
    (d / "render").mkdir(parents=True)
    json.dump({"title": "T"}, open(d / "film.json", "w"))
    return str(d)


def signed(d, **over):
    A.propose(d, {**TERMS, **over})
    A.sign(d, True)
    return d


def item(shot="S1", usd=1.0, provider="fal", kind="video"):
    return {"shot": shot, "kind": kind, "provider": provider, "est_usd": usd}


def jobs(d, *rows):
    out = []
    for i, r in enumerate(rows):
        out.append({"id": f"j{i + 1}", "shot_id": "S1", "kind": "video", "provider": "fal", "state": "ready", "estimate_usd": 0.0, "model": "m", **r})
    json.dump({"jobs": out}, open(os.path.join(d, "render", "jobs.json"), "w"))


# ---------------------------------------------------------------- the agreement

def test_nothing_can_be_reserved_until_the_person_signs(film):
    with pytest.raises(SystemExit, match="no signed production agreement"):
        A.reserve(film, "me", [item()], "key1")
    A.propose(film, TERMS, who="agent")
    with pytest.raises(SystemExit, match="no signed production agreement"):
        A.reserve(film, "me", [item()], "key1")


@pytest.mark.parametrize("confirmed", [False, None, "yes", 1, "true"])
def test_only_a_real_yes_signs(film, confirmed):
    A.propose(film, TERMS)
    with pytest.raises(SystemExit, match="after you confirm"):
        A.sign(film, confirmed)
    assert A.binding(film) is None


def test_any_change_after_signing_needs_signing_again_and_an_old_revision_cannot_be_signed(film):
    signed(film)
    r = A.propose(film, {"cap_usd": 400.0}, who="agent")
    assert A.binding(film) is None and r["status"] == "draft"
    with pytest.raises(SystemExit, match="changed after they were shown"):
        A.sign(film, True, revision=r["revision"] - 1)
    A.sign(film, True, revision=r["revision"])
    assert A.binding(film)


def test_editing_the_file_by_hand_breaks_the_signature(film):
    signed(film)
    p = os.path.join(film, "spend", "agreement.json")
    a = json.load(open(p))
    a["cap_usd"] = 500
    json.dump(a, open(p, "w"))
    assert A.binding(film) is None


def test_a_copied_film_does_not_carry_permission_to_spend(film, tmp_path):
    signed(film)
    other = str(tmp_path / "copy")
    shutil.copytree(film, other)
    assert A.binding(film) and A.binding(other) is None
    with pytest.raises(SystemExit, match="folder changed|no signed"):
        A.reserve(other, "me", [item()], "key1")


@pytest.mark.parametrize("bad", [{"cap_usd": 0}, {"cap_usd": 10000}, {"cap_usd": float("nan")}, {"cap_usd": True}, {"margin": 3}, {"retry_limit": 9}, {"retry_limit": 1.5},
                                 {"providers": ["evil"]}, {"kinds": "video"}, {"sign": True}, {}])
def test_bad_terms_are_refused(film, bad):
    with pytest.raises(SystemExit):
        A.propose(film, bad)


def test_one_batch_cannot_be_allowed_more_than_the_whole_cap(film):
    with pytest.raises(SystemExit, match="more than the whole cap"):
        A.propose(film, {"cap_usd": 5.0, "batch_max_usd": 6.0})


def test_an_incomplete_agreement_cannot_be_signed(film):
    A.propose(film, {"cap_usd": 5.0})
    with pytest.raises(SystemExit, match="before signing"):
        A.sign(film, True)


def test_a_damaged_agreement_or_reservation_list_stops_everything(film):
    signed(film)
    A.reserve(film, "me", [item()], "key1")
    open(os.path.join(film, "spend", "reservations.json"), "w").write("{half")
    with pytest.raises(SystemExit, match="damaged"):
        A.reserve(film, "me", [item("S2")], "key2")
    with pytest.raises(SystemExit, match="damaged"):
        A.status(film)


# ---------------------------------------------------------------- what fits

def test_the_cap_counts_spent_queued_unknown_and_held_money_with_the_margin(film):
    signed(film, cap_usd=10.0, batch_max_usd=10.0, margin=1.25)
    jobs(film, {"state": "ready", "estimate_usd": 2.0}, {"state": "queued", "estimate_usd": 1.0, "shot_id": "S2"}, {"state": "uncertain", "estimate_usd": 1.0, "shot_id": "S3"},
         {"state": "failed", "estimate_usd": 5.0, "shot_id": "S4"})
    assert A.committed_usd(film) == 4.0
    A.reserve(film, "me", [item("S5", 2.0)], "key1")                              # 2.5 with margin
    s = A.status(film)
    assert s["held_usd"] == 2.5 and s["room_usd"] == 3.5
    with pytest.raises(SystemExit, match="does not fit"):
        A.reserve(film, "me", [item("S6", 3.0)], "key2")                          # 3.75 > 3.5
    A.reserve(film, "me", [item("S6", 2.8)], "key3")                              # 3.5 exactly


def test_a_batch_bigger_than_the_batch_limit_is_refused(film):
    signed(film, batch_max_usd=2.0)
    with pytest.raises(SystemExit, match="at a time"):
        A.reserve(film, "me", [item("S1", 1.5), item("S2", 1.5)], "key1")


@pytest.mark.parametrize("price", [None, 0, -1, float("inf"), float("nan"), "1", True])
def test_an_unknown_or_nonsense_price_is_never_treated_as_free(film, price):
    signed(film)
    with pytest.raises(SystemExit, match="price of S1 is not known"):
        A.reserve(film, "me", [item("S1", price)], "key1")
    assert A.status(film)["held_usd"] == 0


def test_only_services_and_work_the_agreement_allows(film):
    signed(film, providers=["fal"], kinds=["image"])
    with pytest.raises(SystemExit, match="not a service"):
        A.reserve(film, "me", [item(provider="kie", kind="image")], "key1")
    with pytest.raises(SystemExit, match="not allowed"):
        A.reserve(film, "me", [item(kind="video")], "key1")


def test_retries_count_earlier_paid_tries_and_open_reservations(film):
    signed(film, retry_limit=1)
    jobs(film, {"state": "failed", "provider_job_id": "x"})
    A.reserve(film, "me", [item("S1", 0.5)], "key1")                              # second try
    with pytest.raises(SystemExit, match="already been tried 2"):
        A.reserve(film, "me", [item("S1", 0.5)], "key2")
    jobs(film, {"provider": "comfyui"}, {"provider": "comfyui"}, {"state": "dismissed"})
    A.reserve(film, "me", [item("S2", 0.5)], "key3")                              # free work and never-sent work are not tries


def test_the_same_key_never_reserves_twice_and_is_refused_for_different_work(film):
    signed(film)
    a = A.reserve(film, "me", [item("S1", 1.0)], "key1")
    b = A.reserve(film, "me", [item("S1", 1.0)], "key1")
    assert b["duplicate"] and b["reservation"]["id"] == a["reservation"]["id"] and A.status(film)["held_usd"] == 1.0
    with pytest.raises(SystemExit, match="different work"):
        A.reserve(film, "me", [item("S2", 1.0)], "key1")


# ---------------------------------------------------------------- many callers at once

def test_many_threads_cannot_take_more_than_the_cap(film):
    signed(film, cap_usd=10.0, batch_max_usd=5.0)
    got, refused = [], []

    def one(i):
        try:
            got.append(A.reserve(film, f"t{i}", [item(f"S{i}", 1.5)], f"key{i:03d}"))
        except SystemExit as e:
            refused.append(str(e))
    threads = [threading.Thread(target=one, args=(i,)) for i in range(20)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert len(got) == 6 and len(refused) == 14 and A.status(film)["held_usd"] == 9.0


def test_many_processes_cannot_take_more_than_the_cap(film):
    signed(film, cap_usd=10.0, batch_max_usd=5.0)
    procs = [subprocess.Popen([sys.executable, "-m", "filmcrafter_engine.agreements", "reserve", film, "--data",
                               json.dumps({"owner": f"p{i}", "key": f"proc{i}", "items": [item(f"S{i}", 3.0)]})], stdout=subprocess.PIPE, text=True,
                              cwd=os.path.dirname(os.path.dirname(__file__))) for i in range(8)]
    results = [json.loads(p.communicate(timeout=60)[0].strip().splitlines()[-1]) for p in procs]
    assert sum(r["event"] == "result" for r in results) == 3 and A.status(film)["held_usd"] == 9.0, results


# ---------------------------------------------------------------- the life of a reservation

def test_commit_needs_real_queued_jobs_and_then_the_jobs_carry_the_money(film):
    signed(film)
    rid = A.reserve(film, "me", [item("S1", 2.0)], "key1")["reservation"]["id"]
    with pytest.raises(SystemExit, match="not there"):
        A.commit(film, rid, ["nope"])
    jobs(film, {"state": "failed", "estimate_usd": 2.0})
    with pytest.raises(SystemExit, match="not there"):
        A.commit(film, rid, ["j1"])
    assert A.status(film)["held_usd"] == 2.0
    jobs(film, {"state": "queued", "estimate_usd": 2.0})
    with pytest.raises(SystemExit, match="one job for each"):
        A.commit(film, rid, ["j1", "j1"])
    A.commit(film, rid, ["j1"])
    s = A.status(film)
    assert s["held_usd"] == 0 and s["committed_usd"] == 2.0 and s["room_usd"] == 8.0        # counted once, not twice
    rid2 = A.reserve(film, "me", [item("S2", 1.0)], "key2")["reservation"]["id"]
    with pytest.raises(SystemExit, match="already belongs"):
        A.commit(film, rid2, ["j1"])


def test_release_is_for_the_owner_of_an_open_reservation_only(film):
    signed(film)
    rid = A.reserve(film, "me", [item()], "key1")["reservation"]["id"]
    with pytest.raises(SystemExit, match="Only whoever"):
        A.release(film, rid, "someone")
    A.release(film, rid, "me", "stopped")
    assert A.status(film)["held_usd"] == 0
    with pytest.raises(SystemExit, match="Only an open one"):
        A.release(film, rid, "me")
    with pytest.raises(SystemExit, match="Use a new key"):
        A.reserve(film, "me", [item()], "key1")


def test_an_abandoned_reservation_becomes_uncertain_keeps_its_money_and_only_the_person_settles_it(film, monkeypatch):
    signed(film)
    rid = A.reserve(film, "me", [item("S1", 2.0)], "key1")["reservation"]["id"]
    later = time.time() + A.STALE_S + 5
    monkeypatch.setattr(A.time, "time", lambda: later)
    s = A.status(film)
    assert [r["id"] for r in s["uncertain"]] == [rid] and s["held_usd"] == 2.0
    with pytest.raises(SystemExit, match="Only an open one"):
        A.release(film, rid, "me")
    with pytest.raises(SystemExit, match="after you confirm"):
        A.resolve(film, rid, "not_sent", False)
    A.resolve(film, rid, "charged", True)
    assert A.status(film)["held_usd"] == 2.0                                      # charged money keeps counting


def test_settling_an_uncertain_one_as_not_sent_gives_the_room_back(film, monkeypatch):
    signed(film)
    rid = A.reserve(film, "me", [item("S1", 2.0)], "key1")["reservation"]["id"]
    later = time.time() + A.STALE_S + 5
    monkeypatch.setattr(A.time, "time", lambda: later)
    A.resolve(film, rid, "not_sent", True)
    assert A.status(film)["held_usd"] == 0


def test_the_command_line_refuses_to_sign_without_a_yes_and_says_so_in_one_line(film, capsys):
    A.propose(film, TERMS)
    assert A.main(["sign", film, "--data", "{}"]) == 1
    assert json.loads(capsys.readouterr().out.strip().splitlines()[-1])["event"] == "error"


def test_the_module_has_no_way_to_reach_a_provider():
    import inspect
    src = inspect.getsource(A)
    assert "requests" not in src and "urllib" not in src and "submit(" not in src
