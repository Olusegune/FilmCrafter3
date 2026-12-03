import { describe, expect, it } from 'vitest'
import { LEVELS, MAX_TRAITS, applyRecipe, applyTrait, clearTraits, hasTrait, levelLabel, presetById, readTraits, recipes, removeTrait, setTraitLevel, shapePresets, traitKey, traitWords, valueAt } from './shapePresets'
import { controlIds, createProfile, describe as describeProfile, fingerprint, ratios, readProfile, setControl, specFor, stackedOf, warnings } from './proportions'

const base = () => createProfile('a')
const v = (p: ReturnType<typeof base>, id: Parameters<typeof specFor>[0]) => p.controls[id].value

describe('the preset catalogue', () => {
  it('has a good number of presets from the whole body down to single features, each with an id, a label, words, a hint and an icon subject', () => {
    expect(shapePresets.length).toBeGreaterThanOrEqual(40)
    for (const g of ['whole', 'part', 'feature'] as const) expect(shapePresets.filter((p) => p.group === g).length).toBeGreaterThanOrEqual(8)
    expect(new Set(shapePresets.map((p) => p.id)).size).toBe(shapePresets.length)
    for (const p of shapePresets) { expect(p.label.length, p.id).toBeGreaterThan(2); expect(p.words.length, p.id).toBeGreaterThan(3); expect(p.hint.length, p.id).toBeGreaterThan(5); expect(p.iconSubject.length, p.id).toBeGreaterThan(15); expect(p.family, p.id).toBeTruthy() }
  })
  it('only sets controls that exist, to numbers inside their range', () => {
    for (const p of shapePresets) for (const [id, n] of Object.entries(p.values)) { const s = specFor(id as never); expect(controlIds).toContain(id); expect(n, `${p.id} ${id}`).toBeGreaterThanOrEqual(s.min); expect(n, `${p.id} ${id}`).toBeLessThanOrEqual(s.max) }
  })
  it('keeps a whole-body preset consistent at every level: head, neck, torso and legs add up to the height', () => {
    for (const p of shapePresets.filter((x) => x.group === 'whole')) for (const level of LEVELS) {
      const q = applyTrait(base(), p.id, level)
      expect(Math.abs(stackedOf(q) - v(q, 'heightInHeads')), `${p.id} level ${level}`).toBeLessThan(0.12)
      expect(warnings(q).some((w) => w.id === 'conflict-height'), `${p.id} level ${level}`).toBe(false)
    }
  })
  it('has character types made only of presets that exist, at real levels', () => {
    expect(recipes.length).toBeGreaterThanOrEqual(6)
    for (const r of recipes) { expect(r.traits.length).toBeGreaterThanOrEqual(3); for (const [id, l] of r.traits) { expect(presetById(id), `${r.id} ${id}`).toBeTruthy(); expect(LEVELS).toContain(l) } }
  })
  it('names the three strengths', () => { expect(LEVELS.map((l) => levelLabel[l])).toEqual(['Subtle', 'Strong', 'Extreme']) })
})

describe('putting a preset on', () => {
  it('gives Strong exactly the preset numbers, Subtle half way from Natural and Extreme half as far again', () => {
    expect(v(applyTrait(base(), 'big-head', 2), 'heightInHeads')).toBe(4.9)
    expect(v(applyTrait(base(), 'big-head', 1), 'heightInHeads')).toBe(6.2)
    expect(v(applyTrait(base(), 'big-head', 3), 'heightInHeads')).toBe(3.6)
    expect(valueAt('handSize', 1.25, 3)).toBe(1.5)
  })
  it('keeps every level inside the control range', () => {
    for (const p of shapePresets) for (const l of LEVELS) for (const [id, n] of Object.entries(p.values)) { const s = specFor(id as never); const x = valueAt(id as never, n, l); expect(x).toBeGreaterThanOrEqual(s.min); expect(x).toBeLessThanOrEqual(s.max) }
  })
  it('moves a part and the height together: long legs make the figure taller', () => {
    const q = applyTrait(base(), 'long-legs', 2)
    expect(v(q, 'legLength')).toBe(4.8)
    expect(v(q, 'heightInHeads')).toBeCloseTo(7.5 + 1.6, 5)
    expect(ratios(q).stackedHeight).toBeCloseTo(v(q, 'heightInHeads'), 3)
  })
  it('stacks presets of different families', () => {
    let q = applyTrait(base(), 'long-arms', 2)
    q = applyTrait(q, 'huge-hands', 2)
    q = applyTrait(q, 'big-ears', 2)
    q = applyTrait(q, 'huge-eyes', 3)
    expect(v(q, 'armLength')).toBe(4.4)
    expect(v(q, 'handSize')).toBe(1.25)
    expect(v(q, 'eyeSize')).toBeCloseTo(0.2 + 0.11 * 1.5, 5)
    expect(['long-arms', 'huge-hands', 'big-ears', 'huge-eyes'].every((id) => hasTrait(q, id))).toBe(true)
  })
  it('lets only one of a family be on, the newer one taking the place of the older', () => {
    let q = applyTrait(base(), 'long-arms', 2)
    q = applyTrait(q, 'short-arms', 2)
    expect(hasTrait(q, 'long-arms')).toBeUndefined()
    expect(hasTrait(q, 'short-arms')).toBeTruthy()
    expect(v(q, 'armLength')).toBe(1.9)
    expect(q.traits).toHaveLength(1)
  })
  it('puts the same preset on at another strength by replacing it', () => {
    const q = setTraitLevel(applyTrait(base(), 'huge-hands', 1), 'huge-hands', 3)
    expect(q.traits).toHaveLength(1)
    expect(hasTrait(q, 'huge-hands')?.level).toBe(3)
    expect(v(q, 'handSize')).toBe(1.5)
  })
  it('does nothing for a preset that does not exist, and changes nothing about the profile it was on', () => {
    const p = base()
    expect(applyTrait(p, 'nonsense', 2)).toBe(p)
    expect(setTraitLevel(p, 'big-head', 3)).toBe(p)
  })
  it('stops at the limit', () => {
    let q = base()
    q = { ...q, traits: Array.from({ length: MAX_TRAITS }, (_, i) => ({ id: `x${i}`, level: 2 as const, set: {} })) }
    expect(applyTrait(q, 'big-head', 2)).toBe(q)
  })
  it('puts a whole character type on at once, each preset on its own so each can come off', () => {
    const q = applyRecipe(base(), 'cartoon-villain')
    expect(['big-head', 'long-arms', 'pointed-chin', 'big-ears', 'long-nose'].every((id) => hasTrait(q, id))).toBe(true)
    expect(v(q, 'jawChin')).toBe(0.55)
    const r = removeTrait(q, 'big-ears')
    expect(hasTrait(r, 'big-ears')).toBeUndefined()
    expect(hasTrait(r, 'big-head')).toBeTruthy()
    expect(applyRecipe(base(), 'nonsense').traits).toBeUndefined()
  })
})

describe('taking a preset off', () => {
  it('puts the controls back exactly, and leaves no trace on the profile', () => {
    const start = base()
    const q = removeTrait(applyTrait(start, 'big-head', 3), 'big-head')
    for (const id of controlIds) expect(q.controls[id]).toEqual(start.controls[id])
    expect(q.traits).toBeUndefined()
    expect('traits' in q).toBe(false)
  })
  it('keeps what you changed by hand since', () => {
    let q = applyTrait(base(), 'huge-hands', 2)
    q = setControl(q, 'handSize', 0.9)
    const r = removeTrait(q, 'huge-hands')
    expect(v(r, 'handSize')).toBe(0.9)
    expect(hasTrait(r, 'huge-hands')).toBeUndefined()
  })
  it('restores a hand-set value that the preset had replaced', () => {
    const start = setControl(base(), 'handSize', 0.6)
    const r = removeTrait(applyTrait(start, 'huge-hands', 2), 'huge-hands')
    expect(r.controls.handSize).toEqual(start.controls.handSize)
  })
  it('is exact in any order when two presets changed the same control', () => {
    const start = base()
    const both = applyTrait(applyTrait(start, 'big-head', 2), 'long-arms', 2)
    const a = removeTrait(removeTrait(both, 'big-head'), 'long-arms')
    const b = removeTrait(removeTrait(both, 'long-arms'), 'big-head')
    for (const id of controlIds) { expect(a.controls[id].value, id).toBeCloseTo(start.controls[id].value, 6); expect(b.controls[id].value, id).toBeCloseTo(start.controls[id].value, 6) }
  })
  it('takes every one off with clearTraits', () => {
    const start = base()
    const q = clearTraits(applyRecipe(applyTrait(start, 'chibi', 2), 'brute'))
    expect(q.traits).toBeUndefined()
    for (const id of controlIds) expect(q.controls[id].value, id).toBeCloseTo(start.controls[id].value, 6)
  })
  it('does nothing for one that is not on', () => { const p = base(); expect(removeTrait(p, 'big-head')).toBe(p) })
})

describe('what the model is told', () => {
  it('says each preset with its strength, so a trait with no slider (ears, lips, brow) still reaches the picture', () => {
    let q = applyTrait(base(), 'big-ears', 3)
    q = applyTrait(q, 'heavy-brow', 1)
    q = applyTrait(q, 'full-lips', 2)
    expect(traitWords(q)).toEqual(['extremely big ears that stick out', 'slightly heavy, prominent brow ridge', 'full, plump lips'])
    expect(describeProfile(q)).toContain('the designer chose these shape traits, to be followed exactly: extremely big ears that stick out; slightly heavy, prominent brow ridge; full, plump lips')
  })
  it('says nothing about presets when there are none', () => { expect(traitWords(base())).toEqual([]) })
  it('marks earlier pictures as made with other proportions when a preset changes, and leaves existing fingerprints alone when there is none', () => {
    const p = createProfile('a', 'elongated')
    expect(fingerprint(applyTrait(p, 'big-ears', 2))).not.toBe(fingerprint(p))
    expect(fingerprint(applyTrait(p, 'big-ears', 2))).not.toBe(fingerprint(applyTrait(p, 'big-ears', 3)))
    expect(fingerprint(removeTrait(applyTrait(p, 'big-ears', 2), 'big-ears'))).toBe(fingerprint(p))
    expect(traitKey(applyTrait(applyTrait(p, 'big-ears', 2), 'huge-hands', 1))).toBe('big-ears@2,huge-hands@1')
  })
})

describe('keeping presets with the project', () => {
  it('survives a save and read, and can still be taken off exactly afterwards', () => {
    const start = base()
    const q = applyRecipe(start, 'imp')
    const back = readProfile(JSON.parse(JSON.stringify(q)), 'a')
    expect(back.traits?.map((t) => `${t.id}@${t.level}`)).toEqual(q.traits!.map((t) => `${t.id}@${t.level}`))
    const bare = clearTraits(back)
    for (const id of controlIds) expect(bare.controls[id].value, id).toBeCloseTo(start.controls[id].value, 6)
  })
  it('reads defensively: unknown presets, bad levels, repeats and bad numbers are dropped', () => {
    const raw = [null, 3, { id: 'nonsense', level: 2, set: {} }, { id: 'big-head', level: 9, set: {} }, { id: 'big-head', level: 2, set: { heightInHeads: { from: { value: 7.5 }, to: 4.9 }, fake: { from: { value: 1 }, to: 2 }, legLength: { from: { value: 'x' }, to: 1 } } }, { id: 'big-head', level: 1, set: {} }]
    const t = readTraits(raw)
    expect(t).toHaveLength(1)
    expect(Object.keys(t[0].set)).toEqual(['heightInHeads'])
    expect(readTraits('x')).toEqual([])
    expect(readTraits(undefined)).toEqual([])
  })
})

describe('hand-set controls and presets', () => {
  it('does not count what a preset made as set by hand, and clearing hand-set controls leaves the presets alone', async () => {
    const { handSet, clearOverrides } = await import('./proportions')
    let q = applyTrait(base(), 'huge-hands', 2)
    expect(handSet(q)).toEqual([])
    q = setControl(q, 'eyeSize', 0.3)
    expect(handSet(q)).toEqual(['eyeSize'])
    const c = clearOverrides(q)
    expect(v(c, 'handSize')).toBe(1.25)
    expect(hasTrait(c, 'huge-hands')).toBeTruthy()
    expect(v(c, 'eyeSize')).toBe(0.2)
  })
  it('counts a preset control you changed afterwards as set by hand', async () => {
    const { handSet } = await import('./proportions')
    const q = setControl(applyTrait(base(), 'huge-hands', 2), 'handSize', 0.9)
    expect(handSet(q)).toEqual(['handSize'])
  })
})

describe('the strength of a preset in words', () => {
  it('never doubles the strength or puts it before an article', () => {
    for (const preset of shapePresets) for (const level of LEVELS) {
      const words = describeProfile(applyTrait(createProfile('c'), preset.id, level))
      expect(words, `${preset.id} at ${level}`).not.toMatch(/(extremely|slightly|very) (very|a|an) /)
    }
  })
})

describe('nothing is said twice', () => {
  it('leaves out the slider phrases for a part that a preset already names', () => {
    let q = applyTrait(base(), 'long-legs', 3)
    q = applyTrait(q, 'huge-hands', 3)
    q = applyTrait(q, 'long-nose', 3)
    const text = describeProfile(q)
    expect(text).toContain('extremely long legs; extremely huge hands; extremely long nose')
    expect(text.match(/long legs/g)).toHaveLength(1)
    expect(text).not.toMatch(/large hands|a long nose|legs clearly longer/)
  })
  it('speaks for the slider again once it is moved by hand', () => {
    const q = setControl(applyTrait(base(), 'huge-hands', 3), 'handSize', 0.5)
    expect(describeProfile(q)).toMatch(/small hands/)
  })
})

describe('a preset at its ordinary strengths does not contradict itself', () => {
  it.each(['huge-eyes', 'long-legs'])('%s', (id) => {
    for (const level of [1, 2] as const) expect(warnings(applyTrait(base(), id, level)).filter((w) => w.level === 'conflict')).toEqual([])
  })
})
