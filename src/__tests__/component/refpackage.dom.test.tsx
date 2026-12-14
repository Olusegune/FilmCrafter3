// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));

import { RefPackage } from "../../RefPackage";
import type { RefPackageRow, RefPackageState } from "../../api";

const row = (panel: string, label: string, over: Partial<RefPackageRow> = {}): RefPackageRow => ({ panel, label, status: "not_started", outdated: false, versions: [], approved: null, in_shots: false, routed_version: null,
  unseen_in_master: [], can_make: true, disabled_reason: null, job: null, ...over });
const ver = (v: number, status: "proposed" | "approved" | "rejected" | "superseded", design = 1) => ({ v, file: `cast/c_sarah/pack/turnaround_front.v${v}.png`, sha256: "x", job: `j${v}`, design, status, at: 1 });
const state = (over: Partial<RefPackageState> = {}, rows: RefPackageRow[] = [row("turnaround.front", "Front")]): RefPackageState => ({
  character: { id: "c_sarah", name: "Sarah" }, master: { n: 1, file: "cast/c_sarah/me.png", shows: ["face", "full_body", "side", "back"], inferred: "", origin: "imported", stylized: false }, master_ok: true, master_history: 0,
  pictures: [{ path: "cast/c_sarah/me.png", label: "Sarah", kind: "master" }], notice: "A picture the model drew is not proof that the face, body or outfit match the master. Look at it before you approve it.",
  sheets: [{ id: "turnaround", title: "Turnaround", panels: rows, contact_sheets: [] }], ...over });

let st: RefPackageState;
const calls: { cmd: string; args: Record<string, unknown> }[] = [];
const backend = (cmd: string, args: Record<string, unknown>) => {
  calls.push({ cmd, args });
  switch (cmd) {
    case "key_status": return Promise.resolve({ kie: true, fal: true, openai: true, google: true, byteplus: true });
    case "render_catalog": return Promise.resolve([{ provider: "kie", model: "m/image", category: "image", title: "Stand-in" }]);
    case "confirm_action": return Promise.resolve("tok");
    case "ref_package": {
      const a = args.action as string;
      if (a === "estimate") return Promise.resolve({ count: (args.data as { panels: string[] }).panels.length, usd: 0.08, basis: "", title: "Stand-in", model: "m/image", panels: ["Sarah, turnaround: Front"], note: "" });
      if (a === "approve") st = state({}, [row("turnaround.front", "Front", { status: "approved", approved: 1, versions: [ver(1, "approved")] })]);
      return Promise.resolve(st);
    }
    default: return Promise.resolve({});
  }
};
const sent = (action: string) => calls.filter((c) => c.cmd === "ref_package" && c.args.action === action).map((c) => c.args);
const show = async (s: RefPackageState) => { st = s; invoke.mockImplementation(backend); render(<RefPackage dir="/film" entry={{ id: "c_sarah", name: "Sarah" }} onClose={() => {}} onChanged={() => {}} />); await screen.findByText(/Reference package/); };
afterEach(() => { cleanup(); invoke.mockReset(); calls.length = 0; });

describe("the reference package", () => {
  it("says a drawn picture is not proof of identity", async () => {
    await show(state());
    expect(screen.getAllByText(/not proof/).length).toBeGreaterThan(0);
  });

  it("will not let panels be made before a master is approved, and says why", async () => {
    await show(state({ master: null, master_ok: false }, [row("turnaround.front", "Front", { can_make: false, disabled_reason: "Approve a master picture first." })]));
    expect(await screen.findByLabelText("Make Front")).toBeDisabled();
    expect(screen.getAllByText(/Approve a master picture first/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Approve as master" })).toBeDisabled();
  });

  it("needs the person to say the master shows only the character before it can be approved", async () => {
    await show(state({ master: null, master_ok: false }));
    fireEvent.click(await screen.findByLabelText("Sarah"));
    const go = screen.getByRole("button", { name: "Approve as master" });
    expect(go).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/shows Sarah and nobody else/));
    expect(go).toBeEnabled();
    fireEvent.click(go);
    await waitFor(() => expect(sent("master")).toHaveLength(1));
    expect(sent("master")[0].data).toMatchObject({ id: "c_sarah", file: "cast/c_sarah/me.png", only_them: true });
  });

  it("asks for words for the unseen parts when the master does not show everything", async () => {
    await show(state({ master: null, master_ok: false }));
    fireEvent.click(await screen.findByLabelText("Sarah"));
    fireEvent.click(screen.getByLabelText(/shows Sarah and nobody else/));
    fireEvent.click(screen.getByLabelText("The whole body, head to feet"));
    expect(screen.getByRole("button", { name: "Approve as master" })).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(/Tall and slim/), { target: { value: "Tall, grey trousers" } });
    expect(screen.getByRole("button", { name: "Approve as master" })).toBeEnabled();
  });

  it("keeps a proposal separate from approval, and only offers shots after approval", async () => {
    await show(state({}, [row("turnaround.front", "Front", { status: "review", versions: [ver(1, "proposed")] })]));
    expect(screen.queryByRole("button", { name: /Send to shots/ })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Approve v1" }));
    await waitFor(() => expect(sent("approve")).toHaveLength(1));
    expect(sent("approve")[0].data).toMatchObject({ panel: "turnaround.front", version: 1 });
    expect(await screen.findByRole("button", { name: "Send to shots" })).toBeEnabled();
    expect(sent("route")).toHaveLength(0);
  });

  it("marks a panel from an earlier master and will not send it to shots", async () => {
    await show(state({}, [row("turnaround.front", "Front", { status: "approved", approved: 1, outdated: true, versions: [ver(1, "approved", 0)] })]));
    expect(await screen.findByText(/Drawn from an earlier master/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send to shots" })).toBeDisabled();
  });

  it("shows a failed panel's reason", async () => {
    await show(state({}, [row("turnaround.front", "Front", { status: "failed", job: { id: "j", state: "failed", error: "The provider refused this picture." } })]));
    expect(await screen.findByText(/provider refused/)).toBeInTheDocument();
  });

  it("shows the price, asks first, and then confirms exactly what it sends", async () => {
    await show(state());
    fireEvent.click(await screen.findByLabelText("Make Front"));
    const make = await screen.findByRole("button", { name: "Make picture…" });
    await waitFor(() => expect(make).toBeEnabled());
    expect(screen.getByText(/about \$0\.08/)).toBeInTheDocument();
    expect(sent("queue")).toHaveLength(0);
    fireEvent.click(make);
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/Nothing is sent until you press Make/)).toBeInTheDocument();
    expect(sent("queue")).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Make" }));
    await waitFor(() => expect(sent("queue")).toHaveLength(1));
    expect(sent("queue")[0].data).toMatchObject({ id: "c_sarah", panels: ["turnaround.front"], confirmed: true });
    expect(calls.some((c) => c.cmd === "confirm_action")).toBe(true);
  });

  it("sends nothing when the price is declined", async () => {
    await show(state());
    fireEvent.click(await screen.findByLabelText("Make Front"));
    const make = await screen.findByRole("button", { name: "Make picture…" });
    await waitFor(() => expect(make).toBeEnabled());
    fireEvent.click(make);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: /Cancel|Go back/ }));
    await new Promise((r) => setTimeout(r, 30));
    expect(sent("queue")).toHaveLength(0);
    expect(calls.some((c) => c.cmd === "confirm_action")).toBe(false);
  });
});
