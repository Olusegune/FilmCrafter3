# Character proportions

Reused from Production One (github.com/Olusegune/productionOne, same owner), commit `3f3052f`:

| File | Change |
|---|---|
| `proportions.ts`, `shapePresets.ts` | unchanged |
| `shapePresets.test.ts`, `proportionsLinked.test.ts` | unchanged |
| `proportions.test.ts` | one type added to an import, for FilmCrafter's type check |
| `docs/design/proportions.md` | unchanged (a test keeps it in step with the code) |
| `Mannequin.tsx` | the import path only |
| `public/art/shape/128/` | unchanged: the pictures of the shape presets and character types |

Source review: the two source files import only each other, add no dependency, touch no storage, network or provider, and the repository is private-licence code of the same owner.
So a preset id means the same numbers in both apps. Change them in Production One first and copy again; do not fork the numbers here.

What is FilmCrafter's own: `ShapeSection.tsx` (the screen), `filmcrafter_engine` (what is saved on a character and how it reaches a prompt).
The numbers are targets given to a model in words. They are not measured on any generated picture, and no model is guaranteed to follow them.
