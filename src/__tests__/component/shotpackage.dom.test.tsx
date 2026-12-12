// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));
const pick = vi.fn();
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: (o: unknown) => pick(o), save: vi.fn() }));

import { ShotPackage } from "../../ShotPackage";
import type { ShotPackageCheck, ShotPackageRevision, ShotPackageState } from "../../api";

const rev = (n: number, over: Partial<ShotPackageRevision> = {}): ShotPackageRevision => ({ n, status: "imported", package_id: `pk${n}`, format: "filmcrafter-shotbridge", archive_sha256: "x", source_name: `r${n}.shotbridge`, dir: `shotpackages/S01-01/r${n}`,
  imported_at: 1, created_by: { tool: "Add-on", blenderVersion: "5.2.1" }, timing: { package_fps: [24, 1], frames: 12, seconds: 0.5 }, camera: true, camera_name: "Camera", stills: 0, assignments: [], unknown_assets: [], cues: [], warnings: [],
  video_checked: true, video_exists: true, note: "", reviewed_at: null, ...over });
const info: ShotPackageCheck = { shot: { id: "S01-01", name: "Kettle" }, format: "filmcrafter-shotbridge", created_by: { tool: "Add-on", blenderVersion: "5.2.1" }, timing: { package_fps: [24, 1], film_fps: [25, 1], frames: 12, seconds: 0.5 },
  camera: true, camera_name: "Camera", stills: 0, assignments: [{ objectName: "Rig", assetId: "c_sarah", role: "character" }], cues: 1, warnings: ["The package is 24 frames a second; the film is 25. Nothing is stretched or retimed."], note: "" };

let st: ShotPackageState;
const calls: { action: string; data: Record<string, unknown> }[] = [];
const backend = (cmd: string, a: { action: string; data: Record<string, unknown> }) => {
  if (cmd === "film_shots") return Promise.resolve({ shots: [{ id: "S01-01", title: "Kettle" }, { id: "S01-02", title: "Hall" }] });
  if (cmd !== "shot_package") return Promise.resolve({});
  calls.push({ action: a.action, data: a.data });
  switch (a.action) {
    case "state": return Promise.resolve(st);
    case "check": return a.data.path === "bad.shotbridge" ? Promise.reject("This shot package was not opened: it is damaged or not a shot package.") : Promise.resolve(info);
    case "import": st = { ...st, revisions: [...st.revisions, rev(st.revisions.length + 1)], imported: 1, impact: { shot: "S01-01", revision: 1, takes: [{ job: "j", state: "ready", created: 1 }], shots_sharing_assets: ["S01-02"], changes_nothing: "Nothing is regenerated." } }; return Promise.resolve(st);
    case "review": st = { ...st, accepted: 1, revisions: st.revisions.map((r) => r.n === a.data.revision ? { ...r, status: a.data.decision === "accept" ? "accepted" : "rejected" } : r) }; return Promise.resolve(st);
    default: return Promise.resolve({});
  }
};
const sent = (action: string) => calls.filter((c) => c.action === action).map((c) => c.data);
const show = async (s: ShotPackageState = { shot: "S01-01", accepted: null, revisions: [], note: "A package is a reference." }) => { st = s; invoke.mockImplementation(backend); render(<ShotPackage dir="/film" onClose={() => {}} />); await screen.findByText("Revisions of S01-01"); };
afterEach(() => { cleanup(); invoke.mockReset(); pick.mockReset(); calls.length = 0; });

describe("rough animation from Blender", () => {
  it("says it is a reference, free, and not followed by a model", async () => {
    await show();
    expect(screen.getAllByText(/reference/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Free: nothing is sent/)).toBeInTheDocument();
  });

  it("shows what is inside a package, with the frame-rate warning, before anything is copied", async () => {
    pick.mockResolvedValue("a.shotbridge");
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Choose a package…" }));
    expect(await screen.findByText(/Nothing is stretched or retimed/)).toBeInTheDocument();
    expect(screen.getByText(/12 frames at 24 fps = 0.5 s; the film is 25 fps/)).toBeInTheDocument();
    expect(screen.getByText(/nothing is placed from them/)).toBeInTheDocument();
    expect(sent("import")).toHaveLength(0);
  });

  it("imports as a revision that still waits for the person, then shows what it touches", async () => {
    pick.mockResolvedValue("a.shotbridge");
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Choose a package…" }));
    fireEvent.click(await screen.findByRole("button", { name: "Add as a new revision of S01-01" }));
    expect(await screen.findByText("Revision 1")).toBeInTheDocument();
    expect(screen.getByText("Waiting for your decision")).toBeInTheDocument();
    expect(sent("import")[0]).toMatchObject({ path: "a.shotbridge", shot: "S01-01" });
    expect(await screen.findByText(/Other shots that share its characters, places or props: S01-02/)).toBeInTheDocument();
    expect(sent("review")).toHaveLength(0);
  });

  it("only accepts when the person presses accept", async () => {
    await show({ shot: "S01-01", accepted: null, revisions: [rev(1)], note: "n" });
    fireEvent.click(await screen.findByRole("button", { name: "Accept revision 1" }));
    await waitFor(() => expect(sent("review")).toHaveLength(1));
    expect(sent("review")[0]).toMatchObject({ shot: "S01-01", revision: 1, decision: "accept" });
    expect(await screen.findByText("Accepted")).toBeInTheDocument();
  });

  it("shows a refusal in plain words and imports nothing", async () => {
    pick.mockResolvedValue("bad.shotbridge");
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Choose a package…" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("was not opened");
    expect(sent("import")).toHaveLength(0);
  });

  it("says when a revision's video is missing and will not accept it", async () => {
    await show({ shot: "S01-01", accepted: null, revisions: [rev(1, { video_exists: false })], note: "n" });
    expect(await screen.findByText(/video is missing/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Accept revision 1" })).toBeDisabled();
  });
});
