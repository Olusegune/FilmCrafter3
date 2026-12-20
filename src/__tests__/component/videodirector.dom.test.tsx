// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { VideoFit } from "../../VideoFit";
import { api } from "../../api";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const direct = { aspect: "21:9", flagged: 1, caps_checked: ["2026-12-18"], not_connected: [{ label: "Muse Video 2", provider: "meta", note: "Not connected." }],
  shots: [{ shot: "S01-01", scene: 1, kinds: [], seconds: 4, best: null, current: null, changes_model: false, current_hard: [], current_soft: [], options: 3 },
          { shot: "S01-02", scene: 1, kinds: [], seconds: 60, best: { label: "Kling", provider: "fal", model: "k" }, current: { label: "Kling 4.5 Preview", provider: "fal", model: "p" }, changes_model: true, current_hard: [], current_soft: ["the shot is 60 s and the longest take is 45 s: it would be made in 2 takes and joined"], options: 3 }] };
const one = { shot: "S01-02", best: null, changes_model: false, not_connected: [{ label: "Muse Video 2" }], models: [
  { label: "Kling 4.5 Preview", provider: "fal", model: "p", preview: true, verified: false, key: true, documented: true, usd: 11.82, price_basis: "documented", hard: [], soft: ["x"], unknown: [], current: true, fits: true },
  { label: "Seedance 2", provider: "kie", model: "s", preview: false, verified: false, key: false, documented: false, usd: null, price_basis: "unknown", hard: [], soft: [], unknown: ["longest take"], current: false, fits: true }] };

function setup() {
  vi.spyOn(api, "keyStatus").mockResolvedValue({ fal: true, kie: false } as never);
  const vd = vi.spyOn(api, "filmVideoDirector").mockImplementation((async (a: string) => (a === "direct" ? direct : one)) as never);
  render(<VideoFit close={vi.fn()} dir="render" />);
  return vd;
}

test("lists only the shots where the model in use leaves something out, with what it would change", async () => {
  setup();
  expect(await screen.findByText(/would be made in 2 takes and joined/)).toBeTruthy();
  expect(screen.queryByText("S01-01")).toBeNull();
  expect(screen.getByText(/A better fit/)).toBeTruthy();
  expect(screen.getByText(/Your model stays until you change it in Routing/)).toBeTruthy();
  expect(screen.getByText("Muse Video 2")).toBeTruthy();                    // listed apart as not connected
});

test("only providers with a key are passed on, and comparing the models shows price source, preview, no key and undocumented", async () => {
  const vd = setup();
  fireEvent.click(await screen.findByText("Compare the models"));
  expect(await screen.findByText(/No provider documentation recorded for its limits/)).toBeTruthy();
  expect(screen.getByText(/· preview/)).toBeTruthy();
  expect(screen.getByText(/· no key/)).toBeTruthy();
  expect(screen.getByText(/\$11\.82/)).toBeTruthy();
  expect(screen.getByText(/no price known/)).toBeTruthy();
  await waitFor(() => expect(vd).toHaveBeenCalledWith("shot", "render", { shot: "S01-02", providers: ["fal"] }));
});

test("the older what-if calculator is still there", async () => {
  setup();
  expect(await screen.findByText("Try a take")).toBeTruthy();
});

test("the panel only advises: no render, queue, pin or confirmation call is in it", () => {
  const t = readFileSync("src/VideoDirectorPanel.tsx", "utf8");
  expect(t).not.toMatch(/queueRender|\.generate\(|api\.routing\(|confirmed:\s*true|confirm_spend|fetch\(/);
  expect(readFileSync("src/Studio.tsx", "utf8")).toMatch(/<VideoFit close=\{\(\) => setFitOpen\(false\)\} dir=\{project\.dir\}/);
});
