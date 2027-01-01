"""The release gate must not call a run releasable when a check failed or did not run, and the installers must wait for every check."""
import importlib.util
import os
import re

import pytest

pytestmark = [pytest.mark.regression, pytest.mark.unit]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def _gate():
    spec = importlib.util.spec_from_file_location("fc_test_all", os.path.join(ROOT, "scripts", "test_all.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_a_skipped_step_fails_the_release_gate_but_not_a_day_to_day_run():
    rows = [("a", "PASSED", 0.0, ""), ("b", "SKIPPED", 0.0, "not installed")]
    assert _gate().verdict(rows, release=True) == 1
    assert _gate().verdict(rows, release=False) == 0


def test_failures_and_an_empty_run_never_pass():
    assert _gate().verdict([("a", "FAILED", 0.0, "")], release=False) == 1
    assert _gate().verdict([], release=True) == 1
    assert _gate().verdict([("a", "PASSED", 0.0, "")], release=True) == 0


def test_the_installers_wait_for_every_check_job():
    text = open(os.path.join(ROOT, ".github", "workflows", "build.yml"), encoding="utf-8").read()
    jobs = re.findall(r"^  ([A-Za-z0-9_-]+):\s*$", text.split("\njobs:")[1], re.M)
    needs = re.search(r"^  installers:.*?needs: \[([^\]]*)\]", text, re.M | re.S).group(1)
    assert set(jobs) - {"installers"} == {n.strip() for n in needs.split(",")}


def test_every_sha1_goes_through_the_helper_that_says_it_is_not_for_security():
    """A bare hashlib.sha1 call failed the security scan (bandit B324, high), so the audit job could not pass."""
    engine = os.path.join(ROOT, "analysis", "filmcrafter_engine")
    bare = [f for f in sorted(os.listdir(engine) + [os.path.join("setkit", x) for x in os.listdir(os.path.join(engine, "setkit"))]) if f.endswith(".py") and f != "safe.py"
            and re.search(r"hashlib\.sha1\((?![^\n]*usedforsecurity=False)", open(os.path.join(engine, f), encoding="utf-8").read())]
    assert bare == []
