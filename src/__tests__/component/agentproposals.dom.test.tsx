// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));

import { AgentProposals } from "../../AgentProposals";
import type { AgentToolProposal, AgentProposalList } from "../../api";

const p = (id: string, over: Partial<AgentToolProposal> = {}): AgentToolProposal => ({ id, tool: "propose_shot_change", summary: "Change shot S01-01", changes: [{ field: "title", from: "Tea", to: "Kettle" }], why: "Clearer", actor: "agent:x", status: "pending", created: 1, message: "", ...over });
const list = (pending: AgentToolProposal[], decided: AgentToolProposal[] = [], extra: Partial<AgentProposalList> = {}): AgentProposalList => ({ pending, decided, note: "An agent can only look and propose.", ...extra });
let cur: AgentProposalList;
const calls: { action: string; data: Record<string, unknown> }[] = [];
const backend = (cmd: string, a: { action: string; data: Record<string, unknown> }) => {
  calls.push({ action: a.action, data: a.data ?? {} });
  if (cmd !== "agent_proposals") return Promise.resolve({});
  if (a.action === "apply") cur = list([], [p("P0001", { status: "applied", message: "Shot S01-01 changed." })], { outcome: "applied" });
  if (a.action === "reject") cur = list([], [p("P0001", { status: "rejected" })], { outcome: "rejected" });
  return Promise.resolve(cur);
};
const DIR = "C:/Films/My.film/render";
const show = async (l: AgentProposalList, onChanged = () => {}) => { cur = l; invoke.mockImplementation(backend); render(<AgentProposals dir={DIR} onChanged={onChanged} />); };
const sent = (a: string) => calls.filter((c) => c.action === a);
afterEach(() => { cleanup(); invoke.mockReset(); calls.length = 0; });

describe("agent proposals", () => {
  it("shows nothing when the agent has proposed nothing", async () => {
    await show(list([]));
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Agent proposals" })).not.toBeInTheDocument();
  });

  it("shows what would change and why, and changes nothing by looking", async () => {
    await show(list([p("P0001")]));
    expect(await screen.findByText("Change shot S01-01")).toBeInTheDocument();
    expect(screen.getByText("Why: Clearer")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("title: Tea → Kettle");
    expect(sent("apply")).toHaveLength(0);
  });

  it("applies only on Approve, with the person's yes, then updates the plan", async () => {
    const changed = vi.fn();
    await show(list([p("P0001")]), changed);
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    await waitFor(() => expect(sent("apply")[0].data).toEqual({ id: "P0001", confirmed: true }));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    expect(sent("sync")).toHaveLength(1);
  });

  it("rejects without saying yes and without updating anything", async () => {
    const changed = vi.fn();
    await show(list([p("P0001")]), changed);
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    await waitFor(() => expect(sent("reject")[0].data).toEqual({ id: "P0001" }));
    expect(await screen.findByText("0 waiting")).toBeInTheDocument();
    expect(changed).not.toHaveBeenCalled();
  });

  it("does not ask on a project that is not a film", async () => {
    invoke.mockImplementation(backend);
    render(<AgentProposals dir="C:/music/song" />);
    expect(invoke).not.toHaveBeenCalled();
  });
});
