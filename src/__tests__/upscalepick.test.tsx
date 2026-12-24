// @vitest-environment jsdom
import { beforeEach, expect, test } from "vitest";
import { readPick, writePick } from "../UpscaleSheet";

beforeEach(() => localStorage.clear());

test("the upscale choice is remembered for videos and pictures apart", () => {
  writePick("video", { tool: "kie-topaz-video", factor: 4 });
  expect(readPick("video")).toEqual({ tool: "kie-topaz-video", factor: 4 });
  expect(readPick("image")).toEqual({});
});

test("a damaged saved choice is ignored", () => {
  localStorage.setItem("pf-upscale-video", "{not json");
  expect(readPick("video")).toEqual({});
});
