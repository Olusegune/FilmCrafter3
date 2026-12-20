import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";

/**
 * The browser and component tests mock the backend, so they cannot notice when the screen asks the Rust side for an action it refuses. This reads both sides and fails if a screen uses an
 * `api.film("...")` action that the `film` command does not allow (this once hid the whole film-look picker in the packaged app).
 */
describe("every api.film action a screen uses is allowed by the Rust film command", () => {
  const rust = readFileSync("src-tauri/src/lib.rs", "utf8");
  const block = /async fn film\(.*?const ACTIONS: \[&str; (\d+)\] = \[(.*?)\];/s.exec(rust)!;
  const allowed = [...block[2].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  const used = new Set<string>();
  for (const f of readdirSync("src").filter((x) => /\.(ts|tsx)$/.test(x))) {
    for (const m of readFileSync(`src/${f}`, "utf8").matchAll(/api\.film(?:<[^>(]*(?:<[^>]*>)?[^>(]*>)?\(\s*"(\w+)"/g)) used.add(m[1]);
  }
  it("finds the actions it is checking", () => { expect(used.size).toBeGreaterThan(8); expect(Number(block[1])).toBe(allowed.length); });
  it("allows each one", () => { expect([...used].filter((a) => !allowed.includes(a))).toEqual([]); });
  it("does not need a film folder to list the film looks", () => { expect(rust).toMatch(/let free = \[[^\]]*"film_look_options"/); });
});
