// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(() => Promise.resolve(null)), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));

import { api, type BlockingView } from "../../api";
import { BlockingPlan } from "../../BlockingPlan";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const at = (name: string, x: number) => ({ name, x, y: 36, facing: 0 });
const people = [at("Sarah", 30), at("John", 70), at("Anna", 50)];
const plan = { people: people.slice(0, 1), props: [], camera: { x: 30, y: 50, aim: 270, fov: 35 } };
const view = (map: BlockingView["map"]): BlockingView => ({ id: "S01-02", scene: 1, framing: "close-up", plan, suggested: null, has_previous: true, text: "", people: ["SARAH"], map, stands: plan.people, moved: {},
  scene_shots: [], crossings: [], room: { w: 100, h: 70 } });
const map = { people, props: [], line: ["Sarah", "John"] };
const show = () => render(<BlockingPlan dir="f" shot="S01-02" locked={false} plan={plan} onSaved={async () => {}} />);

test("a scene with a map shows who is off this shot, and changing the line saves the map", async () => {
  const shots = vi.spyOn(api, "shots").mockResolvedValue(view(map) as never);
  show();
  await screen.findByText("Scene map");
  expect(screen.getByText("John (not in this shot)")).toBeTruthy();
  expect(screen.queryByText("Same floor as the shot before")).toBeNull();
  fireEvent.change(screen.getByLabelText("and"), { target: { value: "Anna" } });
  await waitFor(() => expect(shots).toHaveBeenLastCalledWith("blocking", "f", { id: "S01-02", mode: "map_save", map: { ...map, line: ["Sarah", "Anna"] } }));
});

test("a scene without a map offers to make one", async () => {
  const shots = vi.spyOn(api, "shots").mockResolvedValue(view(null) as never);
  show();
  fireEvent.click(await screen.findByText("Make a scene map"));
  await waitFor(() => expect(shots).toHaveBeenLastCalledWith("blocking", "f", { id: "S01-02", mode: "map_draft" }));
});
