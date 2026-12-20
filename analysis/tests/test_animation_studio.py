"""Run with python -m unittest discover -s tests -p test_animation_studio.py"""
import tempfile
import unittest
from pathlib import Path

from filmcrafter_engine import bible, story, shots, choreography as C, animation_studio as A


class AnimationTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.d = story.create(tmp.name, "Studio", "screenplay",
                              "INT. ROOM - DAY\n\nMara and Dov wait.\n\nMARA\nGo!\n\nDOV\nNo!")["dir"]
        bible.seed(self.d)
        shots.breakdown(self.d)

    def make(self, mode="anime", recipe=None, look=None):
        return C.generate(self.d, dict(animation=mode, scene=1, side_a=["Mara"], side_b=["Dov"],
                                      look=look or next(iter(A.LOOKS[mode])), recipe=recipe or next(iter(A.RECIPES[mode]))))

    def test_catalog(self):
        self.assertEqual([len(x) for x in A.LOOKS.values()], [16,24])
        for mode in A.LOOKS:
            for recipe in A.RECIPES[mode]:
                for look in A.LOOKS[mode]:
                    p = self.make(mode, recipe, look)
                    self.assertEqual(p["totalFrames"], 240)
                    self.assertEqual(C.load(self.d, p["id"]), p)
                    self.assertIn(A.LOOKS[mode][look], A.direction(p,p["beats"][0]))

    def test_alternates(self):
        p = self.make()
        for cut in A.CUTS:
            alt = C.generate(self.d, dict(sourcePlan=p["id"], revision=0, cut=cut))
            self.assertNotEqual(alt["id"],p["id"])
            self.assertEqual(alt["totalFrames"],240)
            self.assertEqual(C.load(self.d,p["id"]),p)

    def test_frame_and_revision(self):
        p = self.make()
        self.assertEqual((p["beats"][5]["startFrame"],p["beats"][5]["frames"]), (132,2))
        patch = dict(revision=0, beats=[dict(n=5, frames=25, exposure=1)])
        r = C.update(self.d,p["id"],patch)
        self.assertEqual((r["totalFrames"],r["beats"][5]["startFrame"]), (241,133))
        self.assertRaises(SystemExit,C.update,self.d,p["id"],patch)
        for value in [0,-1,1.5,True,721]:
            self.assertRaises(SystemExit,C.update,self.d,p["id"],dict(revision=1,beats=[dict(n=1,frames=value)]))
        self.assertEqual(C.load(self.d,p["id"]),r)

    def test_preserve_and_apply(self):
        for mode in A.LOOKS:
            p = self.make(mode)
            original = {sid:Path(shots._cpath(self.d,sid)).read_bytes() for sid in shots._index(self.d)["order"]}
            ids = C.apply(self.d,p["id"])["added"]
            self.assertEqual(len(ids),9)
            self.assertRaises(SystemExit,C.apply,self.d,p["id"])
            for sid, raw in original.items():
                self.assertEqual(Path(shots._cpath(self.d,sid)).read_bytes(),raw)
            for sid in ids:
                shot=shots._contract(self.d,sid)
                self.assertIn(A.LOOKS[mode][p["look"]],shot["action"])
                self.assertEqual(shot["generation"]["duration"],3)

    def test_existing_mode(self):
        p=C.generate(self.d,dict(type="fight",scene=1,side_a=["Mara"],side_b=["Dov"]))
        self.assertNotIn("animation",p)
        self.assertEqual(len(p["beats"]),8)
        self.assertEqual(len(C.apply(self.d,p["id"])["added"]),8)

    def test_decoded_impact(self):
        import shutil
        import subprocess
        from PIL import Image
        ff = shutil.which("ffmpeg")
        if not ff:
            self.skipTest("ffmpeg required for decoding")
        drawings = []
        for i in range(9):
            path = Path(self.d) / f"board{i}.png"
            Image.new("RGB",(160,90),(25*i,)*3).save(path)
            drawings.append([str(path)])
        movie = A.board_movie(self.d,self.make(),drawings)
        raw = subprocess.check_output([ff,"-v","error","-i",movie["path"],"-vf","scale=1:1",
                                       "-pix_fmt","rgb24","-f","rawvideo","-"])
        self.assertEqual(len(raw),240*3)
        self.assertEqual([round(raw[i*3]/25) for i in range(131,135)], [4,5,5,6])
