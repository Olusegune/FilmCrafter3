"""Export with the video chip: off unless asked, only a chip that really works, and the software settings are otherwise kept."""
from filmcrafter_engine import export, hwenc

SOFT = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-an"]


def test_nothing_changes_unless_the_person_asked(monkeypatch):
    monkeypatch.delenv("PF_HW_ENCODE", raising=False)
    assert hwenc.pick(export.ffmpeg(), 1920, 1080) is None
    assert hwenc.video_args(None, SOFT) == SOFT


def test_the_chip_replaces_only_the_encoder_settings():
    out = hwenc.video_args("h264_nvenc", SOFT)
    assert out[:2] == ["-c:v", "h264_nvenc"] and "libx264" not in out and "-crf" not in out
    assert out[-3:] == ["-pix_fmt", "yuv420p", "-an"]


def test_a_chip_that_does_not_work_is_passed_over(monkeypatch):
    monkeypatch.setenv("PF_HW_ENCODE", "1")
    monkeypatch.setattr(hwenc, "_works", lambda *a: a[1] == "h264_qsv")
    assert hwenc.pick("ffmpeg", 1920, 1080) == "h264_qsv"
    monkeypatch.setattr(hwenc, "_works", lambda *a: False)
    assert hwenc.pick("ffmpeg", 1920, 1080) is None
