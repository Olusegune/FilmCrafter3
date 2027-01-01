"""A box room: a plain 3D set built from a few measurements, so a shot can be seen from any side of it.

Flat pictures standing in a set look right only from the front. A box room is walls, a floor, a door, a window and simple furniture as real 3D shapes, so the set view holds from the sides,
from the far end and from above. The shapes are deliberately plain: they say where things are, and the picture model paints them. Each thing is its own model, so it can be moved afterwards.
Free and local: the models are written into the project's own `worldlock` folder; nothing is sent or generated.

The room stands with its front wall at depth 0 and runs `depth` metres away from it, centred across. "Left", "middle" and "right" of a wall are as you see them standing in the room facing it.
"""
from __future__ import annotations

import json
import math
import os
import struct
import time

import numpy as np

from . import common as C
from . import world3d as W3
from . import worldlock as WL

WALLS = ("back", "left", "right", "front")
PLACES = {"left": -1, "middle": 0, "right": 1}
MAX_PIECES = 20
THICK = 0.12
# kind: (name, width, height, depth, colour)
KINDS = {"table": ("Table", 1.4, 0.8, 0.8, "#82522f"), "chair": ("Chair", 0.7, 1.0, 0.7, "#3a7a56"), "armchair": ("Armchair", 1.1, 1.1, 0.9, "#358056"),
         "sofa": ("Sofa", 2.0, 0.9, 0.9, "#6b5b95"), "bed": ("Bed", 1.6, 0.9, 2.1, "#b9c4d6"), "box": ("Box", 0.6, 0.6, 0.6, "#a8763e"), "item": ("Small thing", 0.35, 0.25, 0.3, "#c82222")}


def _colour(v, default: str) -> str:
    return v.lower() if isinstance(v, str) and len(v) == 7 and v[0] == "#" and all(c in "0123456789abcdefABCDEF" for c in v[1:]) else default


def _shade(colour: str, by: float) -> str:
    return "#" + "".join(f"{min(255, int(int(colour[i:i + 2], 16) * by)):02x}" for i in (1, 3, 5))


def glb(boxes: list[tuple[str, tuple, tuple]]) -> bytes:
    """A glTF 2.0 binary of plain boxes: (colour, centre, size), in the set's directions (+z away from a camera at rest; glTF's z is the mirror of it)."""
    data = bytearray()
    views, accessors, prims, materials, colours = [], [], [], [], {}

    def add(a, component, kind, bounds=False):
        data.extend(b"\0" * (-len(data) % 4))
        views.append({"buffer": 0, "byteOffset": len(data), "byteLength": a.nbytes})
        data.extend(a.tobytes())
        x = {"bufferView": len(views) - 1, "componentType": component, "count": len(a), "type": kind}
        if bounds:
            x["min"], x["max"] = a.min(0).tolist(), a.max(0).tolist()
        accessors.append(x)
        return len(accessors) - 1

    for colour, centre, size in boxes:
        if colour not in colours:
            linear = [((int(colour[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)]
            colours[colour] = len(materials)
            materials.append({"pbrMetallicRoughness": {"baseColorFactor": linear + [1]}, "doubleSided": True})
        c, h = np.array([centre[0], centre[1], -centre[2]]), np.array(size) / 2
        points, normals, indices = [], [], []
        for axis in range(3):
            u, v = [i for i in range(3) if i != axis]
            for sign in (-1, 1):
                base = len(points)
                for du, dv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p, n = c.copy(), [0, 0, 0]
                    p[axis] += sign * h[axis]
                    p[u] += du * h[u]
                    p[v] += dv * h[v]
                    n[axis] = sign
                    points.append(p)
                    normals.append(n)
                indices += [base, base + 1, base + 2, base, base + 2, base + 3]
        prims.append({"attributes": {"POSITION": add(np.array(points, np.float32), 5126, "VEC3", True), "NORMAL": add(np.array(normals, np.float32), 5126, "VEC3")},
                      "indices": add(np.array(indices, np.uint16), 5123, "SCALAR"), "material": colours[colour]})
    doc = json.dumps({"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "meshes": [{"primitives": prims}], "materials": materials,
                      "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(data) + (-len(data) % 4)}]}).encode()
    doc += b" " * (-len(doc) % 4)
    data.extend(b"\0" * (-len(data) % 4))
    return struct.pack("<III", 0x46546C67, 2, 28 + len(doc) + len(data)) + struct.pack("<II", len(doc), 0x4E4F534A) + doc + struct.pack("<II", len(data), 0x004E4942) + bytes(data)


def _legs(colour: str, w: float, d: float, height: float, thick: float) -> list:
    x, z = w / 2 - thick / 2 - 0.02, d / 2 - thick / 2 - 0.02
    return [(colour, (sx * x, height / 2, sz * z), (thick, height, thick)) for sx in (-1, 1) for sz in (-1, 1)]


def _furniture(kind: str, w: float, h: float, d: float, colour: str) -> list:
    """The boxes of one piece, standing on the floor, centred across and in depth. At no turn it faces the front of the room (its back is toward the back wall)."""
    dark = _shade(colour, 0.7)
    if kind == "table":
        return [(colour, (0, h - 0.05, 0), (w, 0.1, d))] + _legs(dark, w, d, h - 0.1, 0.09)
    if kind in ("chair", "armchair", "sofa"):
        seat = h * 0.42
        out = [(colour, (0, seat - 0.1, 0), (w, 0.2, d)), (dark, (0, (seat + h) / 2, d / 2 - 0.09), (w, h - seat, 0.18))] + _legs(dark, w, d, seat - 0.2, 0.08)
        if kind != "chair":
            out += [(dark, (sx * (w / 2 - 0.08), seat + 0.11, -0.09), (0.16, 0.22, d - 0.18)) for sx in (-1, 1)]
        return out
    if kind == "bed":
        return [(_shade("#82522f", 0.9), (0, h * 0.22, 0), (w, h * 0.3, d)), (colour, (0, h * 0.47, -0.05), (w * 0.96, h * 0.2, d * 0.94)),
                ("#f2f0ea", (0, h * 0.61, d / 2 - 0.35), (w * 0.7, h * 0.12, 0.4)), (_shade("#82522f", 0.7), (0, h * 0.55, d / 2 - 0.05), (w, h * 0.9, 0.1))] + _legs("#3d2616", w, d, h * 0.07, 0.1)
    return [(colour, (0, h / 2, 0), (w, h, d))]


def _spot(wall: str, place: str, width: float, depth: float, item: float) -> tuple[float, float, float, float]:
    """Where something hung on a wall stands: (x, z, turn, how far into the room its face is along z before turning). Built facing the front of the room, then turned to face into it."""
    run = width if wall in ("back", "front") else depth
    off = PLACES[place] * max(0.0, run / 2 - item / 2 - run * 0.08)
    if wall == "back":
        return off, depth - 0.04, 0.0, 0.0
    if wall == "front":
        return -off, 0.04, 180.0, 0.0
    if wall == "left":
        return -width / 2 + 0.04, depth / 2 + off, -90.0, 0.0
    return width / 2 - 0.04, depth / 2 - off, 90.0, 0.0


def _opening(kind: str, spec: dict, width: float, height: float, depth: float) -> dict | None:
    if not isinstance(spec, dict) or spec.get("wall") not in WALLS:
        return None
    wall, place = spec["wall"], spec.get("place") if spec.get("place") in PLACES else "middle"
    if kind == "door":
        w, h = 1.1, min(2.2, height - 0.15)
        colour = _colour(spec.get("colour"), "#285aa8")
        boxes = [(_shade(colour, 0.55), (0, (h + 0.08) / 2, 0.01), (w + 0.14, h + 0.08, 0.05)), (colour, (0, h / 2, -0.03), (w, h, 0.04)), ("#e8c860", (w * 0.36, h * 0.46, -0.08), (0.09, 0.09, 0.06))]
        name = "Door"
    else:
        w, h = min(1.7, (width if wall in ("back", "front") else depth) * 0.6), min(1.3, height * 0.5)
        sill = max(0.3, min(1.0, height - h - 0.2))
        boxes = [("#f6f6f2", (0, sill + h / 2, 0.0), (w, h, 0.05))] + [(_colour(spec.get("colour"), "#98c8f0"), (sx * w / 4, sill + h / 2 + sy * h / 4, -0.035), (w / 2 - 0.12, h / 2 - 0.12, 0.02))
                                                                      for sx in (-1, 1) for sy in (-1, 1)]
        name = "Window"
    x, z, turn, _ = _spot(wall, place, width, depth, w)
    colour_word = WL._t(spec.get("name"), 40)
    return {"name": colour_word or name, "x": round(x, 3), "z": round(z, 3), "yaw": turn, "boxes": boxes}


def plan(data: dict) -> dict:
    """What a box room would hold, checked, without writing anything: {width, depth, height, floor, ceiling, things: [{name, x, z, yaw, boxes, wall?}], cameras}."""
    num = WL._n
    width, depth, height = (round(num(data.get(k), lo, hi, dflt), 2) for k, lo, hi, dflt in (("width", 2.0, 30.0, 6.0), ("depth", 2.0, 30.0, 6.0), ("height", 2.2, 8.0, 3.0)))
    wall = _colour(data.get("wall_colour"), "#e7d6b8")
    walls = [("Back wall", 0.0, depth, (0, height / 2, THICK / 2), (width, height, THICK)), ("Front wall", 0.0, 0.0, (0, height / 2, -THICK / 2), (width, height, THICK)),
             ("Left wall", -width / 2, depth / 2, (-THICK / 2, height / 2, 0), (THICK, height, depth)), ("Right wall", width / 2, depth / 2, (THICK / 2, height / 2, 0), (THICK, height, depth))]
    things = [{"name": n, "x": x, "z": z, "yaw": 0.0, "wall": True, "boxes": [(wall, c, s)]} for n, x, z, c, s in walls]
    things += [t for t in (_opening(k, data.get(k), width, height, depth) for k in ("door", "window")) if t]
    pieces = data.get("pieces") if isinstance(data.get("pieces"), list) else []
    if len(pieces) > MAX_PIECES:
        raise SystemExit(f"At most {MAX_PIECES} pieces of furniture in a box room.")
    for p in pieces:
        if not isinstance(p, dict) or p.get("kind") not in KINDS:
            raise SystemExit("Choose what each piece of furniture is.")
        label, w, h, d, colour = KINDS[p["kind"]]
        w, h, d = min(num(p.get("width"), 0.1, 10.0, w), width), min(num(p.get("height"), 0.1, 6.0, h), height), min(num(p.get("depth_size"), 0.1, 10.0, d), depth)
        x = round(num(p.get("across"), -width / 2 + w / 2, width / 2 - w / 2, 0.0), 3)
        z = round(num(p.get("depth"), d / 2, depth - d / 2, depth / 2), 3)
        y = round(num(p.get("lift"), 0.0, height - h, 0.0), 3)                      # off the floor: something standing on a table
        things.append({"name": WL._t(p.get("name"), 60) or label, "x": x, "y": y, "z": z, "yaw": round(num(p.get("turn"), -360.0, 360.0, 0.0), 1),
                       "boxes": _furniture(p["kind"], w, h, d, _colour(p.get("colour"), colour))})
    eye = min(1.6, height - 0.3)
    over = height + max((width / 2 + 0.5) / 0.84, (depth / 2 + 0.5) / 0.47)          # high enough that the whole floor is in an 80 degree view
    cameras = [("Front", 0.0, eye, 0.25, 0.0, 0.0, 70.0), ("From the left", -width / 2 + 0.3, eye, depth / 2, 90.0, -6.0, 80.0), ("From the right", width / 2 - 0.3, eye, depth / 2, -90.0, -6.0, 80.0),
               ("Opposite side", 0.0, eye, depth - 0.25, 180.0, -6.0, 75.0), ("From the top", 0.0, over, depth / 2, 0.0, -85.0, 80.0)]
    return {"width": width, "depth": depth, "height": height, "floor": _colour(data.get("floor_colour"), "#9a7452"), "ceiling": _colour(data.get("ceiling_colour"), "#efe9da"), "things": things,
            "cameras": [dict(zip(("name", "x", "y", "z", "yaw", "pitch", "fov"), c)) for c in cameras]}


def build(d: str, data: dict) -> dict:
    """Make a new set holding a box room, with a camera at the front, on each side, opposite and above. Returns the set."""
    room = plan(data)                                    # everything is checked before anything is written
    files = [glb(t["boxes"]) for t in room["things"]]
    sid = WL.create(d, {"name": WL._t(data.get("name"), 60) or "Box room"})["id"]

    def fill(s):
        for thing, raw in zip(room["things"], files):
            mid = WL._id("wm")
            rel = f"worldlock/{sid}/models/{mid}.glb"
            full = C.inside(d, rel)
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "wb") as f:
                f.write(raw)
            s["models"].append({"id": mid, "name": thing["name"], "file": rel, "x": thing["x"], "y": thing.get("y", 0.0), "z": thing["z"], "yaw": thing["yaw"], "pitch": 0.0, "roll": 0.0, "scale": 1.0, "parent": None,
                                "visible": True, "solid": not thing.get("wall"), "summary": W3.summary(W3.load_model(full)), "added": time.time(), **({"wall": True} if thing.get("wall") else {})})
        s["cameras"] = [WL._clean_camera({**c}, {"id": WL._id("wk")}) for c in room["cameras"]]
        s["ground"] = {**s["ground"], "visible": True, "colours": [room["floor"], room["floor"]]}
        s["sky"] = {"top": room["ceiling"], "horizon": room["ceiling"], "fog": 0.0}
        s["lights"] = [{"id": WL._id("wl"), "name": "Soft daylight", "azimuth": 30.0, "elevation": 55.0, "colour": "#fff6e8", "intensity": 0.6}]
        s["ambient"] = 0.75
        reach = math.ceil(max(room["width"] / 2, room["depth"])) + 2
        s["world"] = WL._clean_world({"bounds": {"x": [-reach, reach], "y": [0, math.ceil(room["cameras"][-1]["y"]) + 1], "z": [-2, reach]}}, s["world"])
    WL._mutate(d, sid, "Build a box room", fill)
    return WL.get(d, sid)
