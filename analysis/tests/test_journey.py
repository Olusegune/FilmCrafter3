"""One film through the integrated features, in the order a filmmaker would meet them, ending in a real exported file: an agent suggests, the person approves; a batch is priced, signed for and run
one shot at a time; a B-roll cutaway is laid; the film is exported with FFmpeg. No provider is called: the batch's jobs are finished by the test, so this proves the wiring, not any service."""
import pytest
from PIL import Image

from filmcrafter_engine import agenttools as T, agreements as A, batches as B, editing as ED, export as E, make, media, render as R, shots, story

from .test_broll_export import RED, near, px
from .test_editing import ff

pytestmark = pytest.mark.integration


def test_suggest_approve_batch_cutaway_export(tmp_path, monkeypatch):
    film = story.create(str(tmp_path), "T", "screenplay", "INT. KITCHEN - DAY\n\nMara pours tea.\n\nINT. HALL - DAY\n\nMara walks.\n")["dir"]
    shots.breakdown(film)
    make.sync(film)
    rd = film + "/render"
    ff("-f", "lavfi", "-i", "color=c=gray:s=64x64:r=24:d=8", "-pix_fmt", "yuv420p", str(tmp_path / "take.mp4"))        # stands in for the takes already made
    for sid in shots._index(film)["order"]:
        media.import_media(rd, sid, str(tmp_path / "take.mp4"))
    first = shots._index(film)["order"][0]

    # the agent looks and suggests; nothing changes until the person approves
    assert T.call(film, "get_film", {})["shots"] > 0
    T.call(film, "propose_shot_change", {"shot": first, "title": "Opening", "why": "clearer"})
    assert shots.get_shot(film, first)["shot"]["title"] != "Opening"
    assert T.decide(film, "P0001", True, True)["outcome"] == "applied"

    # a batch of two pictures inside a signed limit
    monkeypatch.setattr(B, "price", lambda *a: 1.0)
    A.propose(film, {"cap_usd": 50.0, "batch_max_usd": 10.0, "providers": ["fal"], "kinds": ["image"]})
    A.sign(film, True)
    ids = [s["id"] for s in B.status(film)["shots"]][:2]
    bid = B.create(film, "fal", "fal-ai/flux/dev", "image", ids)["batches"][0]["id"]
    B.start(film, bid, True, usd=2.0)
    for _ in ids:
        B.step(film, bid)
        store = R.Store(rd)
        job = next(j for j in store.jobs if j["state"] == "queued")
        store.update(job, state="ready", estimate_usd=1.0)
    B.step(film, bid)
    assert B.status(film)["batches"][0]["state"] == "done"
    assert A.status(film)["committed_usd"] >= 2.0

    # a cutaway over the film, exported for real
    Image.new("RGB", (160, 90), RED).save(tmp_path / "red.png")
    ED.run(rd, "source_add", {"path": str(tmp_path / "red.png")})
    track = ED.run(rd, "edit", {"op": "broll_track_add"})["sequence"]["tracks"][-1]["id"]
    ED.run(rd, "edit", {"op": "broll_place", "track": track, "source": "b1", "start": 0.0, "duration": 0.5})
    out = E.build(rd, "preview")
    assert near(px(out["path"], 0, (0.5, 0.5), tmp_path), RED) and not near(px(out["path"], 20, (0.5, 0.5), tmp_path, "b"), RED)
