"""Run the real editor and exporter with frame-coded local takes."""
from pathlib import Path
import json
import subprocess
import pytest
from filmcrafter_engine import animation_studio as A, export as E, grading as G
from tests.test_editing import build_film, index_at


@pytest.mark.parametrize("mode", ["anime","cartoon"])
def test_animation_master_frames(tmp_path, mode):
    ids = [f"S01-{i+1:02d}" for i in range(9)]
    source = Path(build_film(tmp_path, [(sid,1,3*i,3*i+3) for i,sid in enumerate(ids)],27))
    rd = source.rename(tmp_path/"render")
    (rd/"soundtrack.json").write_text(json.dumps({"kind":"silence"}))
    plan = A.build(dict(scene=1,place="Bridge",sides={"a":["Mara"],"b":["Dov"]},id="ch-proof"),
                   dict(animation=mode,look=next(iter(A.LOOKS[mode])),recipe=next(iter(A.RECIPES[mode]))))
    plan["applied"] = ids
    preview = A.conform(str(tmp_path),plan)
    A.conform(str(tmp_path),plan,preview["token"])
    path = E.build(str(rd),"preview")["path"]
    raw = subprocess.check_output([E.ffmpeg(),"-v","error","-i",path,"-vf","scale=2:2","-pix_fmt","rgb24","-f","rawvideo","-"])
    assert len(raw) == 240*12
    for beat in plan["beats"]:
        assert index_at(path,beat["startFrame"],tmp_path)==0
    if mode=="anime":
        assert [index_at(path,i,tmp_path) for i in (131,132,133,134)] == [23,0,1,0]
    G.undo(str(rd))
    assert not G.load(str(rd))["_extra"].get("sequence")
