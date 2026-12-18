# Bug register: FilmCrafter 0.62.1 stabilization

Branch `stabilize/rc-0.62.1`, from `main` at `49ae8c1`.

## Fixed

| ID | Severity | Where | How to reproduce | Fix | Test | Commit |
|---|---|---|---|---|---|---|
| RC-01 | High (spending) | `render.py` `run`, `packer.py` `unpack`/`restore`, `filmbackup.py` `restore` | Queue a shot, then copy the folder, unpack its `.filmpack`, or restore a snapshot taken while it waited. Open the result: the waiting job is sent (and billed). Reproduced with a fake provider. | Queued work is stamped with its folder and cancelled elsewhere; unpack and restore cancel waiting work with a message. | `test_copied_film_spend.py` | b5902d8 |
| RC-02 | Medium | dev dependencies, `Cargo.lock`, `charpicture.py` | `npm audit`: 5 findings in development tools (2 critical). `cargo audit`: 3 `serde_json` advisories. `bandit`: 1 High (SHA-1 flag). | vitest 4.1, `npm audit fix`, serde_json 1.0.157, safe hash call. | audits clean | c5a2703 |
| RC-03 | Medium | `scripts/test_all.py`, `build.yml` | A run with skipped tools exits 0; installers did not wait for the engine jobs; browser tests were not in build CI. | `--release` fails on any non-pass; installers need every check, including a new browser job. | `test_releasegate.py` | a757fcc |
| RC-04 | Medium | `packer.py`, `export.py` | Run out of disk space (simulated) while packing, snapshotting or exporting: a half-written file is left. | Write to a temporary file, then replace. | `test_stress_recovery.py` | 48be4f4, 5c01881 |
| RC-05 | Medium | `export.py` | Damage one chosen clip and export: the error did not say which shot. | The error names the shot and the file. | `test_stress_recovery.py` | d46d0eb |
| RC-06 | Low | `Export.tsx` | Delete a chosen take's file: the header still said "Ready". | Missing takes are not counted. | `exportready.dom.test.tsx` | d46d0eb |

48be4f4 first broke export (a missing import). Testing the installed app caught it; 5c01881 fixes it and adds an export test.

## Open (not fixed)

| ID | Severity | Issue |
|---|---|---|
| RC-07 | Medium | Installers are unsigned, so Windows SmartScreen will warn. |
| RC-08 | Medium | Fixed in 0.63.0: the version was 0.62.1, the same as `main`. |
| RC-09 | Medium | Fixed on 14 Dec 2026: the Build workflow runs by itself on every pull request into `main` and every push to `main` (checks and engine tests only, on Windows and Linux; since 18 Dec 2026, when the repository was private, the macOS jobs run only when the build is started by hand). Installers and the security audit are still started by hand. |
| RC-10 | Low | Jobs queued by an earlier version carry no folder stamp: copying such a folder by hand can still send them (unpack and restore are covered). |
| RC-11 | Low | Moving or renaming a film folder by hand now cancels its waiting jobs; queue them again. |
| RC-12 | Low | Fixed in 0.63.0: the minimum window is 960×560 (it was 1100×660, larger than 1366×768 at 125%). Tested in the browser at 960×560, and in the installed 0.64.0 on 14 Dec 2026: the window reports a 960×560 minimum to Windows and every main screen fits it (Agent Studio's new-film form needed a fix in 0.64.0). |
| RC-13 | Low | After the app is force-closed, engine processes run a few more seconds. |

One `cargo test` compile failed once after the serde_json update; a clean rerun and the release gate passed. Cause unknown.
