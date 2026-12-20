import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/** The Export screen's quality, sound and fit choices once reused the outer tab's `mk-deliver` class, so they sat side by side and spilled out of their panel into the next one. */
describe("Export panel options", () => {
  const tsx = readFileSync("src/MakeFilm.tsx", "utf8");
  const css = readFileSync("src/film.css", "utf8");
  it("do not share the outer tab's layout class", () => {
    expect(tsx).not.toMatch(/className="[^"]*film-actions[^"]*mk-deliver/);
    expect(tsx.match(/className="mk-deliver"/g)?.length).toBe(1);
  });
  it("stack one per line at the width of the panel", () => {
    expect(css).toMatch(/\.mk-options\s*\{[^}]*flex-direction:\s*column/);
    expect(css).toMatch(/\.mk-options select\.text-input\s*\{[^}]*width:\s*100%/);
  });
});
