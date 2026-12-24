# QA report: FilmCrafter 0.57.0 (2026-11-07)

## 0.66.1: checked in the installed app (2026-12-24, Windows)

Installed with the setup .exe and run with a two-person, one-scene script. Nothing paid was made.

- Passed: import a .fountain script, lock it, break it into six shots; who is in each shot matched the script; text typed in What happens was saved when the next click removed a character; an existing film opened with its pictures and video.
- Failed, fixed after 0.66.1: a film with a pinned Kling model still said "Kling", not "Kling 2.6", on the price confirmation.
- Not checked: making pictures, video, lip sync or voices; export; the .msi and the portable .zip; macOS.

## 0.57.0: Fidelity integration, recovery and export validation (slice 8)

Engine: **3,011 tests collected, 3,004 passed, 7 skipped, none failed** (14 new in `test_setpipeline.py`, on real video made with ffmpeg: every stage really runs; the delivered file is read back; an interrupted run resumes with the stage counts checked (inspect once, finish twice); a deleted file is made again; strong random flicker is measured, calmed and the gain is a number; calming can be switched off; the validation catches a delivered file that is shorter and has lost its sound; a failing stage says which and why and keeps the earlier ones; run ids and options are cleaned; a file outside the film is refused; the original clip's hash never changes). Bandit (medium and above): **no findings; the output was read** (empty). TypeScript clean; **952 Vitest tests** (4 new). Rust: the new command's actions match the engine's literal choices (`test_security.py` passes). `rafter run` not run (quota); hand review: run ids are `pl-` plus 8 hex digits before they become a path, every input goes through the video finisher's inside-the-film check, ffmpeg is run with list arguments (no shell), nothing is sent, no key is used.

**Real run on the 60 s test film** (1440 frames at 1280x720, with sound, enhance on, film look, web profile): 315 s in all (enhance 282 s at 5.1 frames a second, calm 10 s, finish 22 s, the rest about a second); all seven checks on the delivered file passed. The time estimate said 549 s (too cautious; the constant was lowered). The film-grain look made the delivery copy 197 MB, which is the existing finisher's behaviour, now stated in the changelog.

Problems found and fixed while building: the video-size parser read a codec tag as the picture size (a 31-million-pixel frame made enhancing crawl); a resumed run crashed when a stage's file had gone missing instead of making it again; my first flicker test pattern was one the existing calmer cannot remove (the test now uses irregular flicker like the finisher's own tests).

**Still not tested:** the Finish panel in the installed app; clips with unusual codecs (ProRes input); very long clips (the limit is 10 minutes, untested); enhancing as a quality improvement judged by eye on real generated video (the enhancer is measured as processing, not judged as taste).

## Earlier: 0.56.0


## 0.56.0: AI-assisted set reconstruction (slice 7)

Engine: **2,997 tests collected, 2,990 passed, 7 skipped, none failed** (15 new in `test_reconstruct.py`, using a stand-in for the AI's answer so the request it receives is inspected: pictures shrunk to JPEG, strict schema, the "never invent" instruction, nothing sent without confirmation, a local brain needing none, a messy answer cleaned, a broken answer changing nothing; geometry checked by projecting the draft back onto the bounding boxes; both drafts drawn and colours read at the objects' places; lock; refusal over another kind of set). Bandit (medium and above): **no findings; the output was read** (empty). TypeScript clean; **948 Vitest tests** (8 new). Rust: the new command's actions match the engine's literal choices (`test_security.py` passes). `rafter run` not run (quota); hand review: references are copied in as PNG after type/size/readability checks (originals untouched), the AI answer is validated and clamped field by field before use, paths are built from generated ids, the only network call is the existing AI brain behind a confirmation, and no key is passed to anything but that brain.

**One real AI call (paid):** gpt-5.5, estimated $0.026 (the provider reports no exact figure), on a Blender render of the film's garden set. 18 objects, confidences 0.28 to 0.82, with notes on what it could not identify. The flat-picture draft reproduced the view; the box draft was rough. Running spend this stretch: about $0.03 on top of the earlier agent test (a few cents) and 85 estimated ElevenLabs plan credits; far under the $10 limit.

Problems found and fixed: a flat picture of a floor-standing object was stretched down to the floor instead of matching the visible region (now flat pictures use exactly the region seen, boxes reach the floor); a wide wall became a box in box mode (now stays a flat picture); the ground checker raised numeric warnings; the floor plan was hidden under walls (drawn as thin lines).

**Still not tested:** a real photograph (only a stylised render); more than one reference picture with a real model; a local model; the screen in the installed app; image-to-3D (not offered).

## Earlier: 0.55.0


## 0.55.0: the continuity inspector (slice 4)

Engine: **2,982 tests collected, 2,975 passed, 7 skipped, none failed** (19 new in `test_setcontinuity.py`, each finding built from a situation made on purpose with cameras placed so the geometry says what it must: off-screen change, unseen leave and arrive, reversed screen direction and a person who turns, people out of frame / not in the set, empty view, contradicting events, deliberate marks kept and the set's version untouched, refused keys, picture comparison against the set's own render and against a flat picture). Bandit (medium and above): **no findings; the output was read** (empty). TypeScript clean; **940 Vitest tests** (6 new). Rust: the new command's actions match the engine's literal choices (`test_security.py` passes). `rafter run` not run (quota); hand review: override keys are validated as `ck-` plus 10 hex digits before use, compared pictures are opened read-only with type/size/readability checks, nothing is sent. Problems found by the tests and fixed: a picture that draws a person (parked off to the side on purpose) was reported as outside the set; my first test cameras sat on the edge of each other's view (a test mistake, not a product fault).

**Still not tested:** a long film with many shots and events (speed); the tab in the installed app; the picture comparison on real generated frames (only synthetic ones).

## Earlier: 0.54.0


## 0.54.0: a clip of a planned shot (DirectorCam)

Engine: **2,963 tests collected, 2,956 passed, 7 skipped, none failed** (3 new in `test_directorcam.py`: a real 24-frame clip counted by ffmpeg, the missing-shot and no-Blender messages, and a real Blender 5.2.2 clip of 12 frames). Bandit (medium and above): **no findings; the output was read** (empty). TypeScript clean; **934 Vitest tests** (2 new). Rust: the `clip` action is in the shell's list and the engine's literal choices (`test_security.py` passes). `rafter run` not run (quota). Tried and dropped: Blender fog as a world volume (renders black in EEVEE).

**Still not tested:** the clip button in the installed app; people moving during a clip (they stand still by design).

## Earlier: 0.53.0


## 0.53.0: Blender look, Blender animation, UI audit second pass

Engine: **2,960 tests collected, 2,953 passed, 7 skipped, none failed** (4 new in `test_blenderbridge.py`: sky/ground/ambient in the script; a **real Blender 5.2.2** rendering a green ground under a blue sky and checking the colours; a real 4-frame animation drawn by Blender in 2 processes and joined, with ffmpeg confirming 4 frames; the no-Blender message). Bandit (medium and above): **no findings; the output was read** (empty). TypeScript clean; Vitest 932 tests (one test, in `performancedirector.dom.test.tsx`, failed once while the machine was busy with a render and passed in isolation and on the full re-run: a timing flake, cause not found). Rust: the new `render` action is in the shell's list and the engine's literal choices (`test_security.py` passes). `rafter run` not run (quota). Real runs: the 60 s film drawn by Blender (1440 frames, 111 s) and checked frame by frame.

**Still not tested:** a screen for the Blender animation (there is none); Blender fog; Blender on macOS/Linux; large real-world scenes.

## 0.52.0: a set for a place (golden path)


Engine: **2,956 tests collected, 2,949 passed, 7 skipped, none failed** (11 new in `test_placeset.py`, on a real film folder; two of them run a **real Blender 5.2.2**: a blank file made in Blender, brought back twice with the set's placement kept, and a user's own .blend read without touching the original). Bandit (medium and above): **no findings; the output was read** (empty). TypeScript clean; **932 Vitest tests in 116 files** (9 new for the place's set section, one test text updated because the Blender note was no longer true); 15 Rust tests (the new command's action list matches the engine's literal choices: `test_security.py` passes). `rafter run` not run (quota); hand review: paths are list items to Blender (no shell), fixed scripts, a time limit, the original .blend is copied and never touched, nothing is sent. Problems found by the tests/real runs and fixed: a picture backdrop stood too high (an asset's `y` is its base), a Blender place's ground fought the model's own floor, the first bring-back was not fitted ahead of the camera.

**Still not tested:** the place's set section in the installed app (screenshots are from the harness with sample data); a large real-world .blend (materials, lights, hundreds of objects); Blender on macOS/Linux.

## Earlier: 0.51.0


## 0.50.0: DirectorCam (virtual production slice 6)

Engine: **2,891 tests collected, 2,884 passed, 7 skipped, none failed** (33 new in `test_directorcam.py`, on a real film and a real set with measured renders). Bandit (medium and above): **no findings; the output was read.** TypeScript clean; **913 Vitest tests in 114 files** (16 for the screen, 1 more real-engine contract test with eight new fixtures); 15 Rust tests. Security review by hand (the scan service quota is used up): every action is on the fixed list the shell checks and the command line lists its choices literally so the check can read them; plan ids are `dp-` plus letters and digits before they become a path; every number is clamped, every list limited (16 shots a plan, 40 plans a set, 3 subjects a shot); a plan or set file of the wrong shape is refused and left alone; packages are written only under the set's own folder; nothing is sent, generated or deleted (a removed shot or plan is kept). Problems found by the tests and fixed before release: the beat planner took the first person named in a clause as its subject, so "rushes to help the vendor" made the vendor the one who rushes (now the subject is who is named before the verb, carried over otherwise); choosing a shot size read the choice after waiting for the engine and sent the old one. Test mistakes corrected (not product faults): a test set with no ground under the backdrop (a 2.5D set made of vertical pictures reports the empty floor as a gap, correctly).

**Still not tested:** a picture or video generated from a package; a photographic set; stories in other languages; the screens in the installed app.

## 0.49.0: WorldLock, a persistent 2.5D set (virtual production slice 3)

Engine: **2,858 tests collected, 2,851 passed, 7 skipped, none failed** (43 new: 15 in `test_worldmath.py` against hand-worked numbers, 28 in `test_worldlock.py` on a real film folder with real pictures and measured renders). Bandit (medium and above): **no findings; the output was read** (the first full run of this release had one failing test, the shell/engine action check, because the new command line listed its actions in a variable the check could not read; fixed and the whole suite re-run). TypeScript clean; **896 Vitest tests in 113 files** (14 for the set builder, 1 more real-engine contract test with five new fixtures); 15 Rust tests. Security review by hand (the scan service quota is used up): every action is on the fixed list the shell checks; set ids are checked to be `ws-` plus letters and digits before they become a path, so no id can reach outside the film; every number is clamped, every name trimmed and limited; pictures are checked for type, size and pixel count and copied in (the original is never touched); a record that points outside the film is never followed; a locked set refuses every change; nothing is sent, nothing is generated, nothing is deleted (removed pictures and sets are moved aside); a set file of the wrong shape is refused and left as it is. Test mistakes found and corrected while building (not product faults): test pictures placed where the camera could not see them (a floor object 3.5 m from a camera at head height is below the frame).

**Still not tested:** a set made from real photographs; many layers (speed); the screens in the installed app.

## 0.48.0: virtual production slice 2 (video, keyframes, production mode) and an Agent Studio fix

Engine: **2,815 tests collected, 2,808 passed, 7 skipped, none failed** (26 new: 21 in `test_vpvideo.py` on a real H.264 clip made with a known transparency in every frame, 5 in `test_shotproduction.py`). Bandit (medium and above): one finding in the first run (a SHA-1 content fingerprint used to recognise the same picture twice, flagged only because it did not say it is not for security), fixed with `usedforsecurity=False`; clean on the re-run. TypeScript clean; **881 Vitest tests in 112 files** (9 for the video screen, 7 for the production-mode picker, 1 more real-engine contract test with four new fixtures made from the real clip flow); 15 Rust tests. Security review by hand (the scan service quota is used up): every action is on the fixed list the shell checks; a clip is checked for type, size, length and dimensions before any frame is read; the video tool is run with fixed arguments (no user text reaches it; file names are generated); a cancel request is a flag file inside the film; every setting and keyframe is clamped; nothing is sent, nothing is generated, nothing is deleted except a run's own unfinished output when it is cancelled or fails. Problems found by the tests and fixed before release: the first flicker measure could not see flicker (it ignored every pixel that changed); a cancelled render failed on Windows because the output file was still held by the video tool; the shot's mode cleaning crashed on a list instead of ignoring it; rail tools did nothing in Agent Studio (it draws none of them).

**Still not tested:** camera footage or a real generated clip; other compression than the one test clip; very long or large clips; an editor opening the ProRes or WebM files; the screens in the installed app.

## 0.47.0: cutout studio (virtual production, slice 1) and a clearer Layers panel

Engine: **2,789 tests collected, 2,782 passed, 7 skipped, none failed** (46 new: 26 in `test_keying.py` on synthetic plates with known answers, 20 in `test_vpstudio.py` on real files in a real film folder). Bandit (medium and above): **CORRECTION: this was reported as no findings, but the 0.47.0 run had one (a SHA-1 content fingerprint in `vpstudio.py`, not a security use) that was not read; it is fixed in 0.48.0.** TypeScript clean; **864 Vitest tests in 110 files** (12 for the cutout screen, 2 for the Layers panel, 1 new real-engine contract test with five new fixtures); 15 Rust tests. Security review by hand (the scan service quota is used up): every action is on the fixed list the shell checks; pictures are copied into the film and the original is never touched; file type, size and pixel count are checked before a picture is opened; every setting is clamped; a record that points outside the film is never followed; no key is given to the engine, nothing is sent, nothing is generated; nothing is deleted. Problems found by the tests and fixed before release: the first key ramp lost the soft edge and left the weaker-coloured parts of the subject half transparent (now an auto-scaled straight ramp), the subject was placed by its picture edge instead of its feet (now feet-anchored by default).

Layers panel: with no layers the panel opens with four plain choices and says where the playhead is. Checked by component tests; **not seen on screen by me**, and no other rail tool was clicked through in the installed app (each tool's handler and sheet were checked in the code, and the rail has component tests).

**Still not tested:** a real photograph or real generated green-screen plate; hair on a real subject; video; speed on large plates; the screens in the installed app.

## 0.46.0: one menu rail, dialogs that do not clip

Front-end only: TypeScript clean; all Vitest tests pass (the rail has 10 component tests, including that every tool is handled by the Studio and that no screen builds its own rail); two older source-level tests were updated because the rail moved into one file. No engine or shell change, so the engine suite was not re-run for this release (last run, 0.45.0: 2,743 collected, 7 skipped, none failed). **Not seen on screen by me:** the browser preview does not cover film screens, so the rail layout, the hand-off from a film screen to a Studio tool, and the dialog fix (a CSS change for the clipping in your screenshot) are checked by tests and by reading the styles, not by looking at the installed app.

## 0.45.0: music director

Engine: **2,743 tests collected, 2,736 passed, 7 skipped, none failed** (24 new in `test_musicdirector.py`, on real films, real audio and the real mixer). Bandit (medium and above): no findings. TypeScript clean; **842 Vitest tests in 108 files** (12 for the screen, 1 new real-engine contract test with four new fixtures); 15 Rust tests. Security review by hand (the scan service quota is used up): every action is on the fixed list the shell checks; text, numbers, lists, motif and spot counts are validated in the engine; the film path goes through the same `film_dir` check; no key is given to the engine; nothing is generated, sent or paid for; music whose licence says commercial use is not allowed is never put into the film; nothing is deleted. Bugs found by the tests and fixed before release: the suggested energy followed the loudest word instead of the mood the words point to most. A test mistake was corrected (a file of the wrong shape is refused and left alone by design).

**Still not tested:** music generated from the words (none was made); anything by ear; the suggestion rules on films not written in English; the screens in the installed app.

## 0.44.0: mixer automation and the same left rail on every film screen

Engine: **2,719 tests collected, 2,712 passed, 7 skipped, none failed** (19 new in `test_mixerauto.py`, measured on real audio; the old suites were re-run unchanged). Bandit (medium and above): no findings. TypeScript clean; **829 Vitest tests in 107 files** (10 for the curves panel, 3 for the rail); 15 Rust tests. Security review by hand (the scan service quota is used up): every new action is on the fixed action list the shell checks; lane names, point counts, levels, group names and marker counts are validated in the engine; the film path goes through the same `film_dir` check; nothing is deleted, nothing is sent anywhere, no paid call. Bugs found by the tests and fixed before release: a panel that cleared a typed marker or group even when the engine refused it. Test mistakes found and corrected (not product faults): a export test that read the first export after the second had replaced it; windows that fell outside a 4.5 s film.

Navigation: the left rail (Home, the golden-path steps with a tick on finished steps and a dot on the next one, Settings) is now on every film screen and in Agent Studio; the timeline Studio's rail gained Story, Cast and Shots to go back. Checked by component tests and type checks; **not yet looked at in the installed app by a person**.

**Still not tested:** anything by ear; dragging a curve (the screen edits numbers); an editor opening the markers.

## 0.43.1: real-speech tests

The full write-up with the numbers is `docs/REAL_TESTS.md`. TypeScript clean; **816 Vitest tests in 105 files** (8 new engine-contract tests: the real components fed 20 answers made by the real engine, `src/__tests__/fixtures/engine/`, regenerated by `scripts/make_engine_fixtures.py`); **15 Rust tests**; **2,693 engine tests passed, 7 skipped**. The inspector's rules changed after the real tests (a click must also exceed 0.6 of the local peak and the neighbouring blocks' median jump; noise floor is the quietest 5%, limit -45 dBFS) with **6 new tests on two real-speech recordings** (`analysis/tests/data/`); the other 23 inspector tests pass unchanged. One paid check was made: three ElevenLabs lines, 136 credits estimated and 30 reported, through the app's own confirmation, estimate and ledger ceiling (400 credits), key read from Credential Manager for that process only.

**Still not tested:** anything by ear; human recordings; the installed app driven by a person; an editor opening an export; the in-app microphone recorder.

## 0.43.0: professional audio export

## 0.43.0: professional audio export

TypeScript clean; **808 Vitest tests in 104 files** (7 new in `proaudio.dom.test.tsx`); **15 Rust tests**; **2,687 engine tests passed, 7 skipped** (the first full run had one failure in an older test's error handling, described below and fixed; 2,687 is the clean rerun). **21 new engine tests** in `tests/test_proaudio.py` write real files and read them back: sample rate, bit depth, channel count and length of every stem and mix; the Broadcast `bext` chunk (time reference in samples, originator, loudness) read back by this tool **and by ffmpeg** (an independent reader); the OpenTimelineIO file read by the **real OpenTimelineIO library** (tracks, clips, a start time, media paths that exist in the folder, overlapping sounds split over more than one track); each stem checked to hold only its own lane (by frequency, since a Foley sound, an effect, music and a voice share the timeline); the mix equal to the stems times one gain (32-bit, error under 0.002); the FINAL mix measured with ffmpeg's EBU R128 meter at the target within 0.6 LU and its true peak under the ceiling; a loud mix turned down to the ceiling with the report saying so; a line moved by Timing and ADR sitting 0.5 s later in the dialogue stem; cue sheet rows, timecodes at a 01:00:00:00 start, licence columns and formula neutralisation; and nothing in the film changed (every file hashed before and after) with no scratch files left. `tests/test_security.py` confirms the new `film_proaudio` command's actions match the engine's; the mixer and cue tests still pass with the new Foley lane and the raw-float stem option. Bandit on `proaudio.py`: two low notes (the subprocess import and the ffmpeg call, which uses a fixed argument list; no shell). Manual review: every setting from the screen is validated (rate, bit depth, target, ceiling, a timecode that exists at the frame rate); the title used in file names keeps only letters, digits and a few marks; media copies get a hash prefix so names cannot collide or escape the folder; nothing outside `exports/audio/` and `cache/pro-audio/` is written and the cache folder is removed afterwards; a film over 20 minutes and a WAV over 4 GB are refused rather than written wrongly. `rafter run` could not be used (quota).

Found while testing: installing the real OpenTimelineIO library (test only) made two previously skipped tests run. They show that **the existing editor hand-off's OTIO file opens correctly in the real library**. One older test then failed only because its way of skipping when the library has no CMX 3600 reader raised a `TypeError` with newer library versions (the reader is a separate package there); the test's error handling was fixed, the product was not at fault. Also fixed in my own code while testing: the file title was first turned into `My_Film` (spaces replaced) so the files did not have the names the report promised.

**Not tested:** any editor (Pro Tools, Reaper, Resolve, Premiere) opening an export; the mixes by ear; positions against a trimmed cut (the export follows the shot list, as the preview does); a film near 20 minutes; the panel with a screen reader or at 125% or 150% scaling.

## 0.42.0: timing, dub-fit and ADR

## 0.42.0: timing, dub-fit and ADR

TypeScript clean; **801 Vitest tests in 103 files** (11 new in `timingadr.dom.test.tsx`); **15 Rust tests**; **2,665 engine tests passed, 8 skipped** (23 new in `tests/test_adrsync.py`; `tests/test_security.py` confirms the new `film_adrsync` command's actions match the engine's; the existing voice, cast-voice and mix tests still pass with the new take kinds and the line offset). The new tests use real audio and real ffmpeg: a fitted take has the length the tempo predicts and the same pitch (measured by FFT at 440 Hz), the real mixer places a moved line 12 frames later or earlier, the line-up estimate finds a known shift in both directions and does not confidently match unrelated sound, and the original recording is byte-identical after every operation. Bandit on `adrsync.py`: two low notes (the subprocess import and the ffmpeg call, which uses a fixed argument list on a film-internal path and a validated tempo; no shell). Manual review: every number from the screen is validated (whole frames only, a bounded offset, a tempo between 0.5 and 2, a target length between 0.3 and 120 s), a relative path is checked with `inside` and `..` refused, results are checked for length and silence before they are kept, records are written atomically with the app's safe writer, nothing is replaced (retakes and fitted takes are new takes; a replaced recording goes to `voice/_removed`), and the cast-voice take list and `use_take` still require a take's record to name the same person. Found while testing and fixed: the line-up suggestion was first computed as "current offset plus the measured shift", so applying it twice would have doubled the move; it is now the absolute target and a separate "move by" amount, and a test applies it and asks again. `rafter run` could not be used (quota).

**Not tested:** anything by ear (fitted takes, ADR retakes); real recordings against a real picture sound (a video model's own sound is only a guide if it says the same thing at the same pace); the panel on a real film; Windows scaling or screen-reader use of the new panel. Not built: word-level alignment, drop-frame timecode, pitch-shifted fitting, an ADR booth that plays the picture while recording.

## 0.41.0: audio quality inspector

## 0.41.0: audio quality inspector

TypeScript clean; **790 Vitest tests in 102 files** (7 new in `audiocheck.dom.test.tsx`); **15 Rust tests**; **2,642 engine tests passed, 8 skipped** (23 new in `tests/test_audioqa.py`; `tests/test_security.py` confirms the new `film_audioqa` command's actions match the engine's). The new tests measure synthetic sound with known faults (clipped, dropouts, a step discontinuity, cancelling channels, a long silence, steady noise under a voice-like signal) and clean sound that must report nothing, use the real ffmpeg loudness meter on real files, and hash the whole film before and after to show the inspector changes nothing. Bandit on `audioqa.py`: no findings. Manual review: read-only (it opens files only for reading and writes none), a file named by the screen must be inside the film or a full path (a relative path is checked with `inside`, `..` refused) and is passed to ffmpeg as an argument, never through a shell; recordings and cue sounds are capped at 60 each and a file over an hour is refused; a damaged or unreadable file is reported as a finding, never raised. Found while testing and fixed: the noise-floor rule first used an absolute loudness cut-off that counted a noisy voice's pauses as speech, so the noise was never reported; it now compares with the loud parts of the same recording. `rafter run` could not be used (quota).

**Not tested:** real recordings, music or ambience (all limits are rules of thumb chosen for this tool and may over- or under-report on real material); a long film; the panel on a real film; Windows scaling or screen-reader use of the new panel.

## 0.40.1: scrubbing updates the picture

Front end only. TypeScript clean; **783 Vitest tests in 101 files** (9 new in `player.dom.test.tsx`: which shot the player shows, when a video must be moved paused and playing, and the clip element with a mocked media element). The engine and Rust code were not touched, so their suites were not rerun for this release (last full runs: 2,619 engine tests, 15 Rust tests at 0.40.0). One test in the suite (`performancedirector.dom.test.tsx`) failed once while a dev server was running at the same time and passed on every rerun, with and without these changes (a timing flake under load). In a real browser (the screenshot test page, no selected shot), moving the scrub bar changed the displayed shot (S01-01 at the start, S01-03 in the middle, S02-02 near the end).

**Not tested:** the installed app with a real rendered film and real video files; a selected shot followed by scrubbing in the browser (the test page does not let a shot be selected by clicking, so this case is covered by unit tests of `shotToShow`, `seekForSelection` and `needsSeek` only); very large files without a preview copy (a large video can still be slow to seek; "Make preview copies of big clips" in the cut lane exists for that); scrubbing while exporting.

## 0.40.0: sound design (soundscapes and Foley)

TypeScript clean; **774 Vitest tests in 100 files** (9 new in `sounddesign.dom.test.tsx`); **15 Rust tests**; **2,619 engine tests passed, 8 skipped** (23 new in `tests/test_sounddesign.py`; `tests/test_security.py` confirms the new `film_sounddesign` command's actions match the engine's; the existing 52 cue and mix tests still pass with the new `pan`). The new tests run the real mixer on real audio: a sound panned left or right is louder on that side, a far sound is 14 dB quieter than a near one, cues made before `pan` existed still mix in the centre. Bandit on `sounddesign.py`: no findings. Manual review: every value comes from the screen and is cleaned (known distances and sides only, numbers clamped, lists and text capped, a named library sound must exist in the film's library), no subprocess, no file path from the screen, records written atomically with the app's safe writer, nothing is deleted (a removed event moves aside and its cue is removed from the plan; the sound file stays), the suggestion rules read text with fixed patterns (no model, no network). One bug found and fixed while testing: a regular expression written through a shell heredoc lost its `` and silently never matched, so who performed a sound was wrong; the test for attribution now covers it. The installers built (0.40.0 setup and MSI). `rafter run` could not be used (quota).

**Not tested:** anything by ear (timing guesses; the 0 / -6 / -14 dB distance steps; the balance); suggestions on real screenplays beyond the test scripts; the panel on a real film; Windows scaling or screen-reader use of the new panel.

## 0.39.0: vocal performance plans

TypeScript clean; **765 Vitest tests in 99 files** (7 new in `performanceplanner.dom.test.tsx`); **15 Rust tests**; **2,596 engine tests passed, 8 skipped** (20 new in `tests/test_performplan.py`, run with the network switched off; `tests/test_security.py` confirms the new `film_performplan` command's actions match the engine's). Bandit on `performplan.py`: no findings. Manual review: every value comes from the screen and is cleaned (known sounds only, positions that do not exist are dropped rather than moved, numbers clamped, lists and text capped, a feeling written by the person has everything but letters, digits, space, apostrophe and hyphen removed so it cannot break out of a `[tag]`); no file path or subprocess; records written atomically with the app's safe writer; applying a plan needs a saved, approved plan made for the line's current words and only sets the spoken version, so nothing is spoken or paid for, and Speak this keeps its own price and yes. The installers built (0.39.0 setup and MSI). `rafter run` could not be used (quota).

**Not tested:** any spoken result (no ElevenLabs call was made): whether `[tags]` such as grunts, winces or a named feeling do what they say, how a feeling change inside a line sounds, whether capitals stress a word; the planner on a real film; Windows scaling or screen-reader use of the new panel.

## 0.38.0: voice identity

## 0.38.0: voice identity

TypeScript clean; **758 Vitest tests in 98 files** (9 new in `voiceidentity.dom.test.tsx`); **15 Rust tests**; **2,576 engine tests passed, 8 skipped** (21 new in `tests/test_voiceid.py`, run with the network switched off; `tests/test_security.py` confirms the new `film_voiceid` command's actions match the engine's). Bandit on `voiceid.py`: no findings. Manual review: no subprocess, no file path taken from the screen (the cast library is keyed by a hash), records written atomically with the app's safe writer, candidate voices from the screen are validated and cut down, a sample link is checked by the existing ElevenLabs host rule before anything is fetched, an approved voice is still protected by the existing guard when a library character is applied, and a cloned voice needs the owner's agreement confirmed again. `rafter run` could not be used (quota). The installers built (0.38.0 setup and MSI).

**Not tested:** any real ElevenLabs call (search, sample or voice set); the panel on a real film; whether the ranking suits real voice labels; Windows scaling or screen-reader use of the new panel.

## 0.37.0: speech to speech

## 0.37.0: speech to speech ("Perform it yourself")

Run on the baseline first (0.36.2 from `Olusegune/FilmCrafter3`, identical to the Desktop source folder by file hash): TypeScript clean; 740 Vitest tests; 15 Rust tests; 2,532 engine tests passed, 8 skipped; `npm audit --omit=dev` 0 vulnerabilities (5 dev-only, in vite/vitest); `pip-audit` none; `cargo audit` 0 vulnerabilities, 13 "unmaintained" warnings.

After the change: TypeScript clean; **749 Vitest tests in 97 files** (9 new); **15 Rust tests**; **2,555 engine tests passed, 8 skipped** (23 new in `tests/test_revoice.py`). `tests/test_security.py` confirms the new shell command's allowed actions match the engine's. Bandit on the new files: 2 low notes (subprocess import and call; the call uses a fixed argument list, no shell). The secrets scan finds nothing real (hits are in the local Python environment and the fake token `0123456789ab` in a screenshot fixture).

Security review (manual; `rafter run` could not be used because the account's scan quota was used up): command injection (none: list-form arguments), path traversal (relative paths checked with `inside`; names from hashes and validated keys), consent (refused without owner agreement, whose voice and use; revoked or changed references refused), output validation (silent, empty or wrong-length results refused), network (conversion runs with the model library offline; only Install may download), supply chain (pinned versions, but two package indexes and no hashes). Not addressed: a local user who can write to `~/.filmcrafter/voiceconv/site` can run code as themselves (they already could).

Real run (no fakes, processor only, 2026-11-06): Install gave 3.0 GB (`torch 2.6.0+cpu`, `chatterbox-tts 0.1.7`); a Windows text-to-speech male line (8.0 s, 92 Hz) converted to a female reference (178 Hz) in 33.9 s, 8.0 s output, median pitch 157 Hz; the repeat call was a cache hit. Details in `docs/SPEECH_TO_SPEECH.md`.

**Not tested:** how the converted voice sounds (nobody has listened; test audio was text-to-speech, not human recordings); the microphone recorder in this flow; the installed app walked through by a person; 125%/150% scaling and screen-reader use of the new panel; Install on a second, clean computer.

## Earlier: 0.36.2 (2026-11-04)

## 0.36.2 proof-scene release matrix

The complete local matrix was rerun after the first-scene executor, dependency-aware revisions and seven-department proof board were integrated. Final result: **13 groups passed, 0 failed, 0 skipped**. TypeScript passed; **734 Vitest tests in 94 files** passed; **15 Rust shell tests** passed; engine groups passed with **1,771 unit**, **337 regression**, **235 security**, **61 acceptance**, **729 integration** and **2 end-to-end** tests (**3,135 engine passes**, plus optional-dependency skips). The repository secret scan, Bandit medium/high scan, `pip-audit`, and production `npm audit` all passed with no findings.

Agent Studio's focused suite is now **15 engine tests** and **6 component tests**. It covers restart recovery, stage migration, a consolidated approval/failure inbox, targeted revision impact, ambiguous-scope blocking, approved-asset preservation, cloud proof-scene refusal without the existing cost gate, first-scene-only local queueing, durable resume records, disabled motion-graphics drafts, and the guarantee that department preparation creates no audio or render provider job. TypeScript, the production web build, Rust shell and Windows Tauri packaging also passed.

Manual or paid checks not performed: no real image, video, voice, music or SFX provider call; no subjective review of a generated proof scene; no physical Windows display test at 125%/150%; no keyboard-only screen-reader session; no Authenticode verification because the builds are unsigned. The local scene-preview export is covered through its existing export/mix tests and the new orchestration boundary, but was not rendered from a real completed ComfyUI scene during this run.

## Agent Studio whole-pipeline extreme pass

The 0.35.1 cycle ran the complete local matrix after adding whole-film production manifests and department model routing. Final results after correcting the two findings were: TypeScript build passed; **732 screen/Vitest tests** passed; 15 Rust shell tests passed; engine phases passed with **1,765 unit**, **337 regression**, **235 security**, **61 acceptance**, **729 integration** and **2 end-to-end** tests (3,129 engine passes total; optional tests skipped where their dependency is absent). The secret scan, Bandit medium/high scan, `pip-audit`, and production `npm audit` all passed with no findings. Agent Studio's focused set was **9 engine tests**, **4 component tests**, and **2 real-browser Playwright checks** including WCAG A/AA scanning and compact-desktop reflow.

Hostile cases added in this cycle: a damaged `agent-studio.json` recovers without changing `project.json`; overlong provider/model names and control characters are bounded and cannot become filesystem paths; an accepted whole-film manifest is atomically replaced and leaves no temporary files; image, video, voice, music and SFX choices survive in the manifest; the review screen renders characters, wardrobe, sets, score, SFX and motion-graphics suggestions together. Paid work remains outside the Agent Studio command allow-list.

The run found and fixed: (1) the audio-provider API returns `{providers: [...]}` but Agent Studio expected a bare list, leaving score/SFX choices empty; (2) Hype Williams was incorrectly represented as a geographic “Music video” region and is now categorized Global; (3) the sound-generation sheet could log a harmless null-response error under test and is now tolerant; (4) the intake was too dense, so department model selection is a compact disclosure with an Automatic/choice-count summary, while approved projects show their routing choices in the brief; (5) long generated production descriptions now wrap instead of widening the review layout.

Not performed: real paid image/video/voice/music/SFX calls, subjective judgement of generated creative quality, a screen-reader session, or a physical Windows display at 125%/150%. These require credentials, spend authorization, human taste, or hardware inspection. The installer remains unsigned until an Authenticode certificate is configured.

What has been tested, how, what it found, and what has **not** been tested. It is written to be re-run: every number below comes from a command in the last section.

## Automated checks (all passing)

| Check | Result |
|---|---|
| Engine tests (Python, `pytest`): story, bible, shots, make, blocking, looks, principles, render with a mock provider, interchange, security, golden film, end-to-end | **1,976 passed**, 8 skipped (optional-dependency tests), 0 failed |
| Screen tests and logic (`vitest`): every screen's markup and arithmetic, the guide, the shortcuts, the looks | **549 passed** |
| App shell (`cargo test`) | **9 passed** |
| The shell's allow-lists match the engine's actions and the frame shapes (a test across Rust, Python and TypeScript) | passing |
| Secrets scan (`rafter secrets .`) | none found |
| The guide lists every look the app has (a test reads `styles.json`) | passing |

Not run: `rafter run` (the remote code-analysis scan; it needs an API key). This release's changes read and write only the film's own folders; the one place that reads a secret is a throw-away test script outside the repository.

## Every screen opened in a real browser engine

All **41** screens of the screenshot harness (Home, New film, the story workspace, Cast & World, Rules & style, Shots and its tabs, Blocking, the Studio and its inspector, Make, Export, the Supervisor, the Continuity check, the writing-help sheets, the Direction library, the Look picker and the rest) were opened in headless Edge with console errors and uncaught exceptions recorded: **none from FilmCrafter's own code**. (The testing browser's Grammarly extension throws one error of its own; it is filtered by reading, not hidden.)

Interaction was tried, not only rendering: dragging a person and a camera on the Blocking plan (it moves and saves), clicking through the kind of film, the look, the genre feel and the animation principles (state follows the clicks), and the Studio inspector's Advanced fold.

## Accessibility scan (automated)

`PF_A11Y=1 node scripts/docshots-edge.mjs` runs axe-core (WCAG 2.1 A and AA) on every one of the 41 screens: **0 findings** after this cycle's fixes (7 kinds were found first, listed below). Automated rules catch only part of accessibility (roughly names, roles, contrast and structure); it is not a substitute for a keyboard-only or screen-reader walk-through, which has not been done.

## Voiceover (new in 0.15.0)

34 engine tests: file names to shots and people (odd spellings, the longer name winning, unknown names asked about, never guessed), bad files refused with a reason, attaching, lengthening a short shot, replacing and removing without deleting, the render request for Seedance 2 (audio sent, who speaks named, the recording beating native speech), the exported film playing the recording at its shot, the hand-off folder, and a film from elsewhere unable to point outside itself. A security review (path containment, size and length limits, no shell) found two hardening gaps that are fixed. **Not tested:** a real provider run with a recording (needs your permission and a spend cap), two people speaking in one shot, long films with hundreds of recordings.

## Measured, and decided against (0.16.0)

- **A long-running engine process.** Each engine call starts Python and answers in about 0.18 to 0.22 s (shots, make status, voiceover, blocking on a 58-shot film), of which about 0.24 s is importing the modules once. A resident process would save a fifth of a second per call, which no one would feel, and adds a process to supervise and restart. Not built. Reconsider if real use shows lag.
- **Removing the music-era code.** A reachability check from the app shell's commands finds 90 of the 93 engine modules still reachable; of the three it did not reach, two (`animation_principles`, `styleguard`) are in use (imported with an alias the check does not follow) and one (`model_audit`) is a developer tool. The music-era code is not dead: the app can still open PULSEFRAME projects. Removing it would mean dropping that, which is your call, not a clean-up.

## Film audit (every shot's prompt)

`python scripts/audit_film.py "<film folder>"` (free; nothing is sent) was run on the repaired Summit Sprout film: 58 shots, 45 with people, **0 problems** for pictures. For video it also passes (spoken lines are meant to reach video, so the quoted-speech check is for pictures only). Before this release the same film failed in four ways (see the table below). Screenplay layouts tested: numbered scene headings, forced `@Name` cues, title pages with author and contact lines, `(V.O.)`, `(O.S.)`, `(CONT'D)`, scripts with no scene headings, PDF-extracted text.

## Layout at the smallest window

All screens at 1100 px (the app's minimum width) and 1280 px: nothing outside the window, no sideways scrolling (`PF_OVERFLOW=1 PF_WIDTH=1100`). Tested in a browser engine, not in the installed window; nothing was tested below 1100 px (the app does not allow it), at 125% or 150% display scaling, or on a second monitor.

## Large film

A synthetic 300-shot film: the engine (breakdown 2.2 s; sync 1.0 s; shots view, make status, continuity, hand-off and blocking each 0.1 s or less) and the screens (`?n=300` in the harness; `PF_PERF=1` prints sizes). Select & review, Make and Shots draw in under 3 s with 2,100 to 4,900 page elements and 40 to 84 MB of script memory, no errors. Scenes fold in Select & review (a film over 60 shots opens with only its first scene open), so a 300-shot film is one scene of tiles and a list of headings.

## Real runs

- **Kie.ai, 2026-10-10:** the same shot in photoreal, 3D, 2D hand-drawn and two stop-motion versions (one with a filmmaker's approach applied), and a 4-second video: 7 pictures and 1 video, about $0.96. The looks were distinct, the blocking held, the video stayed on-model.
- **DaVinci Resolve Studio 21.1:** the hand-off imported through Resolve's scripting API: the Final Cut XML, the EDL and the OpenTimelineIO file each give the six clips and 20.0 seconds.

## What testing found and fixed this cycle

| Found by | Problem | Fixed |
|---|---|---|
| Real Kie.ai run | A film with no pictures yet could not make its first picture (the automatic models need a reference) | text-only model of the same family is used when there is nothing to edit |
| Real Kie.ai run | Subtitles drawn into pictures, from quoted speech in the prompt | the prompt says who speaks, never the words |
| Resolve import | The EDL named clips after the original files, so Resolve placed one clip six times | the EDL names each clip after its copy in the hand-off folder |
| Use (user report), real screenplay | An all-capitals title was read as a speaker (shot 1 "Title speaks", scenes off by one); action shots had no people; people with long picture names were never sent; one person could take every picture slot | all four fixed; a test for each |
| Use (user report) | A shot with no people could not make its picture on GPT Image 2.5 Flare ("Needs an image"): the fallback to a text-to-image twin only covered Nano Banana | every image-to-image model falls back to its text twin; the audit tool checks it |
| Film audit | A pronoun action shot ("She wrinkles her nose") had no one in it; numbered scene headings were not scenes; a forced @Name was not a speaker | all three fixed; tested |
| Whole-app pass (0.21.0) | A dialogue shot with no recording sent the film's silent soundtrack to Seedance as "the voice" and told it to speak along to it (probably why the first videos were mute) | films send no audio without a recording; tested |
| Whole-app pass | The File menu said "New Music Video" and most items did nothing from the film screens; the one-file save packed only the render project (no story, cast, shots or recordings) | a film-aware menu and a `.filmpack` of the whole film; round trip tested |
| Whole-app pass | Joining two shots lost the joined shot's recording; a deleted shot's recording stayed filed under an id a new shot could be given | recordings move or are put aside; tested |
| Film audit | Scene blocking kept a ghost character from an old breakdown and put it into prompts | blocking follows the shots; tested |
| Whole-app pass | Installer and app descriptions said "music video"; FilmCrafter registered `.pulse` and Producer files (PULSEFRAME's) with the old waveform icon | FilmCrafter's own icon, `.filmcrafter` and `.filmpack` only |
| Use (user report, with pictures) | A friend drawn in another character's clothes: the previous shot's picture was sent as a reference to a shot of other people; "two friends" had no friends in the shot | the reference is sent only for people the shots share; plurals mean the scene's numbered friends; tested |
| Clean-up | A Word (.docx) screenplay was silently cut after 6,000 characters | read whole; tested |
| Use (user report) | Choosing 21:9 in the Shape list gave 16:9 again: the shape was saved on the render project only and the next sync rebuilt it from the film | the film's shape is set from every place it can be chosen; tested |
| Use (user report) | The voiceover could not be found: it was only on the Shots screen, which Simple mode hides | opens from the Studio's bar and the Export screen as a sheet |
| Use (user report) | The Export format list had no 21:9 (nor 4:3, 4:5, 3:4, 9:21), and did not start on the film's shape | one format per frame shape, shared by three screens, tested against the engine |
| Accessibility scan | Film strip blocks' names did not contain their visible text | name now matches the text |
| Accessibility scan | The Studio's inspector tab list held a button that is not a tab | Advanced sits beside the tab list |
| Accessibility scan | Three selects (Aspect, Quality, Lip-sync) had no name | named |
| Accessibility scan | Select tiles' labels differed from their visible text | named by what they show |
| Accessibility scan | Direction cards were a radio containing buttons and a fold | a real radio, its label, the fold beside it |
| Accessibility scan | The lighting strip was a "picture" holding buttons; a Lighting summary held a checkbox | group role; the tick moved out of the summary |
| Screen sweep | Duplicate React key on Clean up; a dropdown given a null value on New film | both fixed |
| Screen sweep | Two panels (shot references, acting beats) crashed on a reply with a part missing | made tolerant; sample data corrected |
| Screen sweep | The film screen could be blanked by a progress reply with a part missing | made tolerant, tested |
| Screenshots | The Studio's top bar overflowed under the inspector on a film | Director Mode moves into More when the bar is full |
| Screenshots | A "Can't play" message in film mode spoke of a song | worded for the soundtrack |
| Frame-shape work | Changing Aspect in the Studio would have been undone by the next sync | the film keeps its shape; the Studio changes both |
| Looks work | Photorealistic looks would have had "photograph" reworded away like drawn looks | every photoreal look is exempt, from the data |

## What 0.19.0 changed, and how it was checked

- **Screen sweep** (47 screens, 1100 px and 1280 px wide): no console errors, 0 accessibility findings, no overflow. Run after the clapperboard, waveform and big-film changes.
- **Home clapperboard:** looked at in a browser (arm open and board scaled up mid-loop); structure and reduced-motion tested. Not seen in the installed app.
- **Waveform:** drawn from a generated test WAV in the browser harness (decode, bars, collapsing when a file can't be decoded); the peak arithmetic is unit tested. The `asset:` fetch inside the installed Tauri app is **not** tested.
- **Big films:** on the 300-shot harness film, relayout fell from about 115 ms to about 34 ms with off-screen cards skipped. Measured in a headless browser, not on a real film.
- **Nano Banana 2.1:** a read-only key check (no generation, no spend) showed the Kie key valid (17,451.6 credits) and `gemini-nano-banana-2.1` available to the Google key; no fal key was found. Kie's manifest was fetched live: model id `nano-banana-2-1`, 10 reference pictures, 1K/2K/4K, 15 shapes. Three engine tests cover the default, the list and which endpoints see pictures. **No picture has been made with it yet.** fal's 2.1 is untested; thinking level and web-search grounding are not passed on.
- **Minimum window height** 700 to 660 for 150% display scaling on a 1080p screen: reasoned from the screen arithmetic, not tried on a real 125% or 150% display.

## What 0.20.0 added, and how it was checked

- **Drop on a person, Undo, the recorder** (structure, WAV encoding, silence trimming, next-unvoiced-line, who is under the pointer): unit tested; the recorder's layout and the blocked-microphone message were seen in the browser harness. **Not tested:** a real microphone, Windows' microphone permission in the installed app, the drag-over highlight and drop-on-a-name (they only exist in the real window).
- **ElevenLabs voices** (`cast_voice`): 17 engine tests with every ElevenLabs request faked: no key means nothing is asked; the plan is read only when the plan view asks; a library voice is kept; a designed voice is heard before it is kept and a preview id cannot be a path; cloning refuses without consent, a non-audio file or a 30 MB+ file, and sends nothing then; a line is never spoken without a confirmed yes; a repeat is free; a busy service is retried but a refusal or a used-up plan is not; your own recording replaces a spoken one and the spoken one is kept. **Not tested against the real ElevenLabs** (no key stored here): the request shapes follow ElevenLabs' published reference (`/v1/text-to-voice/design`, `/v1/text-to-voice`, `/v1/voices/add`, `/v1/text-to-speech/{id}`, `/v1/user/subscription`, `/v2/voices`).
- **Home card padding:** seen in the browser harness; a test keeps it from growing back.

## Performance Director screens (2026-10-30)
Checked on the harness, no provider: 16 jsdom component tests, 3 browser tests, and the axe scan over the two new scenes (no violations). Visual fixes found by looking: oversized text boxes made the Scenes tab long, and the beat editor ran too tall (details are now folded behind a summary line). Not checked: the sheets in the installed desktop app, or with a real film's breakdown.

## The four finishing touches (2026-11-05)
Engine, on real films and pictures: every episode gets its own film (outline text, the season's presets then the episode's own length as your own last preset), asked again it makes only what is missing and never rewrites a film that exists (a line added by hand survives; a deleted film is made again), no plan or no film means a refusal and nothing made, and the season code contains no render, provider or network call. The screen-colour finder finds a green screen lit unevenly (dark on one side, bright on the other) and returns a green, finds a blue one, says so plainly for a grey picture and for a picture whose middle is green but whose edges are not, reads a clip's first frame, changes nothing, and refuses text layers and unknown layers. The vertical export is a separate file at 1080x1920 and the wide film is byte for byte what it was. Home pictures (Rust): the first shot's chosen keyframe is used, a missing file is skipped, and a hand-edited record pointing outside the render folder, at an absolute path, a drive, a non-picture, a backslash escape or a non-text value gives no picture and no crash. Browser, on the harness: a card with a picture and one without; a picture that fails falls back; the ready screen, the vertical version, exporting again, a draft not called ready, and no accessibility violations; the season button asks first, Cancel makes nothing, and the plan is unchanged afterwards; the screen colour is found, set and said. Not checked: a real season on a real project, the ready screen after a real export in the installed app, and a real camera clip's screen colour.

## Video clips and the extreme QA pass (2026-11-05)
**Video clips,** with real encoded video through the real export: a green screen with sensor noise, compressed and chroma-subsampled like footage, is removed and the film shows through where it was, the subject stays, and no green fringe is left at its edge (looked at as a picture, not only measured); a clip begins at its own start point (red for a second then blue: from 1.0 it is blue); a short clip ends unless looped and plays again when looped; the film before a clip is up and after it has ended is as it was; clips mix with text, shapes and blend modes in one export; a missing clip file stops only the overlay pass, with a reason, and the film is still made. Refused with a plain reason and nothing added: a text file named .mp4, an audio-only .mp4, a program file, a missing file, a folder, a file over the limit, a ninth clip. A project file edited by hand to point a clip at a file outside the project, or at a non-video, is refused when the film is made. **Extreme QA.** Seeded hostile input (nasty text, huge and tiny numbers, NaN and infinity, lists and nested objects where a value belongs, path and shell and script text, the null character, 20,000-character strings) at: the layer checks (1,500 random settings, 400 random adds, updates of what was added), the compositing values, the preset actions, the motion graphics' words, the layer templates, and 30 of the engine's doors with every free action each has. Every answer is a result or a plain sentence, the project files stay readable, and what is saved is inside its range. Every harness screen was opened at 1100x700, 1440x900 and 820x800 and checked for script errors, failed pictures, controls without a name, text running out of its box and sideways scroll; the five scenes whose harness wrapper is a fixed width are excluded from the sideways check at the narrow size only. Keyboard: Tab and Shift+Tab never leave an open sheet; Escape closes it and focus returns to the button that opened it; every control on Home shows a focus. Dependencies: `npm audit` reports no vulnerabilities; no dependency was added this session. Not checked: the installed app on a second computer, real camera footage (the clips here are made and compressed to behave like it), pip and cargo dependency audits (the tools are not installed here), and the music-video-era screens (unchanged).

## Preset setup and the first-launch question (2026-11-05)
With the real engine: a length chosen on Home is kept as your own last preset and beats the 90 seconds a vertical preset aims for when applied; choosing again replaces it and no leftover remains; lengths under 5 or over 7200 seconds, non-numbers and episode counts outside 1 to 60 are refused and nothing is recorded; the setup preset cannot be forged through the list; older records load. On the harness: the setup sheet (length, episodes, Advanced) at a laptop size; the question is asked once, each answer goes where it says, Not now and Escape close it for good, Help me choose reopens it, someone with films is never asked, and the question has no accessibility violations. Not checked: the installed app, and a real first launch (the harness stands in for the stored answer).

## The Home screen (2026-11-05)
Checked on the harness at 1280x720, 1440x900 and 820 px wide: the three ways to begin and the presets are visible without scrolling at a laptop size; nothing is cut off sideways at the narrow width; the six featured pictures load, and a picture that fails falls back to a plain tile; a card opens by mouse and by keyboard (Enter, Escape), with a visible focus; the gallery lists all 35, searches and filters; 60 recent films show 8 until asked; no films shows a kind message; the gallery and a preset's details have no accessibility violations. With the real engine: remembering a preset on a new film writes only the preset record (the film's own file is byte-for-byte unchanged and no render project appears), unknown or malformed ids are refused, at most five are kept, applying clears what was applied, and an older record loads as before. Not checked: the installed app; dropping a file on the real window (the drag and drop code is as it was); recents thumbnails (a film's own picture is not used yet: the card shows a strip).

## Compositing (2026-11-05)
Checked with real exports: a fill layer multiplied or screened over the film at 6 s gives the colour the arithmetic of the mode predicts (to within what an encoder changes), the film before it is up is the film, and a blended circle changes the picture only inside the circle. Normal and blended layers (text, a soft-light tint, a screened shape) go through one export together. A blend mode, being the only user value that reaches the ffmpeg filter graph by name, is taken from a fixed list: strings with filter syntax in them are refused. A green screen in shadow is removed as the lit screen is; a mask's soft edge falls off in steps; a layer with neither mask nor key keeps its old cached picture. On the harness: 5 browser tests on the Mix and effects section and the axe scan. Not checked: real green-screen footage (layers are still pictures, so there is no video to key yet), the installed app, and the look of each blend mode in the player against the finished film.

## Motion graphics (2026-11-04)
Checked with real exports on a small film: a lower third put down at 4 s leaves the picture untouched before it and changes thousands of pixels once it has settled; two uses of one template are two groups and each is removed alone; a bad moment or a full project is refused and changes nothing; every built-in template passes the same checks as a layer you make yourself; a glow adds a faint halo in the colour asked for without moving the text, a blur softens the edges, and glow 0 / blur 0 give the very same cached picture as before. The eight previews were looked at as pictures. On the harness (no provider): 2 jsdom tests, 4 browser tests, and the axe scan over the new scene (no violations). Not checked: the movement of each title in a played film beyond the one frame compared; the installed app's sheet (needs the new installer).

## Presets, the vertical version and the series plan (2026-11-04)
Checked with the real engine on a small film: applying a stack sets the look, acting, grade, frame shape and the preference records and nothing else, with no provider called; a choice of yours is kept; undo restores and leaves alone what changed since; a vertical export is a 1080 x 1920 separate file, the original's frames and records are unchanged, and the chosen part of each shot lands where it should; a ten-episode plan is made from one idea without spending. Not checked: how the presets look and feel on a real film end to end (the 35 are my reading of your pack: please judge the settings each one stacks), the vertical version on a real 16:9 film with a person in frame (the choice is a number per shot, not a face-following crop), still-image takes in the vertical version (they use the middle), batch-making episodes and per-episode generation budgets (not built: they are the paid part), the platform delivery registry (not built: platform limits change and need checking against current sources); the preset thumbnails are concept illustrations, not frames from your films.

## The Smart Editor (2026-11-03)
Checked with real exports: a clip that runs 0.8 s past its words is suggested for tightening and accepting it shortens the cut by exactly the frames promised; a listener with spare picture is suggested more time and accepting adds exactly that; a pause you asked for or a beat you wrote is kept and reported; the preview is two real clips, the second shorter, and saves nothing; one undo puts the cut back. Not checked: whether the suggestions are good filmmaking on a real film (the rules are simple readings, not taste: this needs your eye on real scenes), the speech-length estimate against real recorded voices (it assumes about 155 words a minute), the previews in the installed app, and styles beyond the three built. Not built: continuity checks, transitions, camera-movement advice, selective regeneration, and the other seven editing styles.

## Preview copies and recovery (2026-11-03)
Checked with real ffmpeg: a 1280x960 take gets a 540-line copy, a small take none; the exported film is frame-for-frame the same with and without copies; a damaged edit record comes back from its backup with the damaged bytes kept, and with no backup every read and write stops with a plain message. Not checked: the player scrubbing a real 4K take (the copy is made and offered; smoothness was not measured), how long a copy takes for a long clip, and the button in the installed app.

## The rest of the Studio follows the cut (2026-11-03)
Checked on the harness: after a delete the shot's card and the shot count change, and Undo brings them back; unit tests cover where each shot sits for a trimmed shot, a shot cut in two, a shot with no clip and a hidden track, and where voices and sound start (a shot's own time zero). Not checked: playing a trimmed shot in the real player against a real take (the offset arithmetic is covered, not watched); a shot cut in two whose halves were moved apart (the player assumes they run on); layers and captions after a ripple (they stay where they were and are flagged only when they fall past the end).

## The cut lane (2026-11-02)
Checked on the harness (a made-up film and a small stand-in for the engine; the engine's own tests prove every edit frame by frame): clips, handles, keys, undo and redo, markers, a locked track, dragging with Esc to cancel, and the accessibility scan. Not checked: dragging a clip body, Alt-drag to roll, and ripple from the toolbar in a real browser (the same engine calls are covered in unit tests); the lane in the installed desktop app; a very long film.

## Editing the cut: time, operations and export (2026-11-01)
Checked with real ffmpeg on 64x64 footage whose every frame carries its own number: a film that was never edited exports every frame in its place; a split changes nothing seen; a trim shows exactly the frames asked for and leaves black where the picture was taken from; a ripple trim shortens the film by exactly the frames given up (5.5 s from 6 s for 12 frames); a ripple delete brings later shots forward; hidden and locked tracks behave; 600 random edits never broke the sequence's rules. Not checked: the on-screen controls (not built yet), a long film's render time, trims on image takes (they have no source time), audio alignment of a trimmed clip against real recorded voices (the arithmetic is covered, a listening check is not), frame rates other than 24.

## Color Studio and Storybook looks (2026-10-31)
Checked with real ffmpeg on small pictures and a small exported film: each grade number moves the exported picture the way its name says; a natural picture goes to RGB and back within 4 levels (a pure-colour test chart clips by design, because colours outside the RGB range cannot be kept); a real `.cube` is applied through `lut3d` with Windows paths; the preview frame agrees with the exported film within 6 levels; a missing LUT stops the export with a plain message. Not checked: the installed app's own ffmpeg (checked on the development machine only), HDR or log footage (refused by design), a long film's render time, and the Storybook looks with a real image or video model (the wording is tested, the pictures are not).

## Performance Director steps three to five and the old-code removal (2026-10-30)
Checked: new engine tests (kinds, prompt wording, honest model labels, delivery hint, arc flags, the allow-lists), 19 component tests, 4 browser tests and the accessibility scan; the full Python suite (2211 passed after the removal), vitest, clippy, cargo test and all browser tests passed after removing the song-first code. Not checked: a real provider run (acting quality is labelled *unverified* on purpose), the installed app on a real film.

## Layout and accessibility sweep (2026-10-15, 0.25.4)

`PF_OVERFLOW=1 PF_QA=1 PF_WIDTH=1000 (and 1280) node scripts/docshots-edge.mjs home film cast castsound soundfx soundscene soundstyle shots make select studio export dirliball compose library supervisor`: nothing outside the window, no page scrolling sideways, no console errors. `PF_A11Y=1` (axe-core, WCAG 2.1 A and AA) on 14 of those screens: 0 findings. The one defect found by eye was the Direction library's squashed cards (fixed). Not covered: 125% and 150% Windows scaling (a person must look), and dialogs, which the harness draws inline rather than as modals.

## Release checks for 0.25.3 (2026-10-14, the last whole runs on the release code)

Engine 1975 passed, 8 skipped, 0 failed in the last whole run (6 min 15 s), plus one test added afterwards (the learned sound-effect price: 1976); screens 549 passed; `cargo test --lib` 9 passed; `rafter secrets` none; `npm audit --omit=dev` 0 vulnerabilities. New since 0.25.0: `test_damage_records` (a damaged shot record is reported and kept, a good backup is used, no temp files or locks left), the learned-price test in `test_audiogen`, the class-name collision guard in the screen tests, and the corrected clone and lip-sync-document wiring tests. Not re-checked by a person: the installed app, the new Edit shot cards and the voice dialogs at 125% and 150% Windows scaling.

## Real runs of 0.25.0 (2026-10-14, the owner's ElevenLabs credits, a throwaway film, cap 150 credits)

Done with the engine from the released code on a **throwaway film** (not a real project), the key read from the Windows Credential Manager and never printed. Total ElevenLabs credits **reported** by ElevenLabs: **39** (our estimates added up to 91).

| What | Result |
|---|---|
| Sound effect, 2 s ("a kettle clicking off in a quiet kitchen") | Worked: a 2.04 s file was saved to the library as *generated*, pending approval, `commercial use: not known`; ledger entry completed; **ElevenLabs reported 11 credits** (estimate 22). Asking again was free and sent nothing. |
| Sound effect, 4 s, same words | Worked: 4.05 s; **reported 22 credits** (estimate 44). So on this account a sound effect cost about **5.5 credits per second**, half of the help-centre figure the app uses. The app keeps the higher figure as a safe upper bound and always calls it an estimate; it is not changed from two data points. |
| Voice scene (two short lines, Eleven v4, a premade library voice, cap 60) | Worked: both lines spoken and attached, no failures; the scene's price was shown first (25 characters, about 25 credits); **reported 4 and 2 credits** for 18 and 7 characters. The reported amounts are well below the app's characters-times-multiplier estimate; what ElevenLabs' `character-cost` header measures is not documented, so the app shows it only as "reported" and keeps the estimate apart. |
| Table read of the scene | Both lines found in order (1.2 s and 0.96 s), none silent. |
| Model list refresh (free) | ElevenLabs answered with 9 speech models; its stated credit multipliers (v4 1.0, v4 Turbo 0.5, Flash 0.5) matched the app's built-in ones. |
| Lip-sync test (Kie 200 of 300 credits, ElevenLabs 3 of 50) | Run on a throwaway film: Take A (Seedance 2, picture + recording) did **not** follow the voice's timing by a crude mouth-motion measure; Take B (Kie lip-sync pass) moved the mouth toward the words but is not proven good. Full table in `docs/LIPSYNC_VALIDATION.md`. Files for judging are on the owner's Desktop. |
| Not run | Music (ElevenLabs Music or Suno through Kie.ai) and a person's judgement of any generated audio or video. |

## What 0.25.0 (creative production expansion) added, and how it was checked

- **Whole-suite results on the branch `stage-a-sound-bible`:** engine **1971 passed, 8 skipped, 0 failed** (6 min 9 s); screens (`vitest`) **548 passed**; `tsc` clean; `cargo test --lib` 9 passed; `rafter secrets` none found; `npm audit --omit=dev` 0 vulnerabilities.
- **New engine tests (no provider, no network):** `test_audiolib` 12, `test_bible_sound` 5, `test_voicedirect` 25, `test_audiocues` 15, `test_audiogen` 18, `test_audiomix` 14 (real audio and ffmpeg; one through `export.build`; a ten-minute film for memory), `test_outdated` 9, `test_registry` 14, `test_preupdate` 4.
- **What the audio tests measure:** where a cue lands and at what level; fades and loops; the depth of the dip under a voice (within 2.5 dB of the setting); peaks under the ceiling; loudness within 2.5 LU of a target; memory under 150 MB for a ten-minute film; the planned sound present in an exported film and a suggested-only cue absent; the sound file's hash unchanged.
- **What the paid-path tests prove (all providers faked):** nothing is sent without `confirmed`, the rights acknowledgement and (for unpublished prices) the accepted unknown cost; an unclear outcome is never retried and blocks the identical request; a refusal, a busy provider and no connection are each recorded as what they are; a sound made before is reused free; non-audio replies are not kept; only parameters the registry lists are sent.
- **Not tested:** any real ElevenLabs sound-effect, music or seed request; any real Kie.ai Suno task (its reply format was read from the documentation); the real lip-sync (see `docs/LIPSYNC_VALIDATION.md`); the Edit timeline lanes and the new screens in the installed app (browser harness with mocked data only); a clean-machine update (the updater is not built).

## What 0.24.0 (Phase 0) added, and how it was checked

- **Paid-voice safety** (`test_voice_paid_safety.py`, 33 tests, every provider call faked, no network): each paid action refused by the engine unless confirmed and sends nothing; consent and spending are separate; design needs the unknown-cost acceptance; cancelled means no request; estimates and reported amounts never added; an ambiguous 5xx / timeout is `uncertain` and never re-sent; creation is never retried; 429 retried a bounded number of times; crash leftovers settled truthfully; identical request blocked until the person resolves it; limits; six processes writing entries at once keep every entry; no credential in the ledger; a film with no ledger works as before.
- **Safe I/O** (`test_safeio.py`, ~26 tests incl. a six-process hammer and a folder that refuses writes): absent / valid / damaged / unreadable cases kept apart; the damaged bytes are preserved; `.bak` only ever holds a good file; a failed write leaves the old file; `film.json` and the voice files adopted. `test_render_lock.py`: the render queue's lock under contention (the Windows race was reproduced on the old code, 1 run in 8).
- **Film backups** (`test_filmbackup.py`, 10 tests): snapshot contents (no media, no render project), skipped when unchanged, restore verified first, an undo snapshot, nothing deleted, the ledger never rolled back, a tampered or unreadable snapshot refused with nothing changed, an unsafe path refused, only 30 kept, a damaged film.json reported and recovered from its `.bak`.
- **Opening files** (`test_film_pack.py`, +7): hostile paths, links, too many items, expansion bomb, too little disk, a file lying about its size, a normal film still opens. `test_cast_voice.py`: a sample must really be audio, is written whole; the engine says which models take tags.
- **Screens** (`voiceusage.test.ts` and updated `voice.test.ts`, `ui.test.tsx`): the confirmation words, the usage line (reported vs estimated), each screen asks before it sends the flags, the update check is off in both the engine and the screen, the asset scope is not the whole home folder (a Rust test reads `tauri.conf.json`).
- **Not tested:** the installed app (nothing was installed); the narrowed media scope on a real Windows install with a film on another drive (the code adds opened folders at run time, which compiles and is unit-tested only for the configured scope: see the smoke checklist in the Phase 0 report); real ElevenLabs behaviour for any of the new paths (no paid call was made); the usage panel was checked in the browser harness only.

## What 0.22.0 added, and how it was checked

- **Voice lanes and the line studio:** structure and arithmetic unit tested (who speaks in what order, where two people sit in one shot, the engine's and the screen's list of tag-reading models kept equal, the price asked before the first spoken line); seen in the browser harness (4 lanes, filled and dashed clips; the studio opens; a feeling chip writes `[tired]` into the line; the price shows). **Not tested:** the lanes in the installed app on a long film, and drag-and-drop onto a clip (it only exists in the real window).
- **Takes:** engine tests with ElevenLabs faked (every version kept; switching sends nothing and archives, not deletes; a take from another line or a path is refused; the shot's written dialogue never gains a tag).
- **Real ElevenLabs run** (Eleven v4, a library voice, five short lines, voice design): a spoken line was attached and marked; a repeat was free; a directed take (`[sighs]`) and a second take were made; switching back cost nothing; a voice design returned three options. **Not done for real:** cloning, keeping a designed voice, the plan line (the key lacks `user_read`).

## What 0.23.0 changed, and how it was checked

- **Film strip | Edit:** seen in the browser harness (Film strip: no resize handle, no lanes, no layer button, cards at 112 px, timeline 328 px high); the layout memory is unit tested (a film starts in the Film strip, each film keeps its own mode, damaged storage is ignored). **Not tested:** dragging in Edit mode after the change (the code for it is untouched), and a real long film in the Film strip.
- **Voices in the Video tab:** seen in the harness (two cards for a two-speaker shot, one opens the editor inline); the summary wording and the wiring are unit tested. **Not tested:** the inline editor in the installed app's real panel width.

## Lip-sync: what was checked and what was not (0.23.1)

- **Checked, free:** on the real Summit Sprout film, for a voiced shot (S07-06), the app builds the Seedance 2 request with the recording as a reference-audio clip (now 4 s, the shot's length, instead of the 1.6 s line, which Kie would refuse: it takes 2 s or more), three character reference pictures, `generate_audio: false` and a prompt that says who speaks along to the audio. The golden path's own rules were kept: one test shot first (the Make film screen prefers a speaking one), voices before video.
- **Found and fixed:** a recording under 2 s was sent as it was; the clip is now padded to the shot's length (two unit tests).
- **NOT checked, and cannot be without spending:** whether Seedance 2 moves the mouth in time with reference audio. Kie's documentation does not say it does. The film has no approved keyframes yet. One take is estimated at about 164 Kie credits. The dependable alternative, the lip-sync pass on a finished take, has not been run either.

## What 0.28.0 added, and how it was checked (2026-10-21)

- **Sheet matching (which of a person's pictures go to which shot).** Engine unit tests (`test_sheetmatch.py`, 6 + an integration test through `make.sync`): near words are understood (anxious finds worried; sprints finds running), identity pictures are chosen first and at most four, an expression, pose or outfit picture goes only to a shot whose words fit (and at most one of each kind), an outfit needs its own words not one shared word ("red coat" is not sent for "a red dress"), a rebuild leaves no stale picture, and a film with no sheets is unchanged. **Not tested:** on a real film with real sheets, or how a video model uses the extra references.
- **Action choreography.** Engine unit tests (`test_choreography.py`, 32): every kind and every ending gives a valid plan (camera words from the lists, lengths 1.5 to 6 s, no unfilled placeholders); the same request gives the same plan and a variation another; a contact is never more than three action shots in a row without a cut to a reaction or detail; the momentum ends with the winner; who was hurt is carried forward and only for the person hit; people and counts are checked; editing keeps the plan valid; **applying adds new shots after the scene (or a chosen shot) and every existing shot file is byte-identical afterwards**; a plan is applied once; plans are listed and removed aside; the module cannot spend or send, and its wording has no gore. Screen: words and wiring unit tested (`choreo.test.ts`), the sheet seen in the browser harness (kinds, a plan of four shots, centred over the screen). **Not tested:** how the planned shots render on a real video model, or by a person who directs action.
- **A visible Materials button** next to Guide and Costs (wiring tested, seen in the harness).
- **Player.** Scrubbing, previous and next shot and the rounded gold volume bar were driven in the browser harness; the no-sound-file clock is covered by code review and a source-text test only (the harness film has a mock soundtrack that cannot play).
- **Dialogs, spending token, finished-film check, Costs, Guide, materials import** (0.26 to 0.27): see the changelog; each has its own tests.

## Yellow tint, noise and waxy skin (after 0.28.0): what was checked

- **Prompt wording** (`test_picturecare.py`, 6): on by default and off per film; the line asks for neutral white balance, real skin and a clean image; a warm shot (golden hour, candlelight, sunset, fireplace, sepia, or a warm look) keeps its warmth; the negative prompt gets the words once and not for warm shots; it reaches the real request for both a picture and a video model; it gives way to the hands line but not to loose extras when a prompt is too long. An existing anatomy test was updated: a model with a negative prompt now always gets a clean-image negative unless picture care is off.
- **Whole-film cast** (`test_colormatch.py`, 5 new, with real ffmpeg clips): an all-yellow film is found where matching shots to each other sees nothing; a neutral film has no cast and a small cast is left alone; removing the cast moves a yellow shot clearly towards neutral (measured on exported pixels) while a cool shot stays cool; denoise and grain are off until asked and are plain ffmpeg filters that run in a real export; the picture-care switch is a setting of the film.
- **Screen:** the Colour match sheet shows the new options (seen in the browser harness with mock data; wording and wiring unit tested).
- **NOT checked:** on a real film from a real model. Whether the new wording actually reduces the yellow cast or the waxy look in a given model's pictures is unknown until a film is made with it; the post-export cast removal is a measurement-and-offset, so a film with a deliberately warm palette needs the strength lowered or the option left off.

## Changing assets (after 0.28.1): what was checked

- **Engine** (`test_bible.py`): a picture is replaced in the same place keeping its label and kind unless changed; the old file stays in the folder; the original the person chose is untouched; a refused replace (not a picture, not on the entry, a bad id) changes nothing; a picture can be renamed and retyped; ids from outside are never paths. The engine and the shell agree on the action list (security test).
- **Screens** (`refeditor.test.ts`, 3 + 1): which references are edited in Cast & World (made from the Bible) and which in the library; Edit opens in the card; Replace, Remove, Add and retype are there; Cast & World has replace and the kind pick-list. Seen in the browser harness: Edit opens the form in the card, Remove drops a file from the list, Save closes it.
- **Found while testing:** a stale dev server from another project was answering on the test port and served old code; the check was repeated against the right one. Not a product bug.
- **NOT checked:** replacing a Cast & World picture end to end in the installed app (the file chooser is a Windows dialog and could not be driven here), and that a replaced picture is the one the next render uses (the Bible to library step is covered by the existing tests, not re-run with a real render).

## Messy backgrounds (after 0.28.3): what was checked

- **Diagnosis from the film's own record:** the shot's request had a one-line setting, a place with no description, layout or picture, and nine references (eight character sheets and the previous shot). This is a reading of the record, not a proof that each of these caused the artefacts in the picture.
- **Engine** (`test_placecare.py`, 9): places that shots happen in are listed with what they lack; a description, a layout note or a picture each count; a first description comes from the story's action lines only (no dialogue), never replaces one that exists and does nothing the second time; the wording asks for a soft background only for people shots that are not wide and have no chosen focus; fine patterns are asked to stay soft in every request and in the negative; one person gets up to four sheets and two or more people two each, the first (best) ones.
- **Screens:** wording and wiring unit tested (`placecare.test.ts`); the notice above the pictures and a way to Places.
- **NOT checked:** whether the new wording and the two-sheet limit actually give a cleaner background on the real model (gpt-image 2.5): that needs new pictures made and looked at by a person.

## Sound on tracks, the next step and readiness (unreleased): what was checked

- **Tracks** (`test_editortracks.py`, 9): each person gets a track and the second speaker follows the first; a J cut starts a voice before its picture and an L cut lets it run on, cut where the shot and its tail end; a shot with no recording adds no track; approved effects and music get their own tracks and a loop fills its time end to end; a cue that is not approved is not on a track; clips on one track never overlap and a trimmed one keeps its place in the sound; the hand-off writes the tracks into OTIO (audio tracks, gaps, copied files) and Final Cut XML (well-formed, negative lanes, every clip reference defined); a quiet film gives no tracks; Premiere/Resolve gets a third timeline with one audio track per voice and kind (real ffmpeg clips).
- **Readiness** (`test_readiness.py`, 7): no shots, the next step is the story; a short shot is a fix with a half-second length and applying it clears it; steps follow the order a film is made in; lines without a voice point at the voice screen; the paid step names the price sheet; reading changes no file; the module has no network, payment or speaking code; command line.
- **Screens** (`pacing.test.ts`, `readinessWords.test.ts`): the list only reads and its one change is a shot's length with a put-back; the bar is in the film view. Seen in the browser harness: the bar under the header, the list sheet.
- **Read-back and stems** (`test_editortracks.py`, 3 more): a finished hand-off reads back clean, and the check names a missing sound and an EDL that disagrees; each stem is as long as the film, silent before the line and carrying the voice after it. **Real film:** the hand-off of the owner's SUMMIT SPROUT film (58 shots, 342 s; copied, never the original) was written and read back with the real OpenTimelineIO library (the EDL through its cmx_3600 adapter too); it found that very long titles overran Windows' path limit, now fixed by shorter names. That film has no voice recordings, so its tracks come from the synthetic tests; the real library also reads the synthetic tracks back (voice at the right second, the right length).
- **Timing and price** (`test_audioplan.py`, 3 more; `timing.test.ts`): voices laid out like the mix (J cut, gap, L cut), an estimate marked as one, a run-over warned, and the gap equals the mix's; the video price is shown, absent when no model is chosen, and absent (not guessed) when it cannot be worked out.
- **A real paid test (ElevenLabs, 3 credits charged, far under the approved $5):** on a throwaway copy, a second person was given a line in the shot that had none; the Sound plan said *needs a voice*; the line was spoken with a real ElevenLabs voice through the app's own confirmed, ledgered path (the film's own credit limit refused it first, as designed, until raised on the copy); the plan then said *laid over at export* with the real recording's length (1.28 s) in the timing strip; the hand-off wrote *Voice Ben* and *Voice Lila* tracks plus two stems, read back clean, and the real OpenTimelineIO library placed Lila at 4.0 s (her shot's start). No Kie spend was needed.
- **NOT checked:** DaVinci Resolve is not installed on this PC (searched Program Files, the Start menu and the registry), so the import into it could not be tried; the hand-off opened in DaVinci Resolve, Premiere Pro, Final Cut Pro or After Effects (no editor was available; the files are well-formed and the structure follows the formats, but an import is the real test, and Final Cut XML audio on lanes under the first clip is the part most likely to need adjusting); the Lengthen and Put it back buttons in a running app; After Effects has no direct route (use the EDL or the finished film).

## Sound plan and hide pictures (unreleased): what was checked

- **Sound plan** (`test_audioplan.py`, 11): V.O. and O.S. marks are kept on the line; each shot gets a route and a reason (none, voice-over, needs a voice, audio-in, laid over, native) following what the model can take; too-short shots and crowds are warned; lines needing a voice are counted and priced offline; tries follow the tier and a per-film setting; the report changes no file; Apply only turns voice-over shots from automatic to off and never overrides your choice; the module contains no network, payment or speaking code.
- **Screens** (`pacing.test.ts`): the Sound plan spends nothing, is reached from the Shots screen and goes to a shot; the hide-pictures choice is one stored value both panels follow. Seen in the browser harness: the Sound plan sheet (a shot needing a voice first, a voice-over with its recommendation, the Mark button).
- **NOT checked:** the Hide pictures link in the real shot panel (no harness scene) and in the installed app; the Sound plan against a real film with a real model's abilities (the tests use stand-in models); whether a voice-over shot set to off actually yields a cleaner silent video on a real model; the new Tauri command only through clippy, not by running the app. Not added on purpose: a new voice provider, voice cloning, or any change to how existing projects generate.

## Composition and pacing (after 0.28.4): what was checked

- **Composition** (`test_composition.py`, 11): the shot size is read from the framing words; people and the way they face are read from the blocking words (both phrasings the app writes); one person is placed opposite the way they face so there is look room; two people take opposite thirds and the screen sides in the blocking are kept; a wide shot gets a horizon on a third (and a low angle moves it); every size gives sentences with reasons and points inside the frame; it reaches a real request, can be switched off for the film, is left out when a storyboard panel is attached and when nobody is in a medium shot, and is dropped before the hands line when a prompt is too long; the guide for a film's shot and the switch work and the command line refuses a bad id.
- **Pacing** (`test_pacing.py`, 10): each kind of finding is raised for a built-to-fit film and not for the cases it should skip (an insert, action); findings are ordered faults first with a reason and a tip; transitions are flagged only above the share; reading changes no file; an empty film is refused.
- **Screens** (`pacing.test.ts`, 6): bar sizing, words, wiring and read-only guards; Seen in the browser harness: the Pacing sheet (8 bars, the fault first), the Composition box on the Camera tab (grid, one point, the sentences).
- **NOT checked:** whether the composition wording changes where a real model puts people (it only asks); the thresholds in the pacing report (2.5 words a second, four in a row, a third of the cuts) are sensible rules of thumb, not measured on a real film; and neither has been tried by a person on a real film.

## Depth of field and J and L cuts (after 0.28.4): what was checked

- **Depth of field** (`test_dof.py`, 4): each level names what is sharp and the aperture it matches; the choice reaches a real request and replaces the automatic soft background (and outlasts the general picture-care line when a prompt is too long); a shot keeps its choice, only the listed levels are accepted, the choice reaches the production plan the renderer reads.
- **J and L cuts** (`test_voiceover.py` plus `test_dof.py`): with real audio, a plain line starts with its shot and is cut at the shot's end; a lead moves the start earlier by the amount; a tail carries on past the shot's end by the amount; a lead can never push a line before the start of the film; negative values are no lead or tail. Values are kept 0 to 2 s, one change keeps the other, no other shot changes, and the export hands the lead and tail to the voice mix.
- **Screens** (`dofcut.test.ts`, 3): the depth-of-field list with apertures and the automatic default; the two sliders only for a shot with dialogue; no paid or sending call. Seen in the browser harness: the options and the two sliders.
- **NOT checked:** an exported film with a J or L cut listened to by a person (the engine test measures where the sound starts and ends, not how it feels); whether a real model follows the aperture wording; the editor hand-off (Resolve) does not carry the lead and tail, so a film cut in an editor has the lines at their shots.

### A look for one scene or one shot (unreleased, after 0.31.1)

| Kind | Engine (`analysis/tests`) | Screen (`src/__tests__`) and shell |
|---|---|---|
| **Unit** | `test_stylebible` (17, one of them runs the real command as 8 processes at once): shot beats scene beats film; an older project without the keys is unchanged; an unknown look, a genre feel or a non-text value is ignored; the film's notes still apply; set, read and clear; a project with no look, or an early text look, can still get one | `stylestale.test.ts` (5: the look a shot is played in; a take is compared with the shot's own look; picking the inherited look clears), `shotlook.test.tsx` (8: the options, the first option's wording for scene or film, the saved call for that shot only, the picker opened from the Look chip) |
| **Integration** | the look reaches the compiled prompt; each queued job records the effective look; the app's real call (`python -m filmcrafter_engine.stylebible`) with 8 changes at the same moment, none lost | `cargo test`: choosing the film's look keeps the scene and shot looks |
| **Regression** | remaking the render project from the film (`make.sync`) used to drop every scene and shot look | picking the look a shot already inherits used to store a pointless own look |
| **Security** | a bad shot id (`../x`, `..`, empty, a slash, a space, 80 characters, a number), a bad scene number, an unknown look, a genre feel and a folder that is not a project are refused and nothing is written; a damaged project file is left exactly as it was | none |
| **Money** | changing a look never calls `enqueue` or `run` and never touches `jobs.json` (a test makes either call fail the run) | the save call asks the app for the look only: no render, no price |

Whole suites after this change: `pytest` **2,187 passed**, 6 skipped (after the BytePlus provider); `vitest` **658 passed** (83 files); `playwright` **63 passed** (7 look tests, 45 accessibility, 11 first-run); `cargo test` **14 passed**; `cargo clippy -D warnings`, `tsc --noEmit` and `npm run build` clean. `rafter secrets .` finds one test fixture in `src/docshots/main.tsx` (a placeholder, unchanged); `rafter run` could not run (the plan's scan allowance for the period was used up).

Bugs found by this pass and fixed: (1) **`make.sync` wiped the scene and shot looks** each time the render project was rebuilt from the Bible (a failing test first); (2) a shot picked in the look it already inherited was stored as its own look and got the gold chip; (3) the app could make a `project.json` out of a folder that was not a project; (4) choosing another film look in the picker replaced the whole look setting, dropping scene and shot looks (found earlier, test in `cargo test`); (5) the picture check and the take review judged a shot in its own look against the film's look.

**Browser checks (added after the first QA pass):** the new screens were looked at in a real browser (the screenshot harness: scenes `shotlook`, `shotlook-own`, `shotlookpicker`); that found the look-changed note's warning icon squeezed and centred against three lines of text, and the panel tag wrapping the title. jsdom component tests (7 for the panel and the picker) and Playwright tests in Edge (7: set and clear a look on the Shot tab and the header chip follows, a shot with its own look, the chip's picker, Escape, no render button, axe on both screens) found that the panel folded shut when its look was cleared, and that the picker for one shot handed back the film's notes. An axe-core scan of **all 43 harness scenes** finds no WCAG 2.1 A or AA violation (`e2e/a11y.spec.ts`).

**NOT checked:** the whole Studio in a browser (its `?mock` preview needs a `mock-data/` folder that is not in the repository), so the Look chip and panel were seen in the harness's inspector, not inside the running app; a real provider drawing a shot in a different look from its neighbours; the installer; people using a screen reader or only a keyboard (an automated scan finds roughly a third of accessibility problems).

### Picture sizes: Seedream 5 Pro and 4.5 (unreleased, after 0.31.1)

| Kind | Engine (`analysis/tests`) | Screen (`src/__tests__`) |
|---|---|---|
| **Unit** | `test_picture_size` (20): the K words (1K, 2K, 4K, auto_1.5K); the size plan for Kie's basic or high and fal's exact width and height; the size stays inside what fal accepts for 7 shapes; video models and other quality words untouched; a Director Mode pin still wins | `modelpickersize.test.tsx` (the *up to 2K* mark on the card and the list) |
| **Regression** | Nano Banana Pro (1K, 2K, 4K) asked for 4K at every tier, a draft included | none |
| **Money** | a price learned at the basic size is never shown for a bigger one; a bigger size with no price says so and is counted at a high price; queued big pictures count at their own price; fal is priced on the pixels asked for; each job records its size | none |

What was checked against the providers' own published schemas on 2026-10-30 (not a render): Kie lists Seedream 5.0 Pro (text and image) with `quality` basic (1K) or high (2K) and Seedream 4.5 with basic 2K / high 4K; fal lists Seedream 5.0 Pro with `image_size` up to about 4.6 million pixels and Seedream 4.5 up to `auto_4K` (4096 on a side). **NOT checked:** a real picture at these sizes from either provider; what a 2K or 4K Seedream picture costs on Kie or fal (fal's price list needs your key; Kie shows a price only after a render); whether fal's `{width, height}` form is accepted for these models in practice (the schema allows it); whether Kie's `high` really returns 2K / 4K pixels.

### BytePlus ModelArk (Seedream direct) (unreleased, after 0.31.1)

| Kind | Engine (`analysis/tests`) | Screen (`src/__tests__`) and shell |
|---|---|---|
| **Unit** | `test_byteplus` (28): every size inside the published pixel range for 9 shapes and 4 tiers; the tier to level map; the published prices, the exact 2.61-million-pixel step, the extra-reference fee; the manifest's reference limits (10 or 14); the catalog and its *up to 2K / 4K* marks | `byteplus.test.ts` (the name and the automatic model); `cargo test`: the key slot, the name and no free pass |
| **Integration** | the request body BytePlus documents (endpoint, Bearer header, `b64_json`, `watermark` false, `output_format` only for the 5.x models); references as lower-case base64 pictures, a list for several, at most the model's limit, a JPEG copy for a large file; queued, sent, finished and counted at the exact price, with the HTTP call replaced | none |
| **Security** | no key: nothing is sent; `http://`, `ftp://`, `data:`, a missing file and a file that is not a picture are refused before any request; 401, 429, 400, 500, a non-JSON error page, a moderation refusal, an empty answer, a timeout (said to be possibly billed) and a connection error, none of them showing the key; a refused send costs nothing and the job records no key; the health check makes no call | none |
| **Regression** | a price such as 4.5 cents was shown and counted as 4 | none |

**NOT checked:** a real picture from BytePlus (endpoint, key header, sizes and the `b64_json` reply are from their documentation, read 2026-10-30, and the tests replace the HTTP call); Seedream 5.0 Flash's size limits (BytePlus lists its levels as Pro's, and the same range is assumed); a BytePlus account's regional or sign-up requirements; what a refused picture or a long wait really costs; BytePlus's own rate limits.

### First-run UX pass (unreleased, after 0.31.1)

Looked at in a real browser (Edge, the screenshot harness), screen by screen: Home, New film, the story workspace, Make, Export, Studio, Choose your picture model and Connections (Settings). Most were already built around one orange next step, prices shown first and "Let FilmCrafter choose"; the problems found and fixed: (1) **the Studio's top-bar icons covered the inspector's title** at every window width (the bar's content is wider than its column; a fixed padding had been left for one icon, there are now three); (2) **Connections** was one flat list in no order with a wrapping "Not connected" and rows that changed width; (3) **the rail** showed fifteen buttons, every advanced tool equal to the path; (4) **a critical accessibility fault**: the Interface size dropdown had no name. Tests: `e2e/ux.spec.ts` (11), `keyrows.dom.test.tsx` (8), and the accessibility scan now includes Settings. Playwright: **63 passed**.

**NOT checked:** the real Studio with real data (its browser preview needs the `mock-data/` folder that is not in the repository), so the header and rail were checked on the harness's made-up film; people using the app for the first time (the most important test of "intuitive"); a screen reader or keyboard-only use by a person; macOS and other window scales; the narrow-window (under 1100 px) layout; the other screens (Cast & World, Shots, Compose, Sound plan and the rest) were not reviewed for flow in this pass.

### A look of its own reaches the characters (unreleased, after 0.31.1)

`test_stylebible` (26, 10 new): the prompt of a shot or scene in a look of its own keeps who the people are but draws them in the look, tags the references as content-only, and no longer says "identical skin tone, face, hair and clothes"; a shot in the film's look is written exactly as before; keeping the cast changes only the world; the shot before is used fully only when it is in the same look; the option is saved, read and cleared per shot and refused for bad ids and non-projects. `shotlook` component and browser tests cover the option and the new wording. **NOT checked:** a real model's picture. The cause (the prompt and the reference labels pulling the characters back to the film's look) was found by reading the compiled prompt, and the fix changes the words and the reference labels; how strongly a given model then restyles the characters is not known until a real keyframe is made. If a model still keeps the characters' old rendering, the next step is a reference sheet made in the new look (one per character per look).

## Not tested (be honest about these)

- **A human walk-through of the installed app** (in particular the Guide, bringing materials in from a real storyboard, the Action scene sheet, and the player's Play on a film with no sound file). Everything above was driven by tests, a headless browser and scripts. Nobody has used the installed Windows app end to end for a real film.
- **Premiere Pro and Final Cut Pro** importing the hand-off (Resolve only).
- **macOS** (no Mac), **code signing and the updater** (no certificate; Windows warns about the installer).
- **Providers other than Kie.ai** (fal, Google, OpenAI; Google's Nano Banana 2.1 is reachable with your key but has not made a picture) for pictures and video; a **whole multi-shot film** with character pictures; the **hands and faces check** with a real vision model.
- **New frame shapes** (21:9, 9:16...) on a real provider: whether a model returns that shape depends on the model.
- **Long videos**, **low-end machines**, **screen readers** and **keyboard-only use** by a person (the automated scan above is the only accessibility test).
- **Money limits under failure** (a provider charging for a job that then fails) beyond what the mock provider tests cover.

## How to re-run everything

```
python scripts/test_all.py                          # engine, screens, shell, security in one table
npx vitest run ; npx tsc --noEmit                   # screens and types
cargo test --manifest-path src-tauri/Cargo.toml     # the shell
npm run dev                                         # then, in another terminal:
PF_QA=1 node scripts/docshots-edge.mjs              # all 40 screens, fails on any console error
python scripts/make_look_docs.py                    # after adding a look
python scripts/live_test.py                         # one real picture (prices first; --yes to spend)
python scripts/make_handoff_sample.py "<folder>" && python scripts/resolve_check.py "<folder>"   # the Resolve import check
```
