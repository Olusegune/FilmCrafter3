// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AnimationBoards } from "../../AnimationBoards";
import { api, type ActionPlan } from "../../api";

vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(async () => "C:/pics/guard.png") }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function setup(status: "draft" | "applied", refs: Record<string, string> = {}) {
  const plan = { id: "ch-1", revision: 4, animation: "anime", status, applied: status === "applied" ? ["S01-02"] : [], beats: [{ n: 1, text: "Guard", sound: "", frames: 24, exposure: 2, movement: "locked off", framing: "wide" }] } as unknown as ActionPlan;
  vi.spyOn(api, "filmChoreography").mockImplementation((async (a: string) => (a === "types" ? {} : plan)) as never);
  const pose = vi.spyOn(api, "filmPoseRef").mockImplementation((async (a: string) => ({ plan: "ch-1", poseRefs: a === "remove" ? {} : refs })) as never);
  render(<AnimationBoards plan={plan} dir="film" busy={false} change={vi.fn()} working={vi.fn()} report={vi.fn()} />);
  return pose;
}

test("a plan that is not in the film yet offers no pose picture", async () => {
  const pose = setup("draft");
  await screen.findByLabelText("Animation exposure sheet");
  expect(screen.queryByText("Pose picture…")).toBeNull();
  expect(pose).not.toHaveBeenCalled();
});

test("choosing a pose picture attaches it to that beat and says it is free", async () => {
  const pose = setup("applied");
  fireEvent.click(await screen.findByText("Pose picture…"));
  await waitFor(() => expect(pose).toHaveBeenCalledWith("attach", "film", { id: "ch-1", n: 1, file: "C:/pics/guard.png" }));
});

test("a beat with a pose picture can change or remove it", async () => {
  const pose = setup("applied", { "1": "abc.png" });
  expect(await screen.findByText("Change pose picture")).toBeTruthy();
  expect(screen.getByText(/Sent with this shot only. Nothing is rendered or charged/)).toBeTruthy();
  fireEvent.click(screen.getByText("Remove pose picture"));
  await waitFor(() => expect(pose).toHaveBeenCalledWith("remove", "film", { id: "ch-1", n: 1 }));
});
