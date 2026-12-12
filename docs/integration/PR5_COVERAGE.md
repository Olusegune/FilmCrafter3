# PR 5 - Coverage proposals

`analysis/filmcrafter_engine/coverage.py`, `src/Coverage.tsx` (Make -> Coverage...), Tauri command `shot_coverage`. Tests: `test_coverage.py` (18), `coverage.dom.test.tsx` (6).

## Not a port of Pulseframe's coverage
Pulseframe's `coverage.py` is a song-timed interval plan (performance / broll / graphics / composite). FilmCrafter is story-led and has no song clock, so only the *idea* (an editable plan that is data, never run) was kept. What is new here is story-based: rules over each scene's shot contracts.

## Behaviour
- Five rules (opening wide, close-up for a speaker, reaction, detail of a prop, cut-in for a long single shot). Pure and deterministic: proposals are recomputed from the scene each time; only decisions (dismissed, accepted) are stored in `coverage/coverage.json`.
- Accept = `shots.add` + `shots.set_fields` (draft, with a provenance note). Rolled back (archived to `shots/_removed`, never destroyed) if filling it in fails. A stale basis hash, a repeated accept and a full scene (8 shots) are refused.
- No render queued, no existing contract touched byte-for-byte (tested), no paid action (no spend token needed).
- The screen runs the existing `make sync` after an accept so the planned shot appears in the plan; that is the same call the shot strip makes after any shot edit.

## Not done / limits
- The rules are simple heuristics over names and framings typed in the shot contracts; they will miss coverage that is only in the action text and can suggest a close-up where the director deliberately avoided one. That is why every suggestion is optional and explained.
- Proposals do not yet consider generated takes, the cut, or B-roll (a cut-in cannot yet be proposed as a B-roll cutaway).
- No AI-written proposals (PR 6 adds typed agent tools that can read this state and propose through the same accept path).
- Not seen by a person in the running app.
