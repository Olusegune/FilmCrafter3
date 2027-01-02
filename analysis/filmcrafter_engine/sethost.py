"""What FilmCrafter tells the shared set code (`setkit`) about itself: what a film is, its shots, how its files are read and saved. The package asks for nothing else from the app."""
from __future__ import annotations

import json
import os

from PIL import Image

from . import vpstudio as V
from .errtext import plain                                          # noqa: F401
from .library import fit_to_model                                   # noqa: F401
from .safeio import read_json, update_json, write_json              # noqa: F401

WORK = "film"
CHOOSE_PICTURE = "Choose a picture file, a cutout or a picture from the film."
NO_SETS = "This shot is not part of a film."

check = V._film


def shot_ids(d: str) -> list[str]:
    from . import shots as S
    return [s["id"] for s in sorted(S.view(d)["shots"], key=lambda x: (int(x["scene"]), x["index"]))]


def home(rd: str) -> str | None:
    """The film a render project belongs to, or None for a project that is not a film's."""
    project = read_json(os.path.join(rd, "project.json"), None)
    film = os.path.dirname(os.path.abspath(rd))
    return film if isinstance(project, dict) and project.get("film") and os.path.isfile(os.path.join(film, "film.json")) else None


def _plan(rd: str) -> dict:
    """The film's shot plan as pictures are made from it. None yet, or one that can't be read, is an empty one: a set is still worth drawing."""
    from .render import _load_plan
    try:
        return _load_plan(rd)[1] or {}
    except (SystemExit, OSError, ValueError, KeyError):
        return {}


def people(rd: str, shot: str) -> list[str]:
    """The names of the people in a shot."""
    return next(([str(n) for n in s.get("performers") or []] for sc in _plan(rd).get("scenes") or [] for s in sc.get("shots") or [] if s.get("id") == shot), [])


def cast(d: str) -> list[str]:
    """Everyone in the film by name, for choosing who stands in a set."""
    plan = _plan(os.path.join(d, "render"))
    names = [c.get("name") for c in plan.get("characters") or [] if isinstance(c, dict)] + [n for sc in plan.get("scenes") or [] for s in sc.get("shots") or [] for n in s.get("performers") or []]
    return list(dict.fromkeys(str(n) for n in names if n))[:60]


def picture_source(d: str, data: dict) -> tuple[Image.Image, str] | None:
    """A cutout or picture of the film's virtual production named in `data`, or None when it names a file instead."""
    if data.get("cutout"):
        c = V._cutout(V._load(d), str(data["cutout"]))
        return Image.open(V._inside(d, c["rgba"])).convert("RGBA"), c["name"]
    if data.get("source"):
        s = V._source(V._load(d), str(data["source"]))
        if s.get("clip"):
            raise SystemExit("Choose a picture or a cutout, not a video.")
        return Image.open(V._inside(d, s["file"])).convert("RGBA"), s["name"]
    return None


def ask_brain(system: str, message: str, schema: dict, name: str) -> dict:
    """One question to the AI brain chosen in Settings, answered in the form of `schema`."""
    from .director import DEFAULT_MODEL, openai_error, resolve_model
    from .llm import client
    try:
        c = client()
        r = c.responses.create(model=resolve_model(c, DEFAULT_MODEL), input=[{"role": "system", "content": system}, {"role": "user", "content": message}],
                               text={"format": {"type": "json_schema", "name": name, "schema": schema, "strict": True}})
        return json.loads(r.output_text)
    except Exception as e:
        raise SystemExit(openai_error(e)) from None
