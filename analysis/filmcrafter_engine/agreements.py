"""The production agreement and spending reservations for SUPERVISED work (agents and batches). Nothing here sends, queues, renders or charges: it only says yes or no, in words, and remembers.

AGREEMENT  what the filmmaker allows: a spending cap (estimated US dollars), the most one batch may cost, how many retries a shot gets, which services and kinds of work, and the margin put on every
           estimate. Anyone (an agent too) may PROPOSE terms; only `sign`, with the person's own confirmation, makes them binding; any change after signing makes it a draft again. A signature is
           also bound to the folder it was signed in: a copied or restored film has to be signed again, so it can never carry permission to spend with it.
RESERVATION  before supervised work is queued it is reserved here. Under one lock (across threads and processes) the app adds up what has been spent, what is queued or being sent, what has an
           unknown outcome and what other open reservations hold, and refuses a reservation that (with the margin) does not fit, so two callers cannot both take the last dollar.

An unknown price is never taken as free. A reservation that is not turned into jobs becomes UNCERTAIN after a while: it keeps holding its money until the person says whether anything was sent.
The same key never reserves twice; the same key for different work is refused. This covers picture and video renders (the render jobs, in dollars). Voice and sound work keeps its own ledger and
limits (paidops.py, in provider units). The normal, hand-confirmed render flow is unchanged and is not gated by the agreement.

  python -m filmcrafter_engine.agreements <status|propose|sign|reserve|commit|release|resolve> <film_dir> --data '{...}'
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import sys
import time
import uuid

from . import budget as B
from . import paidops as P
from . import routing as R
from . import safeio

PROVIDERS = ("fal", "kie", "byteplus", "openai", "google")
KINDS = ("image", "video", "lipsync")
TERMS = ("cap_usd", "batch_max_usd", "retry_limit", "providers", "kinds", "margin")
CAP_RANGE = (1.0, 500.0)
STALE_S = 600
MAX_ITEMS = 60
MAX_KEPT = 2000
HOLDS = ("reserved", "uncertain", "charged")           # these still take room under the cap


def _agreement_path(d: str) -> str:
    return os.path.join(d, "spend", "agreement.json")


def _book_path(d: str) -> str:
    return os.path.join(d, "spend", "reservations.json")


def _render(d: str) -> str:
    return os.path.join(d, "render")


def _strict(path: str, default: dict, what: str) -> dict:
    """A missing file is the default; a damaged one stops everything (a guess could forget money that is held)."""
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        return default
    except (OSError, ValueError):
        raise SystemExit(f"{what} is damaged, so nothing was reserved, signed or changed.") from None
    if not isinstance(data, dict):
        raise SystemExit(f"{what} is damaged, so nothing was reserved, signed or changed.")
    return data


def _fresh() -> dict:
    return {"schema": 1, "revision": 0, "status": "draft", "signed_fingerprint": None, "signed_at": None, "signed_in": None, "who": None,
            "cap_usd": 0.0, "batch_max_usd": 0.0, "retry_limit": 1, "providers": [], "kinds": ["image", "video"], "margin": 1.25}


def agreement(d: str) -> dict:
    a = _strict(_agreement_path(d), _fresh(), "The production agreement")
    if a.get("schema") != 1 or any(k not in a for k in TERMS):
        raise SystemExit("The production agreement is not in a form this version understands, so nothing was changed.")
    return a


def _fingerprint(a: dict) -> str:
    return hashlib.sha256(json.dumps({k: a.get(k) for k in TERMS}, sort_keys=True).encode()).hexdigest()[:16]


def _where(d: str) -> str:
    return os.path.normcase(os.path.realpath(d))


def binding(d: str) -> dict | None:
    """The agreement, only if it is signed, its terms are exactly what was signed, and this is the folder it was signed in."""
    a = agreement(d)
    ok = a.get("status") == "signed" and a.get("signed_fingerprint") == _fingerprint(a) and a.get("signed_in") == _where(d)
    return a if ok else None


def _number(v, lo: float, hi: float, what: str) -> float:
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not lo <= v <= hi:
        raise SystemExit(f"{what} is a number between {lo:g} and {hi:g}.")
    return float(v)


def propose(d: str, terms: dict, who: str = "filmmaker") -> dict:
    """Propose or change terms. The agreement is always a draft afterwards: signing is a separate act."""
    if not isinstance(terms, dict) or not terms:
        raise SystemExit("Say which terms to set.")
    bad = [k for k in terms if k not in TERMS]
    if bad:
        raise SystemExit(f"These are not terms of the agreement: {', '.join(map(str, bad))}.")
    with safeio.locked(_agreement_path(d)):
        a = agreement(d)
        for k, v in terms.items():
            if k == "cap_usd":
                a[k] = _number(v, *CAP_RANGE, "The cap")
            elif k == "batch_max_usd":
                a[k] = _number(v, 0.5, CAP_RANGE[1], "The most one batch may cost")
            elif k == "retry_limit":
                if isinstance(v, float) and not v.is_integer():
                    raise SystemExit("Retries are a whole number.")
                a[k] = int(_number(v, 0, 5, "Retries"))
            elif k == "margin":
                a[k] = _number(v, 1.0, 2.0, "The margin")
            else:
                allowed = PROVIDERS if k == "providers" else KINDS
                if not isinstance(v, list) or any(x not in allowed for x in v):
                    raise SystemExit(f"{k} are chosen from: {', '.join(allowed)}.")
                a[k] = [x for x in allowed if x in v]
        if a["cap_usd"] > 0 and a["batch_max_usd"] > a["cap_usd"]:
            raise SystemExit("One batch cannot be allowed to cost more than the whole cap.")
        a.update(revision=int(a["revision"]) + 1, status="draft", signed_fingerprint=None, signed_at=None, signed_in=None, who=str(who)[:40])
        safeio.write_json(_agreement_path(d), a, already_locked=True)
    return {"revision": a["revision"], "status": "draft", "message": "Not binding yet: the filmmaker must sign it."}


def sign(d: str, confirmed, revision=None) -> dict:
    """The person makes the terms binding. `revision` is the one they were shown: if the terms changed since, nothing is signed."""
    P.require_authorised(confirmed, "sign a production agreement")
    with safeio.locked(_agreement_path(d)):
        a = agreement(d)
        if revision is not None and revision != a["revision"]:
            raise SystemExit("The terms changed after they were shown, so nothing was signed. Look at them again.")
        if not (a["cap_usd"] > 0 and a["batch_max_usd"] > 0 and a["providers"] and a["kinds"]):
            raise SystemExit("Set a cap, the most one batch may cost, at least one service and one kind of work before signing.")
        a.update(status="signed", signed_fingerprint=_fingerprint(a), signed_at=int(time.time()), signed_in=_where(d))
        safeio.write_json(_agreement_path(d), a, already_locked=True)
    return {"status": "signed", "revision": a["revision"]}


# ---------------------------------------------------------------- the money and the reservations

def _jobs(d: str) -> list[dict]:
    data = _strict(os.path.join(_render(d), "jobs.json"), {"jobs": []}, "The list of pictures and videos")
    jobs = data.get("jobs")
    if not isinstance(jobs, list):
        raise SystemExit("The list of pictures and videos is damaged, so nothing was reserved, signed or changed.")
    return [j for j in jobs if isinstance(j, dict)]


def committed_usd(d: str, jobs: list[dict] | None = None) -> float:
    """Spent, queued or being sent, and jobs whose outcome is unknown (they may have been charged), in estimated dollars."""
    jobs = _jobs(d) if jobs is None else jobs
    if not jobs:
        return 0.0
    rd = _render(d)
    unknown = sum(float(j["estimate_usd"]) if j.get("estimate_usd") is not None else R.FALLBACK_USD.get(j.get("kind", "video"), 1.0)
                  for j in jobs if j.get("state") == "uncertain" and j.get("provider") not in ("comfyui", "own"))
    return round(B.spent(rd)["total_usd"] + R.pending_usd(rd) + unknown, 2)


def _book(d: str) -> dict:
    b = _strict(_book_path(d), {"schema": 1, "reservations": []}, "The list of reservations")
    if not isinstance(b.get("reservations"), list):
        raise SystemExit("The list of reservations is damaged, so nothing was reserved.")
    return b


def _save(d: str, b: dict) -> None:
    if len(b["reservations"]) > MAX_KEPT:
        live = [r for r in b["reservations"] if r["state"] in HOLDS]
        b["reservations"] = [r for r in b["reservations"] if r["state"] not in HOLDS][-500:] + live
    safeio.write_json(_book_path(d), b, already_locked=True)


def _age(b: dict, now: float) -> int:
    n = 0
    for r in b["reservations"]:
        if r["state"] == "reserved" and now - r["created"] > STALE_S:
            r["state"], r["why"] = "uncertain", "It was never turned into jobs. It may or may not have been sent; only you can say."
            n += 1
    return n


def status(d: str, save: bool = True) -> dict:
    """`save=False` only looks: an overdue reservation is shown as uncertain without writing that down."""
    if save:
        with safeio.locked(_book_path(d)):
            b = _book(d)
            if _age(b, time.time()):
                _save(d, b)
    else:
        b = _book(d)
        _age(b, time.time())
    a = agreement(d)
    committed = committed_usd(d)
    held = round(sum(r["usd"] for r in b["reservations"] if r["state"] in HOLDS), 2)
    return {"agreement": {k: a.get(k) for k in ("status", "revision", "signed_at", *TERMS)}, "binding": binding(d) is not None, "committed_usd": committed, "held_usd": held,
            "room_usd": round(max(0.0, a["cap_usd"] - committed - held), 2), "open": [r for r in b["reservations"] if r["state"] == "reserved"],
            "uncertain": [r for r in b["reservations"] if r["state"] == "uncertain"]}


def _attempts(jobs: list[dict], b: dict) -> dict:
    n: dict = {}
    for j in jobs:
        if j.get("provider") in ("comfyui", "own") or (j.get("state") == "dismissed" and not j.get("provider_job_id")):
            continue
        k = (j.get("shot_id"), j.get("kind") or "video")
        n[k] = n.get(k, 0) + 1
    for r in b["reservations"]:
        if r["state"] in HOLDS:
            for it in r["items"]:
                k = (it["shot"], it["kind"])
                n[k] = n.get(k, 0) + 1
    return n


def _clean_items(items, a: dict) -> list[dict]:
    if not isinstance(items, list) or not items or len(items) > MAX_ITEMS:
        raise SystemExit(f"A reservation holds between 1 and {MAX_ITEMS} pieces of work.")
    out = []
    for it in items:
        if not isinstance(it, dict) or set(it) - {"shot", "kind", "provider", "est_usd"}:
            raise SystemExit("Each piece of work is {shot, kind, provider, est_usd}.")
        shot, kind, prov, est = it.get("shot"), it.get("kind"), it.get("provider"), it.get("est_usd")
        if not isinstance(shot, str) or not 0 < len(shot) <= 80:
            raise SystemExit("Each piece of work names its shot.")
        if prov not in a["providers"]:
            raise SystemExit(f"{prov} is not a service the agreement allows.")
        if kind not in a["kinds"]:
            raise SystemExit(f"{kind} work is not allowed by the agreement.")
        if isinstance(est, bool) or not isinstance(est, (int, float)) or not math.isfinite(est) or est <= 0:
            raise SystemExit(f"The price of {shot} is not known, so it is not reserved. Ask the filmmaker.")
        out.append({"shot": shot, "kind": kind, "provider": prov, "est_usd": round(float(est), 4)})
    return out


def reserve(d: str, owner: str, items: list, key: str) -> dict:
    """Ask to spend. Answers {ok, reservation} or raises with the reason. Nothing is queued."""
    if not isinstance(key, str) or not 4 <= len(key) <= 80:
        raise SystemExit("A reservation needs a key of 4 to 80 characters.")
    with safeio.locked(_book_path(d)):
        b = _book(d)
        _age(b, time.time())
        a = binding(d)
        if not a:
            raise SystemExit("There is no signed production agreement for this film (or its terms or folder changed after signing). Ask the filmmaker to sign it first.")
        clean = _clean_items(items, a)
        same = next((r for r in b["reservations"] if r["key"] == key), None)
        if same:
            if same["items"] != clean:
                raise SystemExit("That key was already used for different work, so nothing was reserved.")
            if same["state"] == "released":
                raise SystemExit("That reservation was released. Use a new key.")
            return {"ok": True, "reservation": same, "duplicate": True}
        jobs = _jobs(d)
        mine: dict = {}
        for c in clean:
            mine[(c["shot"], c["kind"])] = mine.get((c["shot"], c["kind"]), 0) + 1
        prior = _attempts(jobs, b)
        for (shot, kind), n in mine.items():
            if prior.get((shot, kind), 0) + n > 1 + a["retry_limit"]:
                raise SystemExit(f"{shot} has already been tried {prior.get((shot, kind), 0)} time(s) and the agreement allows {1 + a['retry_limit']}. Ask the filmmaker.")
        need = round(sum(c["est_usd"] for c in clean) * a["margin"], 2)
        if need > a["batch_max_usd"] + 1e-9:
            raise SystemExit(f"This batch needs about ${need:.2f} with the margin; the agreement allows ${a['batch_max_usd']:.2f} at a time.")
        committed = committed_usd(d, jobs)
        held = sum(r["usd"] for r in b["reservations"] if r["state"] in HOLDS)
        if committed + held + need > a["cap_usd"] + 1e-9:
            raise SystemExit(f"It does not fit: ${committed:.2f} is spent or queued and ${held:.2f} is held for other work, so ${need:.2f} more would pass the ${a['cap_usd']:.2f} cap.")
        r = {"id": uuid.uuid4().hex[:10], "key": key, "owner": str(owner)[:40], "items": clean, "usd": need, "state": "reserved", "created": int(time.time()),
             "agreement_revision": a["revision"], "jobs": [], "why": ""}
        b["reservations"].append(r)
        _save(d, b)
    return {"ok": True, "reservation": r, "duplicate": False}


def _change(d: str, rid: str, fn) -> dict:
    with safeio.locked(_book_path(d)):
        b = _book(d)
        _age(b, time.time())
        r = next((x for x in b["reservations"] if x["id"] == rid), None)
        if r is None:
            raise SystemExit("There is no such reservation.")
        fn(r)
        _save(d, b)
    return {"reservation": r}


def commit(d: str, rid: str, job_ids: list) -> dict:
    """The reserved work is now render jobs (which are counted as money from now on). The jobs must exist, so a commit can never drop money that nothing else counts."""
    def go(r):
        if r["state"] not in ("reserved", "uncertain"):
            raise SystemExit(f"This reservation is {r['state']}, so it cannot be committed.")
        if not isinstance(job_ids, list) or len(job_ids) != len(r["items"]) or len(set(job_ids)) != len(job_ids):
            raise SystemExit("Give one job for each piece of reserved work.")
        have = {j.get("id"): j for j in _jobs(d)}
        if any(i not in have or have[i].get("state") in ("failed", "dismissed") for i in job_ids):
            raise SystemExit("A named job is not there, or did not get as far as being queued, so the money stays held.")
        taken = {i for x in _book(d)["reservations"] if x["id"] != rid for i in x.get("jobs", [])}
        if taken & set(job_ids):
            raise SystemExit("A job already belongs to another reservation.")
        r.update(state="committed", jobs=list(job_ids))
    return _change(d, rid, go)


def release(d: str, rid: str, owner: str, why: str = "") -> dict:
    """Give the money back: only for work that was never sent, and only by whoever reserved it. An uncertain one is not released here."""
    def go(r):
        if r["owner"] != str(owner)[:40]:
            raise SystemExit("Only whoever made a reservation can release it.")
        if r["state"] != "reserved":
            raise SystemExit(f"This reservation is {r['state']}. Only an open one can be released.")
        r.update(state="released", why=str(why)[:200])
    return _change(d, rid, go)


def resolve(d: str, rid: str, outcome: str, confirmed) -> dict:
    """The person checked and says whether an uncertain reservation was sent."""
    P.require_authorised(confirmed, "settle a reservation with an unknown outcome")
    if outcome not in ("not_sent", "charged"):
        raise SystemExit("Say whether it was charged or nothing was sent.")

    def go(r):
        if r["state"] != "uncertain":
            raise SystemExit("Only a reservation with an unknown outcome can be settled this way.")
        r.update(state="released" if outcome == "not_sent" else "charged", why=f"Settled by the filmmaker: {outcome.replace('_', ' ')}.")
    return _change(d, rid, go)


def run(d: str, action: str, x: dict) -> dict:
    if not isinstance(safeio.read_json(os.path.join(d, "film.json"), None), dict):
        raise SystemExit("That isn't a FilmCrafter film.")
    if action == "status":
        return status(d)
    if action == "propose":
        return propose(d, x.get("terms"), x.get("who", "filmmaker"))
    if action == "sign":
        return sign(d, x.get("confirmed"), x.get("revision"))
    if action == "reserve":
        return reserve(d, str(x.get("owner", "")), x.get("items"), x.get("key"))
    if action == "commit":
        return commit(d, str(x.get("id", "")), x.get("jobs"))
    if action == "release":
        return release(d, str(x.get("id", "")), str(x.get("owner", "")), str(x.get("why", "")))
    if action == "resolve":
        return resolve(d, str(x.get("id", "")), str(x.get("outcome", "")), x.get("confirmed"))
    raise SystemExit("Unknown action.")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-agreements")
    ap.add_argument("action", choices=["status", "propose", "sign", "reserve", "commit", "release", "resolve"])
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
