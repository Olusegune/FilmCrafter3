"""Supervised batches: a fixed list of shots the person approves once, rendered ONE AT A TIME through the normal render queue, inside the signed spending agreement, and able to be paused, stopped and
resumed after a restart. It queues only; the app's own renderer sends, and every existing safeguard (Local First, project budget, locked shots, no double queueing) still applies.

Rules:
  * The list, provider and model are fixed when the batch is made; approving (start/resume) is the person's own yes and, in the app, needs the same spend token as any paid render.
  * One shot at a time. `step` queues the next one only when the previous one is finished. It runs while the screen asks it to: nothing is queued unattended.
  * Each paid shot is reserved (agreements.py) before it is queued and committed to its job after. A free local (ComfyUI) batch needs no agreement.
  * Any failure, unknown outcome or refusal STOPS the batch at that shot for the person to look at. Nothing is retried or re-sent automatically.
  * Stop cancels a queued shot that has not been sent; one already with the provider cannot be recalled and is said so. A stop that arrives while a shot is being queued cancels it too.
  * A batch in a copied or restored film does not continue: it has to be made again there.

  python -m filmcrafter_engine.batches <status|create|start|step|pause|stop> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import contextlib
import io
import json
import os
import sys
import time
import uuid

from . import agreements as A
from . import paidops as P
from . import render as R
from . import routing
from . import safeio

KINDS = ("image", "video")
MAX_SHOTS = 60
SENDING_STALE_S = 120
FREE = ("comfyui",)
OPEN_ITEM = ("sending", "queued")


def _path(d: str) -> str:
    return os.path.join(d, "spend", "batches.json")


def _rd(d: str) -> str:
    return os.path.join(d, "render")


def _load(d: str) -> dict:
    b = A._strict(_path(d), {"schema": 1, "batches": []}, "The list of batches")
    if not isinstance(b.get("batches"), list):
        raise SystemExit("The list of batches is damaged, so nothing was changed.")
    return b


@contextlib.contextmanager
def _book(d: str):
    """Read, change and save the batches as one step."""
    with safeio.locked(_path(d)):
        book = _load(d)
        yield book
        safeio.write_json(_path(d), book, already_locked=True)


def _find(book: dict, bid: str) -> dict:
    b = next((x for x in book["batches"] if x["id"] == bid), None)
    if b is None:
        raise SystemExit("That batch is not there.")
    return b


def price(d: str, shot: str, provider: str, model: str | None, kind: str) -> float | None:
    """The estimated dollars for one shot, or None when the price is not known (which is never treated as free)."""
    if provider in FREE:
        return 0.0
    e = R.estimate(_rd(d), [shot], provider, model, kind)
    if provider == "kie" and e.get("kie_credits_est"):
        from .budget import KIE_USD_PER_CREDIT
        return round(e["kie_credits_est"] * KIE_USD_PER_CREDIT, 4)
    if e.get("usd") is not None and not e.get("unknown") and e["usd"] > 0:
        return round(float(e["usd"]), 4)
    return None


def create(d: str, provider: str, model: str, kind: str, shots: list) -> dict:
    if kind not in KINDS:
        raise SystemExit("A batch makes pictures (image) or video.")
    if provider not in (*A.PROVIDERS, *FREE):
        raise SystemExit("Choose a provider.")
    if not isinstance(model, str) or not 0 < len(model) <= 200:
        raise SystemExit("Choose a model.")
    if not isinstance(shots, list) or not 0 < len(shots) <= MAX_SHOTS or any(not isinstance(s, str) or not 0 < len(s) <= 40 for s in shots) or len(set(shots)) != len(shots):
        raise SystemExit(f"A batch is between 1 and {MAX_SHOTS} different shots.")
    _, plan = R._load_plan(_rd(d))
    known = {sh["id"] for sc in plan.get("scenes", []) for sh in sc.get("shots", [])}
    gone = [s for s in shots if s not in known]
    if gone:
        raise SystemExit(f"Not in the render plan: {', '.join(gone[:5])}.")
    items, unknown = [], []
    for s in shots:
        usd = price(d, s, provider, model, kind)
        if usd is None:
            unknown.append(s)
        items.append({"shot": s, "usd": usd, "state": "waiting", "attempt": 0, "job": None, "reservation": None, "started": None, "note": ""})
    if unknown:
        raise SystemExit(f"The price of {len(unknown)} of these shots is not known, so they cannot go in a supervised batch ({', '.join(unknown[:5])}). Choose a model with a published price.")
    batch = {"id": uuid.uuid4().hex[:10], "provider": provider, "model": model, "kind": kind, "state": "draft", "why": "", "where": A._where(d), "created": int(time.time()),
             "approved_at": None, "items": items, "usd": round(sum(i["usd"] for i in items), 4)}
    with _book(d) as book:
        book["batches"] = (book["batches"] + [batch])[-50:]
    return status(d)


def _moved(d: str, b: dict) -> bool:
    if b["where"] != A._where(d):
        b["state"], b["why"] = "stopped", "This film was copied or restored since the batch was made, so it does not continue. Make it again here."
        return True
    return False


def start(d: str, bid: str, confirmed, usd=None) -> dict:
    """The person approves (or resumes). `usd` is the total they were shown: if it differs, nothing starts."""
    P.require_authorised(confirmed, "start a batch")
    with _book(d) as book:
        b = _find(book, bid)
        if not _moved(d, b):
            if b["state"] not in ("draft", "paused", "blocked"):
                raise SystemExit(f"This batch is {b['state']}, so it cannot be started.")
            if usd is not None and abs(float(usd) - b["usd"]) > 0.005:
                raise SystemExit("The price changed after it was shown, so nothing started. Look at it again.")
            if any(x["state"] == "running" for x in book["batches"] if x["id"] != bid):
                raise SystemExit("Another batch is running in this film. Pause or stop it first.")
            if b["provider"] not in FREE:
                a = A.binding(d)
                if not a:
                    raise SystemExit("There is no signed spending agreement for this film. Set and sign one first.")
                if b["provider"] not in a["providers"] or b["kind"] not in a["kinds"]:
                    raise SystemExit("The agreement does not allow this provider or kind of work.")
            jobs = _jobs_by_id(d)
            for i in b["items"]:
                if i["state"] in ("failed", "uncertain"):
                    now = (jobs.get(i["job"]) or {}).get("state")
                    if now == "uncertain" or (i["state"] == "uncertain" and not i["job"]):
                        raise SystemExit(f"It is still not known whether {i['shot']} was sent, so it is not sent again. Settle it in the render list first, or stop this batch.")
                    if now == "ready":
                        i.update(state="done", note="")
                    elif now in R.ACTIVE:
                        i.update(state="queued", note="")
                    else:
                        i["state"] = "waiting"                             # the person looked and chose to try it again; the agreement's retry limit still applies
            b.update(state="running", why="", approved_at=int(time.time()))
    return status(d)


def pause(d: str, bid: str) -> dict:
    with _book(d) as book:
        b = _find(book, bid)
        if b["state"] == "running":
            b["state"], b["why"] = "paused", "Paused by you. The shot already queued carries on."
    return status(d)


def _cancel(d: str, job: str) -> bool:
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            R.resolve(_rd(d), job, "cancel")
        return True
    except SystemExit:
        return False


def stop(d: str, bid: str) -> dict:
    with _book(d) as book:
        b = _find(book, bid)
        if b["state"] in ("done", "stopped"):
            return status(d)
        b["state"], b["why"] = "stopped", "Stopped by you."
        for i in b["items"]:
            if i["state"] == "queued" and i["job"]:
                if _cancel(d, i["job"]):
                    i["state"], i["note"] = "stopped", "Cancelled before it was sent: not billed."
                else:
                    i["note"] = "Already with the provider: it cannot be recalled and may be billed."
            elif i["state"] == "waiting":
                i["state"] = "stopped"
    return status(d)


def _jobs_by_id(d: str) -> dict:
    return {j.get("id"): j for j in A._jobs(d)}


def _settle(d: str, rid: str | None, job: str | None) -> None:
    """Money follows the job: committed when it is queued or further, given back when nothing can have been sent."""
    if not rid:
        return
    try:
        if job:
            A.commit(d, rid, [job])
        else:
            A.release(d, rid, "batch", "Nothing was sent.")
    except SystemExit:
        pass                                             # already settled, or held on purpose: it stays visible in the agreement


def _reservation_of(d: str, bid: str, item: dict) -> str | None:
    key = f"{bid}:{item['shot']}:{item['attempt']}"
    r = next((x for x in A._book(d)["reservations"] if x["key"] == key), None)
    return r["id"] if r else None


def _new_jobs(d: str, b: dict, item: dict) -> list[str]:
    claimed = {i["job"] for x in _load(d)["batches"] for i in x["items"] if i["job"]}
    return [j["id"] for j in A._jobs(d) if j.get("shot_id") == item["shot"] and j.get("provider") == b["provider"] and (j.get("kind") or "video") == b["kind"]
            and j.get("created", 0) >= (item["started"] or 0) and j["id"] not in claimed]


def _halt(b: dict, why: str) -> None:
    """Something needs the person. A running batch pauses; a stopped one stays stopped."""
    if b["state"] == "running":
        b["state"] = "paused"
    if b["state"] != "stopped":
        b["why"] = why


def _recover(d: str, b: dict, i: dict) -> None:
    """A shot left half-queued (the app closed). The renderer only sends jobs that were saved, so no saved job means nothing was sent."""
    found = _new_jobs(d, b, i)
    rid = i["reservation"] or _reservation_of(d, b["id"], i)
    if len(found) == 1:
        i.update(state="queued", job=found[0], reservation=rid, note="Found again after the app closed.")
        _settle(d, rid, found[0])
    elif not found:
        i.update(state="waiting", reservation=None, note="It was never queued, so nothing was sent.")
        _settle(d, rid, None)
        _halt(b, f"The app closed while queueing {i['shot']}. Nothing was sent. Check and resume.")
    else:
        i.update(state="uncertain", note="More than one new job could be this one.")
        _halt(b, f"It is not clear what was queued for {i['shot']}. Look at its takes before resuming.")


def _finish_queued(d: str, b: dict, i: dict) -> None:
    j = _jobs_by_id(d).get(i["job"])
    if j is None or j["state"] in ("failed", "dismissed"):
        i.update(state="failed", note=(j or {}).get("error") or "The job is gone.")
        _halt(b, f"{i['shot']} did not render: {i['note']}. Look at it, then resume to try it again or stop.")
    elif j["state"] == "uncertain":
        i.update(state="uncertain", note=j.get("error") or "")
        _halt(b, f"It is not known whether {i['shot']} reached the provider. Check the provider's usage, then settle it in the render list.")
    elif j["state"] == "ready":
        i.update(state="done", note="")


def _next(d: str, bid: str) -> tuple[dict, dict] | None:
    """Claim the next shot (marking it `sending`), or nothing when something is still in hand."""
    with _book(d) as book:
        b = _find(book, bid)
        if _moved(d, b):
            return None
        for i in b["items"]:
            if i["state"] == "sending":
                if time.time() - (i["started"] or 0) < SENDING_STALE_S:
                    return None
                _recover(d, b, i)
            if i["state"] == "queued":
                _finish_queued(d, b, i)
                if i["state"] == "queued":
                    return None
        if b["state"] != "running":
            return None
        i = next((x for x in b["items"] if x["state"] == "waiting"), None)
        if i is None:
            if all(x["state"] in ("done", "skipped") for x in b["items"]):
                b["state"], b["why"] = "done", ""
            return None
        i.update(state="sending", started=int(time.time()), attempt=i["attempt"] + 1, job=None, reservation=None)
        return dict(b), dict(i)


def _record(d: str, bid: str, shot: str, **change) -> dict:
    with _book(d) as book:
        b = _find(book, bid)
        i = next(x for x in b["items"] if x["shot"] == shot)
        halt = change.pop("halt", None)
        i.update(change)
        if halt and b["state"] == "running":
            b["state"], b["why"] = halt
        return dict(b)


def step(d: str, bid: str) -> dict:
    claimed = _next(d, bid)
    if claimed is None:
        return status(d)
    b, i = claimed
    shot, rid = i["shot"], None
    free = b["provider"] in FREE
    try:
        if not free:
            usd = price(d, shot, b["provider"], b["model"], b["kind"])
            if usd is None or usd > i["usd"] + 0.005:
                raise SystemExit(f"The price of {shot} is no longer what you approved.")
            rid = A.reserve(d, "batch", [{"shot": shot, "kind": b["kind"], "provider": b["provider"], "est_usd": usd}], f"{bid}:{shot}:{i['attempt']}")["reservation"]["id"]
            _record(d, bid, shot, reservation=rid)
    except SystemExit as e:
        _record(d, bid, shot, state="waiting", attempt=i["attempt"] - 1, halt=("blocked", str(e)))
        return status(d)
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            made = R.enqueue(_rd(d), [shot], b["provider"], b["model"], {}, [], b["kind"])
    except BaseException as e:                                        # enqueue never sends: a job it did not save was never sent
        found = _new_jobs(d, b, i)
        if found:
            _settle(d, rid, found[0])
            _record(d, bid, shot, state="queued", job=found[0])
        else:
            _settle(d, rid, None)
            _record(d, bid, shot, state="failed", note=str(e)[:300], halt=("paused", f"{shot} could not be queued: {str(e)[:200]}"))
        if not isinstance(e, (SystemExit, Exception)):
            raise
        return status(d)
    if not made:
        _settle(d, rid, None)
        _record(d, bid, shot, state="skipped", note="Not queued: it is locked, has no description yet, or is already queued.")
        return status(d)
    job = made[0]["id"]
    _settle(d, rid, job)
    after = _record(d, bid, shot, state="queued", job=job)
    if after["state"] == "stopped":                              # a stop arrived while this shot was being queued
        cancelled = _cancel(d, job)
        _record(d, bid, shot, state="stopped" if cancelled else "queued", note="Cancelled before it was sent: not billed." if cancelled else "Already with the provider.")
    return status(d)


def status(d: str) -> dict:
    try:
        agreement = A.status(d, save=False)
    except SystemExit as e:
        agreement = {"error": str(e)}
    return {"batches": _load(d)["batches"][::-1], "agreement": agreement, "shots": _shots(d), "local": _local()}


def _local() -> list[dict]:
    """The person's own ComfyUI workflows: free, and not part of the cloud model list."""
    try:
        from . import comfy
        return [{"provider": "comfyui", "model": w["model"], "label": f"{w['title']} (your ComfyUI, free)", "kind": w["kind"]} for w in comfy.workflows() if w.get("kind") in KINDS]
    except (SystemExit, Exception):                                    # noqa: BLE001  (no ComfyUI set up)
        return []


def _shots(d: str) -> list[dict]:
    """The shots a batch can be made from, with what each already has."""
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            _, plan = R._load_plan(_rd(d))
    except (SystemExit, Exception):                                    # noqa: BLE001  (no render plan yet)
        return []
    have: dict = {}
    for j in A._jobs(d):
        if j.get("state") == "ready":
            have.setdefault(j.get("shot_id"), set()).add(j.get("kind") or "video")
    return [{"id": sh["id"], "scene": sc.get("number"), "has": sorted(have.get(sh["id"], ()))} for sc in plan.get("scenes", []) for sh in sc.get("shots", [])]


def run(d: str, action: str, x: dict) -> dict:
    if not isinstance(safeio.read_json(os.path.join(d, "film.json"), None), dict):
        raise SystemExit("That isn't a FilmCrafter film.")
    if action == "status":
        return status(d)
    if action == "create":
        return create(d, x.get("provider"), x.get("model"), x.get("kind"), x.get("shots"))
    bid = str(x.get("id", ""))
    if action == "start":
        return start(d, bid, x.get("confirmed"), x.get("usd"))
    if action == "step":
        return step(d, bid)
    if action == "pause":
        return pause(d, bid)
    if action == "stop":
        return stop(d, bid)
    raise SystemExit("Unknown action.")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-batches")
    ap.add_argument("action", choices=["status", "create", "start", "step", "pause", "stop"])
    ap.add_argument("film")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data)
        print(json.dumps({"event": "result", "data": run(a.film, a.action, x if isinstance(x, dict) else {})}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
