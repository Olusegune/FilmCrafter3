// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));

import { Coverage } from "../../Coverage";
import type { CoverageProposal, CoverageState } from "../../api";

const prop = (id: string, over: Partial<CoverageProposal> = {}): CoverageProposal => ({ id, scene: 1, kind: "closeup", subject: "Mara", title: "A close-up of Mara", why: "Mara has 2 lines in this scene and is never the main subject of a close or medium shot.",
  evidence: ["Mara: 2 lines"], after: "S01-01", basis: "b1", blocked: "", draft: { title: "Close-up: Mara", story_purpose: "x", camera: { framing: "close-up" }, characters: [{ name: "Mara" }], props: [], generation: { duration: 3 } }, ...over });
const state = (over: Partial<CoverageState> = {}): CoverageState => ({ scenes: [{ scene: 1, shots: 2, seconds: 6, basis: "b1", framings: ["medium", "wide"], more: 0, grid: [] }], proposals: [prop("p1")], dismissed: [], accepted: [],
  note: "Not a rule of filmmaking: a starting point.", changes_nothing: "Looking at coverage changes nothing. Accepting adds one planned shot; no picture or video is made and no money is spent.", ...over });

let cur: CoverageState;
const calls: { cmd: string; action?: string; data?: Record<string, unknown> }[] = [];
const backend = (cmd: string, a: { action: string; data: Record<string, unknown> }) => {
  calls.push({ cmd, action: a?.action, data: a?.data });
  if (cmd === "shot_coverage") {
    if (a.action === "accept") { if (a.data.basis === "stale") return Promise.reject("This scene changed after the proposal was shown, so nothing was added. Look at the proposals again."); cur = { ...cur, proposals: [], accepted: [{ id: "p1", shot: "S01-03", kind: "closeup", title: "A close-up of Mara" }], added: "S01-03", next: "S01-03 is a planned shot with no picture yet. It is not in the cut until you place it, and nothing has been made for it." }; }
    if (a.action === "dismiss") cur = { ...cur, proposals: [], dismissed: [prop("p1")] };
    if (a.action === "restore") cur = { ...cur, proposals: [prop("p1")], dismissed: [] };
  }
  return Promise.resolve(cur);
};
const n = (cmd: string, action?: string) => calls.filter((c) => c.cmd === cmd && (!action || c.action === action));
const show = async (s = state(), onChanged = () => {}) => { cur = s; invoke.mockImplementation(backend); render(<Coverage dir="/film" onClose={() => {}} onChanged={onChanged} />); await screen.findByText("Scene 1"); };
afterEach(() => { cleanup(); invoke.mockReset(); calls.length = 0; });

describe("Coverage", () => {
  it("says up front that looking changes nothing and that suggestions are a starting point, and shows each reason", async () => {
    await show();
    expect(screen.getByText(/no picture or video is made and no money is spent/)).toBeInTheDocument();
    expect(screen.getByText(/Not a rule of filmmaking/)).toBeInTheDocument();
    expect(screen.getByText(/Mara has 2 lines/)).toBeInTheDocument();
    expect(screen.getByText("Mara: 2 lines")).toBeInTheDocument();
    expect(screen.getByText(/a planned close-up shot, about 3 s, after S01-01. No picture is made./)).toBeInTheDocument();
    expect(n("shot_coverage").map((c) => c.action)).toEqual(["state"]);
  });

  it("adds a shot only on the button, sends the basis it was shown with, tells the person where it went, and updates the plan", async () => {
    const changed = vi.fn();
    await show(state(), changed);
    fireEvent.click(screen.getByRole("button", { name: "Add this shot" }));
    expect(await screen.findByText(/S01-03 is a planned shot with no picture yet/)).toBeInTheDocument();
    expect(n("shot_coverage", "accept")[0].data).toEqual({ id: "p1", basis: "b1" });
    await waitFor(() => expect(changed).toHaveBeenCalled());
    expect(calls.some((c) => c.action === "sync")).toBe(true);                          // the plan is brought up to date so the new shot appears
    expect(screen.getByText(/Added from suggestions: S01-03/)).toBeInTheDocument();
  });

  it("shows a refusal for a changed scene in words and reloads the proposals instead of guessing", async () => {
    await show(state({ proposals: [prop("p1", { basis: "stale" })] }));
    fireEvent.click(screen.getByRole("button", { name: "Add this shot" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("changed after the proposal was shown");
    await waitFor(() => expect(n("shot_coverage", "state").length).toBe(2));
  });

  it("disables adding to a full scene and says why", async () => {
    await show(state({ proposals: [prop("p1", { blocked: "This scene already has the most shots one scene holds (8). Take one out or merge two first." })] }));
    expect(screen.getByRole("button", { name: "Add this shot" })).toBeDisabled();
    expect(screen.getByText(/most shots one scene holds/)).toBeInTheDocument();
  });

  it("can hide a suggestion and bring it back", async () => {
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Not needed" }));
    expect(await screen.findByText("Hidden suggestions (1)")).toBeInTheDocument();
    expect(n("shot_coverage", "accept")).toHaveLength(0);
    fireEvent.click(screen.getByText("Hidden suggestions (1)"));
    fireEvent.click(screen.getByRole("button", { name: "Bring back" }));
    expect(await screen.findByRole("button", { name: "Add this shot" })).toBeInTheDocument();
  });

  it("says when there are no shots yet", async () => {
    cur = state({ scenes: [], proposals: [] }); invoke.mockImplementation(backend);
    render(<Coverage dir="/film" onClose={() => {}} />);
    expect(await screen.findByText(/make the shot list first/)).toBeInTheDocument();
  });
});
