// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));

import { Batches } from "../../Batches";
import type { Batch, BatchesState } from "../../api";

const batch = (over: Partial<Batch> = {}): Batch => ({ id: "b1", provider: "fal", model: "m1", kind: "image", state: "draft", why: "", usd: 2, items: [{ shot: "S01-01", usd: 1, state: "waiting", note: "" }, { shot: "S01-02", usd: 1, state: "waiting", note: "" }], ...over });
const state = (batches: Batch[] = [], signed = true): BatchesState => ({ batches, shots: [{ id: "S01-01", scene: 1, has: [] }, { id: "S01-02", scene: 1, has: ["image"] }],
  agreement: { binding: signed, committed_usd: 0, room_usd: 10, agreement: { status: signed ? "signed" : "none", revision: 3, cap_usd: 10, batch_max_usd: 5, retry_limit: 2, providers: ["fal"], kinds: ["image"] } } });
type Sent = { cmd: string; action: string; data: Record<string, unknown>; token?: string };
const calls: Sent[] = [];
let cur: BatchesState;
const FLUX = { label: "Flux", provider: "fal", model: "m1" };
let cloud = [FLUX];
const backend = (cmd: string, a: { action: string; data: Record<string, unknown>; spendToken?: string }) => {
  if (cmd === "confirm_action") return Promise.resolve("tok");
  calls.push({ cmd, action: a.action, data: a.data ?? {}, token: a.spendToken });
  if (cmd === "routing") return Promise.resolve({ image: cloud, video: [] });
  if (cmd === "agreements") return Promise.resolve({ agreement: { revision: 7 } });
  return Promise.resolve(cur);
};
const show = (s: BatchesState) => { cur = s; invoke.mockImplementation(backend); render(<Batches dir="/film" onClose={() => {}} />); };
const sent = (cmd: string, action: string) => calls.filter((c) => c.cmd === cmd && c.action === action);
afterEach(() => { cleanup(); invoke.mockReset(); calls.length = 0; cloud = [FLUX]; });

describe("supervised batches", () => {
  it("starts nothing by being opened", async () => {
    show(state([batch()]));
    expect(await screen.findByRole("button", { name: "Approve and start ($2.00)" })).toBeEnabled();
    expect(sent("batches", "start")).toHaveLength(0);
    expect(sent("batches", "step")).toHaveLength(0);
  });

  it("cannot start a cloud batch without a signed limit, and says why", async () => {
    show(state([batch()], false));
    const b = await screen.findByRole("button", { name: /Approve and start/ });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute("title", "Sign a spending limit first");
  });

  it("sends the price that was shown, confirmed, with a one-use token", async () => {
    show(state([batch()]));
    fireEvent.click(await screen.findByRole("button", { name: /Approve and start/ }));
    await waitFor(() => expect(sent("batches", "start")[0]).toMatchObject({ data: { id: "b1", usd: 2, confirmed: true }, token: "tok" }));
  });

  it("signs exactly the terms it just saved", async () => {
    show(state([], false));
    await screen.findByRole("option", { name: "Flux" });
    fireEvent.click(screen.getByRole("button", { name: "Sign limit" }));
    await waitFor(() => expect(sent("agreements", "sign")[0]).toMatchObject({ data: { confirmed: true, revision: 7 }, token: "tok" }));
    expect(sent("agreements", "propose")[0].data).toEqual({ terms: { cap_usd: 10, batch_max_usd: 5, providers: ["fal"], kinds: ["image", "video"] } });
  });

  it("prices a batch from the shots that have no picture", async () => {
    show(state());
    await screen.findByRole("option", { name: "Flux" });
    fireEvent.change(screen.getByLabelText("With"), { target: { value: "fal|m1" } });
    fireEvent.click(screen.getByRole("button", { name: "All without a picture (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Price this batch" }));
    await waitFor(() => expect(sent("batches", "create")[0].data).toEqual({ provider: "fal", model: "m1", kind: "image", shots: ["S01-01"] }));
  });

  it("asks for the next shot while a batch is running, and offers pause and stop", async () => {
    show(state([batch({ state: "running" })]));
    await waitFor(() => expect(sent("batches", "step")[0].data).toEqual({ id: "b1" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(sent("batches", "stop")).toHaveLength(1));
  });

  it("shows why a batch stopped, and does not step it", async () => {
    show(state([batch({ state: "paused", why: "S01-01 did not render", items: [{ shot: "S01-01", usd: 1, state: "failed", note: "boom" }] })]));
    expect(await screen.findByRole("status")).toHaveTextContent("S01-01 did not render");
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    expect(sent("batches", "step")).toHaveLength(0);
  });

  it("says why nothing can be chosen or signed when no service is set up", async () => {
    cloud = [];
    show(state([], false));
    expect(await screen.findByText(/No model can make pictures yet/)).toBeInTheDocument();
    expect(screen.getByText(/nothing to sign a limit for/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign limit" })).toBeDisabled();
  });

  it("offers your own ComfyUI workflows, which the cloud list does not have", async () => {
    cloud = [];
    show({ ...state([], false), local: [{ provider: "comfyui", model: "wf1", label: "My workflow (your ComfyUI, free)", kind: "image" }] });
    await screen.findByRole("option", { name: "My workflow (your ComfyUI, free)" });
    fireEvent.change(screen.getByLabelText("With"), { target: { value: "comfyui|wf1" } });
    fireEvent.click(screen.getByRole("button", { name: "All without a picture (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Price this batch" }));
    await waitFor(() => expect(sent("batches", "create")[0].data).toMatchObject({ provider: "comfyui", model: "wf1" }));
  });
});
