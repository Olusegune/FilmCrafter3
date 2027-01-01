// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, type SetViewStatus } from "./api";
import { SetViewPanel } from "./SetViewPanel";

const base: SetViewStatus = {
  film: true, on: true, changed: false, chosen: { set: "ws-1", camera: "wc-1" },
  view: { set: "ws-1", set_name: "Market", camera: "wc-1", camera_name: "Wide", file: "cache/setviews/a.png", words: "Basket: on the floor", reason: "" },
  sets: [{ id: "ws-1", name: "Market", locked: false, cameras: [{ id: "wc-1", name: "Wide" }, { id: "wc-2", name: "Close" }] }],
};
const mock = (s: SetViewStatus) => { vi.spyOn(api, "mediaUrl").mockImplementation((p) => p); return vi.spyOn(api, "setView").mockResolvedValue(s); };

describe("SetViewPanel", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("shows the view, the props' state and picks another camera", async () => {
    const call = mock(base);
    const told = vi.fn(); window.addEventListener("pf-setview-changed", told, { once: true });
    render(<SetViewPanel dir="/f/render" shot="S01-01" />);
    expect((await screen.findByAltText("The set from this shot's camera")).getAttribute("src")).toBe("/f/render/cache/setviews/a.png");
    expect(screen.getByText("Basket: on the floor")).toBeTruthy();
    expect(told).not.toHaveBeenCalled();                       // reading alone changes nothing
    fireEvent.change(screen.getByLabelText("Set camera for this shot"), { target: { value: "ws-1/wc-2" } });
    await waitFor(() => expect(told).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(call).toHaveBeenLastCalledWith("/f/render", "camera", { shot: "S01-01", set: "ws-1", camera: "wc-2" }));
  });

  it("says which camera the place picture shows", async () => {
    const call = mock({ ...base, picture_camera: "wc-1", view: { ...base.view!, other_angle: true } });
    render(<SetViewPanel dir="/f/render" shot="S01-01" />);
    fireEvent.change(await screen.findByLabelText("The place picture shows the view from"), { target: { value: "any" } });
    expect(screen.getByText(/does not set the layout here/)).toBeTruthy();
    await waitFor(() => expect(call).toHaveBeenLastCalledWith("/f/render", "picture", { shot: "S01-01", set: "ws-1", camera: "any" }));
  });

  it("switches the set off for the shot and says when a picture is out of date", async () => {
    const call = mock({ ...base, changed: true });
    render(<SetViewPanel dir="/f/render" shot="S01-01" />);
    expect((await screen.findByRole("status")).textContent).toContain("changed");
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(call).toHaveBeenLastCalledWith("/f/render", "use", { shot: "S01-01", on: false }));
  });

  it("warns when the camera sees flat pictures from a wrong side", async () => {
    mock({ ...base, view: { ...base.view!, warning: "This camera looks down on the set's flat pictures." } });
    render(<SetViewPanel dir="/f/render" shot="S01-01" />);
    expect((await screen.findByRole("status")).textContent).toMatch(/looks down.*switch the set off/);
  });

  it("stays out of the way when the film has no sets", async () => {
    const call = mock({ ...base, sets: [] });
    const { container } = render(<SetViewPanel dir="/f/render" shot="S01-01" />);
    await waitFor(() => expect(call).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
});
