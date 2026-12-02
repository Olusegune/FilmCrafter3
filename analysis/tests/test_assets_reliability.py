"""Cast & World, styles and props holding up: nothing lost when changes overlap, a damaged file or picture is said out loud, and what a shot is sent follows the Bible as it is now."""
import json
import os
import subprocess
import sys

import pytest

from filmcrafter_engine import bible, library, make, render, shots, story
from tests.pictures import PNG

SCRIPT = """INT. KITCHEN - MORNING

Sarah picks up the Letter.

SARAH
He said he would call.
"""
ENGINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


@pytest.fixture
def film(tmp_path):
    d = story.create(str(tmp_path / "films"), "T", "screenplay", SCRIPT)["dir"]
    bible.seed(d)
    bible.upsert(d, "prop", {"name": "Letter", "description": "A cream envelope with a red wax seal.", "notes": "buy a real one"})
    return d


@pytest.fixture
def picture(tmp_path):
    p = tmp_path / "pic.png"
    p.write_bytes(PNG)
    return str(p)


def _synced(d):
    shots.breakdown(d)
    rd = make.sync(d)["render_dir"]
    with open(os.path.join(rd, "production.json"), encoding="utf-8") as f:
        plan = json.load(f)
    return rd, plan


def _items(rd):
    return {i["id"]: i for i in library.load(rd)[1]["items"]}


def test_changes_made_at_the_same_moment_are_all_kept(film):
    env = bible.view(film)["environments"][0]["id"]
    run = [subprocess.Popen([sys.executable, "-m", "filmcrafter_engine.bible", "add_state", film, "--data", json.dumps({"kind": "environment", "id": env, "label": f"state {i}"})],
                            cwd=ENGINE, stdout=subprocess.PIPE, text=True) for i in range(8)]
    out = [p.communicate(timeout=60)[0] for p in run]
    assert all('"result"' in o for o in out), out
    labels = {s["label"] for s in bible.view(film)["environments"][0]["states"]}
    assert {f"state {i}" for i in range(8)} <= labels


def test_a_change_that_changes_nothing_makes_no_new_revision(film):
    c = bible.view(film)["characters"][0]
    rev = bible.upsert(film, "character", {"id": c["id"], "role": "lead"})["rev"]
    assert bible.upsert(film, "character", {"id": c["id"], "role": "lead"})["rev"] == rev
    assert bible.remove_media(film, "character", c["id"], "nope.png")["rev"] == rev


def test_a_look_can_be_saved_again_and_again(film):
    v = bible.update_rules(film, {"style": {"lane": "painterly animation"}})
    v = bible.update_rules(film, {"style": {"lane": v["style"]["lane"], "look": "sculpture-bronze"}})
    saved = v["style"]["lane"]
    v = bible.update_rules(film, {"rules": {"tone": "quiet"}, "style": {"lane": saved, "look": "sculpture-bronze"}})
    assert v["look"] == "sculpture-bronze" and v["rules"]["tone"] == "quiet"
    v = bible.update_rules(film, {"style": {"lane": saved, "look": "sculpture-wood"}})      # a screen still holding the last look's name
    assert v["look"] == "sculpture-wood"
    v = bible.update_rules(film, {"style": {"lane": "painterly animation", "look": "sculpture-stone"}})
    assert v["look"] == "sculpture-stone"
    with pytest.raises(SystemExit, match="listed visual styles"):
        bible.update_rules(film, {"style": {"lane": "something else"}})


@pytest.mark.parametrize("content", [b"", b"\x89PNG\r\n\x1a\n", PNG[:30], b"<html>not found</html>"])
def test_a_picture_that_cannot_be_opened_is_refused_and_leaves_nothing_behind(film, tmp_path, content):
    c = bible.view(film)["characters"][0]["id"]
    bad = tmp_path / "bad.png"
    bad.write_bytes(content)
    with pytest.raises(SystemExit, match="can't be opened"):
        bible.add_media(film, "character", c, str(bad))
    assert not bible.view(film)["characters"][0]["media"]
    folder = os.path.join(film, "cast", c)
    assert not os.path.isdir(folder) or not os.listdir(folder)


def test_a_renamed_character_keeps_their_shots_pictures_and_shape(film, picture):
    c = bible.view(film)["characters"][0]["id"]
    bible.add_media(film, "character", c, picture, "front", "master")
    shots.breakdown(film)
    bible.upsert(film, "character", {"id": c, "name": "Nadia", "physical": "tall, silver hair"})
    bible.set_shape(film, c, {"words": "Very long legs.", "profile": {}})
    rd, plan = _synced(film)
    shot = next(s for sc in plan["scenes"] for s in sc["shots"] if "Sarah" in s["performers"])
    who = render._character(plan, "Sarah")
    assert who["name"] == "Nadia" and who["appearance"].startswith("tall") and who["shape"] == "Very long legs."
    refs = library.reference_files(rd, json.load(open(os.path.join(rd, "project.json"), encoding="utf-8")), shot, shot["scene"])
    mine = next(r for r in refs if r["kind"] == "character")
    assert "Sarah" in mine["names"], "the reference is labelled with the name the shot uses"
    assert not bible.seed(film)["added"]["characters"], "the story's old name is not added a second time"


def test_what_is_taken_out_or_left_without_pictures_is_no_longer_sent(film, picture):
    c = bible.view(film)["characters"][0]["id"]
    p = bible.view(film)["props"][0]["id"]
    bible.add_media(film, "character", c, picture)
    bible.add_media(film, "prop", p, picture)
    rd, _ = _synced(film)
    assert {"fc-" + c, "fc-" + p} <= set(_items(rd))
    bible.remove(film, "character", c)
    bible.remove_media(film, "prop", p, bible.view(film)["props"][0]["media"][0]["path"])
    make.sync(film)
    assert not {"fc-" + c, "fc-" + p} & set(_items(rd))


def test_something_taken_out_can_be_put_back_as_it_was(film, picture):
    c = bible.view(film)["characters"][0]["id"]
    bible.add_media(film, "character", c, picture)
    was = bible.view(film)["characters"][0]
    bible.remove(film, "character", c)
    bible.upsert(film, "prop", {"name": "Lamp"})                     # later changes stay
    v = bible.put_back(film, "character", c)
    assert v["characters"][0] == was and any(x["name"] == "Lamp" for x in v["props"])
    assert bible.put_back(film, "character", c)["rev"] == v["rev"]
    with pytest.raises(SystemExit, match="no earlier copy"):
        bible.put_back(film, "character", "c_nobody")


def test_what_a_prop_looks_like_reaches_the_shots_that_name_it_and_private_notes_do_not(film):
    _, plan = _synced(film)
    every = [s for sc in plan["scenes"] for s in sc["shots"]]
    named = [s for s in every if s.get("prop_details")]
    assert named and "red wax seal" in named[0]["prop_details"][0]
    assert "buy a real one" not in json.dumps(plan)


def test_outfits_can_be_chosen_and_removed(film):
    c = bible.view(film)["characters"][0]["id"]
    bible.add_wardrobe(film, c, "Red coat")
    v = bible.add_wardrobe(film, c, "Grey dress")
    second = v["characters"][0]["wardrobe"][1]["id"]
    assert bible.wear(film, c, second)["characters"][0]["wardrobe"][0]["name"] == "Grey dress"
    _, plan = _synced(film)
    assert "Grey dress" in render._character(plan, "Sarah")["appearance"]
    assert [w["name"] for w in bible.remove_wardrobe(film, c, second)["characters"][0]["wardrobe"]] == ["Red coat"]


def test_a_damaged_library_is_recovered_or_reported_never_replaced_by_an_empty_one(film, picture):
    p = bible.view(film)["props"][0]["id"]
    bible.add_media(film, "prop", p, picture)
    rd, _ = _synced(film)
    path = os.path.join(rd, "project.json")
    for f in (path + ".bak",):
        if os.path.exists(f):
            os.remove(f)
    with open(path, "w", encoding="utf-8") as f:
        f.write('{"library": {"items": [')
    with pytest.raises(SystemExit, match="damaged"):
        library.load(rd)
    assert open(path, encoding="utf-8").read() == '{"library": {"items": ['


def test_only_numbered_copies_count_as_history_and_the_newest_are_kept(film):
    c = bible.view(film)["characters"][0]["id"]
    hist = os.path.join(film, "bible", "history")
    for i in range(bible.KEEP_HISTORY + 8):
        bible.upsert(film, "character", {"id": c, "notes": str(i)})
    revs = [n for n, _ in bible._history(film)]
    assert len(revs) == bible.KEEP_HISTORY and revs == sorted(revs) and revs[-1] == bible.view(film)["rev"] - 1
    assert not [f for f in os.listdir(hist) if f.endswith(".lock")]
