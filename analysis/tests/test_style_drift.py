"""The free look check: a take that turns photographic in a drawn or modelled look is flagged; a steady one is not. Real video files made with ffmpeg."""
import subprocess

import pytest

from filmcrafter_engine import review
from filmcrafter_engine.export import ffmpeg

pytestmark = [pytest.mark.regression]


def clip(tmp_path, name, second_half_noise):
    out = str(tmp_path / f"{name}.mp4")
    b = "[1:v]noise=alls=70:allf=t[b]" if second_half_noise else "[1:v]null[b]"
    subprocess.run([ffmpeg(), "-hide_banner", "-loglevel", "error", "-y",
                    "-f", "lavfi", "-i", "color=c=0xE0A040:s=320x180:d=1:r=24", "-f", "lavfi", "-i", "color=c=0xE0A040:s=320x180:d=1:r=24",
                    "-filter_complex", f"[0:v]null[a];{b};[a][b]concat=n=2:v=1[v]", "-map", "[v]", "-pix_fmt", "yuv420p", out], check=True)
    return out


def test_a_take_that_gains_photographic_texture_is_flagged(tmp_path):
    issues = review.style_drift(clip(tmp_path, "drift", True), 2.0, "feature-3d")
    assert len(issues) == 1 and issues[0]["kind"] == "look" and issues[0]["severity"] == "minor"


def test_a_steady_take_is_not(tmp_path):
    assert review.style_drift(clip(tmp_path, "steady", False), 2.0, "feature-3d") == []


def test_real_looks_are_not_checked(tmp_path):
    assert review.style_drift(clip(tmp_path, "drift", True), 2.0, "live-action") == []
