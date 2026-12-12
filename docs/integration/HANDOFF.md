# Pulseframe -> FilmCrafter integration: handoff

Branch `feature/pulseframe-integration`, based on FilmCrafter main `49ae8c1` (v0.62.1). Nothing is pushed or merged. The version number is unchanged.

## What is in it

| Stage | What a filmmaker gets | Where | Notes |
|---|---|---|---|
| A (PR 2, 2b) | Character reference packages: master, panels, approval, send to shots | Cast & World | `PR2_REFERENCE_PACKAGES.md` |
| B (PR 3) | Check, import and review Blender shot packages | Director camera -> Rough animation from Blender | `PR3_SHOT_PACKAGES.md`. Pulseframe's Blender add-on is not ported |
| C (PR 4a-c) | B-roll tracks over the film, in previews and export | Cut bar -> More -> B-roll | `PR4A`-`PR4C` |
| D1 (PR 5) | Coverage suggestions per scene | Make -> Coverage | `PR5_COVERAGE.md` |
| D2 (PR 6b) | An AI agent may look and suggest; you approve | Agent Studio | `PR6B_AGENT_TOOLS.md` |
| D3 (PR 6a, 6c) | Signed spending limit and supervised batches | Make -> Batches | `PR6A_AGREEMENTS.md`, `PR6C_BATCHES.md` |

## Not done

| Stage | State |
|---|---|
| E1 provider / Claude comparison | Not started. Model ids and contracts need checking against official documents |
| E2 Topaz and keyframe tools | Not started. Needs the current Topaz API contract |
| E3 timecoded film critique | Not started. Needs an upload and cost consent step |
| F bounded autonomy | Not started, on purpose: the brief requires supervised production to be tried first, and no batch has been run for real |

Hardening-branch fixes: concurrent steps, a stop while a shot is being queued, and a copied or restored film are handled and tested **for batches**; they have not been applied to autonomy, which does not exist here.
Pulseframe `feature/production-workflow-hardening` (`fb60df2`) has not been reviewed.

## Decisions that shaped it
- FilmCrafter's sequence in `edit/edit.json` is the only timeline.
- No new way to send paid work: batches queue through the existing render path.
- Agent tools cannot spend at all (narrower than Pulseframe, which lets an agent propose spending).
- Music-responsive behaviour was not ported.

## Migration
- Films without B-roll are written as before.
- A film with B-roll (or B-roll in its undo history) has `edit.json` `schema: 3`. FilmCrafter 0.62.1 refuses it instead of silently removing the B-roll.
- New per-film folders: `spend/`, `agent/`, `coverage/`, B-roll sources under `edit/`.
- Checked: a film made by unchanged main opens, reads without any file changing, and accepts edits. This was one generated film, not a real production.

## Not verified
- **No provider has been called.** Prices, job outcomes and provider behaviour are supplied by tests.
- **None of the new screens has been seen in the running app.** They have component tests only.
- The agent server has not been tried with a real MCP client, and the installed app has no command to start it.
- The Blender package path has not been tried with a real Blender.
- The Windows installers on the Desktop are from `69d0694`: stages B to D are not in them. They are unsigned and were not installed.

## Merge order
The commits build on each other; merge in this order (or the branch as one):
`456b7ed` -> `69d0694` -> `71545a1` -> `353492c` -> `6b2c54d` -> `a60ce30` -> `5ea51a1` -> `4a3aca5` -> `5c0e5a5` -> `f0b249a` -> the downgrade-protection commit that follows.
Do not ship `353492c` or later without that last commit.
