import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../../analysis/filmcrafter_engine/styles.json";

describe("the example pictures of the looks", () => {
  it("has one small picture for every look, and no picture without a look", () => {
    const ids = data.styles.map((s) => s.id).sort();
    expect(readdirSync("public/looks").map((f) => f.replace(/\.webp$/, "")).sort()).toEqual(ids);
  });
  it("stays small enough to ship with the app", () => {
    const sizes = data.styles.map((s) => { expect(existsSync(`public/looks/${s.id}.webp`)).toBe(true); return statSync(`public/looks/${s.id}.webp`).size; });
    expect(Math.max(...sizes)).toBeLessThan(80_000);
    expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThan(5_000_000);
  });
});
