// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { SetupList } from "../SetupList";
import { api } from "../api";

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });
const props = { loaded: true, sample: null, onSample: () => {}, onSettings: () => {}, onNewFilm: () => {} };

describe("the getting-started list", () => {
  it("offers the sample film to someone new, and does not test a connection without a key", async () => {
    vi.spyOn(api, "keyStatus").mockResolvedValue({ openai: false, fal: false, kie: false, google: false, elevenlabs: false });
    render(<SetupList {...props} films={0} />);
    await waitFor(() => screen.getByRole("button", { name: "Try it" }));
    expect(screen.getByRole("button", { name: "Test connection" }).hasAttribute("disabled")).toBe(true);
  });
  it("is not shown to someone with a key and films of their own", async () => {
    const asked = vi.spyOn(api, "keyStatus").mockResolvedValue({ openai: true, fal: false, kie: false, google: false, elevenlabs: false });
    render(<SetupList {...props} films={3} />);
    await waitFor(() => expect(asked).toHaveBeenCalled());
    expect(screen.queryByText("Getting started")).toBeNull();
  });
});
