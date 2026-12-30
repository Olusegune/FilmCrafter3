import { describe, expect, it } from "vitest";
import english from "../../docs/GETTING_STARTED.md?raw";
import korean from "../../docs/GETTING_STARTED.ko.md?raw";
import chinese from "../../docs/GETTING_STARTED.zh-CN.md?raw";
import { renderGuide } from "../Help";
import { LOOK_WORDS } from "../locales-looks";
import { WORDS } from "../locales";
import styles from "../../analysis/filmcrafter_engine/styles.json";
import presets from "../../analysis/filmcrafter_engine/presets_builtin.json";
import rendering from "../../analysis/filmcrafter_engine/rendering_presets.json";

// The translated guides must keep the English guide's shape: a new section, picture or table row added in English has to be added there too.
const shape = (md: string) => ({
  sections: md.match(/^## /gm)?.length, parts: md.match(/^### /gm)?.length, rows: md.match(/^\|/gm)?.length,
  pictures: [...md.matchAll(/^!\[.*\]\((.+?)\)\s*$/gm)].map((m) => m[1]),
});

describe("the guide in each language", () => {
  it.each([["Korean", korean], ["Chinese", chinese]])("%s has the same sections, tables and pictures as the English one", (_, guide) => {
    expect(shape(guide)).toEqual(shape(english));
  });
  it.each([["Korean", korean], ["Chinese", chinese]])("%s gives each section its own anchor", (_, guide) => {
    const ids = renderGuide(guide).map((e) => (e as { props: { id?: string } }).props.id).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("doc-");
  });
});

describe("the built-in looks and presets", () => {
  it("each have their name and description in Korean and Chinese", () => {
    const all = [...styles.styles, ...presets.presets, ...rendering.presets].flatMap((x) => [x.name, x.description]);
    expect(all.filter((s) => !LOOK_WORDS[s] && !WORDS[s])).toEqual([]);
  });
});
