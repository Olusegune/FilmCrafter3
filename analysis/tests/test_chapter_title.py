"""The thin gold chapter title."""
from filmcrafter_engine import overlays


def test_a_chapter_title_is_added_and_drawn(tmp_path):
    d = str(tmp_path)
    overlays.add(d, {"kind": "chapter", "text": "VII\nOne\nEverything, held in love", "x": 0, "y": 0, "size": 0.075, "start": 0, "end": 4})
    item = overlays.load(d)[0]
    assert item["kind"] == "chapter" and item["text"].count("\n") == 2
    im = overlays.render_image(d, item, 1280, 540)
    assert 200 < im.width < 1150 and 40 < im.height < 300
    gold = [p for p in im.getdata() if p[3] > 200 and abs(p[0] - 222) < 12 and abs(p[2] - 120) < 12]
    assert gold


def test_one_line_is_the_name_alone(tmp_path):
    two = overlays.render_image(str(tmp_path), {"kind": "chapter", "text": "Planet\nA world"}, 1280, 540)
    one = overlays.render_image(str(tmp_path), {"kind": "chapter", "text": "Planet"}, 1280, 540)
    assert one.height < two.height
