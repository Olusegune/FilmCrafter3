# PR 4b - B-roll drawn by the export and every preview

`analysis/filmcrafter_engine/broll_compose.py` (new), hooked into `export.build`. Tests: `analysis/tests/test_broll_export.py` (13, real FFmpeg, pixel-level).

## One drawing path
The finished film and every preview window go through the same `export.build`, which now lays the cut's B-roll over the assembled picture with `broll_compose.compose` (one overlay chain, batches of 8 clips per pass). There is no separate preview renderer to drift from the export; parity is tested by exporting a preview window that starts inside a cutaway and comparing its frames with the same frames of the whole film.

## Rules (identical for preview and export)
- Frame-exact on the film's 24 frames: the cutaway shows on exactly its frames; a video cutaway shows exactly the source frame asked for (`fps=24` then `trim=start_frame`).
- A source at another frame rate is resampled **by time** (30 fps -> 24: one film second shows one source second), never stretched.
- Controls: opacity, x/y (centre, % of the frame), scale, fit cover/contain, blend normal. Nothing else exists, so nothing is drawn that cannot be previewed.
- Track order: V2 under V3; hidden tracks are not drawn; locked tracks are.
- Colour is labelled bt709 / studio range like every other part.
- Missing source file: left out with an export note (the film still exports). Animatic: made without B-roll, says so.
- Length, shots' own frames and soundtrack are unchanged (tested). Cached by what it was made from.

## Not done
- B-roll has no sound of its own (source audio is ignored).
- Hand-off files (EDL/OTIO/XML) still do not carry the cut or B-roll; they say so.
- Dissolves/transitions between a cutaway and the film do not exist: cutaways cut in and out (opacity is static).
- No UI yet (4c). Not checked in the running app or at 4K / long films; batching is the guard for very many cutaways.
