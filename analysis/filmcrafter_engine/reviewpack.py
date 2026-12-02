"""A review package: the film's shots with their pictures and lines as one web page that opens from a folder, with a note box for every shot.

Nothing is uploaded and the page loads nothing from the internet. The reviewer's notes stay in their browser until they press "Save my notes", which downloads a text file to send back.

  python -m filmcrafter_engine.reviewpack <render project>
"""
from __future__ import annotations

import argparse
import html
import json
import os
import shutil
import sys
import time
import zipfile

from .export import _read, stills


def _lines(shot: dict) -> list[str]:
    out = []
    for x in shot.get("dialogue") or []:
        if isinstance(x, dict) and x.get("line"):
            out.append(f"{x.get('speaker') or ''}: {x['line']}".lstrip(": "))
        elif isinstance(x, str):
            out.append(x)
    return out


PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; media-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>__TITLE__ · review</title><style>
body{margin:0;background:#0b0d11;color:#eef2f7;font:15px/1.55 system-ui,Segoe UI,sans-serif}main{max-width:980px;margin:0 auto;padding:28px 18px 110px}
h1{margin:0 0 4px;font-size:28px}p.sub{color:#9aa6b6;margin:0 0 24px}video{width:100%;border-radius:10px;background:#000;margin-bottom:26px}
article{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:18px;padding:18px 0;border-top:1px solid #232933}
@media(max-width:720px){article{grid-template-columns:1fr}}img,.none{width:100%;border-radius:8px;background:#151a22}.none{aspect-ratio:16/9;display:grid;place-items:center;color:#7d899a}
h2{margin:0 0 6px;font-size:16px}.line{color:#cfd8e4}textarea{width:100%;box-sizing:border-box;min-height:74px;margin-top:10px;background:#11151c;color:#eef2f7;border:1px solid #2c3441;border-radius:8px;padding:10px;font:inherit}
footer{position:fixed;left:0;right:0;bottom:0;padding:12px 18px;background:#11151cf2;border-top:1px solid #2c3441;display:flex;gap:14px;justify-content:center;align-items:center}
button{background:#ffa62b;color:#141006;border:0;border-radius:6px;padding:10px 18px;font:600 14px system-ui,sans-serif;cursor:pointer}</style></head>
<body><main><h1>__TITLE__</h1><p class="sub">__COUNT__ shots · made __WHEN__. Write notes under any shot, then press “Save my notes” and send the file back.</p>__VIDEO__
__SHOTS__</main><footer><button id="save" type="button">Save my notes</button><span id="said" role="status"></span></footer>
<script>
const KEY = "review-" + __ID__;
let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) {}
const boxes = [...document.querySelectorAll("textarea")];
boxes.forEach(b => { b.value = kept[b.dataset.shot] || ""; b.addEventListener("input", () => { kept[b.dataset.shot] = b.value; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (e) {} }); });
document.getElementById("save").addEventListener("click", () => {
  const notes = boxes.filter(b => b.value.trim()).map(b => b.dataset.shot + "\\n" + b.value.trim());
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([(notes.join("\\n\\n") || "No notes.") + "\\n"], { type: "text/plain" }));
  a.download = "review notes.txt"; a.click();
  document.getElementById("said").textContent = notes.length + " note(s) saved to your downloads.";
});
</script></body></html>
"""


def build(d: str) -> dict:
    project = _read(os.path.join(d, "project.json"), {}) or {}
    plan_name = "directed" if os.path.exists(os.path.join(d, "directed.json")) else "production"
    plan = _read(os.path.join(d, f"{plan_name}.json"))
    if not plan:
        raise SystemExit("This film has no shots yet.")
    jobs = (_read(os.path.join(d, "jobs.json"), {"jobs": []}) or {"jobs": []})["jobs"]
    pics = stills(d, plan_name, jobs)
    title = str(project.get("title") or "Film")
    name = "".join(c for c in title if c.isalnum() or c in " -_").strip() or "Film"
    stamp = time.strftime("%Y-%m-%d %H%M%S")
    folder = os.path.join(d, "review", f"{name} review {stamp}")
    os.makedirs(os.path.join(folder, "shots"), exist_ok=True)
    cards, count = [], 0
    for scene in plan.get("scenes", []):
        for sh in scene.get("shots", []):
            count += 1
            sid = str(sh.get("id"))
            pic = pics.get(sid)
            img = f'<div class="none">No picture yet</div>'
            if pic:
                src = os.path.join(d, pic["output"])
                out = f"shots/{count:03d}{os.path.splitext(src)[1].lower()}"
                if os.path.realpath(src).startswith(os.path.realpath(d) + os.sep):       # a picture from outside the film is never packed
                    shutil.copyfile(src, os.path.join(folder, out))
                    img = f'<img loading="lazy" src="{out}" alt="Picture for shot {html.escape(sid)}">'
            seconds = max(0.0, float(sh.get("end", 0)) - float(sh.get("start", 0)))
            text = sh.get("visual_prompt") or " ".join(sh.get("beats", []) or []) or sh.get("description", "")
            said = "".join(f'<p class="line">{html.escape(x)}</p>' for x in _lines(sh))
            cards.append(f'<article><div>{img}</div><div><h2>{html.escape(sid)} · {html.escape(str(scene.get("heading", "")))} · {seconds:.1f} s</h2><p>{html.escape(str(text))}</p>{said}'
                         f'<textarea data-shot="{html.escape(sid)}" aria-label="Your note for shot {html.escape(sid)}" placeholder="Your note"></textarea></div></article>')
    video = ""
    made = os.path.join(d, "exports", "animatic")
    clips = sorted((os.path.join(made, f) for f in os.listdir(made) if f.endswith(".mp4")), key=os.path.getmtime) if os.path.isdir(made) else []
    if clips:
        shutil.copyfile(clips[-1], os.path.join(folder, "animatic.mp4"))
        video = '<video controls preload="metadata" src="animatic.mp4"></video>'
    page = (PAGE.replace("__TITLE__", html.escape(title)).replace("__COUNT__", str(count)).replace("__WHEN__", time.strftime("%d %B %Y"))
            .replace("__ID__", json.dumps(f"{name} {stamp}").replace("<", "\\u003c")).replace("__VIDEO__", video).replace("__SHOTS__", "\n".join(cards)))
    with open(os.path.join(folder, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)
    packed = folder + ".zip"
    with zipfile.ZipFile(packed, "w", zipfile.ZIP_DEFLATED) as z:
        for base, _dirs, files in os.walk(folder):
            for f in files:
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, folder))
    return {"path": packed, "folder": folder, "shots": count, "pictures": len(os.listdir(os.path.join(folder, "shots"))), "animatic": bool(clips)}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(prog="filmcrafter-reviewpack")
    ap.add_argument("project")
    a = ap.parse_args(argv)
    try:
        print(json.dumps({"event": "result", "data": build(a.project)}), flush=True)
        return 0
    except SystemExit as e:
        print(json.dumps({"event": "error", "message": str(e)}), flush=True)
    except Exception as e:
        print(json.dumps({"event": "error", "message": __import__("filmcrafter_engine.errtext", fromlist=["plain"]).plain(e)}), flush=True)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
