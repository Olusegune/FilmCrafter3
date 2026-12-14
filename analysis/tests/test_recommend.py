"""Signed model recommendations, and what they may and may not change in a film. No network and no provider is used."""
import base64
import datetime as dt
import json
import os

import pytest

from filmcrafter_engine import ed25519, recommend as RC, routing

pytestmark = [pytest.mark.regression]

SECRET = bytes(range(32))           # a test key: the real one never leaves the publishing workflow
TODAY = dt.date(2026, 12, 13)


@pytest.fixture(autouse=True)
def place(tmp_path, monkeypatch):
    monkeypatch.setenv(RC.DIR_ENV, str(tmp_path / "home"))
    monkeypatch.setattr(RC, "PUBLIC_KEY", ed25519.public_key(SECRET))
    monkeypatch.delenv("FILMCRAFTER_APP_VERSION", raising=False)
    for k in ("KIE_KEY", "FAL_KEY", "GEMINI_API_KEY", "FILMCRAFTER_OPENAI_KEY", "BYTEPLUS_KEY"):
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("FAL_KEY", "test")
    monkeypatch.setattr(routing, "shot_price", lambda p, m: {"fal-ai/nano-banana/edit": 0.04, "fal-ai/nano-banana-3/edit": 0.06}.get(m))
    return tmp_path


def doc(seq=1, expires="2027-03-01", **kw):
    d = {"schema": 1, "sequence": seq, "published": "2026-12-13", "expires": expires,
         "families": {"nano-banana-3": {"label": "Nano Banana 3", "kind": "image", "fal": "fal-ai/nano-banana-3/edit"}},
         "prefs": {"balanced/image": [["nano-banana-3", ["fal"]], ["nano-banana", ["fal"]]]}}
    d.update(kw)
    return d


def signed(d, secret=SECRET):
    body = json.dumps(d).encode()
    return body, base64.b64encode(ed25519.sign(secret, body))


def serve(body, sig):
    return lambda url: sig if url.endswith(".sig") else body


def publish(d):
    return RC.check(force=True, fetch=serve(*signed(d)))


def film(tmp_path, jobs=(), routing_=None):
    f = tmp_path / "film"
    f.mkdir(exist_ok=True)
    (f / "project.json").write_text(json.dumps({"routing": {"mode": "balanced", **(routing_ or {})}}))
    (f / "jobs.json").write_text(json.dumps({"jobs": list(jobs)}))
    return str(f)


def job(model, state="ready", kind="image", error_kind=None, created=1):
    return {"id": f"{model}{created}{state}", "provider": "fal", "model": model, "kind": kind, "state": state, "error_kind": error_kind, "created": created}


def project(d):
    return json.load(open(os.path.join(d, "project.json")))


# ------------------------------------------------------------------ signature and file rules

def test_rfc8032_vector():
    sk = bytes.fromhex("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
    assert ed25519.public_key(sk).hex() == "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a"
    assert ed25519.sign(sk, b"").hex().startswith("e5564300c360ac729086e2cc806e828a84877f1eb8e5d974")


def test_a_signed_file_is_kept_and_used():
    st = publish(doc())
    assert st["source"] == "published" and st["sequence"] == 1 and st["error"] is None
    assert RC.prefs()[("balanced", "image")][0][0] == "nano-banana-3"


@pytest.mark.parametrize("why,make", [
    ("signature", lambda: (signed(doc())[0], signed(doc(), secret=bytes(32))[1])),
    ("changed", lambda: (signed(doc())[0].replace(b"nano-banana-3/edit", b"evil/model"), signed(doc())[1])),
    ("expired", lambda: signed(doc(expires="2020-01-01"))),
    ("not valid", lambda: signed(doc(prefs={"balanced/image": [["no-such-family", ["fal"]]]}))),
    ("not valid", lambda: signed(doc(families={"x": {"label": "X", "kind": "image", "fal": "bad id with spaces"}}))),
])
def test_refused_files_change_nothing(why, make):
    st = RC.check(force=True, fetch=serve(*make()))
    assert st["source"] == "built-in" and why in st["error"]
    assert RC.prefs()[("balanced", "image")] == routing.PREFS[("balanced", "image")]


def test_an_older_file_does_not_replace_a_newer_one():
    publish(doc(seq=5))
    st = publish(doc(seq=4))
    assert st["sequence"] == 5 and "older" in st["error"]


def test_a_file_for_a_newer_app_is_refused(monkeypatch):
    monkeypatch.setenv("FILMCRAFTER_APP_VERSION", "0.62.1")
    assert "0.70.0 or later" in publish(doc(min_app="0.70.0"))["error"]


def test_no_network_keeps_what_was_there():
    publish(doc(seq=2))

    def down(url):
        raise ConnectionError("offline")
    st = RC.check(force=True, fetch=down)
    assert st["sequence"] == 2 and "no internet connection" in st["error"] and not st["unpublished"]


def test_a_kept_file_changed_on_this_computer_is_ignored():
    publish(doc())
    body_p = RC._paths()[0]
    open(body_p, "wb").write(open(body_p, "rb").read().replace(b"nano-banana-3/edit", b"other/edit"))
    assert RC.current() is None and RC.status()["source"] == "built-in"


def test_checks_at_most_once_a_day():
    calls = []
    RC.check(fetch=lambda u: calls.append(u) or b"", now=10**9)
    RC.check(fetch=lambda u: calls.append(u) or b"", now=10**9 + 3600)
    assert len(calls) == 2          # the file and its signature, once


# ------------------------------------------------------------------ what Auto does in a film

def test_a_new_film_follows_the_recommendation(tmp_path):
    publish(doc())
    d = film(tmp_path)
    assert routing.pick(project(d), "image", d)["model"] == "fal-ai/nano-banana-3/edit"


def test_a_film_that_has_made_pictures_keeps_its_model_and_is_offered_the_new_one(tmp_path):
    d = film(tmp_path, [job("fal-ai/nano-banana/edit")])
    publish(doc())
    p = routing.pick(project(d), "image", d)
    assert p["model"] == "fal-ai/nano-banana/edit" and p["kept"]
    assert p["upgrade"]["model"] == "fal-ai/nano-banana-3/edit" and p["upgrade"]["price_usd"] == 0.06


def test_switching_to_a_dearer_model_needs_confirmation(tmp_path):
    d = film(tmp_path, [job("fal-ai/nano-banana/edit")])
    publish(doc())
    with pytest.raises(SystemExit, match=r"\$0\.06.*now \$0\.04"):
        routing.set_(d, {"auto_model": {"kind": "image", "use": "recommended"}})
    routing.set_(d, {"auto_model": {"kind": "image", "use": "recommended", "confirmed": True}})
    p = routing.pick(project(d), "image", d)
    assert p["model"] == "fal-ai/nano-banana-3/edit" and "upgrade" not in p


def test_keep_current_hides_the_offer_until_a_newer_recommendation(tmp_path):
    d = film(tmp_path, [job("fal-ai/nano-banana/edit")])
    publish(doc(seq=1))
    routing.set_(d, {"auto_model": {"kind": "image", "use": "keep"}})
    assert "upgrade" not in routing.pick(project(d), "image", d)
    publish(doc(seq=2))
    assert routing.pick(project(d), "image", d)["upgrade"]["sequence"] == 2


def test_a_model_the_provider_no_longer_takes_falls_back(tmp_path):
    gone = [job("fal-ai/nano-banana/edit", "failed", error_kind="unavailable", created=c) for c in (2, 3)]
    d = film(tmp_path, [job("fal-ai/nano-banana/edit"), *gone])
    publish(doc())
    p = routing.pick(project(d), "image", d)
    assert p["model"] == "fal-ai/nano-banana-3/edit" and p["fell_back_from"] == "Nano Banana"


def test_a_failing_new_model_falls_back_to_the_next(tmp_path):
    gone = [job("fal-ai/nano-banana-3/edit", "failed", error_kind="invalid", created=c) for c in (2, 3)]
    d = film(tmp_path, gone)
    publish(doc())
    assert routing.pick(project(d), "image", d)["model"] == "fal-ai/nano-banana/edit"


def test_a_pinned_model_never_moves(tmp_path):
    d = film(tmp_path, routing_={"pins": {"image": {"provider": "fal", "model": "fal-ai/nano-banana/edit"}}})
    publish(doc())
    p = routing.pick(project(d), "image", d)
    assert p["pinned"] and "upgrade" not in p


def test_approved_takes_and_queued_work_are_not_touched(tmp_path):
    jobs = [job("fal-ai/nano-banana/edit"), {**job("fal-ai/nano-banana/edit", "queued", created=5), "review": {"accepted": True}}]
    d = film(tmp_path, jobs)
    before = open(os.path.join(d, "jobs.json"), "rb").read()
    publish(doc())
    routing.set_(d, {"auto_model": {"kind": "image", "use": "recommended", "confirmed": True}})
    assert open(os.path.join(d, "jobs.json"), "rb").read() == before


def test_switched_off_auto_uses_the_built_in_lists_and_downloads_nothing(tmp_path):
    publish(doc())
    st = RC.set_following(False)
    assert st["follow"] is False and RC.prefs()[("balanced", "image")] == routing.PREFS[("balanced", "image")]
    calls = []
    RC.check(force=True, fetch=lambda u: calls.append(u) or b"")
    assert calls == []
    d = film(tmp_path)
    assert routing.pick(project(d), "image", d)["model"] == "fal-ai/nano-banana/edit"
    assert RC.set_following(True)["follow"] and RC.prefs()[("balanced", "image")][0][0] == "nano-banana-3"


# ------------------------------------------------------------------ lip-sync and Cheapest follow the list too

from filmcrafter_engine import render as R   # noqa: E402

NEW_LIP = "fal-ai/sync-lipsync/v4"


def lip_manifest(kind="lipsync"):
    return lambda provider, model, refresh=False: {"model": model, "caps": {"kind": kind}, "roles": {}}


def test_lipsync_uses_the_built_in_model_until_a_list_names_another(monkeypatch):
    monkeypatch.setattr(R, "manifest", lip_manifest())
    assert R.lipsync_model("fal") == R.AUTO_LIPSYNC["fal"]
    publish(doc(lipsync={"fal": NEW_LIP}))
    assert R.lipsync_model("fal") == NEW_LIP and R.lipsync_model("kie") == R.AUTO_LIPSYNC["kie"]
    RC.set_following(False)
    assert R.lipsync_model("fal") == R.AUTO_LIPSYNC["fal"]


@pytest.mark.parametrize("manifest", [lip_manifest("video"), lambda *a, **k: (_ for _ in ()).throw(SystemExit("schema did not load"))])
def test_a_recommended_lipsync_model_that_does_not_check_out_is_skipped(monkeypatch, manifest):
    monkeypatch.setattr(R, "manifest", manifest)
    publish(doc(lipsync={"fal": NEW_LIP}))
    assert R.lipsync_model("fal") == R.AUTO_LIPSYNC["fal"]


def test_a_lipsynced_film_keeps_its_model_until_the_provider_refuses_it(tmp_path, monkeypatch):
    monkeypatch.setattr(R, "manifest", lip_manifest())
    publish(doc(lipsync={"fal": NEW_LIP}))
    old = R.AUTO_LIPSYNC["fal"]
    d = film(tmp_path, [job(old, kind="lipsync")])
    assert R.lipsync_model("fal", d) == old
    d = film(tmp_path, [job(old, kind="lipsync"), job(old, "failed", "lipsync", "unavailable", 2), job(old, "failed", "lipsync", "unavailable", 3)])
    assert R.lipsync_model("fal", d) == NEW_LIP


@pytest.mark.parametrize("bad", [{"google": NEW_LIP}, {"fal": "bad id with spaces"}, ["fal"]])
def test_a_list_with_a_bad_lipsync_entry_is_refused(bad):
    assert RC.problems(doc(lipsync=bad))


def test_cheapest_may_pick_a_model_the_followed_list_names(monkeypatch):
    prices = {"fal-ai/nano-banana/edit": 0.04, "fal-ai/nano-banana-3/edit": 0.03}
    monkeypatch.setattr(routing, "shot_price", lambda p, m: prices.get(m))
    assert routing._cheapest("image", ("fal",))["model"] != "fal-ai/nano-banana-3/edit"   # unknown to this app: not proven, not picked
    publish(doc())
    assert routing._cheapest("image", ("fal",))["model"] == "fal-ai/nano-banana-3/edit"
    RC.set_following(False)
    assert routing._cheapest("image", ("fal",))["model"] != "fal-ai/nano-banana-3/edit"


class _HTTPError(Exception):
    def __init__(self, code):
        super().__init__(f"{code}")
        self.response = type("R", (), {"status_code": code})()


class ConnectionError_(Exception):
    pass


ConnectionError_.__name__ = "ConnectionError"


def _raise(e):
    def f(url):
        raise e
    return f


def test_nothing_published_yet_is_not_an_error():
    st = RC.check(force=True, fetch=_raise(_HTTPError(404)))
    assert st["error"] is None and st["unpublished"] is True and st["source"] == "built-in"
    st = publish(doc())
    assert st["unpublished"] is False and st["error"] is None


@pytest.mark.parametrize("e,words", [(_HTTPError(503), "answered 503"), (ConnectionError_(), "no internet connection")])
def test_download_problems_are_said_in_plain_words(e, words):
    st = RC.check(force=True, fetch=_raise(e))
    assert words in st["error"] and not st["unpublished"]


def test_an_upgrade_does_not_show_the_old_download_message():
    """0.63.0 saved "nothing published yet" as an HTTPError; 0.64.0 must not show that wording, but a real refusal stays."""
    RC._save_state({"checked": 1765600000, "error": "could not download the recommendations (HTTPError)"})
    assert RC.status()["error"] is None
    RC._save_state({"checked": 1765600000, "error": "the signature does not match"})
    assert RC.status()["error"] == "the signature does not match"
    RC.check(force=True, fetch=_raise(ConnectionError_()))
    assert "no internet connection" in RC.status()["error"]
