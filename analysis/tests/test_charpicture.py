"""A picture of a character made from Cast & World, and how it reaches the film's shots. No network: the model list and the provider are stand-ins."""
import os
import re
import tempfile

import pytest

from filmcrafter_engine import bible, charpicture as C, library, make, render as R, sheetmatch, shots, story
from tests.pictures import PNG

SCRIPT = """INT. KITCHEN - MORNING

Sarah pours tea.

SARAH
He said he would call.
"""
WORDS = "extremely long legs, huge hands"


def _manifest(provider, model, refresh=False):
    video = "video" in model
    fields = [R._g("prompt", "string", "p", required=True), R._g("image_urls", "array", "r", items="string", max_items=8),
              R._g("aspect_ratio", "string", "a", enum=["1:1", "3:2", "2:3", "16:9"], default="16:9")]
    if video:
        fields.append(R._g("duration", "integer", "d", default=5))
    return R._finish(provider, model, "Stand-in " + model, "video" if video else "image", fields)


class Fake:
    name = "kie"
    sent: list = []

    def __init__(self):
        self.h = {}

    def upload(self, path):
        return "file:" + path

    def submit(self, model, payload):
        Fake.sent.append((model, payload))
        fd, path = tempfile.mkstemp(suffix=".png")
        os.write(fd, PNG)
        os.close(fd)
        return {"id": "x1", "file": path}

    def poll(self, model, rid, meta=None):
        return {"state": "done", "url": "file:" + meta["file"]}


@pytest.fixture
def film(tmp_path, monkeypatch):
    monkeypatch.setattr(R, "manifest", _manifest)
    monkeypatch.setattr(R, "CACHE_DIR", str(tmp_path / "cache"))
    monkeypatch.setitem(R.PROVIDERS, "kie", Fake)
    Fake.sent = []
    d = story.create(str(tmp_path), "T", "screenplay", SCRIPT)["dir"]
    bible.seed(d)
    return d


def _sarah(d):
    return next(c for c in bible.load(d)["characters"] if c["id"] == "c_sarah")


def _shape(d, words=WORDS):
    bible.set_shape(d, "c_sarah", {"words": words, "profile": {"v": 1}})


def _ask(**more):
    return {"id": "c_sarah", "provider": "kie", "model": "stand-in/image", "view": "sheet", **more}


def test_the_request_describes_the_person_their_outfit_the_look_and_the_shape(film):
    bible.upsert(film, "character", {"id": "c_sarah", "physical": "Grey curls, round glasses", "age": "64"})
    bible.add_wardrobe(film, "c_sarah", "Red coat", "wool")
    _shape(film)
    e = C.estimate(film, _ask(note="smiling"))
    for words in ("Character sheet of Sarah, age 64", WORDS, "Grey curls", "Wearing: Red coat wool", "Also: smiling", "No text"):
        assert words in e["prompt"], words
    assert e["shaped"] and e["face_pictures"] == 0
    assert not os.path.exists(os.path.join(make.render_dir(film), "project.json")), "asking the price makes nothing"
    assert "Wearing" not in C.estimate(film, _ask(view="face"))["prompt"]


def test_nothing_is_sent_without_a_yes(film):
    with pytest.raises(SystemExit, match="Confirm"):
        C.queue(film, _ask())
    assert C.status(film, {"id": "c_sarah"}) == {"pictures": [], "working": False} and not Fake.sent


def test_one_picture_at_a_time_and_it_changes_nothing_until_chosen(film, tmp_path):
    own = tmp_path / "me.png"
    own.write_bytes(PNG)
    bible.add_media(film, "character", "c_sarah", str(own), "Me", "master")
    _shape(film)
    out = C.queue(film, _ask(confirmed=True))
    assert out["working"] and out["pictures"][0]["state"] == "queued"
    with pytest.raises(SystemExit, match="already being made"):
        C.queue(film, _ask(confirmed=True))
    R.run(make.render_dir(film), poll_every=0)
    assert len(Fake.sent) == 1
    model, payload = Fake.sent[0]
    assert WORDS in payload["prompt"] and "proportions from the text" in payload["prompt"]
    assert len(payload["image_urls"]) == 1 and payload["aspect_ratio"] == "3:2"
    done = C.status(film, {"id": "c_sarah"})
    assert not done["working"] and done["pictures"][0]["state"] == "ready"
    assert os.path.isfile(os.path.join(film, done["pictures"][0]["output"]))
    assert len(_sarah(film)["media"]) == 1, "nothing changed yet"
    C.use(film, {"id": "c_sarah", "job": done["pictures"][0]["job"]})
    media = _sarah(film)["media"]
    assert [m["kind"] for m in media] == ["master", "reference"] and media[0]["made_shape"] == C.shape_mark(WORDS)
    with pytest.raises(SystemExit, match="already"):
        C.use(film, {"id": "c_sarah", "job": done["pictures"][0]["job"]})


def test_shots_are_given_the_picture_made_for_the_shape_that_is_on(film, tmp_path):
    own = tmp_path / "natural.png"
    own.write_bytes(PNG)
    bible.add_media(film, "character", "c_sarah", str(own), "Natural", "master")
    _shape(film)
    C.queue(film, _ask(confirmed=True))
    R.run(make.render_dir(film), poll_every=0)
    C.use(film, {"id": "c_sarah", "job": C.status(film, {"id": "c_sarah"})["pictures"][0]["job"]})
    shots.breakdown(film)

    def sent():
        make.sync(film)
        items = library.load(make.render_dir(film))[1]["items"]
        return next(i for i in items if i["id"] == "fc-c_sarah")["files"]

    assert len(sent()) == 1 and "natural" not in sent()[0], "only the picture made for this shape"
    _shape(film, "a very wide body")
    assert len(sent()) == 1 and "natural" in sent()[0], "the shape changed: the person's own picture, not one made for another shape"
    assert C.status(film, {"id": "c_sarah"})["pictures"][0]["old_shape"]
    bible.set_shape(film, "c_sarah", {"words": ""})
    assert len(sent()) == 1 and "natural" in sent()[0]


def test_the_video_request_carries_the_shape(film):
    _shape(film)
    shots.breakdown(film)
    make.sync(film)
    rd = make.render_dir(film)
    project, plan = R._read(os.path.join(rd, "project.json"), {}), R._read(os.path.join(rd, "production.json"), {})
    shot, scene = R._shot(plan, plan["scenes"][0]["shots"][0]["id"])
    payload = R.compile_request(shot, scene, plan, project, _manifest("kie", "stand-in/video"), [])
    assert WORDS in payload["prompt"]


def test_a_picture_can_be_discarded(film):
    C.queue(film, _ask(confirmed=True))
    R.run(make.render_dir(film), poll_every=0)
    job = C.status(film, {"id": "c_sarah"})["pictures"][0]["job"]
    assert C.discard(film, {"id": "c_sarah", "job": job})["pictures"] == []


def test_a_character_that_was_taken_out_is_refused(film):
    bible.remove(film, "character", "c_sarah")
    with pytest.raises(SystemExit, match="isn't in the Bible"):
        C.estimate(film, _ask())


def test_a_shape_is_told_without_its_numbers_so_they_are_not_drawn_on_the_picture():
    from filmcrafter_engine import styleguard as SG
    said = "Body and face proportions: long legs, a long nose. In head units (one head = chin to crown): 9.9 tall, legs 5.6, arms 3, shoulders 2.6 head widths wide."
    assert SG.shape_words(said) == "Body and face proportions: long legs, a long nose."
    assert SG.shape_words(said + " Keep the scar.") == "Body and face proportions: long legs, a long nose. Keep the scar."
    assert SG.shape_words("") == "" and SG.shape_words(None) == ""


def _people(d, **more):
    return {"ids": [c["id"] for c in bible.load(d)["characters"]], "provider": "kie", "model": "stand-in/image", "view": "full", **more}


def test_everyone_without_a_picture_is_priced_and_made_under_one_yes(film, tmp_path):
    bible.upsert(film, "character", {"name": "John"})
    bible.upsert(film, "character", {"name": "Mara"})
    own = tmp_path / "me.png"
    own.write_bytes(PNG)
    mara = next(c["id"] for c in bible.load(film)["characters"] if c["name"].title() == "Mara")
    bible.add_media(film, "character", mara, str(own), "Me", "master")
    e = C.estimate(film, _people(film))
    assert e["count"] == 2 and sorted(p["name"].title() for p in e["people"]) == ["John", "Sarah"], "someone with a picture is left alone"
    with pytest.raises(SystemExit, match="Confirm"):
        C.queue(film, _people(film))
    out = C.queue(film, _people(film, confirmed=True))
    assert len(out["queued"]) == 2 and out["working"] and len(out["people"]) == 3
    with pytest.raises(SystemExit, match="Nothing was sent"):
        C.queue(film, _people(film, confirmed=True))          # a second yes must not charge again
    R.run(make.render_dir(film), poll_every=0)
    assert len(Fake.sent) == 2
    assert C.estimate(film, _people(film))["count"] == 0, "a finished picture waiting to be chosen is not paid for twice"
    first = next(p for p in C.status(film, _people(film))["people"] if p["id"] == "c_sarah")
    C.discard(film, {"id": "c_sarah", "job": first["pictures"][0]["job"]})
    assert C.estimate(film, _people(film))["count"] == 1


def test_a_batch_needs_a_list_of_people(film):
    with pytest.raises(SystemExit, match="which people"):
        C.estimate(film, _people(film, ids="c_sarah"))


# ---------------------------------------------------------------- places, props and the extra views of a character

def _place(d):
    return next(e for e in bible.load(d)["environments"])


def _make(d, tmp_path, **ask):
    """Queue what is asked, let the runner make it, and return the finished pictures."""
    C.queue(d, {"provider": "kie", "model": "stand-in/image", "confirmed": True, **ask})
    rd = make.render_dir(d)
    R.run(rd, poll_every=0)
    return C.status(d, {"kind": ask.get("kind", "character"), "id": ask["id"]})["pictures"]


def test_a_place_is_priced_and_described_with_its_layout(film):
    pid = _place(film)["id"]
    bible.upsert(film, "environment", {"id": pid, "description": "A narrow green kitchen", "spatial": {"windows": "one tall window on the left"}})
    e = C.estimate(film, {"kind": "environment", "id": pid, "view": "wide", "provider": "kie", "model": "stand-in/image"})
    for words in ("wide establishing view", "A narrow green kitchen", "windows: one tall window on the left", "No people", "No text"):
        assert words in e["prompt"], words
    assert e["count"] == 1 and not e["shaped"]
    assert "The story sets it here: morning" in e["prompt"]


def test_one_picture_for_each_thing_named_and_several_angles_under_one_price(film):
    e = C.estimate(film, _ask(view="expression", what="worried, joyful, worried"))
    assert e["count"] == 2 and e["pictures"] == ["Expression: worried", "Expression: joyful"]
    pid = _place(film)["id"]
    e = C.estimate(film, {"kind": "environment", "id": pid, "views": ["wide", "reverse", "high"], "provider": "kie", "model": "stand-in/image"})
    assert e["count"] == 3
    with pytest.raises(SystemExit, match="say what it should show"):
        C.estimate(film, _ask(view="pose"))
    with pytest.raises(SystemExit, match="or fewer"):
        C.estimate(film, _ask(view="pose", what=",".join(f"p{i}" for i in range(9))))
    with pytest.raises(SystemExit, match="listed kinds"):
        C.estimate(film, {"kind": "prop", "id": "p_x", "view": "sheet"})


def test_the_main_view_becomes_the_master_and_the_others_are_added_beside_it(film, tmp_path):
    pid = _place(film)["id"]
    wide = _make(film, tmp_path, kind="environment", id=pid, view="wide")[0]
    C.use(film, {"kind": "environment", "id": pid, "job": wide["job"]})
    made = _make(film, tmp_path, kind="environment", id=pid, views=["reverse", "angles", "variant"], what={"variant": "at night"})
    for p in made:
        if p["state"] == "ready" and not p["used"]:
            C.use(film, {"kind": "environment", "id": pid, "job": p["job"]})
    media = _place(film)["media"]
    assert media[0]["kind"] == "master" and len(media) == 4
    night = next(m for m in media if m.get("moment"))
    assert night["label"] == "At night" and night["named"]
    assert next(m for m in media if m.get("board"))["label"] == "Angle sheet"
    standing = make._standing(media)
    assert night not in standing and not any(m.get("board") for m in standing) and len(standing) == 2
    assert SM_fits(night, "Sarah waits by the door. night") and not SM_fits(night, "Sarah pours tea. morning")


def test_a_view_of_a_place_is_made_from_its_picture(film, tmp_path):
    pid = _place(film)["id"]
    bible.add_media(film, "environment", pid, _png(tmp_path), "Kitchen", "master")
    _make(film, tmp_path, kind="environment", id=pid, view="reverse")
    payload = Fake.sent[-1][1]
    assert payload["image_urls"] and "same place" in payload["prompt"]


def test_an_expression_made_for_a_shape_does_not_stand_for_the_person_alone(film, tmp_path):
    bible.add_media(film, "character", "c_sarah", _png(tmp_path), "Sheet", "master")
    _shape(film)
    p = _make(film, tmp_path, id="c_sarah", view="expression", what="smug")[0]
    C.use(film, {"id": "c_sarah", "job": p["job"]})
    ch = _sarah(film)
    assert [m["label"] for m in make._for_shape(ch)] == ["Sheet"]
    cands = sheetmatch.moment_candidates(ch["media"])
    assert sheetmatch.pick_for_shot(cands, "She gives a smug look") and not sheetmatch.pick_for_shot(cands, "Sarah pours tea")


def SM_fits(m, text):
    return sheetmatch.fits(m, text)


def _png(tmp_path):
    p = tmp_path / "ref.png"
    p.write_bytes(PNG)
    return str(p)


def test_the_screen_offers_the_same_kinds_of_picture_as_the_engine():
    text = open(os.path.join(os.path.dirname(__file__), "..", "..", "src", "pictureViews.ts"), encoding="utf-8").read()
    table = text[text.index("export const PICTURE_VIEWS"):text.index("export const FIRST_VIEW")]
    for kind, views in C.VIEWS.items():
        block = table[table.index(f"  {kind}: ["):]
        block = block[:block.index("\n  ],")]
        shown = dict(re.findall(r'\{ id: "(\w+)", label: (?:tr\()?"([^"]+)"', block))
        assert shown == {k: v["label"] for k, v in views.items()}, kind
        needs = set(re.findall(r'\{ id: "(\w+)", label: (?:tr\()?"[^"]+"\)?, what: "list"', block))
        assert needs == {k for k, v in views.items() if v["what"] == "list"}, kind

