// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));

import { BoxRoom } from "../../BoxRoom";

afterEach(() => { cleanup(); invoke.mockReset(); });

describe("make a box room", () => {
  it("sends the measurements, the openings and the furniture, and hands back the set", async () => {
    invoke.mockResolvedValue({ id: "ws-9" });
    const made = vi.fn();
    render(<BoxRoom dir="/film" onMade={made} />);
    fireEvent.change(screen.getByLabelText("Room name"), { target: { value: "Kitchen" } });
    fireEvent.change(screen.getByLabelText("Room width (m)"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("Window on"), { target: { value: "none" } });
    fireEvent.change(screen.getByLabelText("Add furniture"), { target: { value: "table" } });
    fireEvent.change(screen.getByLabelText("Turn (°)"), { target: { value: "90" } });
    fireEvent.change(screen.getByLabelText("Furniture name"), { target: { value: "Red basket" } });
    fireEvent.change(screen.getByLabelText("Off the floor (m)"), { target: { value: "0.8" } });
    fireEvent.click(screen.getByText("Make the room"));
    await waitFor(() => expect(made).toHaveBeenCalledWith({ id: "ws-9" }));
    const [cmd, args] = invoke.mock.calls[0];
    expect(cmd).toBe("film_worldlock");
    expect(args.action).toBe("box_room");
    expect(args.data).toMatchObject({ name: "Kitchen", width: 8, window: null, door: { wall: "back", place: "right" }, pieces: [{ kind: "table", name: "Red basket", lift: 0.8, turn: 90 }] });
  });

  it("shows what went wrong and can take furniture out again", async () => {
    invoke.mockRejectedValue("At most 40 sets.");
    const made = vi.fn();
    render(<BoxRoom dir="/film" onMade={made} />);
    fireEvent.change(screen.getByLabelText("Add furniture"), { target: { value: "bed" } });
    fireEvent.click(screen.getByText("Remove"));
    expect(screen.queryByRole("group", { name: "Furniture 1" })).toBeNull();
    fireEvent.click(screen.getByText("Make the room"));
    expect(await screen.findByRole("alert")).toHaveTextContent("At most 40 sets.");
    expect(made).not.toHaveBeenCalled();
  });
});
