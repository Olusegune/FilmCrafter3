/** The app's screens in other languages. The English text is the key: anything without a translation shows in English, so a half-translated language still works.
 * What is sent to the picture and video models is never translated here, and neither is anything the person wrote. */
import { LOOK_WORDS } from "./locales-looks";
import { WORDS } from "./locales";

export const LANGUAGES = [{ id: "en", name: "English" }, { id: "ko", name: "한국어" }, { id: "zh-CN", name: "简体中文" }] as const;
export type Lang = (typeof LANGUAGES)[number]["id"];
const KEY = "fc-lang";

export function language(): Lang {
  try { const v = localStorage.getItem(KEY); return LANGUAGES.find((l) => l.id === v)?.id ?? "en"; } catch { return "en"; }
}

/** Save the choice and draw the app again in it. */
export function setLanguage(id: string): void {
  try { localStorage.setItem(KEY, id); } catch { return; }          // a choice that cannot be kept changes nothing
  window.location.reload();
}

/** `english` in the chosen language, with {name} places filled from `vars`. */
export function t(english: string, vars: Record<string, unknown> = {}): string {
  const lang = language();
  const said = lang === "en" ? english : (WORDS[english] ?? LOOK_WORDS[english])?.[lang === "ko" ? 0 : 1] ?? english;
  return said.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
}

/** "3 shots" in the chosen language, for a count that goes into a translated sentence. */
export function count(n: number, one: string, many = `${one}s`): string {
  return t(`{n} ${n === 1 ? one : many}`, { n });
}
