# PR 6a - Production agreement and reservations

`analysis/filmcrafter_engine/agreements.py`; tests `analysis/tests/test_agreements.py` (43). Engine and command line only: **no screen, no Tauri command, and nothing uses it yet**. It is the gate that 6b (agent tools) and 6c (supervised batches) must go through.

## Rules
- Agreement (`<film>/spend/agreement.json`): cap (estimated USD), per-batch maximum, retry limit, allowed services and kinds, price margin. Anyone may propose; only `sign` with `confirmed: true` binds; any change returns it to draft; a signature is tied to the folder, so a copied or restored film must be signed again.
- Reservation (`<film>/spend/reservations.json`): made under one lock across threads and processes; counts spent + queued/sending + unknown-outcome jobs + open/uncertain/charged reservations. Unknown price is refused. Same key + same work returns the same reservation; same key for other work is refused.
- Commit needs real render jobs (not failed/dismissed, not already claimed), so money is never dropped uncounted. Release is for the owner of an open reservation. An untouched reservation becomes uncertain after 10 minutes, keeps holding money, and only the person settles it.
- A damaged agreement, reservation list or job list stops everything.

## Adapted from Pulseframe `ledger.py`, with differences
Folder-bound signature, key-reuse-with-different-work refused, commit verifies the jobs, strict reads (no silent restore of an older reservation list), integer retry limit.

## Limits (read before relying on it)
- Covers picture/video/lip-sync renders in estimated dollars. Voice and sound keep their own `paidops` ledger and limits, in provider units.
- The hand-confirmed render flow is **unchanged**: the agreement does not gate it. Its spend does count against the cap.
- Estimates, not provider charges: a provider may bill differently. The margin is the only cushion.
- A failed job counts as free (the app's existing convention), though a provider could still charge.
- `confirmed` is an engine flag. It becomes a real person-only gate when 6c adds the Tauri command behind the spend token; until then anything that can run the engine could sign.
- Retries count every earlier paid try of a shot, including successful ones.
