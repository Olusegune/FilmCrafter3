// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AnimationBoards } from "../../AnimationBoards";
import { api, type ActionPlan } from "../../api";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const feel = {
  levels: ["Off", "Light", "Clear", "Strong"],
  controls: ["squash", "anticipation", "overshoot", "smear", "comic_pause", "face"].map((id) => ({ id, name: id === "comic_pause" ? "Comic pauses" : id[0].toUpperCase() + id.slice(1), words: ["", "a", "b", "c"] })),
  personalities: { Bouncy: { cadence: 2, squash: 3, anticipation: 2, overshoot: 3, smear: 1, comic_pause: 1, face: 2 }, Deadpan: { cadence: 3, squash: 0, anticipation: 1, overshoot: 0, smear: 0, comic_pause: 3, face: 1 } },
  cadences: { "1": "on ones", "2": "on twos", "3": "on threes" }, stances: ["Attack", "Defence"], paces: ["Slow", "Hold"], walks: ["Walk", "Run"], pause_frames: 3,
};
function setup(status: "draft" | "applied" = "draft") {
  const plan = { id: "ch-1", revision: 4, animation: "cartoon", status, applied: [], beats: [{ n: 1, text: "Wait", sound: "", frames: 24, exposure: 2, movement: "locked off", framing: "wide" }] } as unknown as ActionPlan;
  const change = vi.fn();
  const call = vi.spyOn(api, "filmChoreography").mockImplementation(async (action: string) => (action === "types" ? { feel } : plan) as never);
  render(<AnimationBoards plan={plan} dir="film" busy={false} change={change} working={vi.fn()} report={vi.fn()} />);
  return { change, call, plan };
}

test("choosing a personality fills every setting, and Use this feel sends them against the current revision", async () => {
  const { call, change } = setup();
  const select = (await screen.findByLabelText("Animation Personality")) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: "Deadpan" } });
  expect((screen.getByLabelText("Comic pauses") as HTMLSelectElement).value).toBe("3");
  expect((screen.getByLabelText("Cadence") as HTMLSelectElement).value).toBe("3");
  fireEvent.click(screen.getByText("Use this feel"));
  await waitFor(() => expect(change).toHaveBeenCalled());
  expect(call).toHaveBeenCalledWith("update", "film", expect.objectContaining({ id: "ch-1", revision: 4, feel: expect.objectContaining({ personality: "Deadpan", cadence: 3, comic_pause: 3, squash: 0 }) }));
});

test("changing one setting after a personality makes it Custom", async () => {
  setup();
  fireEvent.change(await screen.findByLabelText("Animation Personality"), { target: { value: "Bouncy" } });
  fireEvent.change(screen.getByLabelText("Squash"), { target: { value: "1" } });
  expect((screen.getByLabelText("Animation Personality") as HTMLSelectElement).value).toBe("Custom");
  expect((screen.getByLabelText("Overshoot") as HTMLSelectElement).value).toBe("3");
});

test("suggesting pacing asks for it and changes nothing else", async () => {
  const { call } = setup();
  fireEvent.click(await screen.findByText(/Suggest slow, hold and speed-up/));
  await waitFor(() => expect(call).toHaveBeenCalledWith("update", "film", { id: "ch-1", revision: 4, pacing: "suggested" }));
});

test("an applied plan is a record: the settings are disabled and there is no Use button", async () => {
  setup("applied");
  expect(((await screen.findByLabelText("Cadence")) as HTMLSelectElement).closest("fieldset")?.disabled).toBe(true);
  expect(screen.queryByText("Use this feel")).toBeNull();
});

test("a beat's stance, pace and walk are saved with the beat", async () => {
  const { call } = setup();
  await screen.findByLabelText("Stance");
  fireEvent.change(screen.getByLabelText("Stance"), { target: { value: "Attack" } });
  fireEvent.change(screen.getByLabelText("Walk cycle"), { target: { value: "Run" } });
  fireEvent.click(screen.getByText("Save beat"));
  await waitFor(() => expect(call).toHaveBeenCalledWith("update", "film", expect.objectContaining({ beats: [expect.objectContaining({ stance: "Attack", walk: "Run", pace: "" })] })));
});
