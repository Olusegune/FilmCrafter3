# Updates

FilmCrafter asks GitHub once a day (Settings can turn this off) whether a newer release exists. Nothing installs without a press.

- **Install and restart** appears only when the build carries the public half of the update key (`plugins.updater.pubkey` in `src-tauri/tauri.conf.json`). The download is refused unless it was signed with the private half.
- Without a key, the app offers the download page, as before.
- The private key lives on the owner's computer (`~/.tauri/filmcrafter-update.key`) and in the repository secret `TAURI_SIGNING_PRIVATE_KEY`. Never commit it. If it is lost, installed copies can no longer update themselves.
- A release must be published as a normal release (not a draft or pre-release): installed copies read `releases/latest/download/latest.json`.
