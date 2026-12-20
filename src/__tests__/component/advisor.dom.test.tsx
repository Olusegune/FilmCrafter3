// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { AdvisorSheet } from "../../AdvisorSheet";
import { api } from "../../api";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const reg = { parts: [{ id: "assistant", label: "The AI brain", uses_ai: true, what: "Writes text", sends: "Your words to the model you chose", changes: "Text only", spends: "never", spend_note: "It cannot start a render", approval: "You keep or discard", undo: "Shot history", log: "files" }], network: {}, note: "Every part is listed." };
const standing = (policy = "adaptive") => ({ agreement: { signed: false, room_usd: null, cap_usd: null, held_usd: null, uncertain: 0 }, picture_lock: { policy, baseline: policy === "locked" ? "Nano Banana on kie" : null }, agent_studio: { current: "shots", updated: 1 }, budget_usd: 5 });
const activity = { rows: [{ t: 3, what: "video for S01-01", detail: "m on fal, ready", usd: 0.5, source: "generation" }, { t: 2, what: "image for S01-01", detail: "m on kie, failed", usd: null, source: "generation" }], total: 2, recorded_usd: 0.5, note: "A blank price is not zero." };

function setup(policy = "adaptive") {
  const gov = vi.spyOn(api, "filmGovernance").mockImplementation((async (a: string) => (a === "registry" ? reg : a === "standing" ? standing(policy) : activity)) as never);
  const routing = vi.spyOn(api, "routing").mockResolvedValue({} as never);
  const enh = vi.spyOn(api, "filmEnhanceAdvice").mockResolvedValue({ target: [1920, 1080], measured: 7, compared: true, unpriced: 1, note: "Nothing is changed.", findings: [{ shot: "S01-05", kind: "take", problems: ["soft"], why: "much softer than the film's usual shot", factor: 2, tool: { id: "fal-seedvr-video", label: "SeedVR · video (fal)", provider: "fal" }, needs_key: false }] });
  vi.spyOn(api, "filmVisualDna").mockImplementation((async (a: string) => (a === "profile"
    ? { film_kind: { mode: "anime", look: "Shonen Action" }, look: { id: "anime", words: "w" }, checklist: [{ id: "identity", label: "A reference picture for every person who is in a shot", state: "missing", hint: "No reference picture yet for Mara." }] }
    : { findings: [{ shot: "S01-02", severity: "minor", title: "Keyframe made with another picture model", detail: "Two models draw the same person differently." }] })) as never);
  const onGo = vi.fn();
  render(<AdvisorSheet dir="film" onClose={vi.fn()} onGo={onGo} />);
  return { gov, routing, enh, onGo };
}

test("shows where the film stands, what was requested and what each AI part may do", async () => {
  setup();
  expect(await screen.findByText(/not signed/)).toBeTruthy();
  expect(await screen.findByText("video for S01-01")).toBeTruthy();
  expect(screen.getByText(/spends: never/)).toBeTruthy();
  expect(screen.getByText(/A blank price is not zero/)).toBeTruthy();
});

test("the picture-model lock is off by default and is switched on only by its own button", async () => {
  const { routing } = setup();
  const lock = await screen.findByRole("radiogroup", { name: "Picture-model lock" });
  expect(routing).not.toHaveBeenCalled();
  fireEvent.click(lock.querySelector('[role=radio][aria-checked=false]') as HTMLElement);
  await waitFor(() => expect(routing).toHaveBeenCalledWith("film", "set", { image_policy: "locked" }));
});

test("when the lock is on, it says which model the pictures are made with", async () => {
  setup("locked");
  expect(await screen.findByText(/pictures are made with Nano Banana on kie/)).toBeTruthy();
});

test("looking at the takes asks for advice only, and a finding takes you to its shot", async () => {
  const { enh, onGo } = setup();
  fireEvent.click(await screen.findByText("Look at my takes"));
  expect(await screen.findByText(/much softer than the film's usual shot/)).toBeTruthy();
  expect(screen.getByText(/Price shown when you start/)).toBeTruthy();
  expect(enh).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Go to S01-05"));
  expect(onGo).toHaveBeenCalledWith("S01-05");
});

test("the sheet cannot spend: no render, upscale, voice or confirmation call is in it", () => {
  const t = readFileSync("src/AdvisorSheet.tsx", "utf8");
  expect(t).not.toMatch(/queueRender|\.generate\(|castVoice|audioGen|upscale\(|confirmed:\s*true|confirm_spend|fetch\(/);
  expect(readFileSync("src/ShotLab.tsx", "utf8")).toMatch(/AI and advice…/);
});

test("the film's look lists what is set and missing, and drift findings only flag", async () => {
  setup();
  expect(await screen.findByText(/No reference picture yet for Mara/)).toBeTruthy();
  expect(await screen.findByText("Keyframe made with another picture model")).toBeTruthy();
  expect(screen.getByText(/only flag; nothing is changed or remade/)).toBeTruthy();
});

test("its list items use the full-width layout, not the Pacing sheet's 52px label column", async () => {
  setup();
  await screen.findByText(/not signed/);
  const items = document.querySelectorAll(".pc-item");
  expect(items.length).toBeGreaterThan(3);
  items.forEach((el) => expect(el.classList.contains("plain")).toBe(true));
  expect(readFileSync("src/film.css", "utf8")).toMatch(/\.pc-item\.plain\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("the film-kind cards flow to the space they have (a narrow side panel gets one column)", () => {
  expect(readFileSync("src/film.css", "utf8")).toMatch(/\.fl-modes\s*\{[^}]*auto-fit/);
});
