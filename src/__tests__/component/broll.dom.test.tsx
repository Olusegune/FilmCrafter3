// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));
const pick = vi.fn();
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: (o: unknown) => pick(o), save: vi.fn() }));

import { CutLane, useCut } from "../../CutLane";
import type { Cut, CutSource } from "../../api";

const FT = 254_016_000_000 / 24;
const mk = (id: string, shot: string, a: number, b: number, extra = {}) => ({ id, shot, start: a * FT, source_in: 0, duration: (b - a) * FT, take: null, start_s: a / 24, duration_s: (b - a) / 24, source_in_s: 0, start_frame: a, frames: b - a, ...extra });
const SRC: CutSource = { id: "b1", kind: "video", name: "Rain", file: "sources/b1.mp4", sha256: "x", bytes: 2_500_000, w: 1920, h: 1080, ticks: 120 * FT, seconds: 5, fps: 24, audio: true, used: [] };
const STILL: CutSource = { id: "b2", kind: "still", name: "Poster", file: "sources/b2.png", sha256: "y", bytes: 40_000, w: 800, h: 600, ticks: 0, seconds: 0, fps: null, audio: false, used: [] };
const cut = (over: { sources?: CutSource[]; broll?: unknown[]; tracks?: number; locked?: boolean } = {}): Cut => ({
  stored: true, sources: over.sources ?? [], unplaced: [], orphans: [], can_undo: false, can_redo: false, history: [],
  sequence: { fps: [24, 1], frame_ticks: FT, ticks_per_second: 254_016_000_000, length: 240 * FT, length_s: 10, markers: [], ranges: [], tracks: [
    { id: "V1", kind: "video", locked: false, hidden: false, muted: false, clips: [mk("c1", "S1", 0, 96), mk("c2", "S2", 96, 240)] },
    ...Array.from({ length: over.tracks ?? 0 }, (_, i) => ({ id: `V${i + 2}`, kind: "video" as const, role: "broll" as const, locked: !!over.locked, hidden: false, muted: false, clips: i === 0 ? (over.broll ?? []) as never[] : [] }))] } });

let state: Cut;
const sent = (op?: string) => invoke.mock.calls.filter(([c, a]) => c === "editing" && (!op || a.data?.op === op || a.action === op)).map(([, a]) => a);
function Host() { const s = useCut("p", true, 3); return <CutLane s={s} pps={40} top={0} time={3} width={600} onSeek={() => {}} free={[]} />; }
const boot = async (c: Cut) => { state = c; invoke.mockImplementation(() => Promise.resolve(state)); render(<Host />); await screen.findByRole("group", { name: "The cut" }); };
const openPanel = async () => { fireEvent.click(screen.getByText("More")); fireEvent.click(screen.getByRole("button", { name: "B-roll…" })); return await screen.findByRole("dialog", { name: /B-roll/ }).catch(() => screen.findByText("Library")); };
afterEach(() => { cleanup(); invoke.mockReset(); pick.mockReset(); });

describe("B-roll panel", () => {
  it("keeps cutaways off the film's own lane", async () => {
    await boot(cut({ tracks: 1, sources: [SRC], broll: [mk("b1", "", 24, 48, { source: "b1", fx: {} })] }));
    expect(screen.queryByRole("button", { name: /Rain/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^S1 from/ })).toBeInTheDocument();
  });

  it("explains what B-roll is and what it does not do", async () => {
    await boot(cut());
    await openPanel();
    expect(screen.getByText(/never make the film longer/)).toBeInTheDocument();
    expect(screen.getByText(/no sound of their own/)).toBeInTheDocument();
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
  });

  it("says why it cannot place anything yet: no source, then no track", async () => {
    await boot(cut());
    await openPanel();
    expect(screen.getByRole("button", { name: "Place it" })).toBeDisabled();
    expect(screen.getByText("Add a picture or a video to the library first.")).toBeInTheDocument();
    cleanup(); invoke.mockReset();
    await boot(cut({ sources: [SRC] }));
    await openPanel();
    expect(screen.getByText("Add a B-roll track first.")).toBeInTheDocument();
  });

  it("adds a source from the chosen file and sends only that path", async () => {
    pick.mockResolvedValue("C:/clips/rain.mp4");
    await boot(cut());
    await openPanel();
    fireEvent.click(screen.getByRole("button", { name: "Add a picture or video…" }));
    await waitFor(() => expect(sent("source_add")).toHaveLength(1));
    expect(sent("source_add")[0].data).toEqual({ path: "C:/clips/rain.mp4" });
  });

  it("places a cutaway at the playhead for the length asked, capped at a video's own length", async () => {
    await boot(cut({ tracks: 1, sources: [SRC, STILL] }));
    await openPanel();
    fireEvent.change(screen.getByLabelText("For"), { target: { value: "9" } });
    expect(screen.getByText(/cannot be longer than the video/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Place it" }));
    await waitFor(() => expect(sent("broll_place")).toHaveLength(1));
    expect(sent("broll_place")[0].data).toEqual({ op: "broll_place", track: "V2", source: "b1", start: 3, duration: 5 });
    fireEvent.change(screen.getByLabelText("Showing"), { target: { value: "b2" } });
    fireEvent.click(screen.getByRole("button", { name: "Place it" }));
    await waitFor(() => expect(sent("broll_place")).toHaveLength(2));
    expect(sent("broll_place")[1].data).toMatchObject({ source: "b2", duration: 9 });
  });

  it("refuses to remove a source in use or a track with cutaways, saying why", async () => {
    await boot(cut({ tracks: 1, sources: [{ ...SRC, used: ["b1"] }], broll: [mk("b1", "", 24, 48, { source: "b1", fx: {} })] }));
    await openPanel();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove" })).toHaveAttribute("title", expect.stringContaining("take those out first"));
    expect(screen.getByRole("button", { name: "Remove track" })).toBeDisabled();
  });

  it("limits the tracks and says so", async () => {
    await boot(cut({ tracks: 6 }));
    await openPanel();
    expect(screen.getByRole("button", { name: "Add a B-roll track" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add a B-roll track" })).toHaveAttribute("title", expect.stringContaining("at most 6"));
  });

  it("changes a cutaway's look only when Apply is pressed, with whole numbers", async () => {
    await boot(cut({ tracks: 1, sources: [STILL], broll: [mk("b1", "", 24, 48, { source: "b2", fx: { opacity: 80 } })] }));
    await openPanel();
    fireEvent.change(screen.getByLabelText("Opacity (%), Poster"), { target: { value: "55.6" } });
    fireEvent.change(screen.getByLabelText("Size (%), Poster"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Fit, Poster"), { target: { value: "contain" } });
    expect(sent("broll_set")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(sent("broll_set")).toHaveLength(1));
    expect(sent("broll_set")[0].data).toMatchObject({ op: "broll_set", clip: "b1", fx: { opacity: 56, scale: 50, x: 0, y: 0, fit: "contain" } });
    expect(sent("broll_set")[0].data).not.toHaveProperty("source_in");                // a still has no in-point
  });

  it("disables changes on a locked track and says which track to unlock", async () => {
    await boot(cut({ tracks: 1, locked: true, sources: [STILL], broll: [mk("b1", "", 24, 48, { source: "b2", fx: {} })] }));
    await openPanel();
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Apply" })).toHaveAttribute("title", "Track V2 is locked: unlock it to change this.");
    expect(screen.getByText("Track V2 is locked: unlock it to place a cutaway there.")).toBeInTheDocument();
  });

  it("shows an engine refusal in plain words", async () => {
    await boot(cut({ tracks: 1, sources: [STILL] }));
    await openPanel();
    invoke.mockImplementation(() => Promise.reject("B-roll cannot run past the end of the film. Shorten the clip or move it earlier."));
    fireEvent.click(screen.getByRole("button", { name: "Place it" }));
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((a) => a.textContent?.includes("cannot run past the end of the film"))).toBe(true);
    expect(within(screen.getByRole("dialog")).getAllByRole("alert").length).toBeGreaterThan(0);          // shown inside the panel, where the person is looking
  });
});
