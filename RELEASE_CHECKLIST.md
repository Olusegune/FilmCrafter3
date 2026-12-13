# Release checklist: FilmCrafter 0.62.1 candidate

## Passed (release gate on b5902d8)
- [x] TypeScript (`tsc`)
- [x] Vitest screen tests
- [x] Rust shell tests (`cargo test`; the one ignored engine-install test was run by hand and passed)
- [x] Full Python engine suite: 3105 passed, 6 skipped
- [x] bandit, pip-audit, npm audit (0), cargo audit (19 unmaintained-crate warnings, no vulnerabilities)
- [x] Playwright in Chrome, **mocked backend** (359 tests)
- [x] Production web build

## Failed
- [ ] `test_all.py --release` as a whole: **FAILED**, because the `rafter` secrets scanner is not installed. `detect-secrets` and a git-history pattern search were run instead and found only test fixtures and pinned download hashes.

## Passed in the installed Windows app
- [x] Clean install, first-run engine setup, uninstall
- [x] Upgrade from 0.57.0; an older film opens and its files stay unchanged
- [x] New film from a script, story lock, Cast & World, shot planning; close and reopen keeps it
- [x] Playback and export (1920×1080, picture and sound lengths agree)
- [x] Export interrupted, then retried; missing and damaged clips give a clear message
- [x] With no API key, nothing is queued or charged
- [x] Real Save and Open dialogs: film packed to `.filmpack` and reopened as a new copy

## Skipped or unverified
- [ ] Real AI providers: pictures, video, voice, lip-sync, billing, timeouts, cancellation
- [ ] Agent Studio, audio work, review/approval, editor handoff and Blender/set workflows in the installed app (engine and browser tests only)
- [ ] MSI install (only the `.exe` installer was installed)
- [ ] Memory and responsiveness measurements
- [ ] demucs tests; FCP XML export reader
- [ ] macOS
- [ ] GitHub CI history (the Chrome extension was not connected)
- [ ] Code signing
