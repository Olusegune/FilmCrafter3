"""Sets: a place with real positions and cameras, drawn exactly, and sent to the picture model as a guide. Shared by FilmCrafter and PulseFrame.

This folder is THE SAME in both apps. Change it in one, run `python scripts/setkit_sync.py <other repository>` to copy it to the other, and release both. `FINGERPRINT` is checked by a test in each app,
so a change that was not meant for both is noticed. Anything one app does differently belongs in that app's `sethost.py`, the only thing this package takes from the app around it.

Free and local: no provider, no key, no network.
"""
FINGERPRINT = "61d7ffe1b0a01555"
