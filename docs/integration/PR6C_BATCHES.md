# PR 6c - Supervised batches

`analysis/filmcrafter_engine/batches.py`, `src/Batches.tsx` (Make -> Batches...), Tauri commands `batches` and `agreements`. Tests: `test_batches.py`, `batches.dom.test.tsx`, `spendgate.test.ts`.

## Behaviour
- The shot list, provider and model are fixed at creation and priced; unknown price keeps a shot out.
- `start`/resume, agreement `sign` and `resolve` need a one-use spend token in the shell, whatever the data says.
- One shot at a time through `render.enqueue` (no new sending path): reserve, queue, commit. Any problem pauses or blocks; no automatic retry.
- Recovery after the app closes mid-queue: a job saved after the claim is adopted, otherwise the reservation is released. Copied/restored films stop the batch.

## Limits
- Tested with a fake finish of jobs and supplied prices. **No provider was called and no batch has been run for real**, locally or in the cloud.
- The queue only advances while the Batches window is open.
- `step` needs no token: it can only queue what was approved.
- The cap counts estimates, not the provider's bill. Manual renders made while a batch runs count toward the cap but are not refused by the agreement.
- Reservations left uncertain can be settled through the `agreements` command; there is no button for it yet.
- Screen not seen in the running app.
