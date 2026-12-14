# Recommended models: keeping "Auto" up to date

Installed copies of FilmCrafter read a small signed list, once a day, that says which AI models **Auto** should use. Updating that list moves every app to newer
models without a new release.

## How it flows
1. **Every Monday** the *Propose recommended models* workflow reads the providers' public model lists. Reading them is free: nothing is rendered or paid.
2. If a newer version of a recommended model is offered, or the list expires within 30 days, the workflow opens a pull request that changes `models/recommended.json`.
3. **You review and merge it.** Check each new model: is it better, and what does it cost? You can edit the file in the pull request (reorder, remove, add notes).
4. On merge, *Publish recommended models* signs the list and puts it on the `models` branch.
5. Installed apps read it within a day:
   - New films use it.
   - A film that already has pictures or videos is **asked** in Studio, with both prices, before it moves to a newer model. It can choose **Use it** or **Keep** its current one.
   - Approved takes and work already waiting never change.
   - A model that fails twice falls back to the next one.

People can switch this off in **Settings → Recommended models**. Auto then uses the lists built into their version.

## One-time setup (done by the repository owner)
1. **Signing key:** Settings → Secrets and variables → Actions → *New repository secret*. Name it `RECOMMEND_SIGNING_KEY`, and paste the 64 characters from the
   private signing key file. Never commit or share that file: whoever has it can change which models every installed app uses. Keep a backup somewhere safe.
2. **Let the weekly job open pull requests:** Settings → Actions → General → *Workflow permissions* → tick *Allow GitHub Actions to create and approve pull requests*.
3. Optional: a `FAL_KEY` secret lets the weekly job read fal's full model list. It only reads lists.
4. Publish the first list: Actions → *Publish recommended models* → *Run workflow* on `main`.

## By hand
```
python scripts/recommendations.py propose           # what the weekly job does
python scripts/recommendations.py sign              # needs RECOMMEND_SIGNING_KEY in the environment
```
To undo a change, publish a **new** version, with a higher `sequence`, holding the old order. Apps refuse a list older than the one they have.

## The file
- `sequence`: raise it by one each time.
- `expires`: apps ignore an expired list and fall back to their built-in one. The weekly job renews it.
- `min_app`: the oldest app version the list is for.
- `families`: new models, with their id at each provider.
- `prefs`: for `balanced` and `premium` pictures and videos, the order Auto tries families and providers in.
- `lipsync`: the lip-sync model at fal and Kie. A film that has already been lip-synced keeps its model; FilmCrafter 0.63.0 and older ignore this line.
- **Cheapest** mode picks the lowest real price among the app's proven models and the models this list names.
