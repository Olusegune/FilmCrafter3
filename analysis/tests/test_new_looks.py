"""The sculpted, 3D and mixed looks added in 0.60.0: complete, free of brand names, and saying only how things look (not how they move or how bodies are built)."""
import re

from filmcrafter_engine import animation_principles as AP, render as R, styleguard as SG

NEW = ["painterly-cinematic-3d", "expressive-feature-3d", "graphic-pop-action-3d", "sculpture-colored-matte", "sculpture-ivory", "sculpture-ceramic", "sculpture-porcelain",
       "sculpture-stone", "sculpture-wood", "sculpture-bronze", "paper-characters-real-world"]
BRANDS = r"pixar|disney|arcane|k-?pop|demon hunters|ghibli|dreamworks|netflix|laika|aardman|spider-?verse"
MOVEMENT = r"stop[- ]motion|frame[- ]rate|on twos|stepped|timing|jerky"
PROPORTIONS = r"elongat|oversized|big head|large head|large eyes|long (arms|legs|limbs)|angular|silhouette|proportion|chibi"


def _all_text(s):
    return " ".join(str(s[k]) for k in ("name", "description", "prompt", "avoid", "figures", "figures_avoid")).lower()


def test_every_new_look_is_complete_and_in_a_real_family():
    lib = R.styles()
    for sid in NEW:
        s = lib[sid]
        assert s["family"] in AP.FAMILIES and s["group"] and s["prompt"].startswith(s["name"] + ": ")
        assert all(s[k].strip() for k in ("description", "avoid", "figures", "figures_avoid"))


def test_no_brand_movement_or_body_shape_words():
    lib = R.styles()
    for sid in NEW:
        text = _all_text(lib[sid])
        assert not re.search(BRANDS, text), sid
        assert not re.search(MOVEMENT, text), sid
        assert not re.search(PROPORTIONS, text), sid


def test_the_half_photographed_look_keeps_its_photographed_words():
    project = {"look": {"style": "paper-characters-real-world"}}
    assert SG.sanitize("a photograph of a real location", project, "paper-characters-real-world") == "a photograph of a real location"
    assert SG.lock(project, R.resolve_look(project)) is None
    assert SG.lock({"look": {"style": "sculpture-stone"}}, R.resolve_look({"look": {"style": "sculpture-stone"}}))
