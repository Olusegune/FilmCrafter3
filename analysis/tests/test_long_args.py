"""Long commands reach the engine through a file: Windows refuses a command line over about 32,000 characters, and a screenplay is far longer."""
import json
import os
import subprocess
import sys

import pytest

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run(tmp_path, content):
    args = tmp_path / "args.json"
    args.write_text(content, encoding="utf-8")
    env = {**os.environ, "FILMCRAFTER_ARGS_FILE": str(args), "PYTHONIOENCODING": "utf-8"}
    r = subprocess.run([sys.executable, "-m", "filmcrafter_engine.story"], cwd=HERE, env=env, capture_output=True, text=True, encoding="utf-8", timeout=120)
    return r, args


@pytest.mark.regression
def test_a_feature_length_screenplay_reaches_the_engine(tmp_path):
    text = ("INT. CAF\u00c9 - DAY\n\nShe waits.\n\n" * 8000)[:180_000]
    r, args = run(tmp_path, json.dumps(["preview", ".", "--data", json.dumps({"kind": "screenplay", "text": text})]))
    assert r.returncode == 0, r.stdout + r.stderr
    out = json.loads(r.stdout.strip().splitlines()[-1])
    assert out["event"] == "result" and out["data"]["words"] > 20_000
    assert not args.exists(), "the file is removed once read"


@pytest.mark.regression
def test_a_broken_argument_file_is_reported_in_plain_words(tmp_path):
    r, _ = run(tmp_path, "{not json")
    assert r.returncode == 1
    assert json.loads(r.stdout.strip().splitlines()[-1])["event"] == "error"
