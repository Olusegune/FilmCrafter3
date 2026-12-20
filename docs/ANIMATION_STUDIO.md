# Animation Studio | Release review

**Branch preview. Hold the production release.** The web bundle and local engine have been exercised. The Windows desktop runtime, installer, paid adapters and full cross-application suite still need qualification.

## Direct a scene

0a. **How it moves.** In the board editor, *How it moves* sets the film's Animation Personality and six controls (squash and stretch, anticipation, overshoot, smear, comic pauses, face deformation; each Off, Light, Clear or Strong) and its cadence. Cadence and comic pauses change real timing; the rest change the wording the pictures are asked with. Per beat, *Performance, camera and effects* has stance, pace and walk cycle and the effects Energy blast and Debris. Pacing is only suggested until you accept it. Not built yet: attaching a pose or stance reference picture, and drawing a real walk-cycle library (the walk is a named instruction to the model).
0. **Choose the kind of film once.** On New film (or the Anime film and 2D Cartoon film buttons on Home) pick *Anime* or *2D Cartoon* and a look. It is written into Rules & style, so Cast, World, shots and new pictures start from it, and the Action scene below opens in the same look. Change it later in Story → Kind of film; pictures already made are not redrawn.
1. Start with a copy of a screenplay. Seed Cast and break down the shots. In Shots → Action scene choose Anime or 2D Cartoon. Classic action remains available. Pick a scene, a look, and a recipe. List up to four people across the two sides, leads first. Give cartoon performers a prop.
2. Select a beat. Edit action, duration and exposure at 24 fps. Use Performance, camera and effects to direct acting, dialogue, motion, framing and intensity. Save the beat. Dialogue is written to the shot contract. Use the existing Voice tools after applying shots. Board movies are silent.
3. Optionally confirm Use look across project. This changes the project Bible style and notes. Existing pictures remain unchanged. Sync again to refresh the render project. Individual shot and scene overrides still apply. The 40 WebP illustrations are selectable previews, not automatic provider image references.
4. Attach local images in numbered filename order. File copies are content-addressed in choreography/drawings. Keep that folder in project backups. Detach removes the reference only. Replace missing files by selecting the source drawings again. One drawing holds. Multiple drawings follow ones, twos, threes or manual start frames such as 0, 4, 9. Manual exposure starts let you time mouth poses by hand. Choose a drawing count and timing that fit the beat.
5. Export boards and play or reveal the 960 × 540 MP4. Speed lines, shock rings and surprise rays are drawn on boards. They are described in generation prompts. Their appearance in a generated take depends on the provider.
6. Add shots once. The action creates nine new three-second source contracts. Sync to the film editor. Supply appropriate takes. Before attaching a soundtrack or recording voices, reopen the plan in Earlier plans. Preview timeline trims. Inspect the shot IDs, source durations, target frames and shift before committing. This shortens from the end and moves following shots earlier. Use Undo in the editor to restore the earlier cut.
7. Duplicate an applied plan to audition another timing from the same sources. Select Preview timeline trims to reuse those shots. Add new shots only when new performances are wanted. Undo an applied edit before trying another version. The conform tool protects existing edits, missing or reordered sources, beats longer than the planned take, custom soundtracks and affected voiceovers. It checks planned source lengths, not actual media durations. Check final footage for unintended holds.

## Spending and verification

Use the existing Plan & budget setting for each render project. Queue checks account for variants, pending work and cheaper retries routed through enqueue. Missing estimates and uncertain or unpriced earlier cloud charges can block capped work. The check estimates future spend and cannot guarantee a provider invoice. Video Director shows a dated comparison. Never use it as a live price quote. No paid request was made for this review.

The local test checkout contained the application imports and selected suites retrieved from GitHub. Run the following from a complete checkout with repository prerequisites for independent verification.

```sh
npm run build
npm test -- src/__tests__/component/animationProduction.test.tsx
cd analysis
python -m pytest -q tests/test_animation_studio.py tests/test_animation_export.py tests/test_animation_budget.py tests/test_choreography.py tests/test_editing.py tests/test_rendering.py tests/test_routing.py
```

The master export tests import frame-coded local video, assemble a cut using the editor, decode both exports and verify the shot boundaries. Anime must decode to 240 frames with a two-frame impact at zero-based 132–133. Source footage and storyboard timings are separate. An encoder adjustment avoids duplicate decoded frames around short segments. The frontend build reported a large bundle and overlapping static and dynamic Tauri imports.

## Remaining release gates

- Full repository CI, Windows Tauri compilation, installer and installed app smoke tests. Verify asset scopes on external drives, preview playback, keyboard focus and high-DPI layout. Validate the packaged Python dependencies and project backup on another computer.
- Exercise interruption during shot creation and queue persistence, damaged or missing takes, project migration, long episodes, concurrent editing and recovery. Test the complete export with dialogue, music, captions, effects and B-roll.
- Live provider tests require authenticated access and enforceable cost bounds. Verify generated character continuity, audio sync, actual billing, timeout recovery and provider errors. No automatic paid retry in the test plan.
- Remaining product work includes audio-aware changes to existing edits, automatic phoneme alignment, reusable walk cycles, richer combat and destruction effects, direct compositing on finished takes, project creation defaults and a complete PulseFrame parity review including selective Director’s Cut rollback.
