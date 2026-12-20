# FilmCrafter animation production plan

Feature branch feat/animation-studio-shared-editor starts from FilmCrafter3 a71ae87. PulseFrame reference af71041. The first delivery covers shot planning, local animatics and selected editor tools. The native build is pending.

## Try the branch

1. Open a copy of a screenplay with two cast members and run the shot breakdown. Choose Shots → Action scene… → Anime or 2D Cartoon. Classic action remains available.
2. Select performers, scene, look and recipe. Try Gravity reversal for an airborne duel or Delayed gravity for a visual gag. Choose a readable prop if appropriate. Generate the plan. The gallery offers 16 anime and 24 cartoon looks. Thumbnails illustrate direction. Generation uses text, so identity and style still depend on the model.
3. Inspect all nine beats. Edit a cue, frame count or drawing exposure and save the beat. At 24 fps, twos means a new drawing every two frames. Duplicate timing to compare a Kinetic, Cinematic or Comedy version while keeping the original.
4. Choose local PNG, JPEG or WebP drawings for each beat. Number them in playback order. The final drawing holds through any remaining frames. Attachments must be selected again after closing. Export boards, play the silent 960 × 540 MP4 or reveal it under film/choreography/previews.
5. Adding the plan creates nine shot contracts. It preserves existing shots. Each source take requests three seconds. The ten-second board edit is currently separate from the master timeline. Do not use master export to judge the two-frame impact.
6. In the studio command palette, open Generation history to filter loaded jobs. Unknown costs stay separate. Open Video Director to compare duration, extra images and last-frame support. Prices use a dated snapshot. Validate against the provider before spending. Compare alternate ready keyframes with the slider. Rendering prompts carry over PulseFrame preservation rules for wardrobe, props, hair and accessories.

## Delivery order and release criteria

| Stage | Work | Evidence required |
|---|---|---|
| 1 · Branch baseline | Build the React and Tauri app in a full checkout. Check command permissions, bundled Python modules, asset URLs, keyboard focus and modal scrolling. | Clean build plus screenshots of both workflows and a legacy project reopened unchanged. |
| 2 · Portable boards | Copy selected drawings into managed project media with stable IDs, ordered per beat. Relink missing files. Save revision and undo history. | Move a project to a second PC, disconnect original media and reproduce the export. |
| 3 · Master edit | Map each new shot ID back to its beat. Create a named alternate timeline with frame-based trims, holds and explicit overflow decisions. Preserve source and sound sync. | Decode 240 frames at 24 fps. Beat 6 occupies zero-based frames 132 and 133 for default Gravity reversal. Switching back restores the previous edit. |
| 4 · Performance | Anime gets pose references, staging, screen direction, impact and recovery controls. Cartoon gets expression sheets, anticipation, squash, overshoot, delayed reactions, mouth poses and dialogue markers. Add optional layered effects. | Review silhouettes and continuity across nine beats, preview with sound and disable every effect independently. |
| 5 · PulseFrame parity | Compare job and timeline schemas against the pinned source. Prioritize Director’s Cut review and rollback, project-wide alternate edits, cost limits, live capability checks, routing and export presets. | Record source and destination modules and a passing fixture per feature. Reject unsupported payloads before dispatch. Confirm paid jobs separately. |
| 6 · Release | Test migrations, recovery, stale edits, missing files, failed renders, cancellation and offline use. | CI and packaged Windows QA pass. Retain the branch for review. |

## Reproducible checks

From analysis run `python -m unittest discover -s tests -p test_animation_studio.py` with Pillow and FFmpeg available. Check for skipped tests. The catalog test iterates 120 look and recipe pairings. The decode test uses synthetic boards. From the root run `npm run build`, `npm test`, `npm run test:all` and `npm run test:e2e` with repository prerequisites installed. Verify the packaged desktop app separately.
