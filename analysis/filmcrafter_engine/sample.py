"""The sample film: a short original scene set up as a real film, with simple drawn storyboard pictures, so every screen can be tried with no keys and nothing spent.

The pictures are plainly labelled sketches, not AI results. Made with the same steps a person uses: story, lock, cast and world, shots, own pictures.

  python -m filmcrafter_engine.sample <films folder>
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile

from . import bible, make, shots, story

TITLE = "The Last Lamp (sample)"
SCRIPT = """INT. LIGHTHOUSE KITCHEN - EVENING

Rain at the window. MARA winds an old brass lamp.

MARA
The boat is late.

TOMAS
It is always late.

EXT. HARBOUR WALL - NIGHT

Mara holds the lamp high. The sea is black.

MARA
There. Do you see it?

TOMAS
I see you.

EXT. HARBOUR - DAWN

A small boat bumps the steps. Mara sets the lamp down.
"""
SKIES = {"EVENING": ((58, 44, 82), (214, 122, 86)), "NIGHT": ((8, 14, 32), (30, 52, 86)), "DAWN": ((70, 96, 138), (242, 188, 140))}


def sketch(path: str, heading: str, shot_id: str, n: int) -> None:
    """A storyboard sketch: a sky for the time of day, a horizon, figures and the lamp, marked as a sample."""
    from PIL import Image, ImageDraw, ImageFont
    w, h = 1280, 720
    top, low = next((v for k, v in SKIES.items() if k in heading.upper()), SKIES["NIGHT"])
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h
        d.line([(0, y), (w, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(top, low)))
    d.rectangle([0, int(h * 0.68), w, h], fill=(14, 18, 28))
    x = 300 + (n * 173) % 520
    for i, (dx, tall) in enumerate(((0, 270), (230, 310))):
        if i and n % 3 == 0:
            continue                                   # some shots are on one person
        cx = x + dx
        d.ellipse([cx - 42, h * 0.68 - tall, cx + 42, h * 0.68 - tall + 84], fill=(9, 11, 18))
        d.rounded_rectangle([cx - 62, h * 0.68 - tall + 76, cx + 62, h * 0.68 + 30], radius=44, fill=(9, 11, 18))
    lx, ly = x + 96, int(h * 0.50)
    for r, c in ((60, (120, 86, 48)), (34, (214, 156, 74)), (15, (255, 226, 160))):
        d.ellipse([lx - r, ly - r, lx + r, ly + r], fill=c)
    try:
        font = ImageFont.truetype("arial.ttf", 30)
    except OSError:
        font = ImageFont.load_default()
    d.text((40, 34), f"SAMPLE SKETCH · {shot_id}", font=font, fill=(244, 247, 250))
    d.text((40, h - 70), heading, font=font, fill=(214, 222, 234))
    im.save(path)


def create(root: str) -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "the-last-lamp.fountain")
        with open(src, "w", encoding="utf-8") as f:
            f.write(SCRIPT)
        d = story.create(root, TITLE, "screenplay", SCRIPT, src)["dir"]
        story.as_is(d)
        story.lock(d)
        bible.seed(d)
        bible.update_rules(d, {"style": {"lane": "painterly animation"}, "rules": {"world": "A small harbour where the lamp is lit for late boats.", "tone": "Quiet, warm, patient."}})
        made = shots.breakdown(d)["shots"]
        make.sync(d)
        for n, s in enumerate(made):
            heading = SCRIPT.split("\n")[0]
            scenes = [line for line in SCRIPT.split("\n") if line.startswith(("INT.", "EXT."))]
            number = int(s.get("scene") or 1)
            heading = scenes[min(max(number, 1), len(scenes)) - 1]
            for stage in ("storyboard", "keyframe"):
                pic = os.path.join(tmp, f"{n:02d}-{stage}.png")
                sketch(pic, heading, s["id"], n)
                make.import_media(d, s["id"], stage, pic)
    return {"dir": d, "shots": len(made)}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-sample")
    ap.add_argument("root")
    a = ap.parse_args(argv)
    try:
        os.makedirs(a.root, exist_ok=True)
        print(json.dumps({"event": "result", "data": create(a.root)}), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
