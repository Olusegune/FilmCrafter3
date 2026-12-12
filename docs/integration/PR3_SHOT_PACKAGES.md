# PR 3 - Incoming Blender shot packages

Engine: `analysis/filmcrafter_engine/shotpackage.py` (tests: `analysis/tests/test_shotpackage.py`, 35, real FFmpeg video fixtures). UI: `src/ShotPackage.tsx`, opened from DirectorCam. Tauri command `shot_package` (free: no spend token).

## What it does
- Validates a `.shotbridge` ZIP (adapted from Pulseframe's step 1): plain names only, no links/.blend/passwords, caps on entries/sizes, exact file list, SHA-256 and size per file, magic bytes, camera covers every frame once.
- Accepts `filmcrafter-shotbridge` and `pulseframe-shotbridge` v1. Pulseframe's song fields are optional: the film's sequence is the clock, not a song.
- Probes the video with FFmpeg and refuses a mismatch with the manifest (size, frame rate, length). If FFmpeg is missing it says "not checked" and does not pretend.
- Imports as numbered revisions under `shotpackages/<shot>/r<N>/` (rough.mp4, stills/, camera.json verbatim, manifest.json). Nothing auto-accepted. Accepting supersedes the earlier accepted revision; every revision stays.
- Frame rate: shown against the film's sequence rate (default 24); never stretched.
- Impact report: existing takes of the shot and other shots sharing assets. Reports only.
- `guidance`: camera is not provider-enforced; no per-object round trip is implemented or claimed.

## Migration
New folder `shotpackages/` only. Films without it are unchanged. Copying/restoring a film copies it with the film.

## Not done / unverified
- Pulseframe's Blender add-on (`blender/pulseframe_shotbridge.py`) is NOT ported or adapted: no Blender on this machine, so exporting a package from Blender, and the Blender 4.4/5.2 round trip, are untested. Test packages are hand-built.
- Routing the rough video or stills to a provider as a reference (Pulseframe step 5) is not built; it needs paid renders you approve.
- Rehearsal against the cut (Pulseframe step 3) is not built; it was song-based.
- The screen has not been looked at by a person in the running app.
- The `.blend` refusal is also enforced by the "exact file list" rule, so that test cannot tell the two apart.
