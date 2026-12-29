/**
 * Proportion profiles (schema v2; v1 profiles open with their saved numbers). A profile is the *target* body and face proportions for one character. It is guidance for generated images and a
 * deterministic schematic preview; it is not a measurement of any generated picture. Measurement conventions are in docs/design/proportions.md.
 */

import { t as tr } from "../i18n";
import { applyTrait, readTraits, statedControls, traitKey, traitsOf, traitWords, type Level, type Trait } from './shapePresets'

/**
 * Schema 2 is where a preset's listed numbers apply exactly. In schema 1 the Stylization slider pulled every preset toward a cartoon figure (Elongated came out 7.96 heads tall, Long-limbed
 * shorter than Natural), so a profile saved then keeps the numbers it was saved with, and is offered a one-click refresh (see needsRefresh).
 */
export const PROPORTION_SCHEMA_VERSION = 2


export type ControlId =
  | 'heightInHeads' | 'torsoLength' | 'legLength' | 'legBalance' | 'armLength' | 'armBalance' | 'handSize' | 'footSize'
  | 'shoulderWidth' | 'hipWidth' | 'neckLength' | 'eyeSize' | 'eyeSpacing' | 'noseLength' | 'jawChin' | 'facialElongation' | 'shapeLanguage'

export type ControlGroup = 'body' | 'limbs' | 'face' | 'shape'
export type ControlUnit = 'heads' | 'head widths' | 'head heights' | 'percent' | 'face widths' | 'eye widths' | 'ratio' | 'score'

export interface ControlSpec {
  id: ControlId
  label: string
  group: ControlGroup
  unit: ControlUnit
  /** What the screen calls the unit, when that differs from the stored one (older projects keep `unit` as saved). */
  shown?: string
  min: number
  max: number
  /** The Natural preset's value. */
  default: number
  step: number
  /** What the number is measured against, in words. The same text is in docs/design/proportions.md. */
  measure: string
  /** Shown in the main list; the rest sit under "More controls". */
  main: boolean
  /** Value at 100 stylization (the "fully stylized" target). Absent: stylization does not move this control. */
  stylizedTarget?: number
}

export const controlSpecs: ControlSpec[] = [
  { id: 'heightInHeads', label: tr("Total height"), group: 'body', unit: 'heads', shown: 'head units', min: 1.5, max: 16, default: 7.5, step: 0.1, measure: 'Whole height measured in head units: total height divided by the height of one head (chin to crown). A smaller number means a larger head for the same body.', main: true, stylizedTarget: 5 },
  { id: 'torsoLength', label: tr("Torso length"), group: 'body', unit: 'heads', min: 0.8, max: 8, default: 3, step: 0.1, measure: 'Shoulder line to crotch, in head heights.', main: false, stylizedTarget: 1.85 },
  { id: 'legLength', label: tr("Leg length"), group: 'body', unit: 'heads', min: 0.5, max: 10, default: 3.2, step: 0.1, measure: 'Crotch to floor, in head heights.', main: true, stylizedTarget: 2 },
  { id: 'legBalance', label: tr("Upper / lower leg balance"), group: 'limbs', unit: 'percent', min: 20, max: 80, default: 50, step: 1, measure: 'Thigh length as a share of the whole leg (hip to ankle). 50 is an even split.', main: false },
  { id: 'armLength', label: tr("Arm length"), group: 'limbs', unit: 'heads', min: 0.8, max: 9, default: 3, step: 0.1, measure: 'Shoulder joint to fingertip, in head heights.', main: true, stylizedTarget: 2.2 },
  { id: 'armBalance', label: tr("Upper / lower arm balance"), group: 'limbs', unit: 'percent', min: 20, max: 80, default: 52, step: 1, measure: 'Upper arm as a share of shoulder-to-wrist length.', main: false },
  { id: 'handSize', label: tr("Hand size"), group: 'limbs', unit: 'head heights', min: 0.2, max: 3, default: 0.75, step: 0.05, measure: 'Wrist to middle fingertip, as a fraction of head height.', main: false, stylizedTarget: 0.95 },
  { id: 'footSize', label: tr("Foot size"), group: 'limbs', unit: 'head heights', min: 0.2, max: 3, default: 1, step: 0.05, measure: 'Heel to toe, as a fraction of head height.', main: false, stylizedTarget: 1.2 },
  { id: 'shoulderWidth', label: tr("Shoulder width"), group: 'body', unit: 'head widths', min: 0.6, max: 8, default: 2.6, step: 0.1, measure: 'Shoulder to shoulder, in head widths (face width at the cheekbones).', main: true },
  { id: 'hipWidth', label: tr("Hip width"), group: 'body', unit: 'head widths', min: 0.6, max: 8, default: 2, step: 0.1, measure: 'Widest point of the hips, in head widths.', main: false },
  { id: 'neckLength', label: tr("Neck length"), group: 'body', unit: 'heads', min: 0, max: 2.5, default: 0.3, step: 0.05, measure: 'Chin to shoulder line, in head heights.', main: false, stylizedTarget: 0.15 },
  { id: 'eyeSize', label: tr("Eye size"), group: 'face', unit: 'face widths', min: 0.05, max: 0.6, default: 0.2, step: 0.01, measure: 'Width of one eye as a fraction of face width.', main: true, stylizedTarget: 0.3 },
  { id: 'eyeSpacing', label: tr("Eye spacing"), group: 'face', unit: 'eye widths', min: 0.2, max: 4, default: 1, step: 0.05, measure: 'Gap between the inner corners of the eyes, in eye widths.', main: false },
  { id: 'noseLength', label: tr("Nose length"), group: 'face', unit: 'head heights', min: 0.05, max: 0.8, default: 0.25, step: 0.01, measure: 'Brow line to base of the nose, as a fraction of head height.', main: false },
  { id: 'jawChin', label: tr("Jaw and chin"), group: 'face', unit: 'ratio', min: 0.3, max: 1.4, default: 0.75, step: 0.01, measure: 'Jaw width at the mouth line divided by face width at the cheekbones. Lower is a narrower, more pointed chin.', main: false, stylizedTarget: 0.62 },
  { id: 'facialElongation', label: tr("Facial elongation"), group: 'face', unit: 'ratio', min: 0.6, max: 3, default: 1.35, step: 0.01, measure: 'Face height (crown to chin) divided by face width. Higher is a longer face.', main: false, stylizedTarget: 1.2 },
  { id: 'shapeLanguage', label: tr("Rounded to angular"), group: 'shape', unit: 'score', min: -100, max: 100, default: 0, step: 5, measure: 'A style score for the shapes of the body and face: -100 fully rounded, 0 neutral, 100 fully angular.', main: true },
]

export const specFor = (id: ControlId): ControlSpec => controlSpecs.find((c) => c.id === id) as ControlSpec
export const controlIds: ControlId[] = controlSpecs.map((c) => c.id)

export type PresetId = 'natural' | 'elongated' | 'compact' | 'large-headed' | 'long-limbed' | 'angular' | 'rounded' | 'custom'

export interface PresetSpec { id: PresetId; label: string; stylization: number; values: Partial<Record<ControlId, number>>; note: string }

/** Starting points, not rules. Each lists only what differs from Natural. */
export const presets: PresetSpec[] = [
  { id: 'natural', label: tr("Natural"), stylization: 0, values: {}, note: tr("Typical adult human proportions, about 7.5 heads tall.") },
  { id: 'elongated', label: tr("Elongated"), stylization: 20, values: { heightInHeads: 8.7, legLength: 4.3, neckLength: 0.4, armLength: 3.5, facialElongation: 1.5, shoulderWidth: 2.3, hipWidth: 1.8 }, note: tr("Tall and slender, a fashion-illustration figure.") },
  { id: 'compact', label: tr("Compact"), stylization: 25, values: { heightInHeads: 6.25, torsoLength: 2.6, legLength: 2.5, armLength: 2.6, neckLength: 0.15, shoulderWidth: 2.8, hipWidth: 2.2 }, note: tr("Short and sturdy.") },
  { id: 'large-headed', label: 'Large-headed', stylization: 60, values: { heightInHeads: 4.9, torsoLength: 1.9, legLength: 1.9, armLength: 2.2, neckLength: 0.1, eyeSize: 0.28, handSize: 0.9, footSize: 1.15 }, note: tr("A big head on a small body, common in cartoons and chibi-like designs.") },
  { id: 'long-limbed', label: 'Long-limbed', stylization: 30, values: { heightInHeads: 8.5, legLength: 4.1, armLength: 3.8, handSize: 0.9, footSize: 1.2, neckLength: 0.4 }, note: tr("Normal head and torso with extended arms and legs.") },
  { id: 'angular', label: tr("Angular"), stylization: 40, values: { shapeLanguage: 75, jawChin: 0.6, facialElongation: 1.5, shoulderWidth: 3, hipWidth: 1.7 }, note: tr("Sharp planes, strong shoulders, a pointed chin.") },
  { id: 'rounded', label: tr("Rounded"), stylization: 40, values: { shapeLanguage: -75, jawChin: 0.9, facialElongation: 1.15, shoulderWidth: 2.4, hipWidth: 2.4, eyeSize: 0.24 }, note: tr("Soft curves, a round face, full hips.") },
  { id: 'custom', label: tr("Custom"), stylization: 0, values: {}, note: tr("Starts from Natural; set every control yourself.") },
]

export const presetFor = (id: PresetId): PresetSpec => presets.find((p) => p.id === id) as PresetSpec

export interface ControlValue { value: number; unit: ControlUnit; source: 'default' | 'override' }
export interface ProportionException { control: ControlId; note: string }

export interface ProportionProfile {
  id: string
  schemaVersion: 1 | typeof PROPORTION_SCHEMA_VERSION
  preset: PresetId
  /** 0 (natural) to 100 (fully stylized). Moves the controls that have a stylized target, except those you have overridden. */
  stylization: number
  controls: Record<ControlId, ControlValue>
  /** The character's real or story height in metres. It turns head units into metres for fit rules and the Scale and Fit sheet; it is an assumption you set, not something measured. */
  heightM: number
  /** Anything else about the shape that no control covers, in the designer's own words (a barrel chest, huge hands, a hunched back). It goes into every prompt. */
  notes?: string
  /** When a finished picture measures far from these proportions: 0 (or absent) asks the person, 1 or 2 makes the view again that many times at most, each with a correction. */
  autoRetry?: 0 | 1 | 2
  /** Shape presets on this character (big head, long arms, big ears...), each with the controls it changed, so it can be taken off exactly. See shapePresets.ts. */
  traits?: Trait[]
  /** Deliberate departures for this character. A warning for one of these is not shown, and no check treats it as an error. */
  exceptions: ProportionException[]
}

export const DEFAULT_HEIGHT_M = 1.75
export const HEIGHT_RANGE_M: [number, number] = [0.2, 3]

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const round = (n: number, digits = 3) => Math.round(n * 10 ** digits) / 10 ** digits

/** The value a control takes from a preset and a stylization amount, before any override. */
export function derivedValue(id: ControlId, preset: PresetId, stylization: number): number {
  const spec = specFor(id)
  const own = presetFor(preset)
  const base = own.values[id] ?? spec.default
  if (spec.stylizedTarget === undefined) return base
  const s = clamp(stylization, 0, 100)
  // A preset's own stylization is where its listed numbers apply exactly (Elongated at 20 is 8.7 heads tall, not 8.7 pulled toward a cartoon figure). Above it the control moves toward the
  // stylized target; below it, back toward Natural. Natural and Custom start at 0, where this is the plain 0 to 100 blend.
  const s0 = own.stylization
  const value = s >= s0
    ? base + (spec.stylizedTarget - base) * (s0 >= 100 ? 0 : (s - s0) / (100 - s0))
    : base + (spec.default - base) * (s0 > 0 ? (s0 - s) / s0 : 0)
  return round(clamp(value, spec.min, spec.max))
}

/** A profile with every control derived (no overrides). `id` should be stable for the character (use the asset id). */
export function createProfile(id: string, preset: PresetId = 'natural', stylization?: number): ProportionProfile {
  const s = clamp(stylization ?? presetFor(preset).stylization, 0, 100)
  const controls = {} as Record<ControlId, ControlValue>
  for (const spec of controlSpecs) controls[spec.id] = { value: derivedValue(spec.id, preset, s), unit: spec.unit, source: 'default' }
  return { id, schemaVersion: PROPORTION_SCHEMA_VERSION, preset, stylization: s, controls, heightM: DEFAULT_HEIGHT_M, exceptions: [] }
}

/** Recomputes every control that is not an override from the preset and stylization. */
function rederive(p: ProportionProfile): ProportionProfile {
  const controls = { ...p.controls }
  for (const spec of controlSpecs) if (controls[spec.id].source === 'default') controls[spec.id] = { value: derivedValue(spec.id, p.preset, p.stylization), unit: spec.unit, source: 'default' }
  return { ...p, controls, schemaVersion: PROPORTION_SCHEMA_VERSION }
}

/** Choosing a preset keeps your overrides; the other controls take the preset's values. Choosing a preset also sets its usual stylization. */
export function setPreset(p: ProportionProfile, preset: PresetId): ProportionProfile {
  return rederive({ ...p, preset, stylization: presetFor(preset).stylization })
}

export function setStylization(p: ProportionProfile, stylization: number): ProportionProfile {
  return rederive({ ...p, stylization: clamp(Math.round(stylization), 0, 100) })
}

export function setControl(p: ProportionProfile, id: ControlId, value: number): ProportionProfile {
  const spec = specFor(id)
  if (!Number.isFinite(value)) return p
  return { ...p, controls: { ...p.controls, [id]: { value: round(clamp(value, spec.min, spec.max)), unit: spec.unit, source: 'override' } } }
}

export function resetControl(p: ProportionProfile, id: ControlId): ProportionProfile {
  return { ...p, controls: { ...p.controls, [id]: { value: derivedValue(id, p.preset, p.stylization), unit: specFor(id).unit, source: 'default' } } }
}

/** The controls you set by hand: overrides that are not simply what a shape preset made them. */
export function handSet(p: ProportionProfile): ControlId[] {
  const fromPresets = new Set<ControlId>()
  for (const t of traitsOf(p)) for (const cid of controlIds) { const c = t.set[cid]; if (c && Math.abs(p.controls[cid].value - c.to) < 1e-6) fromPresets.add(cid) }
  return controlIds.filter((id) => p.controls[id].source === 'override' && !fromPresets.has(id))
}

/** Every control you set by hand goes back to what the preset gives. Shape presets that are on, your exceptions, shape direction, story height and the retry setting are kept. */
export function clearOverrides(p: ProportionProfile): ProportionProfile {
  return handSet(p).reduce((acc, id) => resetControl(acc, id), p)
}

/** Back to the chosen preset and its stylization: every override and exception is removed. */
export function resetProfile(p: ProportionProfile): ProportionProfile {
  return createProfile(p.id, p.preset)
}

/** How many times a missed picture is made again by itself. */
export function setAutoRetry(p: ProportionProfile, times: number): ProportionProfile {
  const n = Math.max(0, Math.min(2, Math.round(Number.isFinite(times) ? times : 0)))
  const { autoRetry: _old, ...rest } = p
  return n ? { ...rest, autoRetry: n as 1 | 2 } : rest
}
export const MAX_SHAPE_NOTES = 400
/** The designer's own words about the shape, on one line and not too long. Empty removes them. */
export function setNotes(p: ProportionProfile, text: string): ProportionProfile {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_SHAPE_NOTES)
  const { notes: _old, ...rest } = p
  return clean ? { ...rest, notes: clean } : rest
}
export const setHeightM = (p: ProportionProfile, metres: number): ProportionProfile => (Number.isFinite(metres) ? { ...p, heightM: Math.round(clamp(metres, HEIGHT_RANGE_M[0], HEIGHT_RANGE_M[1]) * 100) / 100 } : p)

export function addException(p: ProportionProfile, control: ControlId, note: string): ProportionProfile {
  const rest = p.exceptions.filter((e) => e.control !== control)
  return { ...p, exceptions: [...rest, { control, note: note.trim().slice(0, 300) }] }
}
export const removeException = (p: ProportionProfile, control: ControlId): ProportionProfile => ({ ...p, exceptions: p.exceptions.filter((e) => e.control !== control) })

export const overrideCount = (p: ProportionProfile) => controlIds.filter((id) => p.controls[id].source === 'override').length
export const valueOf = (p: ProportionProfile, id: ControlId) => p.controls[id].value

// ---------------------------------------------------------------- ratios

export interface Ratios {
  /** Neck + torso + legs + one head, in head heights. Compared with the height control by the warnings. */
  stackedHeight: number
  armSpanInHeads: number
  legToTorso: number
  /** Fingertip reach relative to the legs: below 1 the fingertips stay above the knee. */
  fingertipDrop: number
  shoulderToHip: number
  /** Face height ÷ face width, from the elongation control. */
  faceRatio: number
  /** Width of both eyes plus the gap between them, as a fraction of face width. */
  eyesAcrossFace: number
}

export function ratios(p: ProportionProfile): Ratios {
  const v = (id: ControlId) => p.controls[id].value
  const stackedHeight = 1 + v('neckLength') + v('torsoLength') + v('legLength')
  const eyesAcrossFace = 2 * v('eyeSize') + v('eyeSpacing') * v('eyeSize')
  return {
    stackedHeight: round(stackedHeight),
    armSpanInHeads: round(v('armLength') * 2 + v('shoulderWidth') * 0.65),
    legToTorso: round(v('legLength') / v('torsoLength')),
    fingertipDrop: round((v('armLength') - v('neckLength') - 0.0) / (v('torsoLength') + v('legLength') * 0.5)),
    shoulderToHip: round(v('shoulderWidth') / v('hipWidth')),
    faceRatio: round(v('facialElongation')),
    eyesAcrossFace: round(eyesAcrossFace),
  }
}

// ---------------------------------------------------------------- warnings

export interface ProportionWarning { id: string; controls: ControlId[]; level: 'extreme' | 'conflict'; message: string }

const EDGE = 0.05

/** Warns about extreme or conflicting settings. It never blocks: a deliberate departure can be recorded as an exception, which hides that warning. */
export function warnings(p: ProportionProfile): ProportionWarning[] {
  const out: ProportionWarning[] = []
  const excused = new Set(p.exceptions.map((e) => e.control))
  for (const spec of controlSpecs) {
    const v = p.controls[spec.id].value
    const span = spec.max - spec.min
    if (v <= spec.min + span * EDGE || v >= spec.max - span * EDGE) out.push({ id: `extreme-${spec.id}`, controls: [spec.id], level: 'extreme', message: `${spec.label} is at the very ${v <= spec.min + span * EDGE ? 'low' : 'high'} end (${v} ${spec.unit}). Generated pictures may not hold it.` })
  }
  const r = ratios(p)
  const v = (id: ControlId) => p.controls[id].value
  if (Math.abs(r.stackedHeight - v('heightInHeads')) > 0.75) out.push({ id: 'conflict-height', controls: ['heightInHeads', 'torsoLength', 'legLength', 'neckLength'], level: 'conflict', message: `Head, neck, torso and legs add up to ${r.stackedHeight} heads, but the height is set to ${v('heightInHeads')}. Adjust one of them.` })
  if (r.eyesAcrossFace > 0.95) out.push({ id: 'conflict-eyes', controls: ['eyeSize', 'eyeSpacing'], level: 'conflict', message: `Two eyes of this size with this spacing take up ${Math.round(r.eyesAcrossFace * 100)}% of the face width; they will not fit.` })
  if (r.fingertipDrop < 0.5) out.push({ id: 'conflict-reach', controls: ['armLength', 'torsoLength', 'legLength'], level: 'conflict', message: 'The arms are short for this torso and legs: the hands will sit near the hips and may be hard to pose.' })
  if (v('handSize') > 1 && v('armLength') < 2.1) out.push({ id: 'conflict-hands', controls: ['handSize', 'armLength'], level: 'conflict', message: 'Large hands on short arms often look pasted on; check the hands in the generated views.' })
  if (v('shapeLanguage') > 60 && v('jawChin') > 0.9) out.push({ id: 'conflict-shape', controls: ['shapeLanguage', 'jawChin'], level: 'conflict', message: 'An angular shape language with a very wide, soft jaw pulls two ways.' })
  return out.filter((w) => !w.controls.every((c) => excused.has(c)))
}

// ---------------------------------------------------------------- history (undo / redo)

export interface History<T> { past: T[]; present: T; future: T[] }
export const HISTORY_LIMIT = 100
export const newHistory = <T,>(present: T): History<T> => ({ past: [], present, future: [] })
export function commit<T>(h: History<T>, next: T): History<T> {
  if (Object.is(next, h.present)) return h
  return { past: [...h.past, h.present].slice(-HISTORY_LIMIT), present: next, future: [] }
}
export function undo<T>(h: History<T>): History<T> { const prev = h.past[h.past.length - 1]; return h.past.length ? { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future] } : h }
export function redo<T>(h: History<T>): History<T> { const [next, ...rest] = h.future; return h.future.length ? { past: [...h.past, h.present], present: next, future: rest } : h }

// ---------------------------------------------------------------- reading saved data

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isPreset = (v: unknown): v is PresetId => presets.some((p) => p.id === v)
const isControl = (v: unknown): v is ControlId => controlIds.includes(v as ControlId)

/** Reads one saved profile of any earlier shape. Missing or invalid fields take the documented defaults; values are clamped to their range. Never throws. */
export function readProfile(raw: unknown, id: string): ProportionProfile {
  if (!isObject(raw)) return createProfile(id)
  const preset = isPreset(raw.preset) ? raw.preset : 'natural'
  const stylization = typeof raw.stylization === 'number' && Number.isFinite(raw.stylization) ? clamp(raw.stylization, 0, 100) : presetFor(preset).stylization
  let p = createProfile(typeof raw.id === 'string' && raw.id ? raw.id : id, preset, stylization)
  if (raw.schemaVersion === 1 && isObject(raw.controls)) {
    // Saved before presets were exact: open with the numbers that were saved, so an old project is never changed by opening it.
    const controls = { ...p.controls }
    for (const spec of controlSpecs) {
      const c = raw.controls[spec.id]
      if (isObject(c) && typeof c.value === 'number' && Number.isFinite(c.value)) controls[spec.id] = { value: round(clamp(c.value, spec.min, spec.max)), unit: spec.unit, source: c.source === 'override' ? 'override' : 'default' }
    }
    p = { ...p, controls, schemaVersion: 1 }
  } else if (isObject(raw.controls)) {
    for (const cid of controlIds) {
      const c = raw.controls[cid]
      if (isObject(c) && c.source === 'override' && typeof c.value === 'number') p = setControl(p, cid, c.value)
    }
  }
  if (typeof raw.heightM === 'number') p = setHeightM(p, raw.heightM)
  if (typeof raw.notes === 'string') p = setNotes(p, raw.notes)
  if (typeof raw.autoRetry === 'number') p = setAutoRetry(p, raw.autoRetry)
  { const t = readTraits(raw.traits); if (t.length) p = { ...p, traits: t } }
  if (Array.isArray(raw.exceptions)) for (const e of raw.exceptions) if (isObject(e) && isControl(e.control)) p = addException(p, e.control, typeof e.note === 'string' ? e.note : '')
  return p
}

/** Reads the whole saved map (asset id to profile). A project saved before profiles existed has none, and gets none. */
export function readProfiles(raw: unknown): Record<string, ProportionProfile> {
  if (!isObject(raw)) return {}
  const out: Record<string, ProportionProfile> = {}
  for (const [assetId, value] of Object.entries(raw)) out[assetId] = readProfile(value, assetId)
  return out
}

// ---------------------------------------------------------------- schematic preview

export interface SchematicShape {
  id: string; kind: 'ellipse' | 'rect' | 'line'; x: number; y: number; w?: number; h?: number; x2?: number; y2?: number; label?: string
  /** Corner rounding of a rectangle, from the rounded-to-angular control. */
  corner?: number
  /** Stroke thickness of a line, where the thickness itself means something (a larger hand is a thicker one). */
  weight?: number
}
export interface Schematic { width: number; height: number; unitPx: number; shapes: SchematicShape[] }

/**
 * A deterministic front-view mannequin drawn only from the profile: same profile, same shapes. One head height is `unitPx` pixels. It is a diagram of
 * the target proportions, not a picture of the character.
 */
export function schematic(p: ProportionProfile): Schematic {
  const v = (id: ControlId) => p.controls[id].value
  const u = 36
  const headH = u
  const headW = headH / v('facialElongation')
  const cx = 150
  const top = 14
  const neckH = v('neckLength') * u
  const torsoH = v('torsoLength') * u
  const legH = v('legLength') * u
  const shoulderW = v('shoulderWidth') * headW
  const hipW = v('hipWidth') * headW
  const armLen = v('armLength') * u
  // The arm is measured shoulder to fingertip, so the hand is part of it: a larger hand leaves less for the upper arm and forearm.
  const handLen = Math.min(v('handSize') * u, armLen * 0.4)
  const upperArm = (armLen - handLen) * (v('armBalance') / 100)
  const foreArm = armLen - handLen - upperArm
  const handWeight = 3 + v('handSize') * 5
  // -100 fully rounded .. 100 fully angular
  const soft = (100 - v('shapeLanguage')) / 200
  const torsoCorner = 2 + soft * 24
  const hipCorner = 2 + soft * 10
  const noseLen = v('noseLength') * headH
  const jawW = headW * v('jawChin') * 0.6
  const thigh = legH * (v('legBalance') / 100)
  const shoulderY = top + headH + neckH
  const hipY = shoulderY + torsoH
  const floorY = hipY + legH
  const eyeW = v('eyeSize') * headW
  const eyeGap = v('eyeSpacing') * eyeW
  const eyeY = top + headH * 0.5
  const footL = v('footSize') * u
  const shapes: SchematicShape[] = [
    { id: 'head', kind: 'ellipse', x: cx - headW / 2, y: top, w: headW, h: headH, label: 'head' },
    { id: 'eye-l', kind: 'ellipse', x: cx - eyeGap / 2 - eyeW, y: eyeY, w: eyeW, h: eyeW * 0.5 },
    { id: 'eye-r', kind: 'ellipse', x: cx + eyeGap / 2, y: eyeY, w: eyeW, h: eyeW * 0.5 },
    { id: 'nose', kind: 'line', x: cx, y: eyeY + eyeW * 0.4, x2: cx, y2: eyeY + eyeW * 0.4 + noseLen, weight: 1.6 },
    { id: 'jaw', kind: 'line', x: cx - jawW / 2, y: top + headH * 0.8, x2: cx + jawW / 2, y2: top + headH * 0.8, weight: 1.6 },
    { id: 'neck', kind: 'rect', x: cx - headW * 0.15, y: top + headH, w: headW * 0.3, h: neckH },
    { id: 'torso', kind: 'rect', x: cx - shoulderW / 2, y: shoulderY, w: shoulderW, h: torsoH, label: 'torso', corner: torsoCorner },
    { id: 'hips', kind: 'rect', x: cx - hipW / 2, y: hipY - torsoH * 0.18, w: hipW, h: torsoH * 0.18, corner: hipCorner },
    { id: 'arm-l-upper', kind: 'line', x: cx - shoulderW / 2, y: shoulderY, x2: cx - shoulderW / 2 - 4, y2: shoulderY + upperArm },
    { id: 'arm-l-fore', kind: 'line', x: cx - shoulderW / 2 - 4, y: shoulderY + upperArm, x2: cx - shoulderW / 2 - 6, y2: shoulderY + upperArm + foreArm },
    { id: 'hand-l', kind: 'line', x: cx - shoulderW / 2 - 6, y: shoulderY + upperArm + foreArm, x2: cx - shoulderW / 2 - 6, y2: shoulderY + upperArm + foreArm + handLen, weight: handWeight },
    { id: 'elbow-l', kind: 'ellipse', x: cx - shoulderW / 2 - 4 - 3.2, y: shoulderY + upperArm - 3.2, w: 6.4, h: 6.4 },
    { id: 'arm-r-upper', kind: 'line', x: cx + shoulderW / 2, y: shoulderY, x2: cx + shoulderW / 2 + 4, y2: shoulderY + upperArm },
    { id: 'arm-r-fore', kind: 'line', x: cx + shoulderW / 2 + 4, y: shoulderY + upperArm, x2: cx + shoulderW / 2 + 6, y2: shoulderY + upperArm + foreArm },
    { id: 'hand-r', kind: 'line', x: cx + shoulderW / 2 + 6, y: shoulderY + upperArm + foreArm, x2: cx + shoulderW / 2 + 6, y2: shoulderY + upperArm + foreArm + handLen, weight: handWeight },
    { id: 'elbow-r', kind: 'ellipse', x: cx + shoulderW / 2 + 4 - 3.2, y: shoulderY + upperArm - 3.2, w: 6.4, h: 6.4 },
    { id: 'leg-l-upper', kind: 'line', x: cx - hipW / 4, y: hipY, x2: cx - hipW / 4, y2: hipY + thigh },
    { id: 'leg-l-lower', kind: 'line', x: cx - hipW / 4, y: hipY + thigh, x2: cx - hipW / 4, y2: floorY },
    { id: 'knee-l', kind: 'ellipse', x: cx - hipW / 4 - 3.4, y: hipY + thigh - 3.4, w: 6.8, h: 6.8 },
    { id: 'foot-l', kind: 'line', x: cx - hipW / 4, y: floorY, x2: cx - hipW / 4 - footL, y2: floorY },
    { id: 'leg-r-upper', kind: 'line', x: cx + hipW / 4, y: hipY, x2: cx + hipW / 4, y2: hipY + thigh },
    { id: 'leg-r-lower', kind: 'line', x: cx + hipW / 4, y: hipY + thigh, x2: cx + hipW / 4, y2: floorY },
    { id: 'knee-r', kind: 'ellipse', x: cx + hipW / 4 - 3.4, y: hipY + thigh - 3.4, w: 6.8, h: 6.8 },
    { id: 'foot-r', kind: 'line', x: cx + hipW / 4, y: floorY, x2: cx + hipW / 4 + footL, y2: floorY },
    { id: 'floor', kind: 'line', x: 20, y: floorY, x2: 280, y2: floorY },
  ]
  const r = (n: number) => round(n, 2)
  return { width: 300, height: r(floorY + 20), unitPx: u, shapes: shapes.map((s) => ({ ...s, x: r(s.x), y: r(s.y), w: s.w === undefined ? undefined : r(s.w), h: s.h === undefined ? undefined : r(s.h), x2: s.x2 === undefined ? undefined : r(s.x2), y2: s.y2 === undefined ? undefined : r(s.y2) })) }
}

// ---------------------------------------------------------------- words for prompts

/**
 * The proportions as words, only where they differ from Natural, so a character without a profile (or with Natural) adds nothing to a prompt.
 * Image models follow words better than numbers; the numbers are given once for the models that can use them.
 */
export function describe(p: ProportionProfile | undefined): string {
  if (!p) return ''
  const v = (id: ControlId) => p.controls[id].value
  const d = (id: ControlId) => v(id) - specFor(id).default
  const parts: string[] = []
  /** "long", "very long" or "extremely long" by how far past its threshold a control is. */
  const grade = (delta: number, threshold: number, word: string): string => {
    const m = Math.abs(delta) / threshold
    if (m < 1.8) return word
    const noun = word.replace(/^an? /, '')                                     // "a long nose" grades as "a very long nose", never "very a long nose"
    const how = m >= 3 ? 'extremely' : 'very'
    return noun === word ? `${how} ${word}` : `${how === 'very' ? 'a' : 'an'} ${how} ${noun}`
  }
  const stated = statedControls(p)                                              // what a preset for one part already says is not said a second time
  const pair = (id: ControlId, threshold: number, more: string, less: string) => {
    if (stated.has(id)) return
    const delta = d(id)
    if (delta > threshold) parts.push(grade(delta, threshold, more))
    else if (delta < -threshold) parts.push(grade(delta, threshold, less))
  }

  // The parts decide how tall the figure is. If the Total height control says something else (the link is off), the prompt follows the parts so it never contradicts itself.
  const r = ratios(p)
  const height = Math.abs(r.stackedHeight - v('heightInHeads')) > 0.3 ? r.stackedHeight : v('heightInHeads')
  if (height < 7) parts.push(`${height <= 5 ? 'a large head on a small body' : 'a compact build'} (about ${height} heads tall)`)
  else if (height > 8.2) parts.push(`${height >= 9.2 ? 'a very tall, slender build' : 'a tall, slender build'} (about ${height} heads tall)`)
  if (height >= 8.4 && v('legLength') - 3.2 >= 0.6) parts.push(`elongated proportions: a small head${stated.has('legLength') ? ' and a long neck' : ', a long neck and very long legs'}, like a fashion illustration`)
  pair('legLength', 0.6, 'long legs', 'short legs')
  pair('armLength', 0.4, 'long arms', 'short arms')
  pair('handSize', 0.15, 'large hands', 'small hands')
  pair('footSize', 0.15, 'large feet', 'small feet')
  pair('shoulderWidth', 0.3, 'broad shoulders', 'narrow shoulders')
  pair('hipWidth', 0.3, 'wide hips', 'narrow hips')
  if (!stated.has('neckLength')) { if (d('neckLength') > 0.15) parts.push('a long neck'); else if (d('neckLength') < -0.15) parts.push('a very short neck') }
  pair('eyeSize', 0.03, 'large eyes', 'small eyes')
  pair('eyeSpacing', 0.25, 'wide-set eyes', 'close-set eyes')
  pair('noseLength', 0.04, 'a long nose', 'a short nose')
  if (!stated.has('jawChin')) { if (d('jawChin') < -0.08) parts.push('a narrow, pointed chin'); else if (d('jawChin') > 0.08) parts.push('a broad jaw') }
  pair('facialElongation', 0.12, 'a long face', 'a short, round face')
  if (v('shapeLanguage') >= 40) parts.push(v('shapeLanguage') >= 80 ? 'very angular, sharp-edged shapes' : 'angular, sharp-edged shapes')
  else if (v('shapeLanguage') <= -40) parts.push(v('shapeLanguage') <= -80 ? 'very soft, rounded shapes' : 'soft, rounded shapes')
  if (p.stylization >= 60) parts.push('strongly stylized rather than realistic proportions')
  else if (p.stylization >= 25) parts.push('stylized rather than realistic proportions')
  if (!stated.has('legLength') && r.legToTorso >= 1.45) parts.push('legs clearly longer than the torso')
  else if (!stated.has('legLength') && r.legToTorso <= 0.8) parts.push('legs shorter than the torso')
  if (Math.abs(p.heightM - DEFAULT_HEIGHT_M) >= 0.05) parts.push(`about ${p.heightM} m tall in the story`)
  const traitList = traitWords(p)
  if (traitList.length) parts.push(`the designer chose these shape traits, to be followed exactly: ${traitList.join('; ')}`)
  if (p.notes) parts.push(`the designer's own direction, to be followed exactly: ${p.notes}`)
  if (!parts.length) return ''
  // The same facts once as numbers, for the models that can use them. Head units are the figure's own ruler: one head height from chin to crown.
  const numbers = `In head units (one head = chin to crown): ${height} tall, legs ${v('legLength')}, arms ${v('armLength')}, shoulders ${v('shoulderWidth')} head widths wide.`
  return `Body and face proportions (target, keep the same in every view): ${parts.join(', ')}. ${numbers}`
}

/**
 * A short, stable identity for the exact content of a profile (its controls, stylization, height and exceptions). Two profiles with the same content have the same
 * fingerprint, so an output can record which profile it was made with and later tell whether the profile has changed since.
 */
export function fingerprint(p: ProportionProfile): string {
  const body = JSON.stringify([p.preset, p.stylization, p.heightM, controlIds.map((id) => [p.controls[id].value, p.controls[id].source]), p.exceptions.map((e) => [e.control, e.note])]) + (p.notes ? `|${p.notes}` : '') + (traitKey(p) ? `|t:${traitKey(p)}` : '')
  let h = 5381
  for (let i = 0; i < body.length; i++) h = ((h << 5) + h + body.charCodeAt(i)) | 0
  return `pp1-${(h >>> 0).toString(16).padStart(8, '0')}`
}

// ---------------------------------------------------------------- linked proportions

/** The height the parts add up to: one head, the neck, the torso and the legs. */
export const stackedOf = (p: ProportionProfile): number => round(1 + p.controls.neckLength.value + p.controls.torsoLength.value + p.controls.legLength.value)

/**
 * Sets one control while keeping the body consistent ("linked proportions"). Changing the neck, torso or legs moves the total height by the same amount; changing the
 * total height moves the legs (and the torso if the legs run out of range) so the parts still add up. Any other control is set on its own.
 */
export function setLinked(p: ProportionProfile, id: ControlId, value: number): ProportionProfile {
  if (!Number.isFinite(value)) return p
  const total = specFor('heightInHeads')
  if (id === 'neckLength' || id === 'torsoLength' || id === 'legLength') {
    const next = setControl(p, id, value)
    return setControl(next, 'heightInHeads', clamp(stackedOf(next), total.min, total.max))
  }
  if (id === 'heightInHeads') {
    let next = setControl(p, 'heightInHeads', value)
    let gap = next.controls.heightInHeads.value - stackedOf(next)
    for (const part of ['legLength', 'torsoLength'] as const) {
      if (Math.abs(gap) < 0.0005) break
      const before = next.controls[part].value
      next = setControl(next, part, before + gap)
      gap -= next.controls[part].value - before
    }
    return next
  }
  return setControl(p, id, value)
}

// ---------------------------------------------------------------- your own presets

export interface CustomPreset {
  name: string
  stylization: number
  /** The sliders as they stand WITHOUT the shape presets (those are listed in `traits` and put on again, so they still come off exactly). */
  values: Partial<Record<ControlId, number>>
  /** The shape presets that were on, in order, with their strength. Absent in a preset saved before 0.120. */
  traits?: Array<{ id: string; level: Level }>
}

/**
 * The whole look as it stands, saved under a name so it can be used again for another character: the sliders, and the shape presets that are on. The sliders are saved as they were before
 * the shape presets moved them, and the presets are saved by name and strength, so applying the look puts them on again and each can still be taken off exactly.
 */
export function toCustomPreset(p: ProportionProfile, name: string): CustomPreset {
  const values: Partial<Record<ControlId, number>> = {}
  for (const id of controlIds) values[id] = p.controls[id].value
  const traits = traitsOf(p)
  for (const t of [...traits].reverse()) for (const [control, change] of Object.entries(t.set)) if (values[control as ControlId] !== undefined && Math.abs(values[control as ControlId]! - change.to) < 1e-9) values[control as ControlId] = change.from.value
  return { name: name.trim().slice(0, 40), stylization: p.stylization, values, ...(traits.length ? { traits: traits.map((t) => ({ id: t.id, level: t.level })) } : {}) }
}

/** The profile with a saved preset applied. The character's story height and recorded intentional departures are kept. */
export function applyCustomPreset(p: ProportionProfile, c: CustomPreset): ProportionProfile {
  let next: ProportionProfile = { ...createProfile(p.id, 'custom', c.stylization), heightM: p.heightM, exceptions: p.exceptions }
  for (const id of controlIds) { const v = c.values[id]; if (typeof v === 'number') next = setControl(next, id, v) }
  for (const t of c.traits ?? []) next = applyTrait(next, t.id, t.level)
  return next
}

/** Which tab a control sits on in the workspace: the body (with the limbs), the face, or the advanced shape language. */
export type ControlTab = 'body' | 'face' | 'advanced'
export const tabOf = (spec: ControlSpec): ControlTab => (spec.group === 'face' ? 'face' : spec.group === 'shape' ? 'advanced' : 'body')


/** True for a profile saved before presets were exact whose preset-derived numbers differ from what the preset gives now: the panel offers to refresh it. */
export function needsRefresh(p: ProportionProfile): boolean {
  if (p.schemaVersion === PROPORTION_SCHEMA_VERSION || p.preset === 'natural' || p.preset === 'custom') return false
  return controlSpecs.some((spec) => p.controls[spec.id].source === 'default' && Math.abs(p.controls[spec.id].value - derivedValue(spec.id, p.preset, p.stylization)) > 1e-9)
}

/** The same profile with its preset-derived controls taken from the preset's own numbers. Your overrides, exceptions and story height are kept. */
export const refreshFromPreset = (p: ProportionProfile): ProportionProfile => rederive(p)
