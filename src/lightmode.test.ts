// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { hwExportOn, setHwChoice, setLightChoice } from "./lightmode";

describe("faster export", () => {
  beforeEach(() => localStorage.clear());

  it("follows Light mode until the person chooses for themselves", () => {
    setLightChoice("off");
    expect(hwExportOn()).toBe(false);
    setLightChoice("on");
    expect(hwExportOn()).toBe(true);
    setHwChoice("off");
    expect(hwExportOn()).toBe(false);
    setLightChoice("off");
    setHwChoice("on");
    expect(hwExportOn()).toBe(true);
  });
});
