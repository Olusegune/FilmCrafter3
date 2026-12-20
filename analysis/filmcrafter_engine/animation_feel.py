"""How an animated film FEELS to move: real settings for the things an animator tunes, kept apart from what happens.

A plan (animation_studio.py) says what happens in nine beats. The `feel` of a plan says how it moves:

  feel = {"personality": "Bouncy" | ..., "cadence": 1|2|3,
          "squash": 0-3, "anticipation": 0-3, "overshoot": 0-3, "smear": 0-3, "comic_pause": 0-3, "face": 0-3}

Each control is 0 (off), 1 (light), 2 (clear) or 3 (strong). A personality is only a starting set of those numbers; every number can then be changed on its own. Nothing here is guessed or
sent anywhere: the settings change the words a drawing or video model is given, and two of them change numbers the film really uses:

  cadence      one drawing every 1, 2 or 3 frames (on ones, twos or threes): it is the exposure of every beat, so the board movie and the timeline follow it.
  comic_pause  extra held frames on the reaction and insert beats (a take, a stare, a reveal): 3 frames per step. Taking it back off restores the beat's own length. A length the
               person types in for a beat is theirs and is never overwritten.

Per beat (all optional): `stance` (attack, defence, counter, recovery), `pace` (slow, hold, accelerate) and `walk` (a walk cycle by name). `suggest_pacing` proposes a pace for each beat of the
standard nine from what the beat is; it changes nothing until `apply_pacing` is called.
"""
from __future__ import annotations

LEVELS = ("Off", "Light", "Clear", "Strong")
CADENCES = {1: "on ones (smooth, every frame drawn)", 2: "on twos (a new drawing every second frame, the classic look)", 3: "on threes (a stepped, limited look)"}
PAUSE_FRAMES = 3                                  # held frames added per step of comic pause
PAUSE_KINDS = ("reaction", "insert")

CONTROLS = {
    "squash": ("Squash and stretch", ["", "a little squash and stretch on landings and jumps", "clear squash and stretch: bodies flatten on impact and stretch in fast motion",
                                    "strong, rubbery squash and stretch: bodies flatten and stretch far past realistic, keeping their volume"]),
    "anticipation": ("Anticipation", ["", "a short preparing move before each action", "a clear wind-up in the opposite direction before each action",
                                    "a big, held wind-up before each action, the pose coiled before it releases"]),
    "overshoot": ("Overshoot and settle", ["", "a small overshoot, then settle", "a clear overshoot past the final pose, then settle back",
                                         "a big overshoot that wobbles several times before it settles"]),
    "smear": ("Smear frames", ["", "a motion smear on the fastest frame only", "smear frames on fast moves: the limb or object is stretched along its path",
                              "strong smear frames and multiples on fast moves, the drawing stretched across its whole path"]),
    "comic_pause": ("Comic pauses", ["", "a beat of stillness before a joke lands", "a clear held pause before and after the punchline",
                                   "a long deadpan hold, everyone frozen, before the next move"]),
    "face": ("Face deformation", ["", "slightly stretched, expressive faces", "faces that stretch and squash with the emotion: wide eyes, big mouths",
                                "extreme face deformation: eyes bulge, jaws drop, features spring far off the face and back"]),
}

PERSONALITIES = {
    "Snappy": dict(cadence=2, squash=1, anticipation=2, overshoot=1, smear=2, comic_pause=0, face=1),
    "Bouncy": dict(cadence=2, squash=3, anticipation=2, overshoot=3, smear=1, comic_pause=1, face=2),
    "Rubbery": dict(cadence=1, squash=3, anticipation=1, overshoot=2, smear=3, comic_pause=1, face=3),
    "Deadpan": dict(cadence=3, squash=0, anticipation=1, overshoot=0, smear=0, comic_pause=3, face=1),
    "Frantic": dict(cadence=1, squash=2, anticipation=1, overshoot=2, smear=3, comic_pause=0, face=3),
    "Gentle": dict(cadence=2, squash=1, anticipation=2, overshoot=1, smear=0, comic_pause=1, face=1),
}

STANCES = {"Attack": "this is an attack: the weight drives forward into the move",
           "Defence": "this is a defence: the weight sets back and the guard is up",
           "Counter": "this is a counter: the attacker's own force is turned against them",
           "Recovery": "this is the recovery: the body resets its balance and breathes"}
PACES = {"Slow": "slow, drawn-out timing with the move stretched over more frames",
         "Hold": "hold the pose still for a beat, no drift",
         "Accelerate": "start slow and accelerate sharply, the last frames fastest"}
WALKS = {"Walk": "an even walk cycle", "Sneak": "a low, slow sneaking walk cycle, weight on the toes", "Strut": "a proud strut, chest out, exaggerated hip swing",
         "March": "a stiff march, arms swinging straight", "Run": "a running cycle with a lean and a flight phase", "Skip": "a light skipping cycle with a bounce",
         "Tiptoe": "an on-tiptoe walk, arms balancing", "Limp": "a limping walk cycle, weight favouring one leg"}

# what each of the standard nine beats is for, by title, and so what pace it wants
SUGGESTED_PACE = {"Anticipation": "Slow", "Wind-up": "Slow", "Wait": "Slow", "The tell": "Slow", "Setup": "Slow",
                  "Rush": "Accelerate", "Toss": "Accelerate", "Drop": "Accelerate", "Counter": "Accelerate",
                  "Impact": "Hold", "Reveal": "Hold", "Recognition": "Hold", "Deadpan": "Hold", "Stillness": "Hold", "Double take": "Hold"}


def _level(v, name):
    if type(v) is not int or not 0 <= v <= 3:
        raise SystemExit(f"{CONTROLS[name][0]} is a number from 0 to 3.")
    return v


def clean(feel) -> dict:
    """The settings, checked. An unknown personality or an out-of-range number is refused; a personality alone fills in its own numbers."""
    if not isinstance(feel, dict):
        raise SystemExit("The feel of the film is a set of settings.")
    out: dict = {}
    pers = feel.get("personality")
    if pers not in (None, ""):
        if pers not in PERSONALITIES:
            raise SystemExit("Choose an Animation Personality from the list.")
        out.update(PERSONALITIES[pers])
        out["personality"] = pers
    for k in CONTROLS:
        if k in feel:
            out[k] = _level(feel[k], k)
            if pers and out[k] != PERSONALITIES[pers][k]:
                out["personality"] = "Custom"                              # changed after the preset: no longer exactly that personality
    if "cadence" in feel:
        if type(feel["cadence"]) is not int or feel["cadence"] not in CADENCES:
            raise SystemExit("Cadence is on ones, twos or threes.")
        out["cadence"] = feel["cadence"]
        if pers and out["cadence"] != PERSONALITIES[pers]["cadence"]:
            out["personality"] = "Custom"
    for k in CONTROLS:
        out.setdefault(k, 0)
    out.setdefault("cadence", 2)
    out.setdefault("personality", "Custom")
    return out


def words(plan: dict, beat: dict) -> list[str]:
    """The movement direction for one beat: what the film's settings and the beat's own stance, pace and walk ask for, in the order a model reads best. [] when nothing is set."""
    out: list[str] = []
    feel = plan.get("feel") or {}
    for k, (name, lines) in CONTROLS.items():
        lvl = feel.get(k, 0)
        if not lvl:
            continue
        if k == "comic_pause" and beat.get("kind") not in PAUSE_KINDS:
            continue                                                       # a comic pause belongs to the reactions and reveals
        if k == "face" and beat.get("kind") in ("establish", "insert"):
            continue                                                       # no face to deform in a wide or an object shot
        out.append(lines[lvl])
    if beat.get("stance") in STANCES:
        out.append(STANCES[beat["stance"]])
    if beat.get("pace") in PACES:
        out.append(PACES[beat["pace"]])
    if beat.get("walk") in WALKS:
        out.append(WALKS[beat["walk"]])
    if feel.get("cadence") == 3:
        out.append("limited animation: held drawings with crisp changes")
    return out


def apply_feel(plan: dict, feel: dict) -> dict:
    """Set the film's feel and make its two real effects: every beat's exposure follows the cadence, and comic pauses hold the reaction beats. Returns the plan (the caller recalculates and saves)."""
    f = clean(feel)
    plan["feel"] = f
    for b in plan["beats"]:
        b["exposure"] = f["cadence"]
        base = b.setdefault("feelBase", b["frames"])
        hold = f["comic_pause"] * PAUSE_FRAMES if b.get("kind") in PAUSE_KINDS else 0
        b["frames"] = base + hold
        if hold == 0:
            b.pop("feelBase", None)
    return plan


def suggest_pacing(plan: dict) -> list[dict]:
    """A pace for each beat of the standard nine, from what the beat is. Nothing is changed."""
    return [{"n": b["n"], "title": b["title"], "pace": SUGGESTED_PACE.get(b["title"], ""), "now": b.get("pace", "")} for b in plan["beats"]]


def apply_pacing(plan: dict) -> dict:
    for s in suggest_pacing(plan):
        b = next(x for x in plan["beats"] if x["n"] == s["n"])
        if s["pace"]:
            b["pace"] = s["pace"]
        else:
            b.pop("pace", None)
    return plan


def options() -> dict:
    """What the screen offers."""
    return {"levels": list(LEVELS), "controls": [{"id": k, "name": v[0], "words": v[1]} for k, v in CONTROLS.items()],
            "personalities": {k: dict(v) for k, v in PERSONALITIES.items()}, "cadences": {str(k): v for k, v in CADENCES.items()},
            "stances": list(STANCES), "paces": list(PACES), "walks": list(WALKS), "pause_frames": PAUSE_FRAMES}
