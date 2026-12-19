"""Professional reference package of one character: an approved master, then turnaround, expression, pose and detail panels, each a picture of its own.

Adapted from Pulseframe's character pack, built on FilmCrafter's own parts: the Bible's pictures (bible.py), the picture queue, price check and budget guard (charpicture.py, refgen.py), and
the shot matching that already decides which pictures a shot is given (sheetmatch.py). It does not replace any of them.

  <Film>/refpack/<character id>.json     the package: master, panels and their versions, contact sheets
  <Film>/cast/<character id>/pack/       every panel version kept at full resolution (never resized, never overwritten)

Rules that are kept, not hoped for:
  * Imported, app-made and stylised characters are treated alike. The master is any picture already in the character's Bible entry; `origin` is recorded for the person's information only.
  * Nothing is sent or spent without `confirmed`, the price shown first and the film's budget guard. Panels are queued one picture each, so one can be retried alone.
  * A finished picture is only a PROPOSAL. Approving, rejecting and sending a panel to shots are separate, explicit actions. A new version never replaces an approved one until it is approved.
  * Every version stays in the history. Nothing here writes shots, takes, the screenplay or an earlier picture.
  * A changed master makes earlier panels `outdated` and lists the shots that mention the character. Nothing is regenerated or rerouted on its own.
  * An approved panel proves nothing about identity or anatomy: the model may have drifted. The screen says so, and the person decides by looking.

  python -m filmcrafter_engine.refpackage <state|master|estimate|queue|adopt|approve|reject|route|sheet|impact> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time

from . import bible as B
from . import charpicture as C
from . import refgen, safeio
from .safe import file_part

SCHEMA = 1
SHOWS = ("face", "full_body", "side", "back")
UNSEEN = {"face": "facial features", "full_body": "legs, footwear, lower clothing and overall body proportions", "side": "the profile", "back": "the back of the hair and clothing"}
FIGURE = "One uncropped full-body figure, head and feet inside the frame, "
FACE = "One head-and-shoulders portrait, facing the camera, "
SHEETS = {
    "turnaround": ("Turnaround", [
        ("front", "Front", FIGURE + "seen straight from the front, relaxed neutral stance, arms slightly away from the body.", ("full_body",)),
        ("three_quarter", "Three-quarter front", FIGURE + "seen from a three-quarter front angle, relaxed neutral stance.", ("full_body", "side")),
        ("side", "Side", FIGURE + "seen exactly from the side (profile), relaxed neutral stance.", ("full_body", "side")),
        ("three_quarter_back", "Three-quarter rear", FIGURE + "seen from a three-quarter rear angle, relaxed neutral stance.", ("full_body", "back")),
        ("back", "Back", FIGURE + "seen from directly behind, relaxed neutral stance.", ("full_body", "back"))]),
    "expressions": ("Expressions", [(k, label, FACE + f"showing {says}. Same facial structure; only the expression changes.", ("face",)) for k, label, says in (
        ("neutral", "Neutral", "a neutral face with the mouth closed"), ("joy", "Joy", "a joyful smile"), ("curiosity", "Curiosity", "curiosity, one eyebrow raised"),
        ("surprise", "Surprise", "genuine surprise"), ("sadness", "Sadness", "quiet sadness"), ("anger", "Anger", "controlled anger"),
        ("fear", "Concern", "concern and fear"), ("determination", "Determination", "steady determination"))]),
    "poses": ("Poses", [(k, label, FIGURE + f"{says}. Believable balance, clear silhouette, natural hands.", ("full_body",)) for k, label, says in (
        ("relaxed", "Standing relaxed", "standing with the weight on one leg"), ("walk", "Walking", "walking with purpose, arms swinging"),
        ("welcome", "Welcoming gesture", "talking with an open, welcoming palm"), ("seated", "Sitting", "sitting on a plain white cube, listening"),
        ("recoil", "Recoil", "pulling back in surprise with hands raised"), ("confident", "Standing confident", "standing grounded with hands on hips"))]),
    "detail": ("Details", [
        ("face", "Face close-up", "One close-up of the face, filling the frame, showing skin, eyes, nose and mouth.", ("face",)),
        ("hair", "Hair from behind", "One close view of the hair from behind, showing how it is built.", ("back",)),
        ("hands", "Hands", "One close view of both hands, five fingers each.", ("full_body",)),
        ("outfit", "Outfit and fabric", "One close view of the torso showing the clothing's cut, seams, fabric and colours.", ("full_body",)),
        ("footwear", "Footwear", "One close view of both feet and the footwear.", ("full_body",))]),
}
SQUARE = ("expressions",)
MEDIA_KIND = {"turnaround.front": "front", "turnaround.three_quarter": "three-quarter", "turnaround.side": "side", "turnaround.three_quarter_back": "back", "turnaround.back": "back"}
MOMENT_SHEETS = {"expressions": "expression", "poses": "pose"}
STATUS_ORDER = ("proposed", "approved", "rejected", "superseded")
NOT_PROOF = "A picture the model drew is not proof that the face, body or outfit match the master. Look at it before you approve it."
PANEL_PREFIX = "pack_"


def panel_ids() -> list[str]:
    return [f"{s}.{k}" for s, (_, ps) in SHEETS.items() for k, *_ in ps]


def _spec(panel: str) -> tuple[str, str, str, str, tuple]:
    sheet, _, key = str(panel).partition(".")
    row = next((p for p in SHEETS.get(sheet, ("", []))[1] if p[0] == key), None)
    if not row:
        raise SystemExit("Choose one of the listed panels.")
    return sheet, key, row[1], row[2], row[3]


def _path(d: str, cid: str) -> str:
    return os.path.join(d, "refpack", f"{file_part(cid, 60)}.json")


def _character(d: str, cid: str) -> tuple[dict, dict]:
    b = B.load(d)
    return b, C._entry(b, "character", str(cid or ""))


def _empty(cid: str) -> dict:
    return {"schema": SCHEMA, "character": cid, "master": None, "history": [], "panels": {}, "sheets": [], "updated": 0}


def load(d: str, cid: str) -> dict:
    raw = safeio.read_json(_path(d, cid), None)
    base = _empty(cid)
    if not isinstance(raw, dict):
        return base
    for k, v in base.items():
        raw.setdefault(k, v)
    return raw


def _save(d: str, cid: str, pkg: dict) -> None:
    pkg["updated"] = int(time.time())
    os.makedirs(os.path.dirname(_path(d, cid)), exist_ok=True)
    safeio.write_json(_path(d, cid), pkg)


def _locked(d: str, cid: str):
    os.makedirs(os.path.join(d, "refpack"), exist_ok=True)
    return safeio.locked(os.path.join(d, "refpack", file_part(cid, 60)))


def _sha(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _inside_film(d: str, rel: str) -> str | None:
    if not isinstance(rel, str) or not rel:
        return None
    full = os.path.join(d, rel)
    return full if refgen._inside(d, full) and os.path.isfile(full) else None


# ---------------------------------------------------------------- master

def master_ok(d: str, pkg: dict) -> dict | None:
    """The approved master if its picture is still there, unchanged."""
    m = pkg.get("master")
    path = _inside_film(d, m.get("file")) if isinstance(m, dict) else None
    return m if path and _sha(path) == m.get("sha256") else None


def _origin(media: dict, look: str) -> str:
    made = bool(media.get("made_shape")) or str(media.get("label", "")).endswith("made here")
    return "app-made" if made else "imported"


def set_master(d: str, data: dict) -> dict:
    """The person approves one of the character's own pictures as the design every panel is drawn from. Any origin."""
    cid = str(data.get("id") or "")
    b, it = _character(d, cid)
    rel = str(data.get("file") or "")
    media = next((m for m in it["media"] if m["path"] == rel), None)
    path = _inside_film(d, rel)
    if not media or not path:
        raise SystemExit("Choose one of this character's pictures.")
    if media.get("board") or media.get("kind") == "other":
        raise SystemExit("A sheet with several views cannot be the master. Choose a single picture of this character.")
    if data.get("only_them") is not True:
        raise SystemExit(f"Confirm that the picture shows {it['name']} and nobody else.")
    shows = [s for s in SHOWS if s in (data.get("shows") or [])]
    inferred = " ".join(str(data.get("inferred") or "").split())[:600]
    if len(shows) < len(SHOWS) and not inferred:
        raise SystemExit("The picture does not show everything. Describe what should be drawn for the parts it does not show.")
    stylized = bool(data.get("stylized"))
    with _locked(d, cid):
        pkg = load(d, cid)
        old = pkg.get("master")
        sha = _sha(path)
        if old and old.get("file") == rel and old.get("sha256") == sha and old.get("shows") == shows and old.get("inferred") == (inferred if len(shows) < len(SHOWS) else ""):
            return state(d, {"id": cid})                                # nothing changed: no new design number, no panels made outdated
        if old:
            pkg["history"].append({"master": old})
        pkg["master"] = {"n": (old or {}).get("n", 0) + 1, "file": rel, "sha256": sha, "shows": shows, "inferred": inferred if len(shows) < len(SHOWS) else "",
                         "origin": _origin(media, ""), "stylized": stylized, "at": int(time.time())}
        _save(d, cid, pkg)
    return state(d, {"id": cid})


# ---------------------------------------------------------------- making panels

def _candidate(d: str, rd: str, b: dict, it: dict, pkg: dict, panel: str, copy: bool) -> dict:
    m = master_ok(d, pkg)
    if not m:
        raise SystemExit("Approve a master picture first." if not pkg.get("master") else "The approved master picture is missing or has changed. Approve it again.")
    sheet, key, label, says, needs = _spec(panel)
    name = C._name(it)
    parts = [f"{says} The person is {name}."]
    phys = C._clean(it.get("physical"), 900)
    if phys:
        parts.append(f"{phys}.")
    style, project, look = C._style_words(d, b, "character", True)
    if style:
        parts.append(style)
    kept = ["face", "age", "skin tone", "hair", "wardrobe", "footwear", "accessories", "body proportions"]
    if not m.get("stylized"):
        kept.append("art style and rendering")
    parts.append(f"Image 1 is the approved design of {name}. Keep the {', '.join(kept)} exactly as there.")
    if any(s not in m["shows"] for s in needs) and m.get("inferred"):
        parts.append(f"The approved design for what image 1 does not show: {m['inferred'].rstrip('.')}.")
    parts.append("Show only this one view of one person, not a sheet or grid. Plain light neutral background." + refgen.NO_TEXT)
    from . import styleguard as SG
    text = SG.sanitize(" ".join(parts), project, look["id"])
    rel = f"assets/portrait_refs/{file_part(it['id'], 40)}-master-{m['n']}{os.path.splitext(m['file'])[1].lower()}"
    if copy:
        dst = os.path.join(rd, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        safeio.copy_whole(os.path.join(d, m["file"]), dst)
    return {"id": f"{PANEL_PREFIX}{panel}__{it['id']}", "name": f"{name}, {SHEETS[sheet][0].lower()}: {label}", "kind": "character", "entry": "character", "view": panel, "what": "",
            "prompt": " ".join(text.split())[:C.MAX_PROMPT], "refs": [{"path": rel, "label": f"the approved design of {name}: the same person; do not copy its layout or add its other views"}],
            "shape": "", "pack_design": m["n"], "aspect": "1:1" if sheet in SQUARE else "2:3",
            **({"rendering": snap} if (snap := C.rendering_for(project, f"bible_{it['id']}", "character", it)) else {})}


def _panels(data: dict) -> list[str]:
    panels = data.get("panels")
    if not isinstance(panels, list) or not panels or not all(isinstance(p, str) for p in panels):
        raise SystemExit("Choose which panels to make.")
    panels = list(dict.fromkeys(panels))
    for p in panels:
        _spec(p)
    if len(panels) > C.MAX_PICTURES:
        raise SystemExit(f"That is {len(panels)} pictures. Ask for {C.MAX_PICTURES} or fewer at a time.")
    return panels


def estimate(d: str, data: dict) -> dict:
    from .make import render_dir
    cid = str(data.get("id") or "")
    b, it = _character(d, cid)
    pkg = load(d, cid)
    made = [_candidate(d, render_dir(d), b, it, pkg, p, False) for p in _panels(data)]
    out = refgen.price(render_dir(d), made, str(data.get("provider") or ""), str(data.get("model") or ""))
    return {**out, "count": len(made), "panels": [c["name"] for c in made], "note": NOT_PROOF}


def _active_for(store, aid: str) -> bool:
    from . import render as R
    return any(j.get("kind") == "asset" and j.get("asset_id") == aid and j["state"] in R.ACTIVE for j in store.jobs)


def queue(d: str, data: dict) -> dict:
    """Queue one picture per chosen panel (a retry is simply a panel made again). Paid, so it needs confirmed=True and passes the budget guard."""
    from . import render as R
    if not data.get("confirmed"):
        raise SystemExit("Confirm the price first: nothing was sent.")
    provider, model = str(data.get("provider") or ""), str(data.get("model") or "")
    cid = str(data.get("id") or "")
    b, it = _character(d, cid)
    rd = C._render_project(d, b)
    panels = _panels(data)
    with _locked(d, cid):                                            # two clicks must not become two charges
        pkg = load(d, cid)
        made = [_candidate(d, rd, b, it, pkg, p, True) for p in panels]
        store = R.Store(rd)
        busy = [c["name"] for c in made if _active_for(store, c["id"])]
        if busy:
            raise SystemExit(f"Already being made: {', '.join(busy)}. Nothing was sent.")
        est = refgen.price(rd, made, provider, model)
        refgen._guard(rd, provider, est.get("usd"))
        jobs = []
        for cand in made:
            job_model = refgen.effective_model(provider, est["model"], True)
            man = R.manifest(provider, job_model)
            shapes = (man.get("caps") or {}).get("aspect_ratios") or []
            aspect = cand["aspect"] if cand["aspect"] in shapes else next((a for a in ("3:4", "4:5", "1:1") if a in shapes), None)
            job = refgen.new_job(cand, provider, job_model, aspect)
            job.update(pack_panel=cand["view"], pack_character=cid, pack_design=cand["pack_design"])
            jobs.append(job)
        store.jobs.extend(jobs)
        store.save()
    return {**state(d, {"id": cid}), "queued": [j["id"] for j in jobs]}


def _jobs(d: str, cid: str):
    from . import render as R
    from .make import render_dir
    rd = render_dir(d)
    if not os.path.isfile(os.path.join(rd, "project.json")):
        return rd, None, []
    store = R.Store(rd)
    return rd, store, [j for j in store.jobs if j.get("kind") == "asset" and j.get("pack_character") == cid and j["state"] != "dismissed"]


def adopt(d: str, data: dict) -> dict:
    """A finished picture becomes a PROPOSED version of its panel: copied in at full resolution. It is not approved and no shot sees it."""
    cid = str(data.get("id") or "")
    _character(d, cid)
    with _locked(d, cid):
        rd, store, jobs = _jobs(d, cid)
        j = next((x for x in jobs if x["id"] == data.get("job")), None)
        if not j or j["state"] != "ready" or not j.get("output"):
            raise SystemExit("That picture isn't ready.")
        src = os.path.join(rd, j["output"])
        if not (os.path.isfile(src) and refgen._inside(os.path.join(rd, "generations"), src)):
            raise SystemExit("That picture's file is missing.")
        if j.get("used"):
            raise SystemExit("That picture has already been added to the package.")
        panel = j["pack_panel"]
        pkg = load(d, cid)
        rec = pkg["panels"].setdefault(panel, {"versions": []})
        v = max([x["v"] for x in rec["versions"]], default=0) + 1
        rel = f"cast/{file_part(cid, 60)}/pack/{panel.replace('.', '_')}.v{v}{os.path.splitext(src)[1].lower() or '.png'}"
        dst = os.path.join(d, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        safeio.copy_whole(src, dst)
        rec["versions"].append({"v": v, "file": rel, "sha256": _sha(dst), "job": j["id"], "design": j.get("pack_design"), "model": j.get("model"), "provider": j.get("provider"),
                                "status": "proposed", "at": int(time.time())})
        _save(d, cid, pkg)
        store.update(j, used=True)
    return state(d, {"id": cid})


def _version(pkg: dict, panel: str, v) -> dict:
    rec = pkg["panels"].get(panel) or {}
    ver = next((x for x in rec.get("versions", []) if x["v"] == v), None)
    if not ver:
        raise SystemExit("That version of the panel is not there.")
    return ver


def approve(d: str, data: dict) -> dict:
    """The person approves one version. A version drawn from an earlier master cannot be approved. The version approved before it stays in the history as superseded."""
    cid, panel = str(data.get("id") or ""), str(data.get("panel") or "")
    _character(d, cid)
    _spec(panel)
    with _locked(d, cid):
        pkg = load(d, cid)
        m = master_ok(d, pkg)
        ver = _version(pkg, panel, data.get("version"))
        if not m:
            raise SystemExit("The approved master is missing or has changed. Approve it again first.")
        if ver.get("design") != m["n"]:
            raise SystemExit("That picture was drawn from an earlier master. Make the panel again.")
        if not _inside_film(d, ver["file"]) or _sha(os.path.join(d, ver["file"])) != ver["sha256"]:
            raise SystemExit("That picture's file is missing or has changed.")
        for x in pkg["panels"][panel]["versions"]:
            if x["status"] == "approved" and x is not ver:
                x["status"] = "superseded"
        ver["status"], ver["approved_at"] = "approved", int(time.time())
        _save(d, cid, pkg)
    return state(d, {"id": cid})


def reject(d: str, data: dict) -> dict:
    cid, panel = str(data.get("id") or ""), str(data.get("panel") or "")
    _character(d, cid)
    with _locked(d, cid):
        pkg = load(d, cid)
        ver = _version(pkg, panel, data.get("version"))
        if ver["status"] == "approved":
            raise SystemExit("That version is approved. Approve another version first, or take the panel out of shots.")
        ver["status"], ver["note"] = "rejected", " ".join(str(data.get("note") or "").split())[:300]
        _save(d, cid, pkg)
    return state(d, {"id": cid})


# ---------------------------------------------------------------- shots

def _approved(pkg: dict, panel: str) -> dict | None:
    return next((x for x in (pkg["panels"].get(panel) or {}).get("versions", []) if x["status"] == "approved"), None)


def route(d: str, data: dict) -> dict:
    """Add or take away one approved panel as a picture of the character in the Bible. From there the existing shot matching (sheetmatch.py) decides which shots are given it."""
    cid, panel, on = str(data.get("id") or ""), str(data.get("panel") or ""), bool(data.get("enabled"))
    b, it = _character(d, cid)
    sheet, key, label, _, _ = _spec(panel)
    with _locked(d, cid):
        pkg = load(d, cid)
        have = [m for m in it["media"] if m.get("pack_panel") == panel]
        if not on:
            for m in have:
                B.remove_media(d, "character", cid, m["path"])
            return state(d, {"id": cid})
        ver, m = _approved(pkg, panel), master_ok(d, pkg)
        if not ver or not m:
            raise SystemExit("Approve that panel first.")
        if ver.get("design") != m["n"]:
            raise SystemExit("This panel is from an earlier master. Make and approve a current one before sending it to shots.")
        full = _inside_film(d, ver["file"])
        if not full or _sha(full) != ver["sha256"]:
            raise SystemExit("That panel picture is missing or has changed.")
        for old in have:                                              # a newer approved version replaces the one sent before, visibly
            B.remove_media(d, "character", cid, old["path"])
        kind = MEDIA_KIND.get(panel) or MOMENT_SHEETS.get(sheet) or "reference"
        moment = sheet in MOMENT_SHEETS
        B.add_made(d, "character", cid, full, label, kind, named=moment, moment=moment, pack=panel)
        pkg["panels"][panel]["routed_version"] = ver["v"]
        _save(d, cid, pkg)
    return state(d, {"id": cid})


def impact(d: str, data: dict) -> dict:
    """What a change to the master or a panel touches: panels drawn from an earlier master, the panels already sent to shots, and the shots whose plan mentions the character."""
    cid = str(data.get("id") or "")
    _, it = _character(d, cid)
    pkg = load(d, cid)
    m = pkg.get("master")
    outdated = [p for p, rec in pkg["panels"].items() for v in rec["versions"] if v["status"] == "approved" and m and v.get("design") != m["n"]]
    routed = [x["pack_panel"] for x in it["media"] if x.get("pack_panel")]
    routed_stale = [p for p in routed if p in outdated or (pkg["panels"].get(p, {}).get("routed_version") != (_approved(pkg, p) or {}).get("v"))]
    from . import agent_studio as AS
    names = [n.casefold() for n in [it["name"], *it.get("former", [])] if n]
    shots = []
    for scene in AS._plan(d).get("scenes", []):
        for shot in scene.get("shots", []):
            blob = json.dumps(shot, ensure_ascii=False).casefold()
            if shot.get("id") and any(n in blob for n in names):
                shots.append(str(shot["id"]))
    return {"outdated_panels": sorted(outdated), "routed_panels": routed, "routed_out_of_date": sorted(set(routed_stale)), "shots_mentioning_character": list(dict.fromkeys(shots)),
            "changes_nothing": "Nothing is regenerated, re-sent to shots or re-approved automatically; approved takes are never touched."}


# ---------------------------------------------------------------- sheets

def contact_sheet(d: str, data: dict) -> dict:
    """Put the approved panels of one sheet in a grid, on this computer. The panels themselves stay at full size; an earlier sheet is never overwritten."""
    from PIL import Image, ImageDraw, ImageFont, ImageOps
    cid, sheet = str(data.get("id") or ""), str(data.get("sheet") or "")
    _character(d, cid)
    if sheet not in SHEETS:
        raise SystemExit("There is no such sheet.")
    with _locked(d, cid):
        pkg = load(d, cid)
        entries = []
        for key, label, *_ in SHEETS[sheet][1]:
            v = _approved(pkg, f"{sheet}.{key}")
            if v and (p := _inside_film(d, v["file"])):
                entries.append((label, p))
        if not entries:
            raise SystemExit("Approve at least one panel first.")
        cols = len(entries) if sheet == "turnaround" else min(len(entries), 4 if sheet in SQUARE else 3)
        cw, ch, gap = (768, 768, 24) if sheet in SQUARE else (768, 1152, 24)
        out = Image.new("RGB", (gap + cols * (cw + gap), gap + ((len(entries) + cols - 1) // cols) * (ch + gap)), "white")
        draw, font = ImageDraw.Draw(out), ImageFont.load_default()
        for n, (label, p) in enumerate(entries):
            with Image.open(p) as im:
                fit = ImageOps.contain(ImageOps.exif_transpose(im).convert("RGB"), (cw, ch - 44))
            x, y = gap + (n % cols) * (cw + gap), gap + (n // cols) * (ch + gap)
            out.paste(fit, (x + (cw - fit.width) // 2, y + (ch - 44 - fit.height) // 2))
            draw.text((x + cw // 2, y + ch - 30), label, fill="black", font=font, anchor="mt")
        n = 1
        while os.path.exists(os.path.join(d, rel := f"cast/{file_part(cid, 60)}/pack/sheets/{sheet}_{n}.png")):
            n += 1
        dst = os.path.join(d, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        out.save(dst)
        pkg["sheets"].append({"sheet": sheet, "file": rel, "panels": [l for l, _ in entries], "at": int(time.time())})
        _save(d, cid, pkg)
    return state(d, {"id": cid})


# ---------------------------------------------------------------- reading

def state(d: str, data: dict) -> dict:
    """Everything the screen shows: master, each panel's status and versions, what is sent to shots, and why an action is unavailable."""
    from . import render as R
    cid = str(data.get("id") or "")
    _, it = _character(d, cid)
    pkg = load(d, cid)
    m = master_ok(d, pkg)
    _, _, jobs = _jobs(d, cid)
    newest = {}
    for j in sorted(jobs, key=lambda x: x["created"]):
        newest[j.get("pack_panel")] = j
    routed = {x["pack_panel"]: x for x in it["media"] if x.get("pack_panel")}
    sheets = []
    for sheet, (title, panels) in SHEETS.items():
        rows = []
        for key, label, _s, needs in panels:
            pid = f"{sheet}.{key}"
            rec = pkg["panels"].get(pid) or {"versions": []}
            appr, j = _approved(pkg, pid), newest.get(pid)
            pending = next((v for v in reversed(rec["versions"]) if v["status"] == "proposed"), None)
            status = "approved" if appr else ("review" if pending else "not_started")
            if j and j["state"] in R.ACTIVE:
                status = "generating"
            elif j and j["state"] == "ready" and not j.get("used"):
                status = "ready_to_add"
            elif j and j["state"] in ("failed", "uncertain") and not appr and not pending:
                status = "failed"
            outdated = bool(appr and m and appr.get("design") != m["n"])
            blocked = None if m else ("Approve a master picture first." if not pkg.get("master") else "The approved master is missing or has changed.")
            rows.append({"panel": pid, "label": label, "status": status, "outdated": outdated, "versions": rec["versions"], "approved": appr and appr["v"],
                         "in_shots": pid in routed, "routed_version": rec.get("routed_version"), "unseen_in_master": [UNSEEN[s] for s in needs if m and s not in m["shows"]],
                         "can_make": blocked is None, "disabled_reason": blocked,
                         "job": {"id": j["id"], "state": j["state"], "error": j.get("error")} if j else None})
        sheets.append({"id": sheet, "title": title, "panels": rows, "contact_sheets": [s for s in pkg["sheets"] if s["sheet"] == sheet]})
    return {"character": {"id": cid, "name": it["name"]}, "master": pkg.get("master"), "master_ok": bool(m), "master_history": len(pkg["history"]),
            "pictures": [{"path": x["path"], "label": x.get("label"), "kind": x.get("kind")} for x in it["media"] if not x.get("board") and _inside_film(d, x["path"])],
            "sheets": sheets, "notice": NOT_PROOF}


ACTIONS = {"state": state, "master": set_master, "estimate": estimate, "queue": queue, "adopt": adopt, "approve": approve, "reject": reject, "route": route, "sheet": contact_sheet, "impact": impact}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-refpackage")
    ap.add_argument("action", choices=["state", "master", "estimate", "queue", "adopt", "approve", "reject", "route", "sheet", "impact"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        refgen.emit(event="result", data=ACTIONS[a.action](a.film, json.loads(a.data)))
        return 0
    except SystemExit as e:
        refgen.emit(event="error", message=str(e))
        return 1
    except Exception as e:
        refgen.emit(event="error", message=__import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e))
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
