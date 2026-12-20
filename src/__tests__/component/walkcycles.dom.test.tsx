// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WalkCycles } from "../../WalkCycles";
import { api, type ActionPlan } from "../../api";

vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(async () => ["C:/d/w10.png", "C:/d/w2.png", "C:/d/w1.png"]) }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const plan = { id: "ch-1", revision: 7, animation: "cartoon", status: "draft", beats: [{ n: 1 }] } as unknown as ActionPlan;
const lib = { cycles: [{ id: "0123456789", name: "Mara walk", kind: "Walk", frames: ["a", "b", "c", "d"] }], kinds: ["Walk", "Run", "Idle"], max_frames: 24 };

function setup(l = lib) {
  const call = vi.spyOn(api, "filmWalkCycles").mockImplementation((async (a: string) => (a === "list" ? l : a === "use" ? { ...plan, revision: 8 } : {})) as never);
  const show = vi.fn();
  const run = vi.fn(async (fn: () => Promise<void>) => fn());
  render(<WalkCycles dir="film" plan={plan} beat={1} disabled={false} show={show} run={run} />);
  return { call, show, run };
}

test("lists the stored cycles and uses one on the beat against the current revision", async () => {
  const { call, show } = setup();
  fireEvent.click(await screen.findByText("Use on beat 1"));
  await waitFor(() => expect(call).toHaveBeenCalledWith("use", "film", { plan: "ch-1", revision: 7, n: 1, id: "0123456789" }));
  await waitFor(() => expect(show).toHaveBeenCalledWith(expect.objectContaining({ revision: 8 })));
  expect(screen.getByText(/Mara walk \(Walk, 4 drawings\)/)).toBeTruthy();
});

test("adding a cycle needs a name, and sends the drawings in natural order", async () => {
  const { call } = setup();
  const add = await screen.findByText("Add a cycle from drawings…");
  expect((add as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Cycle name"), { target: { value: "Dov run" } });
  fireEvent.change(screen.getByLabelText("Cycle kind"), { target: { value: "Run" } });
  fireEvent.click(add);
  await waitFor(() => expect(call).toHaveBeenCalledWith("add", "film", { name: "Dov run", kind: "Run", files: ["C:/d/w1.png", "C:/d/w2.png", "C:/d/w10.png"] }));
});

test("a refusal from the engine is shown, and the library can be left empty", async () => {
  const call = vi.spyOn(api, "filmWalkCycles").mockImplementation((async (a: string) => { if (a === "list") return { ...lib, cycles: [] }; throw new Error("A cycle needs 2 to 24 drawings."); }) as never);
  render(<WalkCycles dir="film" plan={plan} beat={1} disabled={false} show={vi.fn()} run={async (f) => f()} />);
  fireEvent.change(await screen.findByLabelText("Cycle name"), { target: { value: "X" } });
  fireEvent.click(screen.getByText("Add a cycle from drawings…"));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByText(/Use on beat/)).toBeNull();
  expect(call).toHaveBeenCalled();
});
