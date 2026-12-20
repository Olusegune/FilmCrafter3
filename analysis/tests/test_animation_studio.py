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

    def test_relocation_and_corruption(self):
        import shutil
        from PIL import Image
        src = Path(self.d,"original.png")
        Image.new("RGB",(64,64),"navy").save(src)
        p = self.make("cartoon")
        names = A.import_drawings(self.d,[str(src)]*2)
        self.assertEqual(names[0],names[1])
        src.unlink()
        for beat in p["beats"]:
            beat["drawings"] = names[:1]
        dest = Path(self.d).with_name("relocated")
        shutil.copytree(self.d,dest)
        paths = A.drawings_for(dest,p)
        self.assertTrue(Path(paths[0][0]).is_relative_to(dest))
        Path(paths[0][0]).write_bytes(b"damage")
        self.assertRaises(SystemExit,A.drawings_for,dest,p)
        p["beats"][0]["drawings"]=["../film.json"]
        self.assertRaises(SystemExit,A.drawings_for,dest,p)

    def test_effects_and_style(self):
        raw = bytes(960*540*3)
        self.assertEqual(raw,A.effect_frame(raw,"Shock ring",0,2,0))
        for effect in ["Shock ring","Speed lines","Surprise rays"]:
            self.assertNotEqual(raw,A.effect_frame(raw,effect,0,2,60))
        for mode in A.LOOKS:
            p = self.make(mode)
            A.set_style(self.d,p)
            A.set_style(self.d,p)
            self.assertEqual(bible.load(self.d)["style"]["notes"].count("[Animation look]"),1)
            ch = dict(n=2,pose="lunge",expression="grin",timing="Overshoot",energy=85,effect="Speed lines",movement="orbit")
            p = C.update(self.d,p["id"],dict(beats=[ch],revision=0))
            s = C.apply(self.d,p["id"])["added"][1]
            c = shots._contract(self.d,s)
            for phrase in ("lunge","grin","Overshoot","85","Speed lines"):
                self.assertIn(phrase,c["action"])
            self.assertEqual(c["camera"]["movement"],"orbit")

    def test_timeline_review_commit_undo_and_protection(self):
        from filmcrafter_engine import grading as G, safeio, editing as E
        p = C.apply(self.d,self.make()["id"])["plan"]
        rd = str(Path(self.d,"render"))
        ids = ["opening",*p["applied"],"closing"]
        rows = [dict(id=s,start=i*3,end=(i+1)*3) for i,s in enumerate(ids)]
        def save(name,data):
            safeio.write_json(str(Path(rd,name+".json")),data)
        save("production", dict(scenes=[dict(number=1,shots=rows)]))
        save("songmap",dict(duration=len(ids)*3))
        save("soundtrack",dict(kind="file"))
        self.assertRaises(SystemExit,A.conform,self.d,p)
        save("soundtrack",dict(kind="silence"))
        save("voiceover",dict(shots={"closing":[dict(seconds=2)]}))
        self.assertRaises(SystemExit,A.conform,self.d,p)
        save("voiceover",dict(shots={}))
        review = A.conform(self.d,p)
        self.assertFalse(E.current(rd)[1])
        self.assertRaises(SystemExit,A.conform,self.d,p,"expired")
        A.conform(self.d,p,review["token"])
        self.assertRaises(SystemExit,A.conform,self.d,p,review["token"])
        cut = E._view(E.current(rd)[0])
        clips = cut["tracks"][0]["clips"]
        self.assertEqual(cut["length_s"],16)
        self.assertEqual((clips[6]["start_frame"],clips[6]["frames"]),(72+132,2))
        self.assertEqual(clips[-1]["start_frame"],72+240)
        G.undo(rd)
        self.assertFalse(E.current(rd)[1])
        G.redo(rd)
        self.assertEqual(E._view(E.current(rd)[0]),cut)

    def test_group_dialogue_and_drawing_holds(self):
        from PIL import Image
        import json
        p = C.generate(self.d,dict(animation="cartoon",look="Storybook",recipe="Delayed gravity",
                                  scene=1,side_a=["Mara","Ola"],side_b=["Dov","Kai"]))
        self.assertEqual(len(p["people"]),4)
        files=[]
        for i in range(3):
            f=Path(self.d,f"drawing{i}.png")
            Image.new("RGB",(64,64),(i*100,0,0)).save(f)
            files.append(str(f))
        args = ["attach",self.d,"--data",json.dumps(dict(id=p["id"],revision=0,n=1,files=files))]
        self.assertEqual(C.main(args),0)
        self.assertEqual(C.main(args),1)
        change=dict(n=1,speaker="Ola",line="Wait for it!",drawingStarts=[0,5,11])
        p=C.update(self.d,p["id"],dict(revision=1,beats=[change]))
        self.assertEqual(p["beats"][0]["drawingStarts"],[0,5,11])
        for bad in ([0,3,3],[0,3],[1,3,4],[0,4,55]):
            self.assertRaises(SystemExit,C.update,self.d,p["id"],dict(revision=2,beats=[dict(n=1,drawingStarts=bad)]))
        p=C.apply(self.d,p["id"])["plan"]
        c=shots._contract(self.d,p["applied"][0])
        self.assertEqual(c["dialogue"][0]["speaker"],"Ola")
        self.assertEqual(len(c["characters"]),4)
        alt = A.alternate(p,"Comedy")
        self.assertEqual(alt["sourceShots"],p["applied"])
        self.assertEqual(alt["applied"],[])
