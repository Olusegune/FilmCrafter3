// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, type Job, type Shot } from "./api";
import { KeyframePanel } from "./Keyframe";

vi.mock("./Render", () => ({
  ACTIVE_STATES: ["queued", "submitting", "submitted"], PROVIDER_NAME: { kie: "Kie.ai", fal: "fal.ai" }, defaultProvider: () => "kie",
  ConfirmRender: ({ onConfirm }: { onConfirm: () => void }) => <button onClick={onConfirm}>confirm price</button>,
}));

const failed = {
  id: "k1", shot_id: "S01-01", kind: "image", state: "ready", output: "generations/k1.png", model: "google/nano-banana-edit", created: 1,
  still_check: { ok: false, problems: [{ kind: "look", detail: "Flat cartoon." }], fix: "Render it as live action." },
} as unknown as Job;

const show = () => {
  vi.spyOn(api, "mediaUrl").mockImplementation((p) => p);
  vi.spyOn(api, "renderPreview").mockRejectedValue(new Error("none"));
  vi.spyOn(api, "renderCatalog").mockResolvedValue([]);
  const queue = vi.spyOn(api, "queueRender").mockResolvedValue([]);
  render(<KeyframePanel dir="/f/render" shot={{ id: "S01-01" } as Shot} plan="production" jobs={[failed]} keys={{ kie: true } as never}
    director={false} approved={null} onJobs={() => {}} onApproved={() => {}} onSettings={() => {}} />);
  return queue;
};

describe("a picture that failed its check", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("is made again only after the price is confirmed, with the correction", async () => {
    const queue = show();
    fireEvent.click(screen.getByRole("button", { name: "Make again with this correction…" }));
    expect(queue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "confirm price" }));
    expect(queue).toHaveBeenCalledTimes(1);
    expect(queue.mock.calls[0][5]).toEqual(["Render it as live action."]);
  });
});

describe("what the model is told", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("is read again when the shot gets another set camera", async () => {
    show();
    await waitFor(() => expect(api.renderPreview).toHaveBeenCalledTimes(1));
    act(() => { window.dispatchEvent(new Event("pf-setview-changed")); });
    await waitFor(() => expect(api.renderPreview).toHaveBeenCalledTimes(2));
  });
});
