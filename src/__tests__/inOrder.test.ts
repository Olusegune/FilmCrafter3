import { describe, expect, it } from "vitest";
import { inOrder } from "../inOrder";

describe("saves one at a time", () => {
  it("a quick second save waits for a slow first one, so neither is written over", async () => {
    const file: Record<string, string> = {};
    const save = (key: string, ms: number) => async () => { const read = { ...file }; await new Promise((r) => setTimeout(r, ms)); Object.keys(file).forEach((k) => delete file[k]); Object.assign(file, read, { [key]: "new" }); };
    const run = inOrder();
    await Promise.all([run(save("action", 20)), run(save("characters", 1))]);
    expect(file).toEqual({ action: "new", characters: "new" });
  });
});
