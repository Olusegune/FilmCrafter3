"""A copied, unpacked or restored film must not send (and pay for) work by itself. The provider here is a fake that counts what it is asked to make."""
import os
import shutil

import pytest

from filmcrafter_engine import packer, render as R
from tests.test_render import fake, project  # noqa: F401  (pytest fixtures)

pytestmark = [pytest.mark.regression, pytest.mark.integration]


def _queue(d):
    R.enqueue(d, ["S01-01"], "fal", "test/model", {})


def test_work_queued_in_the_original_still_runs(project, fake):
    _queue(project)
    R.run(project, poll_every=0)
    assert fake.submits == 1 and R.Store(project).jobs[0]["state"] == "ready"


def test_a_folder_copy_sends_nothing_and_says_why(project, fake, tmp_path):
    _queue(project)
    copy = str(tmp_path / "copy")
    shutil.copytree(project, copy)
    R.run(copy, poll_every=0)
    j = R.Store(copy).jobs[0]
    assert fake.submits == 0 and j["state"] == "dismissed" and "Queue it again" in j["error"]
    assert R.Store(project).jobs[0]["state"] == "queued"


def test_an_unpacked_film_sends_nothing(project, fake, tmp_path):
    _queue(project)
    pack, home = str(tmp_path / "p.filmpack"), tmp_path / "home"
    home.mkdir()
    packer.pack(project, pack)
    got = packer.unpack(pack, str(home))["dir"]
    R.run(got, poll_every=0)
    assert fake.submits == 0 and R.Store(got).jobs[0]["state"] == "dismissed"


def test_restoring_a_snapshot_from_before_a_render_does_not_send_it_again(project, fake):
    _queue(project)
    snap = packer.backup(project, "before")["latest"]
    R.run(project, poll_every=0)
    assert fake.submits == 1
    packer.restore(project, snap)
    R.run(project, poll_every=0)
    assert fake.submits == 1


def test_retrying_in_the_copy_is_a_fresh_choice_and_runs(project, fake, tmp_path):
    _queue(project)
    copy = str(tmp_path / "copy")
    shutil.copytree(project, copy)
    R.run(copy, poll_every=0)
    _queue(copy)
    R.run(copy, poll_every=0)
    assert fake.submits == 1


def test_restoring_a_film_snapshot_holds_what_was_waiting(project, fake, tmp_path):
    from filmcrafter_engine import filmbackup
    film = tmp_path / "Film"
    shutil.copytree(project, film / "render")
    (film / "film.json").write_text('{"title": "Film"}', encoding="utf-8")
    rd = str(film / "render")
    _queue(rd)
    snap = filmbackup.make(str(film), "before")["latest"]
    R.run(rd, poll_every=0)
    filmbackup.restore(str(film), snap)
    R.run(rd, poll_every=0)
    assert fake.submits == 1
