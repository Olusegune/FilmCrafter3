# PR 4c - B-roll screen

`src/BrollPanel.tsx`, opened from the Cut bar (More -> B-roll...). Tests: `src/__tests__/component/broll.dom.test.tsx` (10).

- Library (add / remove with reasons), tracks (add up to 6, hide, lock, remove when empty), place form, per-cutaway Apply (whole numbers only), take out.
- Every disabled control says why (no source, no track, locked track, source in use, track has cutaways, track limit). Engine refusals show in the panel.
- The film's own lane and its snapping/selection now ignore B-roll tracks (`cutMath.ts`, `CutLane.tsx`), so a cutaway can never be dragged or split as if it were a shot.
- Navigation changed: one new entry (More -> B-roll...). Nothing moved or removed.

## Not done
- Cutaways are edited with numeric fields and a list, not drawn as bars on the timeline or dragged. Honest gap: it works and is tested, but is less direct than an editor's lanes.
- No thumbnails for sources, no in-panel preview (use the Studio's preview, which draws B-roll).
- No fades/transitions, no B-roll sound.
- Not seen by a person in the running app; the sheet is tested in jsdom only.
