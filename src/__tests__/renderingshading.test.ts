import { describe, expect, it } from "vitest";
import data from "../../analysis/filmcrafter_engine/rendering_presets.json";
import { bandOf, effectiveAt, entryOf, gridStep, matchPresets } from "../RenderingShading";
import { rerenderPrice } from "../Rerender";
import type { RerenderPlan, RSPreset, RSState } from "../api";
import { readFileSync, statSync } from "node:fs";

const presets = data.presets.map((p) => ({ ...p, custom: false, drops_colour: !!(p as { drops_colour?: boolean }).drops_colour })) as unknown as RSPreset[];

describe("Rendering & Shading on screen", () => {
  it("names a value with the shared data's own bands", () => {
    expect([0, 1, 25, 26, 55, 56, 80, 81, 100].map((v) => bandOf(v, data.bands))).toEqual(["off", "subtle", "subtle", "moderate", "moderate", "pronounced", "pronounced", "strong", "strong"]);
  });

  it("finds a card by its name, its description or what inspired it", () => {
    expect(matchPresets(presets, "").length).toBe(14);
    expect(matchPresets(presets, "octane").map((p) => p.id)).toEqual(["spectral"]);
    expect(matchPresets(presets, "CLAY").map((p) => p.id)).toEqual(["clay"]);
    expect(matchPresets(presets, "zzz")).toEqual([]);
  });

  it("moves through the grid with the arrow keys and stays inside it", () => {
    expect(gridStep(0, "ArrowRight", 15, 6)).toBe(1);
    expect(gridStep(0, "ArrowLeft", 15, 6)).toBe(0);
    expect(gridStep(2, "ArrowDown", 15, 6)).toBe(8);
    expect(gridStep(12, "ArrowDown", 15, 6)).toBe(14);
    expect(gridStep(8, "ArrowUp", 15, 6)).toBe(2);
    expect(gridStep(5, "End", 15, 6)).toBe(14);
    expect(gridStep(5, "Home", 15, 6)).toBe(0);
  });

  it("reads each level's own setting, and none means inherit (or Off for the film)", () => {
    const st = { mode: "on", preset: "spectral", strength: 60, shots: { "S01-02": { mode: "off" } }, scenes: { "2": { mode: "inherit", overrides: { bloom: 0 } } } } as RSState;
    expect(entryOf(st, { level: "film" })).toMatchObject({ mode: "on", preset: "spectral", strength: 60 });
    expect(entryOf(st, { level: "shot", key: "S01-02", scene: 1, label: "" })).toEqual({ mode: "off" });
    expect(entryOf(st, { level: "shot", key: "S09-09", scene: 9, label: "" })).toBeNull();
    expect(entryOf({}, { level: "film" })).toBeNull();
  });

  it("works out what applies the way the engine does: film, then scene, then shot, and the lock", () => {
    const st = { mode: "on", preset: "spectral", strength: 60, shots: { "S01-02": { mode: "off" }, "S02-01": { mode: "on", preset: "clay", strength: 40 } },
                 scenes: { "2": { mode: "inherit", overrides: { bloom: 0 } } } } as RSState;
    expect(effectiveAt(st, presets, { level: "film" })).toMatchObject({ strength: 60, source: "project" });
    expect(effectiveAt(st, presets, { level: "shot", key: "S01-02", scene: 1, label: "" })).toBeNull();
    const scene2 = effectiveAt(st, presets, { level: "scene", key: 2, label: "" })!;
    expect(scene2.preset.id).toBe("spectral");
    expect(scene2.controls.bloom).toBe(0);
    expect(scene2.explicit).toEqual(["bloom"]);
    expect(scene2.source).toBe("scene");
    expect(effectiveAt(st, presets, { level: "shot", key: "S02-01", scene: 2, label: "" })).toMatchObject({ strength: 40, source: "shot" });
    const locked = { ...st, preset: "ink", lock: { locked: true, at: 1, frozen: { mode: "on", preset: "spectral", strength: 60 } } } as RSState;
    expect(effectiveAt(locked, presets, { level: "film" })!.preset.id).toBe("spectral");
    expect(effectiveAt({ mode: "off", preset: "clay" }, presets, { level: "film" })).toBeNull();
  });

  it("says the re-render price, or that it is not known, and never guesses", () => {
    const base = { editors: [], limits: [] } as unknown as RerenderPlan;
    expect(rerenderPrice(null)).toBe("");
    expect(rerenderPrice({ ...base, model: null })).toBe("");
    expect(rerenderPrice({ ...base, model: "Nano", usd_est: 0.02 })).toBe("On Nano: about $0.020");
    expect(rerenderPrice({ ...base, model: "Nano", usd_est: null })).toBe("On Nano: price not known yet");
  });

  it("packages every card and larger preview with the app, and explains every effect", () => {
    for (const p of presets) {
      expect(statSync(`public${p.card}`).size).toBeGreaterThan(10_000);
      expect(statSync(`public/rendering/large/${p.id}.webp`).size).toBeGreaterThan(10_000);
    }
    for (const c of [...Object.values(data.controls), ...Object.values(data.advanced)]) expect((c as { plain: string }).plain.length).toBeGreaterThan(20);
  });

  it("never shows the inspiration names on the cards (they are only for searching)", () => {
    const src = readFileSync("src/RenderingShading.tsx", "utf8");
    expect(src).not.toMatch(/Inspired by/);
    expect(src).not.toMatch(/\{t\.preset\.inspiration\}|preset\.inspiration\}/);
  });
});
