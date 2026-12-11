# PR 2 – Character reference packages (engine)

Module: `analysis/filmcrafter_engine/refpackage.py` (tests: `analysis/tests/test_refpackage.py`). Adapted from Pulseframe `charpack.py`; built on the Bible, `charpicture`, `refgen` and `sheetmatch`.

## What it does
- **Master**: any picture already in a character's Bible entry (imported, app-made or stylised) can be approved as the design. The person must confirm it shows only that character and say which parts it does not show, with words for the unseen parts.
- **Panels**: turnaround (5), expressions (8), poses (6), details (5). Each is its own paid picture, priced first, behind `confirmed` and the existing budget guard, one job per panel (so a retry is just that panel again). Duplicate in-flight requests are refused.
- **Proposals, not decisions**: a finished picture becomes a *proposed version* (copied at full resolution into `cast/<id>/pack/`). Approve / reject are separate actions. A new version never replaces an approved one until approved; replaced versions stay as `superseded`.
- **Shots**: `route` adds an approved panel to the Bible entry as a normal picture (with `pack_panel` tag), and the **existing** `sheetmatch` decides which shots get it. Un-routing removes only the Bible entry, never a file.
- **Impact**: a new master makes earlier panels `outdated`; `impact` lists outdated panels, routed panels out of date, and shots whose plan mentions the character. Nothing is regenerated, rerouted or un-approved on its own; takes are never touched.
- **Contact sheets**: assembled locally (Pillow), never overwrite an earlier sheet; panels stay full size.
- Every state carries the notice that a generated picture is not proof of identity or anatomy.

## Storage / migration
- New file `refpack/<character id>.json`; absent = no package. No Bible schema change except an optional `pack_panel` tag on a media entry (`bible.add_made(..., pack=)`). Old films open unchanged.
- Restoring/copying a film copies the package with it; a master changed on disk is detected by SHA-256 and blocks making/approving until re-approved.

## Not in this PR
- (The UI is PR 2b, below.)
- Places and props packages (characters only for now).
- Pulseframe's "vocal performance" sheet (mouth shapes) is left out: it is music-video lip-sync oriented; add on request.
- Pulseframe's "Use in shots" identity/face/figure slot picker is replaced by per-panel routing through `sheetmatch`.

## Verification
- `tests/test_refpackage.py`: 17 tests, fake provider, no paid calls.
- Existing character/Bible suites unaffected.

## PR 2b: Cast & World UI

- `src/RefPackage.tsx`, opened from *Cast & World → Characters → Pictures → Reference package…*; Tauri command `ref_package` (paid action `queue` is spend-token gated like `char_picture`; the token request is bound to the exact data).
- Navigation path: nothing moved; one new button beside *Create a picture…*.
- Tests: `src/__tests__/component/refpackage.dom.test.tsx` (9) and two new rows in `spendgate.test.ts`.
- Not verified: the screen has not been looked at in the running app by a person; see the handoff.
