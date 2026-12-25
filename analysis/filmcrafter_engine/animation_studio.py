"""Local animation beat plans. Board exposure and generation length are independent."""
import os

LOOKS = {'anime': {'Classic Cel': 'Clean contours, two painted shadow values, saturated skies',
    'Cinematic': 'Delicate rim light, painted clouds, layered atmospheric depth',
    'Shonen Action': 'Angular silhouettes, tapered speed strokes, fiery contrast',
    'Dark Fantasy': 'Engraved details, cool moonlight, heavy shadow masses',
    'Seinen Ink': 'Natural proportions, fine crosshatching, muted earth tones',
    'Supernatural': 'Violet energy spill, sharp electric contours, luminous edges',
    'Mecha': 'Hard surface panel lines, mechanical highlights, precise perspective',
    'Cyberpunk': 'Neon reflections, wet surfaces, magenta and cyan separation',
    'Samurai Ink': 'Dry brush edges, spare negative space, single vermilion accent',
    'Martial Arts': 'Readable silhouettes, clean arcs, earthy outdoor palette',
    'Retro Cel': 'Analog grain, warm painted skies, crisp cel shadow edges',
    'Expressive Motion': 'Elastic lines of action, flying accents, asymmetrical shapes',
    'Watercolor': 'Granulated pigment, soft washes and reserved whites',
    '3D Cel': 'Sculpted volumes, graphic terminators, drawn contour lines',
    'Hybrid 2D/3D': 'Drawn foreground characters, dimensional backgrounds, lens depth',
    'Afrofuturist': 'Indigo shadows, intricate gold geometry and radiant metal accents'}, 'cartoon': {'Rubber Hose': 'flexible curved limbs, rhythmic bends',
    'Golden Age': 'broad theatrical silhouettes, painted backgrounds',
    'Classic Cel': 'clean ink and two-tone cel shadows',
    'Vintage Technicolor': 'saturated primaries and soft grain',
    'Bold Graphic': 'heavy contours and simple graphic fills',
    'Geometric': 'angular forms and sharply blocked shadows',
    'Rounded Family': 'soft silhouettes and inviting warm colors',
    'Contemporary Sitcom': 'restrained gestures and dry reaction poses',
    'Preschool': 'large friendly shapes and gentle contrast',
    'Educational': 'clear staging and readable gestures',
    'Storybook': 'hand-painted edges and layered gouache',
    'Crayon and Chalk': 'waxy marks and paper grain',
    'Watercolor': 'granulated washes and reserved whites',
    'Ink and Wash': 'expressive brush lines, sparse color',
    'Paper Cutout': 'layered paper edges and shallow shadows',
    'Sketchbook': 'lively pencil contours and construction lines',
    'Superhero': 'heroic diagonals and dynamic perspective',
    'Comic Book': 'halftone shadows, graphic ink accents',
    'Fantasy Adventure': 'ornamental linework and painted scenery',
    'Science Fiction': 'graphic technology shapes and luminous accents',
    'African Folktale': 'textile rhythms and earth-pigment colors',
    'Afrofuturist': 'geometric silhouettes and indigo gold contrast',
    'Mid-Century Modern': 'abstract backgrounds and flat color blocks',
    'Minimalist Vector': 'economical lines and simple color planes'}}

# phase, actor, framing, exposure, cue, action
ANIME = [
    ("Face-off", "", "wide", 48, "Distant wind", "{a} stands left, facing {b} on the right."),
    ("The tell", "b", "extreme close-up", 18, "Breath in", "{b} narrows their eyes toward the left."),
    ("Anticipation", "", "insert", 18, "Pebble rattle", "Loose stones tremble and lift."),
    ("Rush", "a", "wide", 24, "Footfalls", "{a} springs toward screen right, a sweeping arc of motion."),
    ("Counter", "b", "medium", 24, "Rising tone", "{b} extends a palm left. A gravity ripple spreads."),
    ("Impact", "", "wide", 2, "Bass hit", "Hold one graphic silhouette drawing of the pressure wave, no flicker."),
    ("Reversal", "a", "wide", 34, "Air rush", "{a} floats backward to the left, then descends."),
    ("Recognition", "a", "close-up", 24, "Breath out", "{a} registers the reversal, held reaction."),
    ("Stillness", "", "wide", 48, "Wind returns", "{a} lands safely on the left. {b} lowers their hand."),
]
CARTOON = [
    ("Setup", "a", "medium", 48, "Pizzicato", "{a} confidently presents a {prop} while {b} watches."),
    ("Wind-up", "a", "wide", 18, "Spring creak", "{a} crouches low, drawing the {prop} down."),
    ("Toss", "a", "wide", 10, "Slide whistle", "{a} tosses the {prop} straight up, out of view."),
    ("Wait", "b", "close-up", 36, "Room tone", "{b} watches the sky in complete silence."),
    ("Double take", "a", "close-up", 14, "Two plucks", "{a} glances down, then snaps their gaze upward."),
    ("Reveal", "", "insert", 28, "Tiny squeak", "The {prop} hangs impossibly still overhead."),
    ("Drop", "a", "medium", 6, "Soft pop", "The {prop} lands on the head of {a}."),
    ("Deadpan", "b", "close-up", 32, "One cricket", "{b} blinks once. Hold the stare."),
    ("Button", "a", "wide", 48, "Final chord", "{a} bows with the {prop} balanced on their head."),
]
RECIPES = {
    "anime": {"Gravity reversal": {}, "Energy clash": {
        2: "Two ribbons of light converge.", 3: "{a} sends a bright arc toward the right.",
        4: "{b} redirects the arc left with a sweeping hand."},
        "Aerial duel": {0: "{a} hovers left and {b} right, high above the roof.",
                       3: "{a} dives toward the right, clouds streaming behind."}},
    "cartoon": {"Delayed gravity": {}, "Boomerang": {
        2: "{a} throws the {prop} offscreen right.", 3: "{b} watches it disappear to the right.",
        5: "The {prop} curves back from the right and descends."},
        "Spring surprise": {1: "{a} compresses a spring under the {prop}.",
                            2: "The spring launches the {prop} straight up."}}
}
CUTS = {"Original": {}, "Kinetic": {0: -12, 3: -4, 6: 4, 8: 12},
        "Cinematic": {0: 12, 3: -3, 4: -4, 7: -5},
        "Comedy": {1: -6, 3: 12, 8: -6}}


def recalc(plan):
    cursor = 0
    for beat in plan["beats"]:
        n = beat["frames"]
        if type(n) is not int or not 1 <= n <= 720:
            raise SystemExit("Choose 1 to 720 frames.")
        marks = beat.get("drawingStarts",[])
        if marks and (not isinstance(marks,list) or len(marks)!=len(beat.get("drawings",[])) or
                      any(type(x)!=int for x in marks) or marks!=sorted(set(marks)) or marks[0]!=0 or marks[-1]>=n):
            raise SystemExit(f"Beat {beat['n']} needs one increasing start per drawing, from zero to {n-1}.")
        beat["startFrame"] = cursor
        cursor += n
    plan["totalFrames"] = cursor
    plan["seconds"] = round(cursor / 24, 3)
    return plan


def build(plan, request):
    mode = request["animation"]
    look = request.get("look")
    recipe = request.get("recipe")
    if mode not in LOOKS or look not in LOOKS[mode] or recipe not in RECIPES[mode]:
        raise SystemExit("Choose a supported animation look and sequence.")
    a, b = plan["sides"]["a"][0], plan["sides"]["b"][0]
    prop = " ".join(str(request.get("prop") or "").split())[:50] or "pancake"
    left, right = plan["sides"]["a"], plan["sides"]["b"]
    plan.update(animation=mode, look=look, recipe=recipe, prop=prop, fps=24, revision=0,
                cut="Original", outcome="draw", warnings=[], people=left+right,
                geography=f"{', '.join(left)} on screen left, {', '.join(right)} on screen right. Maintain the axis.")
    plan["request"] = dict(type="fight", scene=plan["scene"], side_a=left, side_b=right,
                           animation=mode, look=look, recipe=recipe, prop=prop, place=plan["place"])
    beats = []
    for i, (title, side, frame, length, cue, line) in enumerate(ANIME if mode == "anime" else CARTOON):
        text = RECIPES[mode][recipe].get(i, line).format(a=a, b=b, prop=prop)
        if i in (0, 3, 6, 8) and len(left+right)>2:
            if left[1:]:
                text += " " + ", ".join(left[1:]) + " cover the left flank behind " + a + "."
            if right[1:]:
                text += " " + ", ".join(right[1:]) + " hold the right flank behind " + b + "."
        kind = ("establish" if i == 0 else "aftermath" if i == 8 else "insert" if frame == "insert"
                else "reaction" if "close" in frame else "action")
        beats.append(dict(n=i+1, phase=title, kind=kind, title=title, text=text, actor={"a": a, "b": b}.get(side),
                          momentum="even", sound=cue, seconds=3, frames=length, exposure=2,
                          framing=frame, movement="tracking" if i == 3 and mode == "anime" else "locked off",
                          angle="low" if i == 3 and mode == "anime" else "eye level",
                          lens="wide (24mm)" if frame=="wide" else "normal (35mm)",
                          carrying="Keep costume and prop continuity."))
    plan["beats"] = beats
    return recalc(plan)


def direction(plan, beat):
    style = LOOKS[plan["animation"]][plan["look"]]
    motion = "Clear arcs and graphic impact poses" if plan["animation"] == "anime" else "Anticipation, squash and stretch, then settle"
    cues = [beat.get("pose"),beat.get("expression"),beat.get("timing")]
    if beat.get("effect") and beat["effect"]!="None" and beat.get("energy",60):
        cues.append(beat["effect"])
    if "energy" in beat:
        cues.append(f"Motion intensity {beat['energy']}/100")
    from . import animation_feel as F
    return f"{plan['animation'].title()} animation. {style}. {motion}. " + ". ".join(filter(None,cues+F.words(plan,beat)+[beat["text"]]))


def alternate(plan, cut):
    """Make a new editorial version. Leave the source and its chosen takes alone."""
    import copy
    if not plan.get("animation") or cut not in CUTS:
        raise SystemExit("Select an animation plan and cut.")
    result = copy.deepcopy(plan)
    if plan.get("applied"):
        result["sourceShots"] = list(plan["applied"])
    result.update(parent=plan["id"], cut=cut, applied=[], status="draft", revision=0)
    for beat in result["beats"]:
        beat.pop("feelBase", None)                          # a held pause is part of the beat's length from here on
        original = beat.setdefault("baseFrames", beat["frames"])
        beat["frames"] = original + CUTS[cut].get(beat["n"] - 1, 0)
    return recalc(result)


def board_movie(directory, plan, drawings):
    """Encode exact exposures from user-selected local drawings, without generation."""
    import os
    import shutil
    import subprocess
    import uuid
    from pathlib import Path
    from PIL import Image, ImageOps
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        exe = get_ffmpeg_exe()
    except ImportError:
        exe = shutil.which("ffmpeg")
    if not exe:
        raise SystemExit("Install the FilmCrafter media tools first.")
    if not plan.get("animation") or not isinstance(drawings, list) or len(drawings) != len(plan["beats"]):
        raise SystemExit("Assign drawings to each beat before export.")
    recalc(plan)
    folder = Path(directory) / "choreography" / "previews"
    folder.mkdir(parents=True, exist_ok=True)
    output = folder / ("boards-" + uuid.uuid4().hex + ".mp4")
    args = [exe, "-nostdin", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", "960x540", "-r", "24", "-i", "-", "-an", "-c:v", "libx264",
            "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "17", str(output)]
    try:
        with subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL) as proc:
            try:
                for beat, paths in zip(plan["beats"], drawings):
                    if not isinstance(paths, list) or not 1 <= len(paths) <= 48:
                        raise SystemExit("Choose 1–48 drawings per beat.")
                    starts = beat.get("drawingStarts") or [i*beat["exposure"] for i in range(len(paths))]
                    for i, path in enumerate(paths):
                        if starts[i] >= beat["frames"]:
                            raise SystemExit("Too many drawings for this exposure.")
                        if not os.path.isfile(path) or Path(path).suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp"):
                            raise SystemExit("Select a local PNG, JPG or WebP drawing.")
                        with Image.open(path, formats=["PNG", "JPEG", "WEBP"]) as im:
                            frame = ImageOps.pad(ImageOps.exif_transpose(im).convert("RGB"), (960, 540)).tobytes()
                        count = (starts[i+1] if i+1<len(paths) else beat["frames"]) - starts[i]
                        for j in range(count):
                            proc.stdin.write(effect_frame(frame, beat.get("effect"), starts[i]+j,
                                                          beat["frames"], beat.get("energy",60)))
                proc.stdin.close()
                if proc.wait(timeout=90):
                    raise SystemExit("Board export failed. Check space and the media tools.")
            finally:
                if proc.poll() is None:
                    proc.kill()
    except BaseException:
        output.unlink(missing_ok=True)
        raise
    return dict(path=str(output), frames=plan["totalFrames"])


def import_drawings(d, paths):
    """Store validated originals by content. Failed batches never replace the saved list."""
    import hashlib
    import io
    from pathlib import Path
    from PIL import Image
    from . import safeio
    if not isinstance(paths, list) or len(paths) > 48:
        raise SystemExit("Choose at most 48 drawings.")
    folder = Path(d, "choreography", "drawings")
    folder.mkdir(parents=True, exist_ok=True)
    if not folder.resolve().is_relative_to(Path(d).resolve()):
        raise SystemExit("Unsafe drawing folder.")
    out = []
    for item in paths:
        if not isinstance(item, str) or not Path(item).is_file():
            raise SystemExit("Missing drawing.")
        with open(item, "rb") as src:
            data = src.read(25*1024*1024+1)
        if len(data) > 25*1024*1024:
            raise SystemExit("Drawing exceeds 25 MB.")
        try:
            with Image.open(io.BytesIO(data), formats=["PNG","JPEG","WEBP"]) as im:
                if im.width*im.height > 32000000 or getattr(im,"is_animated",False):
                    raise SystemExit("Use a still drawing up to 32 megapixels.")
                suffix = {"JPEG":"jpg","PNG":"png","WEBP":"webp"}[im.format]
                im.load()
        except (OSError, Image.DecompressionBombError, ValueError) as e:
            raise SystemExit("Unreadable drawing.") from e
        name = hashlib.sha256(data).hexdigest()+"."+suffix
        dest = folder / name
        if dest.is_symlink():
            raise SystemExit("Unsafe drawing path.")
        if not dest.exists() or dest.read_bytes() != data:
            safeio._swap_in(str(dest), data)
        out.append(name)
    return out


def drawings_for(d, plan):
    import re
    import hashlib
    from pathlib import Path
    folder = Path(d,"choreography","drawings")
    result = []
    for b in plan["beats"]:
        paths = []
        for name in b.get("drawings", []):
            if not re.fullmatch(r"[0-9a-f]{64}\.(png|jpg|webp)", name):
                raise SystemExit("Invalid drawing reference.")
            f = folder / name
            if (not f.resolve().is_relative_to(Path(d).resolve()) or not f.is_file() or
                    f.stat().st_size > 25*1024*1024 or hashlib.sha256(f.read_bytes()).hexdigest()!=name[:64]):
                raise SystemExit(f"Replace missing or damaged drawings for beat {b['n']}.")
            paths.append(str(f))
        result.append(paths)
    return result


def _ripple_map(cuts):
    """cuts: [(old_start, old_end)] spans taken out of the film, in order. Returns f(t): where an old time lands once they are gone (a time inside a span lands at its start)."""
    def f(t):
        out = t
        for a, b in cuts:
            if t >= b:
                out -= b - a
            elif t > a:
                out -= t - a
        return out
    return f


def conform(d, plan, token=None):
    """Preview or commit the nine beats' timing as one ripple trim. Works on the unedited picture track and on a film that was already edited:
    the shots after a trim move up together with every marker, range and cutaway that sits after it, and what cannot move safely is refused with a plain reason."""
    import hashlib
    import json
    import os
    from . import sequence_derive as D, grading as G, safeio, sequence as Q
    rd = os.path.join(d,"render")
    ids = plan.get("applied") or plan.get("sourceShots", [])
    if not ids or len(ids)!=len(plan["beats"]) or len(set(ids))!=len(ids):
        raise SystemExit("Add the shots and sync the film first.")
    state = G.load(rd)
    stored = Q.clean(state["_extra"].get("sequence"))
    seq = Q.copy_of(stored) if stored else D.derive(rd)
    clips = Q.video(seq)["clips"]
    shots = [c["shot"] for c in clips]
    if any(shots.count(s)!=1 for s in ids):
        raise SystemExit("A shot of this animation is missing, repeated or cut in two on the timeline. Put it back as one clip first.")
    if shots[shots.index(ids[0]):][:len(ids)]!=ids:
        raise SystemExit("Sync the film with the nine shots in order.")
    first = shots.index(ids[0])
    audio = safeio.read_json(os.path.join(rd,"soundtrack.json"), {})
    voices = safeio.read_json(os.path.join(rd,"voiceover.json"), {}).get("shots",{})
    if audio.get("kind")!="silence" or any(voices.get(s) for s in shots[first:]):
        raise SystemExit("This edit could move recorded audio. Conform before adding sound.")
    ft = D.FPS.frame_ticks
    offset = 0
    review = []
    cuts = []
    for i,c in enumerate(clips):
        c["start"] -= offset
        if first <= i < first+len(ids):
            b = plan["beats"][i-first]
            target = b["frames"] * ft
            if target>c["duration"]:
                raise SystemExit(f"Beat {b['n']} exceeds its source. Shorten it or supply a longer take.")
            review.append(dict(shot=c["shot"], start=c["start"]//ft, before=c["duration"]//ft, frames=b["frames"]))
            if c["duration"]>target:
                cuts.append((c["start"]+offset+target, c["start"]+offset+c["duration"]))   # in the old timeline
            offset += c["duration"]-target
            c["duration"] = target
    where = _ripple_map(cuts)
    moved = dict(markers=0, ranges=0, cutaways=0)
    for t in seq["tracks"]:
        if t is Q.video(seq):
            continue
        for c in t["clips"]:
            e = c["start"]+c["duration"]
            if any(a<e and c["start"]<b for a,b in cuts):
                raise SystemExit("A cutaway sits over a part that would be trimmed. Move it clear of the nine shots first.")
            if where(c["start"])!=c["start"]:
                moved["cutaways"] += 1
            c["start"] = where(c["start"])
    for m in seq["markers"]:
        if where(m["at"])!=m["at"]:
            moved["markers"] += 1
        m["at"] = where(m["at"])
    for r in seq["ranges"]:
        s2, e2 = where(r["start"]), where(r["end"])
        if (s2,e2)!=(r["start"],r["end"]):
            moved["ranges"] += 1
        if e2<=s2:
            raise SystemExit("A range lies entirely inside a part that would be trimmed. Move or remove it first.")
        r["start"], r["end"] = s2, e2
    seq["length"] -= offset
    try:
        Q.validate(seq)
    except SystemExit as e:
        raise SystemExit("The trimmed film would not be a valid edit: "+str(e))
    stays = dict(overlays=sum(1 for o in __import__("filmcrafter_engine.overlays",fromlist=["x"]).load(rd) if o.get("enabled",True)),
                 captions=bool(__import__("filmcrafter_engine.captions",fromlist=["x"]).load(rd)["enabled"]))
    digest = hashlib.sha256(json.dumps([state["revision"],seq,review],sort_keys=True).encode()).hexdigest()
    if token is not None:
        if token != digest:
            raise SystemExit("The edit changed. Preview again.")
        def change(cur):
            if cur["revision"]!=state["revision"]:
                raise SystemExit("Another edit was saved. Preview again.")
            cur["_extra"]["sequence"] = seq
        G._save(rd,change,"Animation timing "+plan["id"]+" / "+plan["cut"])
    return dict(token=digest, clips=review, shortened=offset//ft, committed=token is not None, edited=bool(stored), moved=moved, stays_put=stays)


def set_style(d, plan):
    from . import bible
    mode, look = plan["animation"], plan["look"]
    key = {"Shonen Action":"shonen", "Seinen Ink":"seinen", "Rubber Hose":"rubber-hose",
           "Comic Book":"comic-book-2d", "Minimalist Vector":"flat-vector", "Ink and Wash":"ink-wash",
           "Watercolor":"watercolor-storybook", "Afrofuturist":"afrofuturist"}.get(look, "anime" if mode=="anime" else "digital-2d")
    import re
    style = bible.load(d)["style"]
    notes = re.sub(r"\s*\[(3D|Live) look\][^\[]*", "", style.get("notes","")).strip()          # switching from Stylized 3D or a live action look takes its note out
    for looks in LOOKS.values():
        for name, desc in looks.items():
            notes = notes.replace("[Animation look] "+name+" — "+desc, "").strip()
    detail = look+" — "+LOOKS[mode][look]
    new_notes = (notes+" [Animation look] "+detail).strip()
    if len(new_notes)>bible.LIMIT:
        raise SystemExit("Shorten the existing style notes first.")
    bible.update_rules(d, {"style":{"look":key,"notes":new_notes}})
    return {"look":look}


def _set_style_3d(d, look, found, tag="3D"):
    """Write a Stylized 3D or live action look into the Bible style: its style id as the look, and a one-line note (replacing an earlier look note of ours)."""
    import re
    from . import bible
    sid, words = found
    style = bible.load(d)["style"]
    notes = style.get("notes", "")
    notes = re.sub(r"\s*\[(Animation|3D|Live) look\][^\[]*", "", notes).strip()
    new_notes = (notes + f" [{tag} look] " + look + " — " + words).strip()
    if len(new_notes) > bible.LIMIT:
        raise SystemExit("Shorten the existing style notes first.")
    bible.update_rules(d, {"style": {"look": sid, "notes": new_notes}})


def effect_frame(frame, effect, index, total, energy):
    import math
    from PIL import Image, ImageDraw
    if not effect or effect == "None" or not energy:
        return frame
    w,h = 960,540
    im = Image.frombytes("RGB",(w,h),frame)
    draw = ImageDraw.Draw(im,"RGBA")
    t = index/max(1,total-1)
    alpha = int(energy*2*(1-.65*t))
    if effect == "Shock ring":
        r = 55+460*t
        draw.ellipse((480-r,270-r,480+r,270+r),outline=(255,238,158,alpha),width=8)
    elif effect == "Energy blast":
        reach = 80+800*min(1, t*1.6)                                       # a beam grows from the left hand side and keeps glowing
        for k, (col, wd) in enumerate((((255,120,40), 70), ((255,200,80), 44), ((255,255,235), 20))):
            draw.rounded_rectangle((60,270-wd//2,60+reach,270+wd//2),radius=wd//2,fill=col+(max(30,alpha-k*20),))
        draw.ellipse((20,270-60,140,270+60),fill=(255,250,220,max(40,alpha)))
    elif effect == "Debris":
        for i in range(28):                                                # fragments thrown out from the centre, falling as time passes
            a = i*2.399963                                                 # the golden angle: spread, never lined up
            dist = 40+(i%7)*38+300*t
            x, y = 480+dist*math.cos(a), 270+dist*math.sin(a)*.6+420*t*t
            size = 6+(i*5)%16
            draw.polygon([(x,y-size),(x+size,y+size*.6),(x-size*.8,y+size*.5)],fill=(120,110,100,min(255,alpha+60)))
    else:
        for i in range(36):
            a = i*math.pi/18
            radius = .54+.12*math.sin(i*37+index*.4)
            def pos(k):
                return (480+580*k*math.cos(a),270+340*k*math.sin(a))
            if effect=="Speed lines":
                draw.line([pos(radius),pos(1.4)],fill=(255,255,255,alpha),width=2+i%4)
            elif effect=="Surprise rays" and i%3==0:
                draw.polygon([pos(radius),pos(.95),(pos(.95)[0]+14,pos(.95)[1]+9)],fill=(255,202,40,alpha))
    return im.tobytes()


# ---- the film's look: chosen once, when the film is made, and read by every later step
# (stored as `film_look` in film.json; not to be confused with a shot's virtual-production mode)

FILM_LOOK_MODES = ("live", "anime", "cartoon", "3d")
FILM_LOOK_NAMES = {"live": "Live action or other", "anime": "Anime", "cartoon": "2D Cartoon", "3d": "Stylized 3D"}
# Stylized 3D is a look for the whole film (written into Rules & style like the drawn ones), not a drawn-animation recipe: it has no nine-beat board plans, because those are for drawn work.
# Each look is one of the app's own 3D styles (styles.json), so the pictures and the Bible use exactly that wording.
LOOKS_3D = ("stylized-3d", "feature-3d", "cel-shaded-3d", "clay-look-3d", "vinyl-toy-3d", "papercraft-3d", "low-poly", "painterly-3d", "cozy-diorama-3d", "anime-3d", "stopmotion-cgi", "semi-real-3d")


def _styles_live() -> dict:
    """The same for the live action looks: every photorealistic style in styles.json."""
    from . import render
    return _styles_named([sid for sid, s in render.styles().items() if isinstance(s, dict) and s.get("family") == "photoreal"])


def _styles_3d() -> dict:
    """{look name: (style id, one line of its words)} for the Stylized 3D looks that exist in styles.json."""
    return _styles_named(LOOKS_3D)


def _styles_named(ids) -> dict:
    from . import render
    styles = render.styles()
    out = {}
    for sid in ids:
        s = styles.get(sid)
        if isinstance(s, dict) and s.get("name"):
            words = str(s.get("prompt") or "").split(". ")[0].strip(" .")
            out[s["name"]] = (sid, words.split(": ", 1)[1] if ": " in words[:60] else words)
    return out


def film_look_options():
    """For the New film screen (no film yet): the modes, and each look with its words. `n` is the look's place in the list, which is also the number of its picture in public/animation/<mode>/. Live action and Stylized 3D looks are the app's own styles, and their `id` names their picture in public/looks/."""
    looks = {m: [{"n": i, "name": n, "words": w} for i, (n, w) in enumerate(LOOKS[m].items())] for m in ("anime", "cartoon")}
    for mode, styles in (("3d", _styles_3d()), ("live", _styles_live())):
        looks[mode] = [{"n": i, "id": sid, "name": n, "words": w} for i, (n, (sid, w)) in enumerate(styles.items())]
    return {"modes": [{"id": m, "name": FILM_LOOK_NAMES[m]} for m in FILM_LOOK_MODES], "looks": looks}


def film_look(d):
    """What this film was set up as: {mode, look, words, applied, name}. A film with nothing chosen is 'live' (the app's ordinary looks), so every older film reads the same as before."""
    from . import safeio
    rec = (safeio.read_json(os.path.join(d, "film.json"), {}) or {}).get("film_look") or {}
    mode, look = rec.get("mode"), rec.get("look")
    if mode == "3d" and look in _styles_3d():
        return {"mode": mode, "look": look, "words": _styles_3d()[look][1], "applied": bool(rec.get("applied")), "name": FILM_LOOK_NAMES[mode]}
    if mode == "live" and look in _styles_live():
        return {"mode": mode, "look": look, "words": _styles_live()[look][1], "applied": bool(rec.get("applied")), "name": FILM_LOOK_NAMES[mode]}
    if mode not in LOOKS or look not in LOOKS[mode]:
        return {"mode": "live", "look": None, "words": "", "applied": True, "name": FILM_LOOK_NAMES["live"]}
    return {"mode": mode, "look": look, "words": LOOKS[mode][look], "applied": bool(rec.get("applied")), "name": FILM_LOOK_NAMES[mode]}


def set_film_look(d, mode, look=None):
    """Choose Anime or 2D Cartoon (and a look) for the whole film. Records the choice, then writes the look into the film's Bible style so Cast, World, Shots and Studio all start from it.
    Choosing 'live' only clears the record: pictures, the Bible and earlier plans are never changed or deleted by switching."""
    import time
    from . import safeio
    if mode not in FILM_LOOK_MODES:
        raise SystemExit("Choose Anime, 2D Cartoon, Stylized 3D, or neither.")
    path = os.path.join(d, "film.json")
    film = safeio.read_json(path, None)
    if not isinstance(film, dict) or "story" not in film:
        raise SystemExit("That isn't a FilmCrafter film.")
    if mode == "live" and not look:
        film.pop("film_look", None)
        safeio.write_json(path, film)
        return {**film_look(d), "note": "The look already written into the Bible stays as it is; change it in Rules & style."}
    if mode in ("live", "3d"):
        listed = _styles_3d() if mode == "3d" else _styles_live()
        look = look or next(iter(listed), None)
        if look not in listed:
            raise SystemExit("Choose one of the looks listed for " + FILM_LOOK_NAMES[mode] + ".")
        film["film_look"] = {"mode": mode, "look": look, "applied": False, "set": int(time.time())}
        safeio.write_json(path, film)
        note = ""
        try:
            _set_style_3d(d, look, listed[look], "3D" if mode == "3d" else "Live")
            film["film_look"]["applied"] = True
            safeio.write_json(path, film)
        except SystemExit as e:
            note = str(e)
        return {**film_look(d), "note": note}
    look = look or next(iter(LOOKS[mode]))
    if look not in LOOKS[mode]:
        raise SystemExit("Choose one of the looks listed for " + FILM_LOOK_NAMES[mode] + ".")
    film["film_look"] = {"mode": mode, "look": look, "applied": False, "set": int(time.time())}
    safeio.write_json(path, film)                                    # the choice is kept first, so a failure below never loses it
    note = ""
    try:
        set_style(d, {"animation": mode, "look": look})
        film["film_look"]["applied"] = True
        safeio.write_json(path, film)
    except SystemExit as e:
        note = str(e)
    return {**film_look(d), "note": note}
