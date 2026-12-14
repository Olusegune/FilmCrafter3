"""Supervised batches: one approved list, one shot at a time through the real render queue, inside the signed agreement; stop, pause, restart and failure all leave nothing queued or paid twice.
Nothing is ever sent: no renderer runs, prices are supplied by the test."""
import json
import os
import threading
import time

import pytest

from filmcrafter_engine import agreements as A, batches as B, make, render as R, shots, story

pytestmark = pytest.mark.integration
SCRIPT = """INT. KITCHEN - MORNING

Mara pours tea.

INT. HALL - DAY

Mara walks to the door.

EXT. YARD - DAY

Mara looks at the sky.
"""


@pytest.fixture
def film(tmp_path, monkeypatch):
    d = story.create(str(tmp_path), "T", "screenplay", SCRIPT)["dir"]
    shots.breakdown(d)
    make.sync(d)
    monkeypatch.setattr(B, "price", lambda d, s, p, m, k: 0.0 if p == "comfyui" else 1.0)
    return d


def ids(d, n=2):
    _, plan = R._load_plan(os.path.join(d, "render"))
    return [s["id"] for sc in plan["scenes"] for s in sc["shots"]][:n]


def agree(d, **over):
    A.propose(d, {"cap_usd": 10.0, "batch_max_usd": 5.0, "providers": ["fal"], "kinds": ["image", "video"], "retry_limit": 1, **over})
    A.sign(d, True)


def make_batch(d, n=2, provider="fal"):
    return B.create(d, provider, "fal-ai/flux/dev", "image", ids(d, n))["batches"][0]["id"]


def jobs(d):
    return A._jobs(d)


def one(d, bid):
    return next(b for b in B.status(d)["batches"] if b["id"] == bid)


def finish(d, state="ready", job=None, **extra):
    store = R.Store(os.path.join(d, "render"))
    j = next(x for x in store.jobs if x["id"] == job) if job else next(x for x in store.jobs if x["state"] == "queued")
    store.update(j, state=state, **{"estimate_usd": 1.0, **extra})                # the real renderer records the price when it sends


def states(d, bid):
    return [i["state"] for i in one(d, bid)["items"]]


def started(d, n=2, **over):
    agree(d, **over)
    bid = make_batch(d, n)
    B.start(d, bid, True)
    return bid


@pytest.mark.parametrize("confirmed", [False, None, "yes", 1])
def test_nothing_starts_without_the_persons_yes(film, confirmed):
    agree(film)
    bid = make_batch(film)
    with pytest.raises(SystemExit, match="after you confirm"):
        B.start(film, bid, confirmed)
    B.step(film, bid)
    assert jobs(film) == [] and one(film, bid)["state"] == "draft"


def test_a_paid_batch_needs_a_signed_agreement_that_covers_it(film):
    bid = make_batch(film)
    with pytest.raises(SystemExit, match="no signed spending agreement"):
        B.start(film, bid, True)
    agree(film, providers=["kie"])
    with pytest.raises(SystemExit, match="does not allow"):
        B.start(film, bid, True)


def test_the_price_shown_must_be_the_price_started(film):
    agree(film)
    bid = make_batch(film)
    with pytest.raises(SystemExit, match="price changed"):
        B.start(film, bid, True, usd=1.0)
    assert one(film, bid)["state"] == "draft"


def test_one_shot_at_a_time_each_reserved_and_committed(film):
    bid = started(film)
    B.step(film, bid)
    B.step(film, bid)                                                       # the first is still queued: nothing more goes
    assert len(jobs(film)) == 1 and states(film, bid) == ["queued", "waiting"]
    assert [r["state"] for r in A._book(film)["reservations"]] == ["committed"]
    finish(film)
    B.step(film, bid)
    assert len(jobs(film)) == 2 and states(film, bid) == ["done", "queued"]
    finish(film)
    B.step(film, bid)
    assert one(film, bid)["state"] == "done"
    assert [r["state"] for r in A._book(film)["reservations"]] == ["committed", "committed"]


def test_it_stops_at_the_agreements_limit_without_queueing(film):
    bid = started(film, cap_usd=1.0, batch_max_usd=1.0, margin=1.0)
    B.step(film, bid)
    finish(film)
    B.step(film, bid)
    b = one(film, bid)
    assert b["state"] == "blocked" and len(jobs(film)) == 1 and states(film, bid) == ["done", "waiting"] and b["why"]


def test_a_dearer_price_at_the_moment_of_queueing_blocks_it(film, monkeypatch):
    bid = started(film)
    monkeypatch.setattr(B, "price", lambda *a: 2.0)
    B.step(film, bid)
    assert one(film, bid)["state"] == "blocked" and jobs(film) == [] and A._book(film)["reservations"] == []


def test_an_unknown_price_keeps_a_shot_out(film, monkeypatch):
    monkeypatch.setattr(B, "price", lambda *a: None)
    with pytest.raises(SystemExit, match="not known"):
        make_batch(film)


def test_a_failure_pauses_and_is_retried_only_when_the_person_resumes_and_only_so_often(film):
    bid = started(film, 1, retry_limit=1)
    for attempt in (1, 2):
        B.step(film, bid)
        finish(film, "failed", error="boom")
        B.step(film, bid)
        assert one(film, bid)["state"] == "paused" and states(film, bid) == ["failed"] and len(jobs(film)) == attempt
        B.step(film, bid)                                                   # looking again never retries by itself
        assert len(jobs(film)) == attempt
        B.start(film, bid, True)
    B.step(film, bid)
    assert one(film, bid)["state"] == "blocked" and len(jobs(film)) == 2


def test_an_unknown_outcome_pauses_and_nothing_more_is_sent(film):
    bid = started(film)
    B.step(film, bid)
    finish(film, "uncertain")
    B.step(film, bid)
    assert one(film, bid)["state"] == "paused" and len(jobs(film)) == 1 and states(film, bid)[0] == "uncertain"


def test_pause_queues_nothing_more_and_resume_carries_on(film):
    bid = started(film)
    B.step(film, bid)
    B.pause(film, bid)
    finish(film)
    B.step(film, bid)
    assert len(jobs(film)) == 1 and states(film, bid) == ["done", "waiting"]
    B.start(film, bid, True)
    B.step(film, bid)
    assert len(jobs(film)) == 2


def test_stop_cancels_what_has_not_been_sent_and_says_what_cannot_be(film):
    bid = started(film)
    B.step(film, bid)
    B.stop(film, bid)
    assert jobs(film)[0]["state"] == "dismissed" and states(film, bid) == ["stopped", "stopped"]
    bid2 = make_batch(film)
    B.start(film, bid2, True)
    B.step(film, bid2)
    finish(film, "submitted", provider_job_id="x")
    B.stop(film, bid2)
    assert "cannot be recalled" in one(film, bid2)["items"][0]["note"]
    with pytest.raises(SystemExit, match="cannot be started"):
        B.start(film, bid2, True)


def test_a_stop_that_arrives_while_queueing_cancels_that_shot(film, monkeypatch):
    bid = started(film)
    real = R.enqueue

    def slow(*a, **k):
        B.stop(film, bid)
        return real(*a, **k)

    monkeypatch.setattr(R, "enqueue", slow)
    B.step(film, bid)
    assert [j["state"] for j in jobs(film)] == ["dismissed"] and states(film, bid)[0] == "stopped" and one(film, bid)["state"] == "stopped"


def test_two_steps_at_once_queue_one_job(film):
    bid = started(film)
    ts = [threading.Thread(target=B.step, args=(film, bid)) for _ in range(6)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert len(jobs(film)) == 1 and len(A._book(film)["reservations"]) == 1


class Killed(BaseException):
    pass


def age(film, bid):
    p = B._path(film)
    book = json.load(open(p))
    for b in book["batches"]:
        for i in b["items"]:
            if i["state"] == "sending":
                i["started"] -= B.SENDING_STALE_S + 1
    json.dump(book, open(p, "w"))


@pytest.mark.parametrize("saved", [False, True])
def test_the_app_closing_mid_queue_is_recovered_without_queueing_twice(film, monkeypatch, saved):
    bid = started(film)
    real = R.enqueue

    def dies(*a, **k):
        if saved:
            real(*a, **k)
        raise Killed()

    monkeypatch.setattr(R, "enqueue", dies)
    real_record = B._record
    monkeypatch.setattr(B, "_record", lambda d, b, s, **c: real_record(d, b, s, **c) if "reservation" in c else (_ for _ in ()).throw(Killed()))
    monkeypatch.setattr(B, "_settle", lambda *a: None)
    with pytest.raises(Killed):
        B.step(film, bid)
    monkeypatch.undo()
    monkeypatch.setattr(B, "price", lambda d, s, p, m, k: 1.0)
    assert states(film, bid)[0] == "sending"
    B.step(film, bid)                                                        # still fresh: left alone
    assert states(film, bid)[0] == "sending"
    age(film, bid)
    B.step(film, bid)
    if saved:
        assert states(film, bid)[0] == "queued" and len(jobs(film)) == 1 and A._book(film)["reservations"][0]["state"] == "committed"
    else:
        assert states(film, bid)[0] == "waiting" and one(film, bid)["state"] == "paused" and jobs(film) == []
        assert A._book(film)["reservations"][0]["state"] == "released"


def test_a_shot_that_cannot_be_queued_gives_its_money_back(film, monkeypatch):
    bid = started(film)
    monkeypatch.setattr(R, "enqueue", lambda *a, **k: (_ for _ in ()).throw(SystemExit("Local First is on.")))
    B.step(film, bid)
    assert one(film, bid)["state"] == "paused" and "Local First" in one(film, bid)["why"] and A._book(film)["reservations"][0]["state"] == "released"


def test_a_copied_film_does_not_continue_the_batch(film, tmp_path):
    import shutil
    bid = started(film)
    copy = str(tmp_path / "copy.film")
    shutil.copytree(film, copy)
    B.step(copy, bid)
    assert one(copy, bid)["state"] == "stopped" and "copied or restored" in one(copy, bid)["why"] and jobs(copy) == []


def test_only_one_batch_runs_at_a_time(film):
    started(film)
    other = make_batch(film)
    with pytest.raises(SystemExit, match="Another batch"):
        B.start(film, other, True)


def test_a_free_local_batch_needs_no_agreement_and_reserves_nothing(film, monkeypatch):
    def local(rd, shot_ids, provider, model, overrides, notes, kind):        # no ComfyUI here: record the job the way the queue would
        store = R.Store(rd)
        job = {"id": "local1", "shot_id": shot_ids[0], "provider": provider, "kind": kind, "state": "queued", "created": int(time.time()), "updated": int(time.time())}
        store.jobs.append(job)
        store.save()
        return [job]

    monkeypatch.setattr(R, "enqueue", local)
    bid = B.create(film, "comfyui", "workflow", "image", ids(film, 1))["batches"][0]["id"]
    B.start(film, bid, True)
    B.step(film, bid)
    assert len(jobs(film)) == 1 and A._book(film)["reservations"] == []


@pytest.mark.parametrize("over,why", [({"shots": []}, "between 1 and"), ({"shots": ["nope"]}, "Not in the render plan"), ({"kind": "speech"}, "pictures"),
                                       ({"provider": "evil"}, "Choose a provider"), ({"model": ""}, "Choose a model")])
def test_bad_batches_are_refused(film, over, why):
    a = {"provider": "fal", "model": "m", "kind": "image", "shots": ids(film), **over}
    with pytest.raises(SystemExit, match=why):
        B.create(film, a["provider"], a["model"], a["kind"], a["shots"])


def test_a_stopped_batch_stays_stopped_when_its_last_shot_fails_later(film):
    bid = started(film)
    B.step(film, bid)
    finish(film, "submitted", provider_job_id="x")
    B.stop(film, bid)
    finish(film, "failed", job=jobs(film)[0]["id"])
    B.step(film, bid)
    assert one(film, bid)["state"] == "stopped" and states(film, bid)[0] == "failed"
    with pytest.raises(SystemExit, match="cannot be started"):
        B.start(film, bid, True)


def test_resume_never_sends_again_while_the_outcome_is_unknown_and_follows_a_take_that_arrived(film):
    bid = started(film, 1)
    B.step(film, bid)
    finish(film, "uncertain")
    B.step(film, bid)
    with pytest.raises(SystemExit, match="not known"):
        B.start(film, bid, True)
    assert len(jobs(film)) == 1
    finish(film, "ready", job=jobs(film)[0]["id"])                          # settled in the render list: it had arrived after all
    B.start(film, bid, True)
    B.step(film, bid)
    assert states(film, bid) == ["done"] and one(film, bid)["state"] == "done" and len(jobs(film)) == 1
