"""No external calls. Exercise real queue entry with a five dollar budget."""
import json
import pytest
from filmcrafter_engine import render, routing


def project(tmp_path, jobs):
    (tmp_path/"project.json").write_text(json.dumps({"routing":{"budget_usd":5}}))
    (tmp_path/"jobs.json").write_text(json.dumps({"jobs":jobs}))
    (tmp_path/"production.json").write_text(json.dumps({"scenes":[]}))
    return str(tmp_path)


def test_variants_are_counted_before_dispatch(tmp_path,monkeypatch):
    d=project(tmp_path,[dict(provider="fal",state="ready",estimate_usd=4)])
    monkeypatch.setattr(render,"manifest",lambda *args:dict(model="local-test"))
    monkeypatch.setattr(render,"estimate",lambda d,ids,*args:dict(usd=len(ids)*0.4))
    with pytest.raises(SystemExit,match="Over budget"):
        render.enqueue(d,["shot1"],"fal","local-test",{"_variants":4},kind="image")
    assert len(json.loads((tmp_path/"jobs.json").read_text())["jobs"])==1


@pytest.mark.parametrize("job",[{"state":"uncertain"},{"state":"submitted"},{"state":"ready","estimate_usd":-1}])
def test_incomplete_ledger(tmp_path,monkeypatch,job):
    d=project(tmp_path,[dict(provider="fal",**job)])
    monkeypatch.setattr(render,"estimate",lambda *args:dict(usd=.01))
    with pytest.raises(SystemExit,match="uncertain|reliable"):
        routing.guard(d,["shot1"],"fal","test","video")


def test_no_fallback_under_a_cap(tmp_path,monkeypatch):
    d=project(tmp_path,[])
    monkeypatch.setattr(render,"estimate",lambda *args:dict(usd=None,unknown=1))
    with pytest.raises(SystemExit,match="Price unavailable"):
        routing.guard(d,["shot1"],"fal","test","video")


def test_overlapping_requests_share_one_cap(tmp_path,monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    import time
    d=project(tmp_path,[])
    ready=Barrier(2)
    monkeypatch.setattr(render,"estimate",lambda *args:dict(usd=3))
    def fake_queue(directory,ids,provider,model,*args):
        routing.guard(directory,ids,provider,model,"image")
        time.sleep(.06)
        (tmp_path/"jobs.json").write_text(json.dumps({"jobs":[dict(provider="fal",state="queued",estimate_usd=3)]}))
        return "queued"
    monkeypatch.setattr(render,"_enqueue_locked",fake_queue)
    def send(i):
        ready.wait(timeout=3)
        try:
            return render.enqueue(d,[str(i)],"fal","fixture",{},kind="image")
        except SystemExit as exc:
            assert "Over budget" in str(exc)
            return "refused"
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(send,range(2))) == ["queued","refused"]
