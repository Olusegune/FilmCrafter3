import { afterEach, describe, expect, it, vi } from "vitest";
import { LANGUAGES, language, t } from "../i18n";
import { TABLES } from "../locales";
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
  it("has every language for every piece of text the screens ask for", () => {
    expect(used.length).toBeGreaterThan(100);
    for (const [lang, table] of Object.entries(TABLES)) expect([...new Set([...used, ...listed])].filter((s) => !(s in table)), lang).toEqual([]);
  });
  it("fills only places the English has, and leaves out only English plural endings", () => {
    // "scene{n}" takes an English "s", and "is" or "has" has no counterpart: a translation must not show them
    const endings = (en: string) => new Set([...en.matchAll(/(?<=[A-Za-z]{2})\{\w+\}/g)].map((m) => m[0]));
    const verbs = ["{n} shot{n2} no take yet", "of them still {n} issues", "still being checked.", "Add {kind}{n}"];
    for (const table of Object.values(TABLES)) for (const [en, one] of Object.entries(table)) {
      const asked = places(en).split(",").filter(Boolean), used = places(one).split(",").filter(Boolean);
      expect(used.filter((p) => !asked.includes(p)), en).toEqual([]);
      if (verbs.some((v) => en.includes(v))) continue;
      expect(asked.filter((p) => !used.includes(p) && !endings(en).has(p)), en).toEqual([]);
    }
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
    expect(LANGUAGES.map((l) => l.id)).toEqual(["en", "ko", "zh-CN", "es", "ja"]);
    expect(Object.keys(TABLES).sort()).toEqual(LANGUAGES.map((l) => l.id).filter((i) => i !== "en").sort());
  });
});
