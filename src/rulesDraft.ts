import type { BibleView } from "./api";

/** What the Rules & style screen is editing. */
export type RulesDraft = { rules: BibleView["rules"]; phil: BibleView["philosophy"]; style: { notes: string; traits: string; references: string[] }; fam: string; look: string; genre: string; princ: string[]; custom: boolean };

export function draftOf(b: BibleView): RulesDraft {
  return { rules: b.rules, phil: b.philosophy, style: { notes: b.style.notes ?? "", traits: b.style.traits ?? "", references: b.style.references ?? [] },
    fam: b.family, look: b.look, genre: b.genre, princ: b.principles_on, custom: b.principles_custom };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The saved film moved on (the writing helper added something, or the screen was left and opened again): what the person has not touched follows it, what they changed stays theirs. */
export function mergeDraft(mine: RulesDraft, was: RulesDraft, now: RulesDraft): RulesDraft {
  const pick = <T,>(m: T, w: T, n: T): T => (same(m, w) ? n : m);
  const each = <T extends Record<string, unknown>>(m: T, w: T, n: T): T => Object.fromEntries(Object.keys({ ...n, ...m }).map((k) => [k, pick(m[k], w[k], n[k])])) as T;
  return { rules: each(mine.rules, was.rules, now.rules), phil: each(mine.phil, was.phil, now.phil), style: each(mine.style, was.style, now.style),
    fam: pick(mine.fam, was.fam, now.fam), look: pick(mine.look, was.look, now.look), genre: pick(mine.genre, was.genre, now.genre),
    princ: pick(mine.princ, was.princ, now.princ), custom: pick(mine.custom, was.custom, now.custom) };
}

/** Is there anything here that has not been saved? */
export function isUnsaved(d: RulesDraft, b: BibleView): boolean {
  const s = draftOf(b);
  return !same([d.rules, d.phil, d.style, d.custom ? d.princ : null, d.look, d.genre], [s.rules, s.phil, s.style, s.custom ? s.princ : null, s.look, s.genre]);
}

/** Unsaved rules of each film, kept while the app is open, so looking at another screen never throws them away. */
export const keptDrafts = new Map<string, { mine: RulesDraft; was: RulesDraft }>();
