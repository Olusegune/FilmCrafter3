// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: { cmd: string; args: Record<string, unknown> }[] = [];
const answer = vi.fn();
vi.mock("../../ask", () => ({ ask: (...a: unknown[]) => answer(...a) }));
vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: (p: string) => p,
  invoke: async (cmd: string, args: Record<string, unknown>) => {
    calls.push({ cmd, args });
    if (cmd === "retry_cheaper") return { options: [{ provider: "kie", model: "kling/x", label: "Kling", price_usd: 0.63, strength: "", tried: 0, last_error: "", warning: "" }] };
    if (cmd === "render_estimate") return { usd: 0.55 };
    if (cmd === "confirm_spend") return "tok";
    if (cmd === "queue_render") return [{ id: "new" }];
    return {};
  },
}));

import { TryModelSheet } from "../../TryModel";
import type { MakeShot } from "../../api";

const take = (job: string, approved = false) => ({ job, video: `renders/${job}.mp4`, state: "ready", model: "hailuo/standard", provider: "kie", created: 1, error: null, cost: null, approved, ok: true });
const shot = (takes: unknown[], approved: string | null = null) => ({ id: "S06-02", scene: 6, title: "", duration: 5, framing: "",
  storyboard: { options: [], chosen: null, locked: false }, keyframe: { options: [], chosen: null, locked: false }, video: { takes, approved } }) as unknown as MakeShot;
const open = (s: MakeShot) => render(<TryModelSheet dir="/film" rd="/film/render" stage="video" s={s} onClose={() => {}} onChanged={() => {}} />);
const sent = () => calls.filter((c) => ["queue_render", "confirm_spend", "film_make"].includes(c.cmd));

beforeEach(() => { calls.length = 0; answer.mockReset(); });
afterEach(cleanup);

describe("trying another model", () => {
  it("shows this shot's price and sends nothing when the answer is no", async () => {
    answer.mockResolvedValue(false);
    open(shot([take("a")]));
    await screen.findByText("≈ $0.55");
    fireEvent.click(screen.getByRole("button", { name: "Try Kling" }));
    await waitFor(() => expect(answer).toHaveBeenCalled());
    expect(String(answer.mock.calls[0][0])).toContain("≈ $0.55");
    expect(sent()).toEqual([]);
  });

  it("on yes, keeps the take in use as the film's, then queues that one shot on that model", async () => {
    answer.mockResolvedValue(true);
    open(shot([take("a")]));
    await screen.findByText("≈ $0.55");
    fireEvent.click(screen.getByRole("button", { name: "Try Kling" }));
    await waitFor(() => expect(sent().map((c) => c.cmd)).toEqual(["film_make", "confirm_spend", "queue_render"]));
    expect(sent()[0].args).toMatchObject({ action: "choose", data: { shot: "S06-02", stage: "video", job: "a" } });
    expect(sent()[2].args).toMatchObject({ dir: "/film/render", shots: ["S06-02"], provider: "kie", model: "kling/x", spendToken: "tok" });
  });

  it("uses the other take only when asked to", async () => {
    open(shot([take("new"), take("old", true)], "old"));
    fireEvent.click(await screen.findByRole("button", { name: "Use this one" }));
    await waitFor(() => expect(sent().map((c) => c.args)).toMatchObject([{ action: "choose", data: { shot: "S06-02", stage: "video", job: "new" } }]));
  });
});
