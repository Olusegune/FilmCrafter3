# QA report: FilmCrafter release candidate

## Verdict: READY WITH LIMITATIONS

The automated checks that could run all passed, and the main journey works in the installed Windows app. It is suitable as a release candidate for hands-on testing, not yet as a public release:

- No real AI provider was called, so generation, lip-sync and billing are unverified.
- The strict release gate reports FAILED, because one secrets scanner is not installed.
- Several workflows were not exercised in the installed app, and installers are unsigned.

## Baseline
- Repository https://github.com/Olusegune/FilmCrafter3, `main` at `49ae8c1`, app 0.62.1
- Code tested: `b5902d8` on `stabilize/rc-0.62.1` (later commits are these reports)
- Windows 11 Home 10.0.26200; Node 24.18.0; npm 11.16.0; Python 3.12.10; rustc 1.97.1; git 2.55.0

## Test infrastructure found
- Build and security workflows are manual only.
- Installer jobs did not wait for the engine jobs; build CI ran only selected Python files and no browser tests.
- `test:all` omitted browser tests and `cargo audit`, and passed with skipped tools.

## Commands and results
| Command | Result |
|---|---|
| Baseline: `tsc`, `vitest`, `vite build` | clean; 1095 passed; ok |
| Baseline: full `pytest` (before any change) | 3078 passed, 0 failed, 11 skipped |
| `cargo test -- --ignored` (engine install) | passed |
| `pytest` job-related files after the spending fix | 1272 passed, 2 skipped |
| `python scripts/test_all.py --release` (PW_CHANNEL=chrome) | 10 passed, 0 failed, 1 skipped (rafter): gate FAILED |

Gate detail: see `RELEASE_CHECKLIST.md`. The 6 engine skips are optional tools not installed.

## Kinds of evidence
- **Browser tests** use a mocked backend: they cover screens, dialogs, keyboard focus and 125%/150% scaling, not the engine or files.
- **Engine tests** use fake providers and local media.
- **Installed-app tests** used a clean install on this PC, on copies of films, driving the real engine. They ran inside the Claude desktop app's sandboxed view of AppData and the registry, so a test on a separate PC or account is still advisable.

## Security
Archive unpacking checks paths, links, size and disk space; film titles cannot escape the folder; the content security policy is restrictive. Findings are in `BUG_REGISTER.md`. No secret values were printed.

## Candidate installers
Built from `b5902d8`. The `.exe` was installed and launched after the final build; the full installed-app journey ran on the build before the last spending fix, which changes engine code only. The MSI was not installed.

| File | SHA-256 |
|---|---|
| FilmCrafter_0.62.1_x64-setup.exe | 286FA19A35A3C04C98EB263EEB175D658702D5A3EBAAA7CE0DCBEADD40BD3AEC |
| FilmCrafter_0.62.1_x64_en-US.msi | 79D73A49ABA0F67D20B34702F3D92BBE0F5562524B18EE50AC0C1B4F8C02D269 |

## GitHub checks
Build run 18 on `6aa45b3` (installers off): checks, engine tests (Windows, macOS), first-run engine setup (Windows, macOS) and the macOS compile passed; one of 359 browser tests failed because it did not wait for lazily loaded pictures. The test now waits (5 of 5 local repeats passed).
