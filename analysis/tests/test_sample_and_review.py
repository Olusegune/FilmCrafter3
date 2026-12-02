"""The sample film, its animatic and a review package: all made locally, nothing sent or spent."""
import os
import zipfile

import pytest

from filmcrafter_engine import export, make, reviewpack, sample

pytestmark = pytest.mark.integration


def test_the_sample_film_makes_an_animatic_and_a_review_page(tmp_path):
    r = sample.create(str(tmp_path / "films"))
    rd = make.render_dir(r["dir"])
    assert r["shots"] >= 4
    film = export.build(rd, "animatic")
    assert os.path.isfile(film["path"]) and os.path.basename(os.path.dirname(film["path"])) == "animatic"
    assert max(film["width"], film["height"]) == 960 and film["shots"] == r["shots"] and film["rendered"] == r["shots"], "every shot shows its picture"
    pack = reviewpack.build(rd)
    assert pack["shots"] == r["shots"] == pack["pictures"] and pack["animatic"]
    with zipfile.ZipFile(pack["path"]) as z:
        names = z.namelist()
        page = z.read("index.html").decode("utf-8")
    assert "animatic.mp4" in names and page.count("<textarea") == r["shots"]
    assert "http://" not in page and "https://" not in page, "the page loads nothing from the internet"


def test_the_animatic_takes_the_films_shape():
    assert export.animatic_size("16:9") == (960, 540)
    assert export.animatic_size("9:16") == (540, 960)
    assert all(v % 2 == 0 for v in export.animatic_size("2.39:1"))


def test_script_in_a_review_page_is_escaped(tmp_path, monkeypatch):
    d = tmp_path
    (d / "project.json").write_text('{"title": "<script>x</script>"}', encoding="utf-8")
    (d / "production.json").write_text('{"scenes": [{"heading": "<b>", "shots": [{"id": "S1", "start": 0, "end": 2, "visual_prompt": "<img src=x onerror=alert(1)>"}]}]}', encoding="utf-8")
    page = open(os.path.join(reviewpack.build(str(d))["folder"], "index.html"), encoding="utf-8").read()
    assert "<script>x" not in page and "<img src=x" not in page
