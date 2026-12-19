# Rendering & Shading

How light and surfaces look in the pictures FilmCrafter makes. It sits beside the art style (in **Look**) and is separate from it. It is words a picture model reads, not a renderer. **Results vary by model.** Nothing is installed and nothing new is sent anywhere: it uses the picture models you already use.

FilmCrafter and PulseFrame share it: the same module, the same 14 looks and the same words for the same settings. PulseFrame shipped it first, in 1.134.0. A look you export from one app opens in the other.

## For artists: a short guide

1. Open **Look** on the left rail, then **Choose rendering**. (Or press Ctrl+K and type *Rendering*.)
2. Pick one of the 14 cards. Hover a card for what it does; press ⤢ for a larger example. **Off** (the default) adds nothing at all.
3. **Strength** sets how much of it you get: 0 adds nothing, 100 is the look as it comes.
4. **Fine-tune the effects** has eight sliders, each explained in everyday words: bounced light, glowing translucency, contact shadows, light through glass and water, reflective highlights, surface detail, light in the air and soft glow. **More effects** has six more. A slider you move is marked *set here*; **Reset to the treatment** puts them all back.
5. **What the picture model reads** shows the exact words for a shot with people, a glass prop or a place, and what was left out and why. Choosing costs nothing.
6. With a shot selected in the Studio, the sheet opens on **This shot**. Choose *Same as the film*, *Off*, or a card of its own. A scene can have its own too.
7. **Lock** freezes the film's approved look for every new picture, batch and retry until you unlock it. A scene or shot exception still applies.
8. **Save as my own…** keeps the film's settings as a look that travels with the film. **Export…** and **Import a treatment…** carry it to another film, or to PulseFrame. **Undo** and **Redo** step through every change.
9. In the Studio's **Keyframe** panel, *Rendering & Shading* shows the words added to that keyframe, with **Before and after**.
10. **Re-render…** (beside *Fix a hand…*) makes the same keyframe again with a look, from the picture itself. You see the limits and the price first. The new picture waits beside the original: compare **A · Original** and **B · Re-rendered**, then **Use the re-render** or **Keep the original**. **Revert to the original** puts the old one back at any time.

What it keeps: your art style, the people, costumes, framing, camera, lens, story and colour grade. On a picture with people it adds "Keep identity, skin tone and clothing colours unchanged". When the shot already describes its light, the words say "within the lighting already described". Your own words win: write *no bloom* and the glow is left out. Effects that cannot apply are skipped: there is no light through glass without glass or water, and no skin effect on a prop. With a long prompt, the look is dropped before anything the story says.

Clay Render draws everything in one colour. The film can choose **Keep the colours** (only the sculpted matte shading) or **Let the colours go**. Re-render asks the same question when the shot names its costume colours.

## How it works

- **Shared module**: `analysis/filmcrafter_engine/rendering.py` and `rendering_presets.json` are PulseFrame's `pulseframe_analysis/rendering.py` and its data, unchanged except:
  - the two file helpers (locking and the safe file replace) use FilmCrafter's `safeio`;
  - a marked FilmCrafter section adds `export_file` and `import_file` (a look to and from a file chosen in a Save or Open dialog; PulseFrame copies the same document through the clipboard).
- **Shared cases**: `analysis/tests/rendering_cases.json` has 288 settings-and-subject cases made by PulseFrame's module. The same file and check are in PulseFrame (`analysis/tests/test_rendering_shared.py`), so the words can't drift apart unnoticed. A change to the words is made in both apps, with the cases made again.
- **Cards**: `public/rendering/cards/*.webp` (640×360) and `public/rendering/large/*.webp` (1280×720, from the originals). Both are packaged with the app. The pictures are only for choosing: they are never sent as references. Inspiration names are only for search.
- **Words**: each value is scaled by strength once and named by the bands (1–25 subtle, 26–55 moderate, 56–80 pronounced, 81–100 strong). Strongest effects first, within 380 characters. Off, strength 0 and "never chosen" add nothing, so the request is byte-for-byte what it was. A look's negative phrase goes only to a model's negative field.
- **Settings** live in the render project's `project.json` under `rendering`:
  - `schema`, `mode` (`off` or `on`), `preset`, `strength`, `overrides`, `colour_policy`;
  - `scenes`, `shots` and `assets`, each `inherit`, `off` or `on`; `custom` (saved looks); and `lock`, which freezes the film's settings.
  - Resolution order is film → scene → shot (or film → asset). An `inherit` entry changes only the effects it names, so an explicit 0 stays 0.
  - An unknown look is reported and left Off there. Its settings are kept, and no other look is used in its place.
  - Undo history: `rendering_history.json`.
- **Requests**:
  - Keyframes: `render.compile_request` adds "Rendering and shading: …" at priority 5, after the Look block.
  - Cast, place and prop pictures: `charpicture.rendering_for` judges each from its own description, not from the request's fixed wording. The cast package (`refpackage`) does the same, and `refgen.price` attaches the look to anything else it is asked to make.
  - Video takes are left alone: they follow their keyframe. Sound, timing and existing media are never touched.
- **Snapshot**: each picture job saves the look and its exact words when it is queued (`job.rendering`). Later changes never alter it. A retry, including a retry on a cheaper model, asks for the same words. The words are part of the "already queued" check, so a changed look is a different picture.
- **Re-render** (`rerender.py`): `plan` and `queue` are PulseFrame's. They reuse the hand-fix path: the keyframe is the only input picture, and the instruction asks to keep the people, pose, costume, camera and setting and to change only light and surfaces. Acting and animation hints are not added to an edit. Only models that can see pictures are offered. A job whose picture couldn't be sent fails before anything is sent; it never falls back to a request from words alone. FilmCrafter adds `variants`, `accept`, `revert` and `reject`. *Use* and *Revert* are steps in the shot history.

## Files

| Area | Files |
|---|---|
| Shared with PulseFrame | `analysis/filmcrafter_engine/rendering.py`, `rendering_presets.json`, `analysis/tests/rendering_cases.json`, `public/rendering/cards/*.webp` |
| Engine | `rerender.py` (new), `render.py` (`rendering_snapshot`, `compile_request`, enqueue snapshot, submit, preview `rendering` delta, no acting hints on edits, no edit without its picture), `handfix.py` (a re-render is kept whole), `charpicture.py`, `refgen.py`, `refpackage.py`, `retrycheap.py` |
| Shell | `src-tauri/src/lib.rs`: `rendering` (free), `rerender` (its `queue` needs a one-use spend token; in `PAID_ACTIONS`); `tauri.conf.json` packages `rendering_presets.json` |
| Screens | `src/RenderingShading.tsx`, `src/Rerender.tsx` (new); `LookPlace.tsx` (row), `Studio.tsx` (sheet, palette), `Keyframe.tsx` (Re-render…, before and after), `Palette.tsx`, `api.ts`, `polish.css`, `public/rendering/large/*.webp` |
| Tests | `analysis/tests/test_rendering.py` (PulseFrame's own tests of the module, the 288 shared cases, and FilmCrafter's requests and Re-render), `src/__tests__/renderingshading.test.ts`, `e2e/shading.spec.ts`, `e2e/ux.spec.ts` (Look has 5 lines) |

## Checked, and not checked

Checked here with mocked providers that record the real outgoing request (nothing was sent or billed):
- all 14 looks and the 288 shared cases, in both apps;
- Off, strength 0 and an old project giving the identical request;
- the glass jar, the empty courtyard, the dark-skinned singer under warm light and the wide two-shot;
- overrides, explicit zero, the lock, reset, undo and redo, saved looks to and from a file, unknown looks;
- a batch whose settings change after it was queued, a retry, cancelling, a failure and its recovery, a long prompt;
- that choosing a card or reading the words makes no request;
- Re-render's one input picture, its refusal of models that can't see pictures, the refusal to send without the picture, Clay's colour question, Use, Revert, Keep the original, and the variant read back from disk.

Not checked (needs your keys and your yes to a price): how well real models follow these words, and how well they keep identity in Re-render. No installer was built and opened for this change; the build's `public/` copy and a test that `tauri.conf.json` lists the data cover packaging.

Known gaps:
- Re-render works on shot keyframes. Cast, place and prop pictures get the look when they are made, but have no Re-render button in FilmCrafter yet.
- A per-asset look (`assets` in the settings) works in the engine but has no screen in FilmCrafter yet.
- The light words don't include "sun" on its own: "late afternoon sun" is not read as lighting already described, while "sunset" or "sunlight" is. This is in the shared module, so a fix belongs in both apps, with the cases made again.
- The words are English only, like the rest of the prompts.
