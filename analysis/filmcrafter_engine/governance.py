"""AI governance: one place that says what every AI part of FilmCrafter may do, where it stands in this film, and what each has done.

Three read-only answers (nothing here sends, spends, changes or deletes anything):

  registry   every AI part, in plain words: what it looks at, what leaves this computer and where it goes, what it may change, whether it can spend, how a person stays in charge, how to undo.
             It is a table kept next to the code, and a test refuses a change that adds a module that can queue paid work or talk to a provider without being listed here.
  standing   this film now: the production agreement and the room left in it, the picture-model lock, the Agent Studio's stage, reservations waiting on a decision.
  activity   one timeline of what was requested in this film, newest first: Agent Studio notes and every picture and video job. Each line says what, and the price when one was recorded.
             A blank price is not zero: it means the provider did not report one.

  python -m filmcrafter_engine.governance <registry|standing|activity> <film_or_render_dir> --data '{"limit": 100}'
"""
from __future__ import annotations

import argparse
import json
import os
import sys

# spends: "never" | "price first" (a person confirms the price) | "automatic, inside the budget" | "free (runs on this computer)"
REGISTRY: list[dict] = [
    {"id": "assistant", "label": "The AI brain: story, shots and director chat", "uses_ai": True, "modules": ["llm"],
     "what": "Breaks a story into shots, writes and rewrites text, and answers questions, using the AI model you chose in Settings.",
     "sends": "Your words and the film text it needs go to the model you chose (Claude, Gemini, OpenAI, OpenRouter). A model on this computer (Ollama, LM Studio) sends nothing out.",
     "changes": "Text only: shots, notes and suggestions. The screenplay is kept as given.", "spends": "never",
     "spend_note": "It uses your own text-model key; it cannot start a picture or video job.", "approval": "You read and keep or discard each change.", "undo": "Shot history (undo) and the story versions.",
     "log": "the film's own files"},
    {"id": "agent_studio", "label": "Agent Studio and the first-scene proof", "uses_ai": True, "modules": ["agent_studio", "agenttools"],
     "what": "Coordinates the stages of production and prepares the first scene as a proof before the whole film.",
     "sends": "Nothing itself. What it queues goes through the normal queue.", "changes": "Queues pictures and videos for the proof scene after the price is shown.",
     "spends": "price first", "spend_note": "Spending goes through the confirmation sheet; a supervised batch must also fit the signed production agreement.",
     "approval": "The confirmation sheet and the signed agreement.", "undo": "Cancel a queued job; nothing made is deleted.", "log": "agent-studio.json (its activity list)"},
    {"id": "supervisor", "label": "Supervisor and keyframe checks", "uses_ai": True, "modules": ["supervisor", "stills", "keyframeset"],
     "what": "Looks at takes and keyframes and lists what looks wrong (hands, faces, continuity, stale takes).",
     "sends": "Pictures and shot descriptions go to the vision model of the AI brain you chose.", "changes": "Decisions are kept. New keyframes wait beside the old ones until you choose to use them.",
     "spends": "price first", "spend_note": "Fix and Regenerate go through the normal queue with the price shown.", "approval": "Accept, Ignore, Fix or Regenerate on each finding.",
     "undo": "Use the old keyframe again.", "log": "the generation history (jobs.json)"},
    {"id": "retries", "label": "Cheaper retry, hand fix, re-render, extend and motion takes", "uses_ai": True, "modules": ["retrycheap", "handfix", "rerender", "extend", "compose"],
     "what": "Retries a failed video on a cheaper proven model, redraws one hand in a keyframe, re-renders a keyframe in another look, continues a take from its last frame, or makes a shot from a motion video.",
     "sends": "The shot's prompt and pictures, or a crop of a keyframe, go to the provider that makes it.", "changes": "A new take or picture beside the old one; nothing is replaced until you choose it.",
     "spends": "price first", "spend_note": "A cheaper retry is off unless you turn it on for the film, then only for video and only when the new model costs less.",
     "approval": "The price sheet.", "undo": "The original keyframe or take is kept.", "log": "the generation history (jobs.json)"},
    {"id": "batches", "label": "Batches and Make my film overnight", "uses_ai": False, "modules": ["batches", "overnight", "budget"],
     "what": "Queues many pictures or videos at once, or renders the film while you are away (on ComfyUI on this computer, or on the cloud inside a cap).",
     "sends": "Cloud mode sends requests to the provider the film's mode picks.", "changes": "Queues keyframes and videos; exports when every shot that could be made has been.",
     "spends": "price first", "spend_note": "A batch shows its price first; cloud keyframes are confirmed up front; the film's budget refuses a batch that does not fit.",
     "approval": "The confirmation sheet; the budget you set.", "undo": "Stop; everything made is kept.", "log": "the generation history (jobs.json)"},
    {"id": "voices", "label": "Voices, speech and sound", "uses_ai": True, "modules": ["audiogen", "cast_voice", "paidops"],
     "what": "Makes voices, sound effects and music from text, or changes a recording.", "sends": "The line or prompt, and a recording if you attach one, goes to the audio provider you chose.",
     "changes": "New audio files beside what you have.", "spends": "price first", "spend_note": "Voice and sound work keeps its own ledger and limits in provider units.",
     "approval": "The price sheet.", "undo": "The earlier audio is kept.", "log": "the paid-operations ledger"},
    {"id": "advisers", "label": "Advisers: model choice, Video Fit, enhancement, style drift", "uses_ai": False, "modules": ["recommend", "model_capabilities", "style_dna", "enhanceadvice", "visualdna", "videodirector", "modellock"],
     "what": "Say which model suits a shot, which shots are small or soft, and where a character or place drifts. Measured and checked by rules, not by asking a model.",
     "sends": "Nothing (model lists are read from public provider pages).", "changes": "Nothing. They suggest; a model you chose is never swapped silently.", "spends": "never",
     "spend_note": "They hand a shot to the same price sheet you would use yourself.", "approval": "You choose and confirm in the window that shows the price.", "undo": "Nothing to undo.",
     "log": "none needed: they change nothing"},
    {"id": "you", "label": "You, on a screen", "uses_ai": False, "modules": ["render", "upscale"],
     "what": "Render, keyframe, lip-sync and upscale buttons.", "sends": "The shot's prompt and pictures to the provider you pick.", "changes": "Queues the job you asked for.",
     "spends": "price first", "spend_note": "Every paid batch needs a confirmation sheet showing the price and a one-use spend token.", "approval": "Your click on the price sheet.",
     "undo": "Cancel a queued job.", "log": "the generation history (jobs.json)"},
]

# modules that talk to a provider, and where. A module that is not here, not in OTHER_NETWORK and not in a registry part fails the test: a new network part must be listed.
NETWORK = {
    "render": "the image and video providers (Kie.ai, fal.ai, OpenAI, Google)", "upscale": "the upscale provider you chose", "llm": "the AI brain you chose (Claude, Gemini, OpenRouter) or one on this computer",
    "audiogen": "the audio provider you chose", "cast_voice": "the voice provider you chose",
}
OTHER_NETWORK = {
    "budget": "provider balances: a read of your own account", "diagnostics": "a free sign-in check of each provider; no generation is sent", "comfy": "ComfyUI on this computer (127.0.0.1)",
    "localmodels": "models on this computer (Ollama, LM Studio)", "comfy_install": "GitHub and comfy.org, to install ComfyUI", "comfy_setup": "Hugging Face, to download models you choose",
    "updates": "GitHub, to see whether a new version exists", "recommend": "public provider pages, to read the model lists", "paidops": "the voice and sound provider ledger",
}


def registry() -> dict:
    modules = sorted({m for r in REGISTRY for m in r["modules"]})
    return {"parts": REGISTRY, "network": {**NETWORK, **OTHER_NETWORK}, "modules": modules,
            "note": "Every module that can queue paid work or talk to a provider is listed here; a test fails if one is added without being listed."}


def _read(path: str, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def _render_dir(d: str) -> str:
    r = os.path.join(d, "render")
    return r if os.path.isfile(os.path.join(d, "film.json")) and os.path.isdir(r) else d


def _film_dir(d: str) -> str:
    d = os.path.abspath(d)
    return os.path.dirname(d) if os.path.basename(d) == "render" and os.path.isfile(os.path.join(os.path.dirname(d), "film.json")) else d


def standing(d: str) -> dict:
    """This film now. Reads only: nothing is saved or changed by looking."""
    from . import agreements, modellock
    rd, fd = _render_dir(_film_dir(d)), _film_dir(d)
    try:
        led = agreements.status(rd, save=False)
        agreement = {"signed": bool(led.get("binding")), "room_usd": led.get("room_usd") if led.get("binding") else None, "cap_usd": (led.get("agreement") or {}).get("cap_usd") if led.get("binding") else None,
                     "held_usd": led.get("held_usd"), "uncertain": len(led.get("uncertain") or [])}
    except SystemExit:
        agreement = {"signed": False, "room_usd": None, "cap_usd": None, "held_usd": None, "uncertain": 0, "damaged": True}
    project = _read(os.path.join(rd, "project.json"), {}) or {}
    lock = modellock.status(rd, project)
    studio = _read(os.path.join(fd, "agent-studio.json"), {}) or {}
    return {"agreement": agreement, "picture_lock": {"policy": lock["policy"], "baseline": lock["baseline_label"]},
            "agent_studio": {"current": studio.get("current"), "updated": studio.get("updated")}, "budget_usd": (project.get("routing") or {}).get("budget_usd")}


def activity(d: str, limit: int = 120) -> dict:
    """What was requested in this film, newest first. Each row: {t, what, detail, usd, source}."""
    rd, fd = _render_dir(_film_dir(d)), _film_dir(d)
    rows: list[dict] = []
    for a in (_read(os.path.join(fd, "agent-studio.json"), {}) or {}).get("activity", []):
        if isinstance(a, dict):
            rows.append({"t": a.get("at") or 0, "what": f"agent studio: {a.get('kind')}", "detail": str(a.get("text") or "")[:200], "usd": None, "source": "agent_studio"})
    for j in (_read(os.path.join(rd, "jobs.json"), {"jobs": []}) or {}).get("jobs", []):
        if not isinstance(j, dict):
            continue
        cost = j.get("cost")
        rows.append({"t": j.get("created") or 0, "what": f"{j.get('kind') or 'video'} for {j.get('shot_id')}", "detail": f"{j.get('model')} on {j.get('provider')}, {j.get('state')}",
                     "usd": float(cost) if isinstance(cost, (int, float)) and j.get("cost_unit") in (None, "usd") else None, "source": "generation"})
    rows.sort(key=lambda r: r["t"], reverse=True)
    spent = round(sum(r["usd"] for r in rows if r["usd"] and r["source"] == "generation"), 2)
    return {"rows": rows[:max(1, min(int(limit or 120), 500))], "total": len(rows), "recorded_usd": spent,
            "note": "Prices appear only where the provider reported one; a blank price is not zero."}


def run(d: str, action: str, x: dict) -> dict:
    if action == "registry":
        return registry()
    if action == "standing":
        return standing(d)
    if action == "activity":
        return activity(d, int(x.get("limit") or 120))
    raise SystemExit("Unknown action.")


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-governance")
    ap.add_argument("action", choices=["registry", "standing", "activity"])
    ap.add_argument("project")
    ap.add_argument("--data", default="{}")
    a = ap.parse_args(argv)
    try:
        x = json.loads(a.data or "{}")
        out = run(a.project, a.action, x if isinstance(x, dict) else {})
        print(json.dumps({"event": "result", "data": out}, ensure_ascii=False), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:                       # noqa: BLE001
        print(json.dumps({"event": "error", "message": f"{type(e).__name__}: {e}"}), flush=True)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
