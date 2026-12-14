// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: { cmd: string; args: Record<string, unknown> }[] = [];
const answer = vi.fn();
vi.mock("../../ask", () => ({ ask: (...a: unknown[]) => answer(...a) }));
vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (p: string) => p,
  invoke: async (cmd: string, args: Record<string, unknown>) => { calls.push({ cmd, args }); return {}; },
}));

import { ModelUpgrade, type RouteStatus } from "../../Routing";

const pick = (extra: Record<string, unknown> = {}) => ({ provider: "fal", model: "fal-ai/nano-banana/edit", label: "Nano Banana", free: false, mode: "balanced", price_usd: 0.04, ...extra });
const up = (price: number | null) => ({ provider: "fal", model: "fal-ai/nano-banana-3/edit", label: "Nano Banana 3", price_usd: price, verified: false, sequence: 3 });
const route = (image: Record<string, unknown>) => ({ image: pick(image), video: { provider: "kie", model: "wan", label: "Wan", free: false, mode: "balanced" } }) as unknown as RouteStatus;
const sets = () => calls.filter((c) => c.cmd === "routing").map((c) => (c.args.data as { auto_model: unknown }).auto_model);

beforeEach(() => { calls.length = 0; answer.mockReset(); });
afterEach(cleanup);

describe("a newer recommended model for a film", () => {
  it("shows nothing when there is nothing to decide", () => {
    const { container } = render(<ModelUpgrade dir="/f" route={route({})} onChanged={() => {}} />);
    expect(container.innerHTML).toBe("");
  });

  it("switches to a model that costs no more without asking", async () => {
    render(<ModelUpgrade dir="/f" route={route({ kept: true, upgrade: up(0.03) })} onChanged={() => {}} />);
    expect(screen.getByRole("status").textContent).toContain("Nano Banana 3, $0.03 a picture (this film uses Nano Banana, $0.04 a picture)");
    fireEvent.click(screen.getByRole("button", { name: "Use it" }));
    await waitFor(() => expect(sets()).toEqual([{ kind: "image", use: "recommended", confirmed: false }]));
    expect(answer).not.toHaveBeenCalled();
  });

  it("asks before a dearer model, with both prices, and sends nothing when cancelled", async () => {
    answer.mockResolvedValue(false);
    render(<ModelUpgrade dir="/f" route={route({ kept: true, upgrade: up(0.06) })} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Use it" }));
    await waitFor(() => expect(answer).toHaveBeenCalled());
    expect(answer.mock.calls[0][0]).toMatch(/\$0\.06 a picture.*\$0\.04 a picture/s);
    expect(answer.mock.calls[0][0]).toContain("Approved takes and work already waiting stay as they are");
    expect(sets()).toEqual([]);
  });

  it("treats an unknown price as dearer, and confirms once agreed", async () => {
    answer.mockResolvedValue(true);
    render(<ModelUpgrade dir="/f" route={route({ kept: true, upgrade: up(null) })} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Use it" }));
    await waitFor(() => expect(sets()).toEqual([{ kind: "image", use: "recommended", confirmed: true }]));
    expect(answer.mock.calls[0][0]).toContain("an unknown price");
  });

  it("keeps the current model", async () => {
    render(<ModelUpgrade dir="/f" route={route({ kept: true, upgrade: up(0.06) })} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Keep Nano Banana" }));
    await waitFor(() => expect(sets()).toEqual([{ kind: "image", use: "keep", confirmed: false }]));
  });

  it("says when a model stopped working and Auto moved on", () => {
    render(<ModelUpgrade dir="/f" route={route({ label: "Nano Banana 3", fell_back_from: "Nano Banana" })} onChanged={() => {}} />);
    expect(screen.getByRole("status").textContent).toContain("Nano Banana stopped working at the provider, so this film's new pictures now use Nano Banana 3");
  });
});
