# Handoff: stabilization of FilmCrafter 0.62.1

**Branch:** `stabilize/rc-0.62.1` (from `main` 49ae8c1). Not pushed, not merged, no release published, no paid generation started.
**Verdict:** READY WITH LIMITATIONS (see `QA_REPORT.md`).

## Changes
See `BUG_REGISTER.md`; `git log 49ae8c1..HEAD` lists the commits.

## Risks to review
- `render.py`: queued jobs now carry `queued_in`. Moving a film folder cancels waiting jobs on purpose.
- vitest moved to 4.x; the screen tests run somewhat slower.
- `build.yml` installers now wait for more jobs, including a browser job that has not yet run on GitHub.

## Review and merge
1. `git log -p 49ae8c1..stabilize/rc-0.62.1`
2. Push the branch and open a pull request to `main`; run the build workflow by hand.
3. Bump the version, then run `python scripts/test_all.py --release` with `rafter` installed.
4. Try one real, small paid render with your own key before distributing.

The separate `feature/pulseframe-integration` branch is not part of this audit.
