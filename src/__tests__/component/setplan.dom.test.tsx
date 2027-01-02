// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), convertFileSrc: (p: string) => p }));

import { changeWords, SetAsk, SuggestedSet, type SetPreview } from "../../SetAsk";
import { planItems, planRoom, SetPlan, type PlanItem } from "../../SetPlan";

const wall = (id: string, x: number, z: number) => ({ id, name: id, x, y: 0, z, yaw: 0, wall: true });
const SET = {
  models: [wall("back", 0, 6), wall("front", 0, 0), wall("left", -4, 3), wall("right", 4, 3), { id: "b", name: "Basket", x: 0, y: 0.8, z: 3, yaw: 0, summary: { bbox: [[-0.2, 0, -0.2], [0.2, 0.3, 0.2]] } },
    { id: "t", name: "Table", x: 0, y: 0, z: 3, yaw: 90, summary: { bbox: [[-0.7, 0, -0.4], [0.7, 0.8, 0.4]] } }],
  characters: [{ id: "p", name: "Ada", x: 1, z: 2, facing: 0 }], cameras: [{ id: "c", name: "Front", x: 0, z: 0.3, yaw: 0, pitch: 0, fov: 70 }],
};
const SCALE = (480 - 52) / 8;      // pixels to a metre: an 8 m room on a 480 wide plan, which jsdom never shrinks
afterEach(cleanup);

const plan = (over: Partial<Parameters<typeof SetPlan>[0]> = {}) => {
  const onPut = vi.fn(async () => {}), onSelect = vi.fn();
  render(<SetPlan items={planItems(SET)} room={planRoom(SET)} selected="p" disabled={false} onSelect={onSelect} onPut={onPut} {...over} />);
  return { onPut, onSelect, plan: screen.getByRole("group", { name: "Floor plan" }) };
};
const pull = (from: Element, on: Element, dx: number, dy: number) => { fireEvent.pointerDown(from, { clientX: 100, clientY: 100 }); fireEvent.pointerMove(on, { clientX: 100 + dx, clientY: 100 + dy }); fireEvent.pointerUp(on); };

describe("the plan of a set", () => {
  it("leaves walls out, lays small things over what they stand on and measures the room by its walls", () => {
    expect(planItems(SET).map((i) => i.name)).toEqual(["Table", "Basket", "Front", "Ada"]);
    expect(planRoom(SET)).toEqual({ left: -4, right: 4, front: 0, back: 6, walls: true });
  });

  it("moves what is dragged, once, when it is let go", async () => {
    const t = plan();
    fireEvent.pointerDown(screen.getByTestId("plan-p"), { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(t.plan, { clientX: 100 + SCALE / 2, clientY: 100 });
    fireEvent.pointerMove(t.plan, { clientX: 100 + SCALE, clientY: 100 - 2 * SCALE });
    expect(t.onPut).not.toHaveBeenCalled();
    fireEvent.pointerUp(t.plan);
    await waitFor(() => expect(t.onPut).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: "p" }), { x: 2, z: 4 }));
  });

  it("chooses what is dragged only when it is let go, because choosing makes the window grow under the pointer", () => {
    const t = plan({ selected: "" });
    fireEvent.pointerDown(screen.getByTestId("plan-p"), { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(t.plan, { clientX: 160, clientY: 100 });
    expect(t.onSelect).not.toHaveBeenCalled();
    expect(screen.getByTestId("plan-p")).toHaveClass("on");
    fireEvent.pointerUp(t.plan);
    expect(t.onSelect).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: "p" }));
  });

  it("only chooses what is pressed without moving, and keeps things in the room", async () => {
    const t = plan();
    pull(screen.getByTestId("plan-t"), t.plan, 1, 0);
    expect(t.onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "t" }));
    expect(t.onPut).not.toHaveBeenCalled();
    pull(screen.getByTestId("plan-p"), t.plan, 50 * SCALE, 0);
    await waitFor(() => expect(t.onPut).toHaveBeenCalledWith(expect.objectContaining({ id: "p" }), { x: 4, z: 2 }));
  });

  it("turns someone with the round handle: pulled up the plan, they face the back", async () => {
    const t = plan();
    const grip = screen.getByTestId("plan-turn"), x = 26 + 5 * SCALE, y = 26 + 4 * SCALE;
    fireEvent.pointerDown(grip, { clientX: x, clientY: y + 30 });
    fireEvent.pointerMove(t.plan, { clientX: x, clientY: y - 60 });
    fireEvent.pointerUp(t.plan);
    await waitFor(() => expect(t.onPut).toHaveBeenCalledWith(expect.objectContaining({ id: "p" }), { turn: 180 }));
  });

  it("works from the keyboard", async () => {
    const t = plan(), ada = screen.getByRole("button", { name: "Ada: 1 m across, 2 m deep" });
    fireEvent.keyDown(ada, { key: "ArrowUp" });
    await waitFor(() => expect(t.onPut).toHaveBeenLastCalledWith(expect.objectContaining({ id: "p" }), { x: 1, z: 2.1 }));
    fireEvent.keyDown(ada, { key: "ArrowLeft", shiftKey: true });
    await waitFor(() => expect(t.onPut).toHaveBeenLastCalledWith(expect.anything(), { x: 0.5, z: 2 }));
    fireEvent.keyDown(ada, { key: "[" });
    await waitFor(() => expect(t.onPut).toHaveBeenLastCalledWith(expect.anything(), { turn: 15 }));
  });

  it("moves nothing in a locked set, but still lets you choose", () => {
    const t = plan({ disabled: true });
    pull(screen.getByTestId("plan-p"), t.plan, 2 * SCALE, 0);
    fireEvent.keyDown(screen.getByTestId("plan-p"), { key: "ArrowUp" });
    expect(t.onPut).not.toHaveBeenCalled();
    expect(t.onSelect).toHaveBeenCalled();
    expect(screen.queryByTestId("plan-turn")).toBeNull();
  });

  it("shows where things would go while a change is being looked at", () => {
    const ghosts: PlanItem[] = planItems({ ...SET, characters: [{ ...SET.characters[0], x: 3 }] });
    plan({ ghosts });
    expect(screen.getByTestId("ghost-p")).toBeInTheDocument();
    expect(screen.queryByTestId("ghost-t")).toBeNull();
  });
});

describe("saying what you want", () => {
  const answer = (over: Partial<SetPreview<object>> = {}): SetPreview<object> => ({ version: 3, steps: [{ do: "put", what: "p" }], changes: [{ did: "moved", kind: "person", id: "p", name: "Ada" }], inside: [], not_done: "", ...over });
  const box = (a: SetPreview<object>) => {
    const ask = vi.fn(async () => a), onDo = vi.fn(async () => {}), onLook = vi.fn();
    render(<SetAsk dir="/p" disabled={false} example="e.g." ask={ask} onLook={onLook} onDo={onDo} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " put Ada by the door " } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    return { ask, onDo, onLook };
  };

  it("shows the change first, and does it only when you say so", async () => {
    const t = box(answer());
    expect(await screen.findByText("Ada moves")).toBeInTheDocument();
    expect(t.ask).toHaveBeenCalledWith("put Ada by the door");
    expect(t.onDo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Do it"));
    await waitFor(() => expect(t.onDo).toHaveBeenCalledWith(expect.objectContaining({ version: 3 })));
    expect(await screen.findByText("Done. Undo takes it back.")).toBeInTheDocument();
    expect(t.onLook).toHaveBeenLastCalledWith(null);
  });

  it("lets you turn it down, and keeps your words to change", async () => {
    const t = box(answer());
    fireEvent.click(await screen.findByText("Not like that"));
    expect(screen.queryByText("Ada moves")).toBeNull();
    expect(screen.getByRole("textbox")).toHaveValue(" put Ada by the door ");
    expect(t.onDo).not.toHaveBeenCalled();
  });

  it("says what can't be done and offers nothing to do", async () => {
    box(answer({ steps: [], changes: [], not_done: "There is no piano." }));
    expect(await screen.findByText("There is no piano.")).toBeInTheDocument();
    expect(screen.queryByText("Do it")).toBeNull();
  });

  it("says when it is a camera that moves, as one can be called Front", () => {
    expect(changeWords({ did: "moved", kind: "camera", id: "c", name: "Front" })).toBe("Camera Front moves");
    expect(changeWords({ did: "shot_camera", kind: "camera", id: "c", name: "Front", shot: "S01-01" })).toBe("S01-01 is seen from Front");
  });

  it("shows an agent's suggestion as a picture of the room, and only its words when it can't be drawn", async () => {
    const preview = vi.fn(async () => ({ view: { file: "worldlock/ws/views/preview-1.png" } }));
    const { unmount } = render(<SuggestedSet dir="/p" set="ws-1" steps={[{ do: "put", what: "Ada" }]} preview={preview} />);
    expect(await screen.findByAltText("How it would look")).toHaveAttribute("src", expect.stringContaining("preview-1.png"));
    expect(preview).toHaveBeenCalledExactlyOnceWith({ set: "ws-1", steps: [{ do: "put", what: "Ada" }], camera: "first" });
    unmount();
    const gone = vi.fn(async () => { throw new Error("no such set"); });
    render(<SuggestedSet dir="/p" set="ws-1" steps={[]} preview={gone} />);
    await waitFor(() => expect(gone).toHaveBeenCalled());
    expect(screen.queryByAltText("How it would look")).toBeNull();
  });

  it("has a sentence for each kind of change", () => {
    const say = (did: string, more = {}) => changeWords({ did, kind: "thing", id: "x", name: "Chair", ...more });
    expect([say("added"), say("added", { kind: "person" }), say("removed"), say("turned"), say("shot_camera", { shot: "S01-01" }), say("story_move", { shot: "S01-01", state: "open" }), say("changed")]).toEqual(
      ["New: Chair", "Chair comes into the room", "Chair is taken out", "Chair turns", "S01-01 is seen from Chair", "After S01-01: Chair moves (open)", "Chair changes"]);
  });
});
