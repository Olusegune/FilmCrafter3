import { afterEach, describe, expect, it, vi } from "vitest";
import { LANGUAGES, language, t } from "../i18n";
import { WORDS } from "../locales";
import { STORY_KINDS, STAGES } from "../storyView";
import { TOOLS } from "../FilmRail";
import { SETUP_LAYERS, TYPE_LABEL } from "../presetShelf";

const screens = import.meta.glob("../*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const places = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const used = Object.entries(screens).filter(([f]) => !f.endsWith("/i18n.ts"))
  .flatMap(([, text]) => [...text.matchAll(/\b(?:t|tr|tx)\(("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1]) as string));
const listed = [...STORY_KINDS.flatMap((k) => [k.label, k.blurb]), ...STAGES.map((s) => s.label), ...TOOLS.flatMap((x) => [x.label, ...(x.why ? [x.why] : [])]),
  ...SETUP_LAYERS.map((l) => l.label), ...Object.values(TYPE_LABEL), "Live action or other", "Anime", "2D Cartoon", "Stylized 3D", "Direct", "Picture", "Sets"];

afterEach(() => vi.unstubAllGlobals());
const chosen = (v: string) => vi.stubGlobal("localStorage", { getItem: () => v, setItem: () => {} });

describe("the screens in other languages", () => {
  it("has Korean and Chinese for every piece of text the screens ask for", () => {
    expect(used.length).toBeGreaterThan(100);
    expect([...used, ...listed].filter((s) => !WORDS[s])).toEqual([]);
  });
  it("keeps the same places to fill in every language", () => {
    for (const [en, [ko, zh]] of Object.entries(WORDS)) expect([places(ko), places(zh)], en).toEqual([places(en), places(en)]);
  });
  it("speaks the chosen language, and English for anything not translated or not chosen", () => {
    chosen("ko");
    expect(t("Settings")).toBe("설정");
    expect(t("Step {n}: {name}", { n: 2, name: "x" })).toBe("2단계: x");
    expect(t("Not translated yet")).toBe("Not translated yet");
    chosen("zh-CN");
    expect(t("Settings")).toBe("设置");
    chosen("xx");
    expect(language()).toBe("en");
    expect(LANGUAGES.map((l) => l.id)).toEqual(["en", "ko", "zh-CN"]);
  });
});
