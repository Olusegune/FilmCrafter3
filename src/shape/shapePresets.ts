import { t as tr } from "../i18n";
import { controlIds, controlSpecs, setControl, setLinked, specFor, stackedOf, type ControlId, type ControlValue, type ProportionProfile } from './proportions'

/**
 * Shape presets: one press to give a character a big head, long limbs, huge hands, wide-set eyes, a heavy brow, or a whole character type, at three strengths (subtle, strong, extreme).
 * They stack (long limbs and huge hands and big ears together), one per family (one head size at a time), and every one can be taken off again without disturbing what you set by hand.
 * A preset moves the sliders it can (so the figure and the numbers sent to the model follow) and adds words for what no slider covers (ears, lips, brow, cheekbones).
 */
export type PresetGroup = 'whole' | 'part' | 'feature'
export type Level = 1 | 2 | 3
export const LEVELS: ReadonlyArray<Level> = [1, 2, 3]
export const levelLabel: Record<Level, string> = { 1: 'Subtle', 2: 'Strong', 3: 'Extreme' }
/** How far toward the preset's own numbers each level goes, measured from Natural: half way, all the way, and half as far again. */
const REACH: Record<Level, number> = { 1: 0.5, 2: 1, 3: 1.5 }
const MODIFIER: Record<Level, string> = { 1: 'slightly', 2: '', 3: 'extremely' }

export interface ShapePreset {
  id: string
  label: string
  group: PresetGroup
  /** Only one preset of a family is on at a time: a new one takes the place of the old. */
  family: string
  /** The numbers at "Strong". Subtle is half way from Natural, Extreme half as far again (always inside each control's range). */
  values: Partial<Record<ControlId, number>>
  /** A noun phrase for the prompt: "oversized head". The level adds "slightly" or "extremely". */
  words: string
  /** One line for the tooltip. */
  hint: string
  /** What the sculpture icon shows (used when the icons are made). */
  iconSubject: string
}

const whole = (id: string, label: string, values: Partial<Record<ControlId, number>>, words: string, hint: string, iconSubject: string): ShapePreset => ({ id, label, group: 'whole', family: 'whole-body', values, words, hint, iconSubject })
const part = (id: string, label: string, family: string, values: Partial<Record<ControlId, number>>, words: string, hint: string, iconSubject: string): ShapePreset => ({ id, label, group: 'part', family, values, words, hint, iconSubject })
const feature = (id: string, label: string, family: string, values: Partial<Record<ControlId, number>>, words: string, hint: string, iconSubject: string): ShapePreset => ({ id, label, group: 'feature', family, values, words, hint, iconSubject })

export const shapePresets: ReadonlyArray<ShapePreset> = [
  // ---- the whole body: complete, consistent sets (head + neck + torso + legs add up to the height)
  whole('big-head', 'Big head', { heightInHeads: 4.9, torsoLength: 1.9, legLength: 1.9, armLength: 2.2, neckLength: 0.1 }, 'oversized head on a small body', 'A large head on a small body, the cartoon caricature build.', 'a full figure with a hugely oversized round head and a small body'),
  whole('tiny-head', 'Small head', { heightInHeads: 9.2, torsoLength: 3.5, legLength: 4.3, armLength: 3.6, neckLength: 0.4 }, 'small head on a large body', 'A small head on a big, tall body.', 'a full figure with a very small head on a big, tall body'),
  whole('chibi', 'Chibi', { heightInHeads: 3.0, torsoLength: 1.0, legLength: 0.95, armLength: 1.1, neckLength: 0.05, eyeSize: 0.32 }, 'chibi, super-deformed proportions', 'Two to three heads tall, a head almost as big as the body.', 'a full figure, super-deformed chibi style, head as big as the body, stubby limbs'),
  whole('long-limbed', 'Long limbs', { heightInHeads: 8.5, torsoLength: 3.0, legLength: 4.1, armLength: 3.8, neckLength: 0.4, handSize: 0.9, footSize: 1.2 }, 'long, lanky limbs', 'Normal head and torso with long arms and legs.', 'a full figure with very long arms and legs and a short torso'),
  whole('giant', 'Giant', { heightInHeads: 9.0, torsoLength: 3.4, legLength: 4.3, armLength: 3.9, neckLength: 0.3, shoulderWidth: 3.4, hipWidth: 2.6, handSize: 1.0, footSize: 1.2 }, 'huge, towering, massively built body', 'Towering and massively built.', 'a full figure, towering and massively built with enormous hands and feet'),
  whole('stocky', 'Stocky', { heightInHeads: 6.0, torsoLength: 2.5, legLength: 2.35, armLength: 2.7, neckLength: 0.15, shoulderWidth: 3.2, hipWidth: 2.6 }, 'short, stocky, powerful build', 'Short, wide and powerful.', 'a full figure, short and stocky with a wide, powerful body'),
  whole('heavy', 'Heavy-set', { heightInHeads: 7.0, torsoLength: 3.4, legLength: 2.4, armLength: 3.0, neckLength: 0.2, shoulderWidth: 3.4, hipWidth: 3.4 }, 'large, heavy-set, round body', 'A large, soft, heavy-set body.', 'a full figure with a large, heavy-set, round body'),
  whole('wiry', 'Thin and wiry', { heightInHeads: 8.0, torsoLength: 3.1, legLength: 3.5, armLength: 3.4, neckLength: 0.4, shoulderWidth: 1.9, hipWidth: 1.4, shapeLanguage: 40 }, 'thin, wiry, all bone and tendon', 'Very thin, all bone and tendon.', 'a full figure, extremely thin and wiry, all bone and tendon'),
  whole('hero', 'Hero V-taper', { heightInHeads: 8.0, torsoLength: 3.2, legLength: 3.5, armLength: 3.4, neckLength: 0.3, shoulderWidth: 3.6, hipWidth: 1.8, shapeLanguage: 30 }, 'heroic V-shaped build, broad chest and narrow waist', 'A broad chest tapering to a narrow waist.', 'a full figure with a heroic V-shaped build, broad chest and narrow waist'),
  whole('pear', 'Pear-shaped', { heightInHeads: 7.0, torsoLength: 3.0, legLength: 2.8, armLength: 2.8, neckLength: 0.2, shoulderWidth: 2.0, hipWidth: 3.4, shapeLanguage: -40 }, 'pear shape, narrow shoulders and wide hips', 'Narrow shoulders and wide hips.', 'a full figure, pear-shaped, narrow shoulders and wide hips'),
  whole('fashion', 'Fashion-tall', { heightInHeads: 8.7, torsoLength: 3.0, legLength: 4.3, armLength: 3.5, neckLength: 0.4, shoulderWidth: 2.3, hipWidth: 1.8, facialElongation: 1.5 }, 'tall, slender, elongated fashion-illustration figure', 'Tall and slender, a fashion illustration.', 'a full figure, very tall and slender with long legs, a fashion illustration'),
  whole('child', 'Child proportions', { heightInHeads: 5.5, torsoLength: 2.2, legLength: 2.05, armLength: 2.3, neckLength: 0.25, eyeSize: 0.26, noseLength: 0.15 }, 'child-like proportions, a big head and short legs', 'A child\'s proportions: big head, short legs.', 'a full figure with a young child\'s proportions, big head and short legs'),

  // ---- parts of the body
  part('long-arms', 'Long arms', 'arms', { armLength: 4.4 }, 'long arms', 'Arms that hang to the knees or below.', 'a figure with extremely long arms reaching below the knees'),
  part('short-arms', 'Short arms', 'arms', { armLength: 1.9 }, 'short arms', 'Short arms, the hands near the hips.', 'a figure with very short stubby arms'),
  part('long-legs', 'Long legs', 'legs', { legLength: 4.8 }, 'very long legs', 'Long legs; the figure grows taller to match.', 'a figure with extremely long legs'),
  part('short-legs', 'Short legs', 'legs', { legLength: 1.9 }, 'short legs', 'Short legs; the figure gets shorter to match.', 'a figure with very short legs'),
  part('long-torso', 'Long torso', 'torso', { torsoLength: 4.0 }, 'long torso', 'A long trunk.', 'a figure with a very long torso and short legs'),
  part('short-torso', 'Short torso', 'torso', { torsoLength: 2.0 }, 'short torso', 'A short trunk.', 'a figure with a very short torso and long legs'),
  part('broad-shoulders', 'Broad shoulders', 'shoulders', { shoulderWidth: 3.9 }, 'broad shoulders', 'Very wide shoulders.', 'a figure with extremely broad shoulders'),
  part('narrow-shoulders', 'Narrow shoulders', 'shoulders', { shoulderWidth: 1.7 }, 'narrow, sloping shoulders', 'Narrow shoulders.', 'a figure with very narrow sloping shoulders'),
  part('wide-hips', 'Wide hips', 'hips', { hipWidth: 3.5 }, 'wide hips', 'Wide hips.', 'a figure with very wide hips'),
  part('narrow-hips', 'Narrow hips', 'hips', { hipWidth: 1.4 }, 'narrow hips', 'Narrow hips.', 'a figure with very narrow hips'),
  part('long-neck', 'Long neck', 'neck', { neckLength: 0.85 }, 'long neck', 'A long neck.', 'a figure with a very long neck'),
  part('no-neck', 'Short neck', 'neck', { neckLength: 0.05 }, 'very short neck, the head sunk into the shoulders', 'The head sits on the shoulders.', 'a figure with almost no neck, the head sunk into the shoulders'),
  part('huge-hands', 'Huge hands', 'hands', { handSize: 1.25 }, 'huge hands', 'Hands as big as the face.', 'a figure with enormous oversized hands'),
  part('tiny-hands', 'Tiny hands', 'hands', { handSize: 0.45 }, 'tiny hands', 'Small, dainty hands.', 'a figure with tiny small hands'),
  part('big-feet', 'Big feet', 'feet', { footSize: 1.55 }, 'big feet', 'Large feet.', 'a figure with huge oversized feet'),
  part('tiny-feet', 'Tiny feet', 'feet', { footSize: 0.6 }, 'tiny feet', 'Small feet.', 'a figure with tiny small feet'),

  // ---- the face and its features (a close-up of the head)
  feature('huge-eyes', 'Huge eyes', 'eyes', { eyeSize: 0.31 }, 'huge eyes', 'Very large eyes.', 'a close-up head with huge round eyes'),
  feature('small-eyes', 'Small eyes', 'eyes', { eyeSize: 0.1 }, 'small narrow eyes', 'Small eyes.', 'a close-up head with small narrow eyes'),
  feature('wide-eyes', 'Wide-set eyes', 'eye-spacing', { eyeSpacing: 1.85 }, 'wide-set eyes', 'Eyes far apart.', 'a close-up head with eyes set very far apart'),
  feature('close-eyes', 'Close-set eyes', 'eye-spacing', { eyeSpacing: 0.55 }, 'close-set eyes', 'Eyes close together.', 'a close-up head with eyes set very close together'),
  feature('long-nose', 'Long nose', 'nose', { noseLength: 0.38 }, 'long nose', 'A long nose.', 'a close-up head with a very long nose'),
  feature('button-nose', 'Button nose', 'nose', { noseLength: 0.12 }, 'small button nose', 'A tiny nose.', 'a close-up head with a tiny button nose'),
  feature('strong-jaw', 'Strong jaw', 'jaw', { jawChin: 0.98 }, 'strong, broad jaw and square chin', 'A wide, strong jaw.', 'a close-up head with a very strong, square, broad jaw'),
  feature('pointed-chin', 'Pointed chin', 'jaw', { jawChin: 0.55 }, 'narrow jaw and sharply pointed chin', 'A narrow, pointed chin.', 'a close-up head with a narrow jaw and a sharply pointed chin'),
  feature('long-face', 'Long face', 'face-shape', { facialElongation: 1.8 }, 'long, narrow face', 'A long face.', 'a close-up head with a very long narrow face'),
  feature('round-face', 'Round face', 'face-shape', { facialElongation: 1.0 }, 'short, round face', 'A short, round face.', 'a close-up head with a very round, short face'),
  feature('big-ears', 'Big ears', 'ears', {}, 'big ears that stick out', 'Large ears.', 'a close-up head with huge ears sticking out'),
  feature('pointed-ears', 'Pointed ears', 'ears', {}, 'long pointed ears', 'Long pointed ears.', 'a close-up head with long pointed elf-like ears'),
  feature('full-lips', 'Full lips', 'lips', {}, 'full, plump lips', 'Full lips.', 'a close-up head with very full plump lips'),
  feature('thin-lips', 'Thin lips', 'lips', {}, 'thin lips', 'Thin lips.', 'a close-up head with very thin lips'),
  feature('heavy-brow', 'Heavy brow', 'brow', {}, 'heavy, prominent brow ridge', 'A heavy brow ridge.', 'a close-up head with a heavy prominent brow ridge'),
  feature('high-cheekbones', 'High cheekbones', 'cheeks', {}, 'high, sharp cheekbones', 'High, sharp cheekbones.', 'a close-up head with high sharp cheekbones'),
]

export const presetById = (id: string): ShapePreset | undefined => shapePresets.find((p) => p.id === id)
export const groupLabel: Record<PresetGroup, string> = { whole: 'Whole body', part: 'Parts of the body', feature: 'Face and features' }

/** A character type: several presets at once. Each one can still be taken off on its own afterwards. */
export interface Recipe { id: string; label: string; hint: string; traits: ReadonlyArray<readonly [string, Level]>; iconSubject: string }
export const recipes: ReadonlyArray<Recipe> = [
  { id: 'cartoon-villain', label: tr("Cartoon villain"), hint: tr("Big head, long thin limbs, pointed chin, big ears."), traits: [['big-head', 2], ['long-arms', 2], ['pointed-chin', 2], ['big-ears', 2], ['long-nose', 2]], iconSubject: 'a cartoon villain: big head, long thin arms, pointed chin, big ears, long nose' },
  { id: 'brute', label: tr("Brute"), hint: tr("Huge shoulders and hands, small head, heavy brow."), traits: [['stocky', 2], ['broad-shoulders', 3], ['huge-hands', 2], ['no-neck', 2], ['heavy-brow', 2], ['strong-jaw', 2]], iconSubject: 'a brute: enormous shoulders, huge hands, small head sunk in shoulders, heavy brow' },
  { id: 'imp', label: tr("Imp"), hint: tr("Small, big-headed, big pointed ears and eyes."), traits: [['child', 2], ['pointed-ears', 3], ['huge-eyes', 2], ['long-nose', 1], ['thin-lips', 1]], iconSubject: 'an imp: small body, big head, huge pointed ears and big eyes' },
  { id: 'gentle-giant', label: tr("Gentle giant"), hint: tr("Towering, heavy, round face, small eyes."), traits: [['giant', 2], ['heavy', 1], ['round-face', 2], ['small-eyes', 1], ['full-lips', 1]], iconSubject: 'a gentle giant: towering, heavy-set, round soft face' },
  { id: 'model', label: tr("Runway model"), hint: tr("Very tall, long neck and legs, high cheekbones."), traits: [['fashion', 3], ['long-neck', 2], ['high-cheekbones', 2], ['narrow-hips', 1]], iconSubject: 'a runway model: extremely tall and slender, long neck, long legs, high cheekbones' },
  { id: 'sidekick', label: tr("Sidekick"), hint: tr("Short and round with a big friendly face."), traits: [['stocky', 1], ['big-head', 1], ['round-face', 2], ['huge-eyes', 1], ['big-feet', 2]], iconSubject: 'a sidekick: short, round, big friendly face, big feet' },
  { id: 'noir-thin', label: tr("Gaunt noir"), hint: tr("Tall, thin, narrow shoulders, long face, heavy brow."), traits: [['wiry', 3], ['narrow-shoulders', 2], ['long-face', 2], ['heavy-brow', 1], ['long-neck', 1]], iconSubject: 'a gaunt noir figure: very tall and thin, narrow shoulders, long face, heavy brow' },
  { id: 'elder', label: tr("Elder"), hint: tr("Stooped, thin, long nose and ears, small hands."), traits: [['wiry', 1], ['short-torso', 1], ['long-nose', 2], ['big-ears', 1], ['thin-lips', 2], ['narrow-shoulders', 1]], iconSubject: 'an elder: thin, slightly stooped, long nose, big ears' },
]
export const recipeById = (id: string): Recipe | undefined => recipes.find((r) => r.id === id)

// ------------------------------------------------------------------ what is on a character

export interface Trait {
  id: string
  level: Level
  /** The controls this preset changed, with what they were and what the preset made them, so taking it off puts back only what is still the preset's. */
  set: Partial<Record<ControlId, { from: ControlValue; to: number }>>
}

export const MAX_TRAITS = 40
export const traitsOf = (p: ProportionProfile): Trait[] => p.traits ?? []
export const hasTrait = (p: ProportionProfile, id: string): Trait | undefined => traitsOf(p).find((t) => t.id === id)

/** The number a control takes at a level: from Natural toward the preset's value, kept inside the control's range. */
export function valueAt(id: ControlId, strong: number, level: Level): number {
  const spec = specFor(id)
  const v = spec.default + (strong - spec.default) * REACH[level]
  return Math.round(Math.min(spec.max, Math.max(spec.min, v)) * 1000) / 1000
}

const LINKED: ControlId[] = ['legLength', 'torsoLength', 'neckLength']

/** Takes a preset off: every control it changed that is still what it set goes back to what it was. Anything you changed since stays. */
export function removeTrait(p: ProportionProfile, id: string): ProportionProfile {
  const all = traitsOf(p)
  const at = all.findIndex((t) => t.id === id)
  if (at < 0) return p
  const t = all[at]
  // A preset put on after this one may have started from what this one made. Those controls now start from what this one started from, so taking either off in any order is exact.
  const later = all.slice(at + 1).map((o) => {
    const set = { ...o.set }
    for (const cid of controlIds) { const mine = t.set[cid]; const theirs = set[cid]; if (mine && theirs && Math.abs(theirs.from.value - mine.to) < 1e-6) set[cid] = { ...theirs, from: { ...mine.from } } }
    return { ...o, set }
  })
  const rest = [...all.slice(0, at), ...later]
  let next: ProportionProfile = { ...p, traits: rest }
  if (!rest.length) { const { traits: _t, ...bare } = next; next = bare }
  const controls = { ...next.controls }
  for (const cid of controlIds) {
    const change = t.set[cid]
    if (change && Math.abs(controls[cid].value - change.to) < 1e-6) controls[cid] = { ...change.from }
  }
  return { ...next, controls }
}

/** Puts a preset on at a level. A preset of the same family is taken off first, so one head size, one nose and so on. */
export function applyTrait(p: ProportionProfile, id: string, level: Level = 2): ProportionProfile {
  const preset = presetById(id)
  if (!preset) return p
  if (traitsOf(p).length >= MAX_TRAITS && !hasTrait(p, id)) return p
  let base = p
  for (const other of traitsOf(p)) { const o = presetById(other.id); if (o && (o.id === id || o.family === preset.family)) base = removeTrait(base, other.id) }
  let next = base
  for (const [cid, strong] of Object.entries(preset.values) as Array<[ControlId, number]>) {
    const target = valueAt(cid, strong, level)
    next = preset.group !== 'whole' && LINKED.includes(cid) ? setLinked(next, cid, target) : setControl(next, cid, target)
  }
  // At the strongest levels a part can reach the end of its range; the total height then follows the parts so a whole-body preset never contradicts itself.
  if (preset.group === 'whole') next = setControl(next, 'heightInHeads', stackedOf(next))
  // Remember every control that ended up different (a linked change moves the height too), so taking the preset off is exact.
  const set: Trait['set'] = {}
  for (const cid of controlIds) if (Math.abs(next.controls[cid].value - base.controls[cid].value) > 1e-9 || next.controls[cid].source !== base.controls[cid].source) set[cid] = { from: { ...base.controls[cid] }, to: next.controls[cid].value }
  return { ...next, traits: [...traitsOf(base), { id, level, set }] }
}

/** Puts every preset of a character type on, each at its own level. */
export function applyRecipe(p: ProportionProfile, id: string): ProportionProfile {
  const r = recipeById(id)
  return r ? r.traits.reduce((acc, [tid, level]) => applyTrait(acc, tid, level), p) : p
}

export const clearTraits = (p: ProportionProfile): ProportionProfile => traitsOf(p).slice().reverse().reduce((acc, t) => removeTrait(acc, t.id), p)

/** Changes how strongly a preset on the character is applied. */
export const setTraitLevel = (p: ProportionProfile, id: string, level: Level): ProportionProfile => (hasTrait(p, id) ? applyTrait(p, id, level) : p)

/** A preset's words at a strength. Words that already carry "very" take the strength in its place ("extremely long legs", not "extremely very long legs"), and it goes inside an article. */
const graded = (level: Level, words: string): string => {
  const how = MODIFIER[level]
  if (!how) return words
  const bare = words.replace(/^(an? )?(very )?/, '')
  return /^an? /.test(words) ? `${how === 'extremely' ? 'an' : 'a'} ${how} ${bare}` : `${how} ${bare}`
}

/** The controls a preset for one part or feature is already speaking for: it is on, and its number has not been moved by hand since. */
export function statedControls(p: ProportionProfile): Set<ControlId> {
  const out = new Set<ControlId>()
  for (const t of traitsOf(p)) {
    const preset = presetById(t.id)
    if (!preset || preset.group === 'whole') continue
    for (const cid of Object.keys(preset.values) as ControlId[]) {
      const set = t.set?.[cid]
      if (set && Math.abs(p.controls[cid].value - set.to) < 1e-9) out.add(cid)
    }
  }
  return out
}

/** The words for the model: what the presets on the character say, each with its strength. Empty when none are on. */
export function traitWords(p: ProportionProfile): string[] {
  return traitsOf(p).flatMap((t) => { const preset = presetById(t.id); return preset ? [graded(t.level, preset.words)] : [] })
}

/** The words of the face and feature presets only (ears, nose, eyes, lips, brow): who the character is, as opposed to the body, which a change of age or action legitimately changes. */
export function featureWords(p: ProportionProfile | undefined): string[] {
  if (!p) return []
  return traitsOf(p).flatMap((t) => { const preset = presetById(t.id); return preset && preset.group === 'feature' ? [graded(t.level, preset.words)] : [] })
}

/** A short stable text of what is on, for the fingerprint, so a change of presets marks earlier pictures as made with other proportions. */
export const traitKey = (p: ProportionProfile): string => traitsOf(p).map((t) => `${t.id}@${t.level}`).join(',')

/** Reads saved presets defensively: unknown ones, bad levels and bad numbers are dropped. */
export function readTraits(raw: unknown): Trait[] {
  if (!Array.isArray(raw)) return []
  const out: Trait[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const { id, level, set } = r as Record<string, unknown>
    if (typeof id !== 'string' || !presetById(id) || out.some((t) => t.id === id)) continue
    if (level !== 1 && level !== 2 && level !== 3) continue
    const clean: Trait['set'] = {}
    if (set && typeof set === 'object') {
      for (const [cid, v] of Object.entries(set as Record<string, unknown>)) {
        if (!controlIds.includes(cid as ControlId) || !v || typeof v !== 'object') continue
        const { from, to } = v as { from?: Record<string, unknown>; to?: unknown }
        if (!from || typeof from.value !== 'number' || !Number.isFinite(from.value) || typeof to !== 'number' || !Number.isFinite(to)) continue
        const spec = controlSpecs.find((c) => c.id === cid)!
        clean[cid as ControlId] = { from: { value: from.value, unit: spec.unit, source: from.source === 'override' ? 'override' : 'default' }, to }
      }
    }
    out.push({ id, level, set: clean })
    if (out.length >= MAX_TRAITS) break
  }
  return out
}
