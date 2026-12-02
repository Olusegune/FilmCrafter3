import { describe, expect, it } from 'vitest'
import {
  HISTORY_LIMIT, PROPORTION_SCHEMA_VERSION, addException, commit, controlIds, controlSpecs, createProfile, derivedValue, describe as describeProfile, needsRefresh, refreshFromPreset, specFor, setNotes, setAutoRetry, clearOverrides, MAX_SHAPE_NOTES, fingerprint, newHistory, overrideCount,
  presets, ratios, readProfile, readProfiles, redo, removeException, resetControl, resetProfile, schematic, setControl, setPreset, setStylization, undo, warnings, type ControlId,
} from './proportions'

describe('control definitions', () => {
  it('every control has a documented range, default, unit and measurement', () => {
    expect(controlSpecs).toHaveLength(17)
    for (const c of controlSpecs) {
      expect(c.min).toBeLessThan(c.max)
      expect(c.default).toBeGreaterThanOrEqual(c.min)
      expect(c.default).toBeLessThanOrEqual(c.max)
      expect(c.measure.length).toBeGreaterThan(20)
      if (c.stylizedTarget !== undefined) { expect(c.stylizedTarget).toBeGreaterThanOrEqual(c.min); expect(c.stylizedTarget).toBeLessThanOrEqual(c.max) }
    }
  })
  it('lists the eight starter profiles, each within range', () => {
    expect(presets.map((p) => p.id)).toEqual(['natural', 'elongated', 'compact', 'large-headed', 'long-limbed', 'angular', 'rounded', 'custom'])
    for (const p of presets) for (const [id, v] of Object.entries(p.values)) { const spec = controlSpecs.find((c) => c.id === id)!; expect(v).toBeGreaterThanOrEqual(spec.min); expect(v).toBeLessThanOrEqual(spec.max) }
  })
})

describe('ratios', () => {
  it('Natural stacks to its own height and reads as an ordinary adult', () => {
    const p = createProfile('a')
    const r = ratios(p)
    expect(p.controls.heightInHeads.value).toBe(7.5)
    expect(r.stackedHeight).toBe(7.5)
    expect(r.legToTorso).toBeCloseTo(3.2 / 3, 2)
    expect(r.shoulderToHip).toBeCloseTo(1.3, 2)
    expect(r.eyesAcrossFace).toBeCloseTo(0.6, 2)
  })
  it('eyes across the face follow the eye size and spacing', () => {
    const p = setControl(setControl(createProfile('a'), 'eyeSize', 0.3), 'eyeSpacing', 2)
    expect(ratios(p).eyesAcrossFace).toBeCloseTo(1.2, 5)
  })
})

describe('linked controls (stylization)', () => {
  it('stylization moves the linked controls toward their targets and leaves the others', () => {
    const base = createProfile('a')
    const full = setStylization(base, 100)
    expect(full.controls.heightInHeads.value).toBe(5)
    expect(full.controls.eyeSize.value).toBe(0.3)
    expect(full.controls.shoulderWidth.value).toBe(base.controls.shoulderWidth.value)
    expect(full.controls.shapeLanguage.value).toBe(0)
    const half = setStylization(base, 50)
    expect(half.controls.heightInHeads.value).toBeCloseTo(6.25, 3)
  })
  it('an override is not moved by stylization, and reset hands the control back', () => {
    let p = setControl(createProfile('a'), 'eyeSize', 0.12)
    p = setStylization(p, 100)
    expect(p.controls.eyeSize).toMatchObject({ value: 0.12, source: 'override' })
    expect(p.controls.heightInHeads.value).toBe(5)
    p = resetControl(p, 'eyeSize')
    expect(p.controls.eyeSize).toMatchObject({ value: 0.3, source: 'default' })
  })
  it('choosing a preset keeps overrides, and reset profile removes every override and exception', () => {
    let p = setControl(createProfile('a'), 'handSize', 1.1)
    p = addException(p, 'handSize', 'Big hands are the joke')
    p = setPreset(p, 'compact')
    expect(p.controls.handSize.value).toBe(1.1)
    expect(p.controls.legLength.value).toBeLessThan(3.2)
    expect(overrideCount(p)).toBe(1)
    const reset = resetProfile(p)
    expect(overrideCount(reset)).toBe(0)
    expect(reset.exceptions).toEqual([])
    expect(reset.preset).toBe('compact')
  })
  it('clamps to the documented range and ignores non-numbers', () => {
    const p = createProfile('a')
    expect(setControl(p, 'eyeSize', 5).controls.eyeSize.value).toBe(0.6)
    expect(setControl(p, 'eyeSize', -5).controls.eyeSize.value).toBe(0.05)
    expect(setControl(p, 'eyeSize', Number.NaN)).toBe(p)
    expect(derivedValue('heightInHeads', 'natural', 500)).toBe(5)
  })
})

describe('warnings', () => {
  it('Natural and every starter profile (at several stylization amounts) have no conflicts', () => {
    for (const preset of presets) for (const s of [undefined, 0, 50, 100]) {
      const conflicts = warnings(createProfile('a', preset.id, s)).filter((w) => w.level === 'conflict')
      expect(conflicts, `${preset.id} @ ${s}`).toEqual([])
    }
  })
  it('warns, never blocks, and says which controls are involved', () => {
    const p = setControl(setControl(createProfile('a'), 'heightInHeads', 15), 'eyeSpacing', 4)
    const w = warnings(p)
    expect(w.some((x) => x.id === 'conflict-height' && x.controls.includes('legLength'))).toBe(true)
    expect(w.some((x) => x.id === 'extreme-eyeSpacing')).toBe(true)
    expect(p.controls.heightInHeads.value).toBe(15)
  })
  it('detects eyes that do not fit and arms too short for the body', () => {
    expect(warnings(setControl(setControl(createProfile('a'), 'eyeSize', 0.35), 'eyeSpacing', 1.5)).some((w) => w.id === 'conflict-eyes')).toBe(true)
    expect(warnings(setControl(createProfile('a'), 'armLength', 1.8)).some((w) => w.id === 'conflict-reach')).toBe(true)
  })
  it('a deliberate exception hides that warning, and removing it brings it back', () => {
    let p = setControl(createProfile('a'), 'eyeSize', 0.6)
    expect(warnings(p).some((w) => w.id === 'extreme-eyeSize')).toBe(true)
    p = addException(p, 'eyeSize', 'Huge eyes are the design')
    expect(warnings(p).some((w) => w.id === 'extreme-eyeSize')).toBe(false)
    expect(removeException(p, 'eyeSize').exceptions).toEqual([])
    expect(warnings(removeException(p, 'eyeSize')).some((w) => w.id === 'extreme-eyeSize')).toBe(true)
  })
})

describe('undo and redo', () => {
  it('walks back and forward through at least 50 steps', () => {
    let h = newHistory(createProfile('a'))
    for (let i = 0; i < 60; i++) h = commit(h, setControl(h.present, 'eyeSize', 0.1 + i * 0.004))
    expect(h.past.length).toBe(60)
    const final = h.present
    for (let i = 0; i < 55; i++) h = undo(h)
    expect(h.present.controls.eyeSize.value).toBeCloseTo(0.1 + 4 * 0.004, 3)
    for (let i = 0; i < 55; i++) h = redo(h)
    expect(h.present).toBe(final)
  })
  it('keeps at most the limit, drops redo after a new edit, and ignores a no-op', () => {
    let h = newHistory(0)
    for (let i = 1; i <= HISTORY_LIMIT + 20; i++) h = commit(h, i)
    expect(h.past.length).toBe(HISTORY_LIMIT)
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(50)
    h = undo(h)
    h = commit(h, 999)
    expect(h.future).toEqual([])
    expect(commit(h, 999)).toBe(h)
    expect(undo(newHistory(1)).present).toBe(1)
    expect(redo(newHistory(1)).present).toBe(1)
  })
})

describe('schematic preview', () => {
  it('is deterministic: the same profile always gives the same shapes', () => {
    expect(schematic(createProfile('a', 'angular'))).toEqual(schematic(createProfile('b', 'angular')))
  })
  it('a longer leg makes the drawing taller, and the head stays one unit tall', () => {
    const a = schematic(createProfile('a'))
    const longLegs = schematic(setControl(createProfile('a'), 'legLength', 4.5))
    expect(longLegs.height).toBeGreaterThan(a.height)
    expect(longLegs.shapes.find((s) => s.id === 'head')!.h).toBe(a.unitPx)
  })
  it('redraws in well under a frame (16 ms)', () => {
    const p = createProfile('a', 'elongated')
    schematic(p)
    const start = performance.now()
    for (let i = 0; i < 500; i++) schematic(setControl(p, 'legLength', 2 + (i % 40) / 10))
    expect((performance.now() - start) / 500).toBeLessThan(16)
  })
})

describe('reading saved data', () => {
  it('a missing or damaged profile becomes the documented defaults', () => {
    expect(readProfile(undefined, 'x')).toEqual(createProfile('x'))
    expect(readProfile('junk', 'x')).toEqual(createProfile('x'))
    const p = readProfile({ preset: 'nonsense', stylization: 'lots', controls: { eyeSize: { value: 9, source: 'override' }, handSize: { value: 'big', source: 'override' }, fake: { value: 1, source: 'override' } }, exceptions: [{ control: 'nope' }, { control: 'eyeSize', note: 'ok' }] }, 'x')
    expect(p.preset).toBe('natural')
    expect(p.schemaVersion).toBe(PROPORTION_SCHEMA_VERSION)
    expect(p.controls.eyeSize).toMatchObject({ value: 0.6, source: 'override' })
    expect(p.controls.handSize.source).toBe('default')
    expect(p.exceptions).toEqual([{ control: 'eyeSize', note: 'ok' }])
    expect(controlIds.every((id) => p.controls[id])).toBe(true)
  })
  it('round-trips a profile through JSON unchanged', () => {
    let p = setStylization(setPreset(createProfile('a'), 'rounded'), 70)
    p = addException(setControl(p, 'armLength', 3.9), 'armLength', 'Long arms on purpose')
    expect(readProfile(JSON.parse(JSON.stringify(p)), 'a')).toEqual(p)
  })
  it('a project with no profiles reads as none', () => {
    expect(readProfiles(undefined)).toEqual({})
    expect(Object.keys(readProfiles({ 'CHAR-1': { preset: 'compact' } }))).toEqual(['CHAR-1'])
  })
})

describe('words for prompts', () => {
  it('adds nothing for no profile or Natural, and names what differs otherwise', () => {
    expect(describeProfile(undefined)).toBe('')
    expect(describeProfile(createProfile('a'))).toBe('')
    const text = describeProfile(createProfile('a', 'large-headed'))
    expect(text).toMatch(/large head on a small body/)
    expect(text).toMatch(/large eyes/)
  })
})

describe("documentation matches the code", () => {
  it("docs/design/proportions.md lists every control and starter profile with its numbers", async () => {
    const { readFileSync } = await import("node:fs")
    const doc = readFileSync("docs/design/proportions.md", "utf8")
    for (const c of controlSpecs) expect(doc).toContain(`| \`${c.id}\` | ${c.label} | ${c.unit} | ${c.min} | ${c.max} | ${c.default} |`)
    for (const p of presets) expect(doc).toContain(`| ${p.label} | ${p.stylization} |`)
  })
})

describe('presets give their own numbers', () => {
  it('every listed value is exactly what the preset creates, at the stylization the preset starts with', () => {
    for (const preset of presets) {
      const p = createProfile('a', preset.id)
      for (const [id, value] of Object.entries(preset.values)) expect(p.controls[id as ControlId].value, `${preset.id} ${id}`).toBeCloseTo(value as number, 6)
    }
  })
  it('Elongated is tall and slender, and the words sent to the model say so', () => {
    const p = createProfile('a', 'elongated')
    expect(p.controls.heightInHeads.value).toBe(8.7)
    expect(ratios(p).stackedHeight).toBe(8.7)
    expect(p.controls.legLength.value).toBe(4.3)
    const words = describeProfile(p)
    expect(words).toContain('a tall, slender build (about 8.7 heads tall)')
    expect(words).toContain('elongated proportions')
    expect(words).toContain('very long legs')
  })
  it('Long-limbed is taller than Natural with longer legs and arms, not shorter', () => {
    const p = createProfile('a', 'long-limbed')
    const n = createProfile('a')
    expect(p.controls.heightInHeads.value).toBe(8.5)
    expect(p.controls.legLength.value).toBeGreaterThan(n.controls.legLength.value + 0.8)
    expect(p.controls.armLength.value).toBeGreaterThan(n.controls.armLength.value + 0.7)
  })
  it('Angular and Rounded change the shapes and not the height', () => {
    for (const id of ['angular', 'rounded'] as const) {
      const p = createProfile('a', id)
      expect(p.controls.heightInHeads.value).toBe(7.5)
      expect(p.controls.legLength.value).toBe(3.2)
    }
    expect(createProfile('a', 'angular').controls.shapeLanguage.value).toBe(75)
    expect(createProfile('a', 'rounded').controls.eyeSize.value).toBe(0.24)
  })
  it('the stylization slider moves a preset toward the cartoon target above its start and back toward Natural below it', () => {
    const at = (s: number) => setStylization(createProfile('a', 'elongated'), s).controls.legLength.value
    expect(at(20)).toBe(4.3)
    expect(at(60)).toBeLessThan(at(20))
    expect(at(100)).toBe(specFor('legLength').stylizedTarget)
    expect(at(10)).toBeLessThan(at(20))
    expect(at(0)).toBe(specFor('legLength').default)
  })
  it('Natural and Custom blend 0 to 100 as before', () => {
    expect(setStylization(createProfile('a'), 100).controls.legLength.value).toBe(2)
    expect(setStylization(createProfile('a'), 50).controls.legLength.value).toBe(2.6)
  })
  it('keeps your overrides when you switch preset', () => {
    const p = setPreset(setControl(createProfile('a'), 'eyeSize', 0.33), 'elongated')
    expect(p.controls.eyeSize).toMatchObject({ value: 0.33, source: 'override' })
    expect(p.controls.heightInHeads.value).toBe(8.7)
  })
})

describe('profiles saved before presets were exact', () => {
  const old = () => ({ ...createProfile('a', 'elongated'), schemaVersion: 1, stylization: 20, controls: { ...createProfile('a', 'elongated').controls, heightInHeads: { value: 7.96, unit: 'heads', source: 'default' }, legLength: { value: 3.84, unit: 'heads', source: 'default' } } })
  it('open with the numbers they were saved with', () => {
    const p = readProfile(JSON.parse(JSON.stringify(old())), 'a')
    expect(p.schemaVersion).toBe(1)
    expect(p.controls.legLength.value).toBe(3.84)
    expect(p.controls.heightInHeads.value).toBe(7.96)
    expect(JSON.parse(JSON.stringify(readProfile(JSON.parse(JSON.stringify(p)), 'a')))).toEqual(JSON.parse(JSON.stringify(p)))
  })
  it('are offered a refresh, and refreshing gives the preset its own numbers and keeps overrides', () => {
    const base = readProfile(JSON.parse(JSON.stringify(old())), 'a')
    expect(needsRefresh(base)).toBe(true)
    const withOverride = setControl(base, 'eyeSize', 0.31)
    const fresh = refreshFromPreset(withOverride)
    expect(fresh.schemaVersion).toBe(PROPORTION_SCHEMA_VERSION)
    expect(fresh.controls.legLength.value).toBe(4.3)
    expect(fresh.controls.heightInHeads.value).toBe(8.7)
    expect(fresh.controls.eyeSize).toMatchObject({ value: 0.31, source: 'override' })
    expect(needsRefresh(fresh)).toBe(false)
  })
  it('are not offered a refresh when nothing would change, for Natural, or for a new profile', () => {
    expect(needsRefresh(createProfile('a', 'elongated'))).toBe(false)
    expect(needsRefresh({ ...createProfile('a'), schemaVersion: 1 })).toBe(false)
    expect(needsRefresh({ ...createProfile('a', 'custom'), schemaVersion: 1 })).toBe(false)
  })
  it('changing the preset or the slider brings a saved profile up to date', () => {
    const base = readProfile(JSON.parse(JSON.stringify(old())), 'a')
    expect(setStylization(base, 25).schemaVersion).toBe(PROPORTION_SCHEMA_VERSION)
    expect(setPreset(base, 'compact').schemaVersion).toBe(PROPORTION_SCHEMA_VERSION)
  })
})

describe('shape direction in the designer own words', () => {
  it('is cleaned to one short line, and empty removes it', () => {
    const p = createProfile('a')
    expect(setNotes(p, '  huge   hands,\n tiny feet ').notes).toBe('huge hands, tiny feet')
    expect(setNotes(p, 'x'.repeat(900)).notes!.length).toBe(MAX_SHAPE_NOTES)
    expect('notes' in setNotes(setNotes(p, 'a'), '   ')).toBe(false)
  })
  it('goes into the words sent to the model, even when no control differs from Natural', () => {
    expect(describeProfile(createProfile('a'))).toBe('')
    expect(describeProfile(setNotes(createProfile('a'), 'a barrel chest and huge hands'))).toContain("the designer's own direction, to be followed exactly: a barrel chest and huge hands")
  })
  it('changes the fingerprint when it changes, and leaves every existing fingerprint alone when there is none', () => {
    const p = createProfile('a', 'elongated')
    expect(fingerprint(setNotes(p, 'huge hands'))).not.toBe(fingerprint(p))
    expect(fingerprint(setNotes(setNotes(p, 'huge hands'), ''))).toBe(fingerprint(p))
  })
  it('is read back from a saved profile and survives a round trip', () => {
    const p = setNotes(createProfile('a'), 'tiny feet')
    expect(readProfile(JSON.parse(JSON.stringify(p)), 'a').notes).toBe('tiny feet')
    expect(readProfile({ notes: 42 }, 'a').notes).toBeUndefined()
  })
})

describe('the wider limits give real freedom', () => {
  it('allow a giant, a chibi and extreme limbs and heads', () => {
    const p = createProfile('a')
    expect(setControl(p, 'heightInHeads', 14).controls.heightInHeads.value).toBe(14)
    expect(setControl(p, 'heightInHeads', 2).controls.heightInHeads.value).toBe(2)
    expect(setControl(p, 'legLength', 9).controls.legLength.value).toBe(9)
    expect(setControl(p, 'armLength', 8).controls.armLength.value).toBe(8)
    expect(setControl(p, 'handSize', 2.5).controls.handSize.value).toBe(2.5)
    expect(setControl(p, 'shoulderWidth', 7).controls.shoulderWidth.value).toBe(7)
    expect(setControl(p, 'facialElongation', 2.8).controls.facialElongation.value).toBe(2.8)
  })
  it('still keep the figure drawable and never block: an extreme choice is a warning', () => {
    const p = setControl(createProfile('a'), 'legLength', 10)
    expect(warnings(p).some((w) => w.id === 'extreme-legLength')).toBe(true)
    expect(p.controls.legLength.value).toBe(10)
    expect(() => schematic(p)).not.toThrow()
  })
})

describe('trying again by itself', () => {
  it('is off unless asked for, and is kept between 0 and 2', () => {
    const p = createProfile('a')
    expect(p.autoRetry).toBeUndefined()
    expect(setAutoRetry(p, 1).autoRetry).toBe(1)
    expect(setAutoRetry(p, 9).autoRetry).toBe(2)
    expect('autoRetry' in setAutoRetry(setAutoRetry(p, 2), 0)).toBe(false)
    expect('autoRetry' in setAutoRetry(p, Number.NaN)).toBe(false)
  })
  it('is read back from a saved profile, and does not change which pictures count as made with these proportions', () => {
    const p = setAutoRetry(createProfile('a', 'elongated'), 2)
    expect(readProfile(JSON.parse(JSON.stringify(p)), 'a').autoRetry).toBe(2)
    expect(fingerprint(p)).toBe(fingerprint(createProfile('a', 'elongated')))
  })
})

describe('clearing what you set by hand', () => {
  it('sends every hand-set control back to the preset, and keeps everything else about the profile', () => {
    let p = setNotes(setAutoRetry(setPreset(createProfile('a'), 'large-headed'), 2), 'tiny feet')
    p = addException(setControl(setControl(p, 'heightInHeads', 13), 'legLength', 8.6), 'eyeSize', 'on purpose')
    expect(overrideCount(p)).toBe(2)
    const c = clearOverrides(p)
    expect(overrideCount(c)).toBe(0)
    expect(c.controls.heightInHeads.value).toBe(4.9)
    expect(c.controls.legLength.value).toBe(1.9)
    expect(c.notes).toBe('tiny feet')
    expect(c.autoRetry).toBe(2)
    expect(c.exceptions).toHaveLength(1)
    expect(c.preset).toBe('large-headed')
  })
  it('changes nothing when nothing was set by hand', () => {
    const p = createProfile('a', 'elongated')
    expect(clearOverrides(p)).toEqual(p)
  })
})
