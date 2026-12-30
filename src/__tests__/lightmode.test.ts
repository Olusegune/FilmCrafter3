import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
const { isModest, lightChoice, lightOn } = await import("../lightmode");

beforeEach(() => store.clear());

describe("light mode", () => {
  it("treats an 8 GB or four-thread computer as modest, and a bigger or unknown one as not", () => {
    expect(isModest({ memoryGb: 7.8, cores: 16 })).toBe(true);
    expect(isModest({ memoryGb: 32, cores: 4 })).toBe(true);
    expect(isModest({ memoryGb: 15.9, cores: 8 })).toBe(false);
    expect(isModest({ memoryGb: 0, cores: 0 })).toBe(false);
  });

  it("follows the computer until the person chooses", () => {
    expect(lightChoice()).toBe("auto");
    expect(lightOn()).toBe(false);
    store.set("fc-machine", JSON.stringify({ memoryGb: 7.8, cores: 8 }));
    expect(lightOn()).toBe(true);
    store.set("fc-light-mode", "off");
    expect(lightOn()).toBe(false);
    store.set("fc-light-mode", "on");
    store.delete("fc-machine");
    expect(lightOn()).toBe(true);
  });

  it("leaves progress spinners moving", () => {
    expect(readFileSync("src/light.css", "utf8")).not.toMatch(/\*[^{]*\{[^}]*animation:/);
  });
});
