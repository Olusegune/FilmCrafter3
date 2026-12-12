# PR 4a - B-roll in the sequence: data model and validation

Engine only (no screen yet, no drawing). Tests: `analysis/tests/test_broll_model.py` (32).

## Schema (version 2, only written once a B-roll track exists)
- `sequence.version: 2`; a track may have `role: "broll"` (absent = `main`, which is every track an older file has).
- A B-roll clip has `source` ("b1"), `shot: ""`, `fx` {opacity 0-100, x/y -100..100, scale 10-400, fit cover|contain, blend normal}. Whole numbers only; anything else is refused on edit and dropped when reading a stored file.
- Sources are kept apart in `<film>/edit/sources.json`; files are copied to `<film>/edit/sources/` (SHA-256, real picture/video check, never touches the original). Replace/regenerate later without losing placement.
- Same tick/frame model, same sequence fps; no second clock. The film's length comes from the main tracks only: a cutaway can never lengthen the film or run past it; a video cutaway stays inside its source; a still has no in-point.
- Overlap is refused within a track; separate B-roll tracks may stack (up to 6).
- The film's own edits (split/trim/delete/move/roll/close gap/place) refuse B-roll clips with a pointer to the B-roll edits. Shot counting (unplaced/orphans) and the smart editor look at main tracks only.
- New edits: `broll_track_add`, `broll_track_remove` (only when empty; removing the last returns the file to the plain v1 shape), `broll_place`, `broll_set`, `broll_delete`. New actions: `sources`, `source_add`, `source_remove` (refused while a clip uses the source). Undo/redo cover B-roll edits (one history); source add/remove are not in that history.

## Compatibility
- A film that never had B-roll is stored byte-for-byte as before (tested). Old files read as `main`.
- An older app reading a v2 file keeps the film, treats cutaway clips as clips whose shot is gone, and leaves them out saying so. It would drop B-roll when it next saves; migration note for release notes.

## Honest limits in this PR
- **The export does not draw B-roll yet** (4b). It leaves it out and says so in the export notes; hand-off files (EDL/OTIO/XML) say so too. Tested with a real export: the frame is identical to the film without B-roll.
- Shortening the film under a cutaway (e.g. ripple delete) is refused with a clear message until the cutaway moves; B-roll does not ripple with the film.
- A video source at a different frame rate is recorded (`fps`) but resampling is a 4b decision.
- No audio from B-roll sources (audio is recorded as a flag only).
- No UI yet (4c). Types are in `api.ts`; Rust action list updated (security test passes).

## Downgrade protection (added after checking against the unchanged main app)
FilmCrafter 0.62.1 opening a film with B-roll and saving it removed the B-roll fields, leaving broken clips in the cut. `edit.json` is now written as `schema: 3` while the film or its undo history holds B-roll, which 0.62.1 refuses ("made by a newer FilmCrafter") without changing anything. Films without B-roll stay at 2. Consequence: an older copy cannot open a film that has B-roll at all. A film saved with B-roll by an earlier commit of this branch is marked 3 on its next change.
