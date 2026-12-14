"""The character reference package: master, per-panel proposals, approval, versions, sending to shots, and what a change touches. No network: provider and model list are stand-ins; nothing is paid."""
import os
import tempfile

import pytest

from filmcrafter_engine import bible, charpicture, make, refpackage as P, render as R, sheetmatch, story
from tests.pictures import JPG, PNG

SCRIPT = """INT. KITCHEN - MORNING

Sarah pours tea.

SARAH
He said he would call.
"""
ALL = ("face", "full_body", "side", "back")


def _manifest(provider, model, refresh=False):
    fields = [R._g("prompt", "string", "p", required=True), R._g("image_urls", "array", "r", items="string", max_items=8),
              R._g("aspect_ratio", "string", "a", enum=["1:1", "3:2", "2:3", "3:4", "16:9"], default="16:9")]
    return R._finish(provider, model, "Stand-in " + model, "image", fields)


class Fake:
    name = "kie"
    sent: list = []
    fail = None

    def __init__(self):
        self.h = {}

    def upload(self, path):
        return "file:" + path

    def submit(self, model, payload):
        Fake.sent.append((model, payload))
        fd, path = tempfile.mkstemp(suffix=".png")
        os.write(fd, PNG + bytes([len(Fake.sent) % 250]))        # each picture differs, as real ones do
        os.close(fd)
        return {"id": f"x{len(Fake.sent)}", "file": path}

    def poll(self, model, rid, meta=None):
        if Fake.fail:
            return {"state": "failed", "error": Fake.fail}
        return {"state": "done", "url": "file:" + meta["file"]}


@pytest.fixture
def film(tmp_path, monkeypatch):
    monkeypatch.setattr(R, "manifest", _manifest)
    monkeypatch.setattr(R, "CACHE_DIR", str(tmp_path / "cache"))
    monkeypatch.setitem(R.PROVIDERS, "kie", Fake)
    Fake.sent, Fake.fail = [], None
    d = story.create(str(tmp_path), "T", "screenplay", SCRIPT)["dir"]
    bible.seed(d)
    own = tmp_path / "sarah.png"
    own.write_bytes(PNG)
    bible.add_media(d, "character", "c_sarah", str(own), "Sarah", "master")
    return d


def _ask(**more):
    return {"id": "c_sarah", "provider": "kie", "model": "stand-in/image", **more}


def _master(d, **more):
    media = next(c for c in bible.load(d)["characters"] if c["id"] == "c_sarah")["media"][0]["path"]
    return P.set_master(d, {"id": "c_sarah", "file": media, "only_them": True, "shows": list(ALL), **more})


def _make(d, panel, approve=True):
    P.queue(d, _ask(panels=[panel], confirmed=True))
    R.run(make.render_dir(d), poll_every=0)
    job = next(j for j in P._jobs(d, "c_sarah")[2] if j["pack_panel"] == panel and not j.get("used"))["id"]
    st = P.adopt(d, {"id": "c_sarah", "job": job})
    v = max(x["v"] for s in st["sheets"] for r in s["panels"] if r["panel"] == panel for x in r["versions"])
    return P.approve(d, {"id": "c_sarah", "panel": panel, "version": v}) if approve else st


def _row(st, panel):
    return next(r for s in st["sheets"] for r in s["panels"] if r["panel"] == panel)


def test_nothing_can_be_made_without_a_master_and_the_reason_is_shown(film):
    st = P.state(film, {"id": "c_sarah"})
    row = _row(st, "turnaround.front")
    assert not row["can_make"] and "master" in row["disabled_reason"]
    with pytest.raises(SystemExit, match="master"):
        P.estimate(film, _ask(panels=["turnaround.front"]))


def test_the_master_needs_the_person_to_say_it_shows_only_them_and_what_is_unseen(film):
    media = bible.load(film)["characters"][0]["media"]
    path = next(c for c in bible.load(film)["characters"] if c["id"] == "c_sarah")["media"][0]["path"]
    with pytest.raises(SystemExit, match="nobody else"):
        P.set_master(film, {"id": "c_sarah", "file": path, "shows": list(ALL)})
    with pytest.raises(SystemExit, match="does not show everything"):
        P.set_master(film, {"id": "c_sarah", "file": path, "only_them": True, "shows": ["face"]})
    with pytest.raises(SystemExit, match="this character.s pictures"):
        P.set_master(film, {"id": "c_sarah", "file": "../../outside.png", "only_them": True, "shows": list(ALL)})
    st = P.set_master(film, {"id": "c_sarah", "file": path, "only_them": True, "shows": ["face"], "inferred": "Tall, slim, grey trousers"})
    assert st["master_ok"] and "legs" in " ".join(_row(st, "turnaround.front")["unseen_in_master"]) and media


def test_estimate_changes_nothing_and_the_queue_needs_a_yes(film):
    _master(film)
    e = P.estimate(film, _ask(panels=["turnaround.front", "turnaround.side"]))
    assert e["count"] == 2 and "not proof" in e["note"]
    assert not os.path.exists(os.path.join(make.render_dir(film), "project.json")) or not R.Store(make.render_dir(film)).jobs
    with pytest.raises(SystemExit, match="Confirm"):
        P.queue(film, _ask(panels=["turnaround.front"]))
    assert not Fake.sent


def test_a_panel_is_made_alone_and_is_only_a_proposal_until_approved(film):
    _master(film)
    st = _make(film, "expressions.joy", approve=False)
    row = _row(st, "expressions.joy")
    assert row["status"] == "review" and row["approved"] is None and not row["in_shots"]
    assert len(Fake.sent) == 1 and "joyful smile" in Fake.sent[0][1]["prompt"] and "Sarah" in Fake.sent[0][1]["prompt"]
    assert len(Fake.sent[0][1]["image_urls"]) == 1, "the master is the picture the panel is drawn from"
    st = P.approve(film, {"id": "c_sarah", "panel": "expressions.joy", "version": 1})
    assert _row(st, "expressions.joy")["status"] == "approved"
    assert os.path.isfile(os.path.join(film, _row(st, "expressions.joy")["versions"][0]["file"]))


def test_a_double_click_does_not_become_a_double_charge(film):
    _master(film)
    P.queue(film, _ask(panels=["turnaround.front"], confirmed=True))
    with pytest.raises(SystemExit, match="Already being made"):
        P.queue(film, _ask(panels=["turnaround.front"], confirmed=True))
    assert len([j for j in R.Store(make.render_dir(film)).jobs if j.get("pack_panel") == "turnaround.front"]) == 1


def test_a_retry_keeps_the_approved_version_until_the_new_one_is_approved(film):
    _master(film)
    _make(film, "poses.walk")
    st = _make(film, "poses.walk", approve=False)
    row = _row(st, "poses.walk")
    assert [v["status"] for v in row["versions"]] == ["approved", "proposed"] and row["approved"] == 1
    st = P.approve(film, {"id": "c_sarah", "panel": "poses.walk", "version": 2})
    row = _row(st, "poses.walk")
    assert [v["status"] for v in row["versions"]] == ["superseded", "approved"], "the old version stays in the history"
    assert all(os.path.isfile(os.path.join(film, v["file"])) for v in row["versions"])
    with pytest.raises(SystemExit, match="approved"):
        P.reject(film, {"id": "c_sarah", "panel": "poses.walk", "version": 2})


def test_a_rejected_version_stays_in_history_and_is_never_sent_to_shots(film):
    _master(film)
    _make(film, "expressions.anger", approve=False)
    st = P.reject(film, {"id": "c_sarah", "panel": "expressions.anger", "version": 1, "note": "face changed"})
    assert _row(st, "expressions.anger")["versions"][0]["status"] == "rejected"
    with pytest.raises(SystemExit, match="Approve that panel"):
        P.route(film, {"id": "c_sarah", "panel": "expressions.anger", "enabled": True})


def test_approved_panels_reach_shots_through_the_existing_matching(film):
    _master(film)
    _make(film, "expressions.sadness")
    st = P.route(film, {"id": "c_sarah", "panel": "expressions.sadness", "enabled": True})
    assert _row(st, "expressions.sadness")["in_shots"]
    sarah = next(c for c in bible.load(film)["characters"] if c["id"] == "c_sarah")
    entry = next(m for m in sarah["media"] if m.get("pack_panel") == "expressions.sadness")
    assert entry["kind"] == "expression" and entry["moment"] and entry["named"]
    cands = sheetmatch.moment_candidates(sarah["media"])
    assert [c["media"]["path"] for c in sheetmatch.pick_for_shot(cands, "Sarah is grieving, tears on her face")] == [entry["path"]]
    assert sheetmatch.pick_for_shot(cands, "Sarah pours the tea calmly") == [], "a sad picture is not sent to a calm shot"
    st = P.route(film, {"id": "c_sarah", "panel": "expressions.sadness", "enabled": False})
    assert not _row(st, "expressions.sadness")["in_shots"]
    assert os.path.isfile(os.path.join(film, entry["path"])), "taking a panel out of shots deletes no file"


def test_a_new_master_makes_earlier_panels_outdated_and_blocks_stale_use(film, tmp_path):
    _master(film)
    _make(film, "turnaround.front")
    P.route(film, {"id": "c_sarah", "panel": "turnaround.front", "enabled": True})
    other = tmp_path / "sarah2.jpg"
    other.write_bytes(JPG)
    bible.add_media(film, "character", "c_sarah", str(other), "Sarah v2", "reference")
    path = [m["path"] for m in next(c for c in bible.load(film)["characters"] if c["id"] == "c_sarah")["media"] if m["label"] == "Sarah v2"][0]
    st = P.set_master(film, {"id": "c_sarah", "file": path, "only_them": True, "shows": list(ALL)})
    assert st["master"]["n"] == 2 and st["master_history"] == 1
    assert _row(st, "turnaround.front")["outdated"] and _row(st, "turnaround.front")["approved"] == 1, "nothing is un-approved silently"
    imp = P.impact(film, {"id": "c_sarah"})
    assert imp["outdated_panels"] == ["turnaround.front"] and imp["routed_out_of_date"] == ["turnaround.front"]
    with pytest.raises(SystemExit, match="earlier master"):
        P.route(film, {"id": "c_sarah", "panel": "turnaround.front", "enabled": True})
    P.queue(film, _ask(panels=["turnaround.side"], confirmed=True))
    R.run(make.render_dir(film), poll_every=0)
    assert Fake.sent[-1][1]["image_urls"], "new panels are drawn from the new master"


def test_a_version_drawn_from_an_old_master_cannot_be_approved(film, tmp_path):
    _master(film)
    st = _make(film, "turnaround.back", approve=False)
    other = tmp_path / "n.jpg"
    other.write_bytes(JPG)
    bible.add_media(film, "character", "c_sarah", str(other), "New", "reference")
    path = [m["path"] for m in next(c for c in bible.load(film)["characters"] if c["id"] == "c_sarah")["media"] if m["label"] == "New"][0]
    P.set_master(film, {"id": "c_sarah", "file": path, "only_them": True, "shows": list(ALL)})
    with pytest.raises(SystemExit, match="earlier master"):
        P.approve(film, {"id": "c_sarah", "panel": "turnaround.back", "version": 1})
    assert st


def test_choosing_the_same_master_again_changes_nothing(film):
    a = _master(film)
    b = _master(film)
    assert a["master"]["n"] == b["master"]["n"] == 1 and b["master_history"] == 0


def test_a_master_edited_on_disk_is_noticed(film):
    st = _master(film)
    with open(os.path.join(film, st["master"]["file"]), "ab") as f:
        f.write(b"x")
    st = P.state(film, {"id": "c_sarah"})
    assert not st["master_ok"] and "missing or has changed" in _row(st, "turnaround.front")["disabled_reason"]


def test_an_app_made_and_a_stylised_character_use_the_same_package(film):
    sarah = next(c for c in bible.load(film)["characters"] if c["id"] == "c_sarah")
    bible.add_made(film, "character", "c_sarah", os.path.join(film, sarah["media"][0]["path"]), "Full body, made here", "reference", made_shape="abc")
    made = [m for m in next(c for c in bible.load(film)["characters"] if c["id"] == "c_sarah")["media"] if m["label"].endswith("made here")][0]["path"]
    st = P.set_master(film, {"id": "c_sarah", "file": made, "only_them": True, "shows": list(ALL), "stylized": True})
    assert st["master"]["origin"] == "app-made" and st["master"]["stylized"]
    _make(film, "expressions.neutral")
    prompt = Fake.sent[0][1]["prompt"]
    assert "art style and rendering" not in prompt, "a stylised master keeps its own style, it is not forced to a photographic one"
    imported = _master(film, file=sarah["media"][0]["path"], stylized=False)
    assert imported["master"]["origin"] == "imported"


def test_a_failed_picture_is_shown_as_failed_and_nothing_is_approved(film):
    _master(film)
    Fake.fail = "The provider refused this picture."
    P.queue(film, _ask(panels=["detail.hands"], confirmed=True))
    R.run(make.render_dir(film), poll_every=0)
    row = _row(P.state(film, {"id": "c_sarah"}), "detail.hands")
    assert row["status"] == "failed" and "refused" in row["job"]["error"] and row["approved"] is None
    job = row["job"]["id"]
    with pytest.raises(SystemExit, match="isn't ready"):
        P.adopt(film, {"id": "c_sarah", "job": job})


def test_a_contact_sheet_is_made_here_from_approved_panels_and_never_overwritten(film):
    _master(film)
    with pytest.raises(SystemExit, match="Approve at least one"):
        P.contact_sheet(film, {"id": "c_sarah", "sheet": "turnaround"})
    _make(film, "turnaround.front")
    _make(film, "turnaround.side")
    P.contact_sheet(film, {"id": "c_sarah", "sheet": "turnaround"})
    st = P.contact_sheet(film, {"id": "c_sarah", "sheet": "turnaround"})
    files = [s["file"] for s in next(s for s in st["sheets"] if s["id"] == "turnaround")["contact_sheets"]]
    assert len(files) == 2 and len(set(files)) == 2 and all(os.path.isfile(os.path.join(film, f)) for f in files)
    first = os.path.join(film, "cast", "c_sarah", "pack", "turnaround_front.v1.png")
    assert os.path.getsize(first) == len(PNG) + 1, "the panel is kept byte for byte, not resized"


def test_the_package_never_writes_the_shot_plan_or_takes(film):
    before = {p: os.path.getmtime(os.path.join(film, p)) for p in ("film.json",) if os.path.exists(os.path.join(film, p))}
    _master(film)
    _make(film, "turnaround.front")
    after = {p: os.path.getmtime(os.path.join(film, p)) for p in before}
    assert before == after


def test_the_impact_lists_the_shots_that_mention_the_character(film, monkeypatch):
    _master(film)
    from filmcrafter_engine import agent_studio as AS
    monkeypatch.setattr(AS, "_plan", lambda d: {"scenes": [{"number": 1, "shots": [{"id": "S01-01", "action": "Sarah pours tea"}, {"id": "S01-02", "action": "A clock ticks"}]}]})
    assert P.impact(film, {"id": "c_sarah"})["shots_mentioning_character"] == ["S01-01"]
