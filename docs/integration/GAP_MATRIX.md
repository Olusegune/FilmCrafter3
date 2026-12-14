# Pulseframe → FilmCrafter: source-to-target gap matrix (Stage 0)

Status: **inspection only. No feature code has been written yet.**

## Verified heads (rechecked 2026-12-11)

| Repo | Ref | Commit | Version | Matches reviewed snapshot |
|---|---|---|---|---|
| FilmCrafter3 | main | 49ae8c1 | 0.62.1 | yes |
| Pulseframe | main | d0698ae | 1.113.1 | yes |
| Pulseframe | hardening/production-1.113.1 | 6497b58 | 1.114.0 | yes, **not merged** into main |
| Pulseframe | feature/production-workflow-hardening | fb60df2 | not reviewed | **new to this review** – inspect before PR 6 |

The hardening diff (35 files) adds autonomy fixes + tests (`test_autonomy_races.py`, `test_autonomy_copies.py`),
music `energy.py`, and Yeah-type-7 music-video handoff scripts. Only the autonomy fixes are in scope; **the handoff
scripts and music-energy code are not to be ported.**

## Key findings from inspection

1. **FilmCrafter's sequence is video-only, one clip per tick-range per track.** `sequence.py` has
   `TRACK_KINDS = ("video",)`, caps at 8 tracks, `validate()` rejects overlap within a track, and clips carry no
   transform/opacity/blend fields. FilmCrafter uses integer ticks (`edit_time.py`) with a per-sequence `fps`, so it already
   avoids Pulseframe's fixed 24 fps. B-roll on extra tracks is therefore a **schema extension** (v-next of the `sequence`
   key in `edit/edit.json`), with a clean/migrate path, not a copy of Pulseframe's `timeline.py`. `sequence_derive.py` and the
   export (`export.build`) must learn about upper tracks; a clip with a still source needs an explicit still-source field.
2. **Spending safety is largely present.** `paidops.py` already implements authorise → limit → record → send-once →
   settle → recover with *uncertain* handling, and `spending.py`/`budget.py` report spend. What is missing is
   *agreements*, *atomic reservations across concurrent steps* and *batch persistence*, which Pulseframe's `ledger.py`/`autonomy.py` provide. Adapt on top of `paidops`, do not add a second ledger.
3. **Claude is already supported** in `llm.py` (provider `anthropic`, key via keyring `filmcrafter/anthropic`). Pulseframe's `claude.py` is an
   SDK adapter behind a `responses.create` shim – likely *not* needed. Action is a comparison, then at most targeted fixes.
4. **Character reference generation exists** (`charpicture.py`, `sheetmatch.py`, `refgen.py`). Gap is the *package* concept:
   approved master, per-panel approval/retry/history, local sheet assembly, downstream impact – Pulseframe `charpack.py`.
5. **Blender**: `blenderbridge.py` is outbound only (WorldLock set → Blender scene → reference frames). There is no
   inbound package. Pulseframe `shotbridge.py` (`.shotbridge`, manifest + SHA-256, size caps, refuses `.blend`) is the
   inbound half.
6. **Agent layer**: FilmCrafter has `agent_studio.py` (stages, checkpoints, first-scene proof, inbox, impact) but no
   typed tool layer, proposal queue or MCP surface. Pulseframe `agentapi.py` + `agent_ledger.py` fill that.
7. **Environment limits for this session**: no `ffmpeg` and no Blender on PATH, so real-FFmpeg export fixtures and Blender
   round trips cannot be run here until ffmpeg is installed. Python 3.12.10 and Node are available.

## Matrix

| # | Capability | Pulseframe source | FilmCrafter target today | Overlap | Adaptation required | Migration implication | Tests | Planned PR |
|---|---|---|---|---|---|---|---|---|
| A | Character reference package | `charpack.py`, `refgen.py`, `docs/CHARACTER_REFERENCE_PACK.md` | `charpicture.py`, `sheetmatch.py`, `refgen.py`, `bible.py`, `CharacterPicture.tsx`, `RefGen.tsx` | High: generation, queue, master, shot matching | Add per-panel state (proposed/approved/rejected), version history, local sheet assembly, panel→shot routing through `sheetmatch`, impact on approved-ref change. Must treat imported, generated and stylized characters identically. No identity-proof claims in UI copy | Additive `pack` record per bible entry; absent = legacy | pytest for state machine, imported vs generated parity, stale ref impact; vitest for UI | PR 2 |
| B | Blender shot package | `shotbridge.py`, `blender/pulseframe_shotbridge.py`, `docs/BLENDER_SHOT_BRIDGE_PLAN.md` | `blenderbridge.py` (outbound), `placeset.py`, `directorcam.py`, `worldlock.py` | Low (outbound only) | Inbound validator (manifest, hashes, size/entry caps, path traversal, version, fps/timing against *sequence* fps, media probe); store camera metadata + rough video as provenance; revision chain + affected-shot report; label camera data as *guidance, not provider-enforced*. Rewrite Blender-side addon for FilmCrafter naming | New `shotbridge/` store per film, additive | zip-slip, bad hash, oversize, wrong version, `.blend` refusal, revision supersede | PR 3 |
| C | B-roll / multitrack | `timeline.py`, `coverage.py` (placement), `editor_export.py` | `sequence.py`, `sequence_derive.py`, `edit_ops.py`, `edit_time.py`, `export.py`, `CutLane.tsx`, `LayerLanes.tsx` | Medium: tick model, trims/splits exist for V1 | **Core model change**: new track kinds, independent *source* records vs *placements*, still-clip source, per-clip opacity/position/scale/blend (limited, documented set), overlap rules per track, preview == export via one compositor description. Keep V1, dialogue and fps authoritative | `sequence` schema version bump; `clean()` must read old files and never rewrite until first edit (existing contract) | tick/fps tests (23.976, 24, 25, 30), overlap, split/trim, still export with real FFmpeg | PR 4 (+4b UI) |
| D1 | Coverage proposals | `coverage.py`, `producer_plan.py` | `shots.py`, `story.py`, `agent_studio.py` | Low | Plan data only (establishing/reaction/insert/cutaway/graphic); proposals, never auto-placed; strip song-interval notion, use sequence ticks | Additive file | validate vs sequence | PR 5 |
| D2 | Typed agent tools | `agentapi.py`, `agent_ledger.py`, `agentpictures.py` | `agent_studio.py` ops, `command.py`, `directcmd.py` | None for MCP | Tool layer calling the *same* functions the UI calls; proposal default; stale-revision check; spend tier = proposal only; agent cannot edit agreements/autonomy | New `agent/proposals.json` | stale proposal, tier enforcement | PR 6 |
| D3 | Agreements, reservations, batches | `ledger.py`, `budget.py`, `spendplan.py`, `overnight.py` | `paidops.py`, `spending.py`, `budget.py`, `overnight.py` | Medium | Add agreement doc + atomic reserve/release on top of `paidops` (via `safeio` lock), idempotency key per submission, bounded retries, persisted batch with pause/stop/restart recovery | Extend ledger entry schema additively | race tests (threads/processes), dup submit, restart | PR 6 |
| E1 | Provider/Claude comparison | `claude.py`, `modelinfo.py` | `llm.py`, `Compare.tsx`, `TryModel.tsx` | High | Diff, then fix only gaps. Verify model IDs against Anthropic docs | none | fake provider tests | PR 7 |
| E2 | Direct Topaz / keyframe tools | `topaz.py`, `nb3tools.py`, `seedream_pro.py` | `upscale.py` (via Kie/fal) | Medium | Optional route; verify current Topaz API contract first (Pulseframe's note says read 2026-12-10, re-verify) | none | fake HTTP | PR 7 |
| E3 | Timecoded film critique | `watchfilm.py`, `directors_review.py` | `review.py`, `reviewpack.py` | Low | Explicit upload + cost consent, untrusted-output handling, findings as selectively-applicable suggestions; provider choice not hard-wired to Gemini | none | malformed-response fuzz | PR 8 |
| F | Bounded autonomy | `autonomy.py` (+ hardening fixes) | none | none | Default off; signed agreement + human first batch; pictures-only limit preserved; port the three hardening fixes (concurrent steps, cancel during pricing, copied/restored project still automated) | Autonomy state must be *invalidated on copy/restore* | port `test_autonomy_races/copies` | PR 9, only after PR 6 passes |

## Dependency-ordered PR plan

1. **PR 1** – this document + architecture decisions (docs only).
2. **PR 2** – reference packages.
3. **PR 3** – `.shotbridge` inbound packages.
4. **PR 4** – multitrack sequence + B-roll (needs ffmpeg for export tests).
5. **PR 5** – coverage proposals.
6. **PR 6** – agent tools, agreements, reservations, supervised batches.
7. **PR 7** – provider/Claude/Topaz review.
8. **PR 8** – film critique.
9. **PR 9** – optional bounded autonomy.

Recommended merge order is the same. PR 2/3/5/7 are independent of each other and could be parallelised; PR 4 and PR 6 are the risky ones.

## Architecture decisions (proposed, for approval)

- **D-1** `edit/edit.json → sequence` stays the only timeline authority; no `timeline.json`.
- **D-2** Sequence schema gets an explicit `version`; absent means v1 (video-only V1). Readers upgrade in memory; writes happen only on the next edit, as today.
- **D-3** B-roll *sources* live in a separate store from *placements* (clips reference a source id), so a source can be regenerated or replaced without losing placement.
- **D-4** Compositing is limited to controls both preview and export implement; anything else is rejected, not silently ignored.
- **D-5** All new spend goes through `paidops`; reservations are an addition to its entries, not a parallel ledger.
- **D-6** Agent tools are thin wrappers over existing engine functions; spend-tier tools only create proposals.
- **D-7** Music-responsive behaviour is not ported by default; story, acting and dialogue direction win.

## Open questions for you

1. Is FFmpeg installable on this machine, so export tests can use real fixtures? (Not found on PATH.)
2. Should I also review `feature/production-workflow-hardening` (fb60df2)? I plan to, before PR 6.
3. Can I push the branch / open PRs against `Olusegune/FilmCrafter3`? I have not tried, and `gh` is not installed here.

## Not done yet

Everything in PRs 2–9, all verification of provider contracts and pricing, the end-to-end journey, user docs and the final handoff.
