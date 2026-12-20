"""Local animation beat plans. Board exposure and generation length are independent."""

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
    plan.update(animation=mode, look=look, recipe=recipe, prop=prop, fps=24, revision=0,
                cut="Original", outcome="draw", warnings=[], people=[a, b],
                geography=f"{a} on screen left, {b} on screen right. Maintain the axis.")
    plan["request"] = dict(type="fight", scene=plan["scene"], side_a=[a], side_b=[b],
                           animation=mode, look=look, recipe=recipe, prop=prop, place=plan["place"])
    beats = []
    for i, (title, side, frame, length, cue, line) in enumerate(ANIME if mode == "anime" else CARTOON):
        text = RECIPES[mode][recipe].get(i, line).format(a=a, b=b, prop=prop)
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
    return f"{plan['animation'].title()} animation. {style}. {motion}. {beat['text']}"


def alternate(plan, cut):
    """Make a new editorial version. Leave the source and its chosen takes alone."""
    import copy
    if not plan.get("animation") or cut not in CUTS:
        raise SystemExit("Select an animation plan and cut.")
    result = copy.deepcopy(plan)
    result.update(parent=plan["id"], cut=cut, applied=[], status="draft", revision=0)
    for beat in result["beats"]:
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
                    for i, path in enumerate(paths):
                        if i * beat["exposure"] >= beat["frames"]:
                            raise SystemExit("Too many drawings for this exposure.")
                        if not os.path.isfile(path) or Path(path).suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp"):
                            raise SystemExit("Select a local PNG, JPG or WebP drawing.")
                        with Image.open(path, formats=["PNG", "JPEG", "WEBP"]) as im:
                            frame = ImageOps.pad(ImageOps.exif_transpose(im).convert("RGB"), (960, 540)).tobytes()
                        count = beat["exposure"] if i < len(paths)-1 else beat["frames"]-i*beat["exposure"]
                        for _ in range(count):
                            proc.stdin.write(frame)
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
