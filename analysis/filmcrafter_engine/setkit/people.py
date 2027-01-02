"""People in a set: a plain standing figure at a person's spot, height and turn, so a picture model sees where they are and how big. Each has a colour of their own, which the words use to say who is who.

A figure is only ever a guide. It is drawn where it is asked for (the set's own view on screen, and the view sent for a shot the person is in), never into a background made from the set."""
from __future__ import annotations

import math
from functools import lru_cache

import numpy as np

from . import pictures as K
from . import world3d as W3

HEIGHT = 1.75                # metres, for someone placed before sets kept a height
COLOURS = (("orange", "#f08a24"), ("purple", "#8a4fd0"), ("turquoise", "#28b4c8"), ("pink", "#e85a9a"), ("lime green", "#9ccc2c"), ("yellow", "#f2d230"))
SIDES = 12


def _rings(rings: list[tuple[float, float, float, float, float]]) -> tuple[np.ndarray, np.ndarray]:
    """A closed shape through ellipses stacked upward, each (x, y, z, half width, half depth)."""
    turn = np.linspace(0, 2 * math.pi, SIDES, endpoint=False)
    pts = [[(x + rx * math.cos(t), y, z + rz * math.sin(t)) for t in turn] for x, y, z, rx, rz in rings]
    points = np.array([p for ring in pts for p in ring] + [rings[0][:3], rings[-1][:3]], dtype=np.float64)
    tri, last = [], len(rings) - 1
    for r in range(last):
        for i in range(SIDES):
            a, b = r * SIDES + i, r * SIDES + (i + 1) % SIDES
            tri += [(a, a + SIDES, b), (b, a + SIDES, b + SIDES)]
    foot, top = len(points) - 2, len(points) - 1
    tri += [(foot, i, (i + 1) % SIDES) for i in range(SIDES)] + [(top, last * SIDES + (i + 1) % SIDES, last * SIDES + i) for i in range(SIDES)]
    return points, np.array(tri, dtype=np.int64)


def _ball(x: float, y: float, z: float, rx: float, ry: float, rz: float) -> tuple[np.ndarray, np.ndarray]:
    return _rings([(x, y + ry * math.sin(a), z, max(rx * math.cos(a), 1e-4), max(rz * math.cos(a), 1e-4)) for a in np.linspace(-math.pi / 2, math.pi / 2, 7)])


@lru_cache(maxsize=1)
def _shape() -> tuple[np.ndarray, np.ndarray]:
    """One metre tall, standing on the floor, facing the front of the set like the furniture does."""
    parts = [_ball(0, 0.935, 0, 0.048, 0.065, 0.056), _ball(0, 0.93, -0.058, 0.009, 0.014, 0.014),                                          # the head, and a nose to show which way they face
             _rings([(0, 0.83, 0, 0.028, 0.028), (0, 0.89, 0, 0.026, 0.026)]),
             _rings([(0, 0.47, 0, 0.088, 0.058), (0, 0.60, 0, 0.075, 0.05), (0, 0.74, 0, 0.105, 0.06), (0, 0.81, 0, 0.11, 0.052), (0, 0.845, 0, 0.04, 0.035)])]
    for s in (-1, 1):
        parts += [_rings([(s * 0.05, 0.03, 0.005, 0.026, 0.03), (s * 0.05, 0.27, 0, 0.036, 0.04), (s * 0.046, 0.50, 0, 0.046, 0.052)]),        # a leg, a foot, an arm and a hand
                  _rings([(s * 0.052, 0.0, -0.03, 0.028, 0.065), (s * 0.052, 0.035, -0.015, 0.024, 0.045)]),
                  _rings([(s * 0.16, 0.45, -0.012, 0.017, 0.02), (s * 0.145, 0.62, 0, 0.022, 0.025), (s * 0.118, 0.81, 0, 0.03, 0.032)]),
                  _ball(s * 0.163, 0.425, -0.015, 0.018, 0.035, 0.024)]
    points, tris, n = [], [], 0
    for p, t in parts:
        points.append(p)
        tris.append(t + n)
        n += len(p)
    return np.concatenate(points), np.concatenate(tris)


def figures(placed: list[dict], everyone: list[dict], names: list[str] | None) -> list[dict]:
    """The people to draw as figures: {id, name, colour (a word), model, matrix}. `placed`: where people stand now; `everyone`: all the set's people, whose order gives each their colour;
    `names`: only these people, or None for all. Someone shown by a flat picture of the set is that picture, not a figure."""
    order = {c["id"]: i for i, c in enumerate(everyone)}
    wanted = None if names is None else {n.strip().casefold() for n in names}
    out = []
    for c in placed:
        if c.get("asset") or (wanted is not None and c["name"].strip().casefold() not in wanted):
            continue
        word, colour = COLOURS[order.get(c["id"], 0) % len(COLOURS)]
        points, tri = _shape()
        paint = K.to_linear(np.array([int(colour[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]))
        mesh = {"pos": points, "nrm": None, "uv": None, "tri": tri, "color": np.array([*paint, 1.0]), "tex": None, "double": True}
        out.append({"id": c["id"], "name": c["name"], "colour": word, "facing": c.get("facing", 0.0), "model": {"meshes": [mesh]},
                    "matrix": W3.matrix({"x": c["x"], "y": c.get("y", 0.0), "z": c["z"], "yaw": c.get("facing", 0.0), "pitch": 0.0, "roll": 0.0, "scale": c.get("height", HEIGHT)})})
    return out


def faces(facing: float, cam: dict) -> str:
    """Which way someone faces, as this camera sees them."""
    a, y = math.radians(facing), math.radians(cam.get("yaw", 0.0))
    dx, dz = -math.sin(a), -math.cos(a)
    away, right = dx * math.sin(y) + dz * math.cos(y), dx * math.cos(y) - dz * math.sin(y)
    side = "right" if right > 0 else "left"
    if abs(right) < 0.38:
        return "facing away from the camera" if away > 0 else "facing the camera"
    if abs(away) < 0.38:
        return f"in profile, facing the {side} of the picture"
    return f"turned partly {'away' if away > 0 else 'toward the camera'}, toward the {side} of the picture"
