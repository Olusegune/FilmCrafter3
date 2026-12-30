// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";

const found = { status: "update", current: "1.0.0", latest: "1.1.0", url: "https://example.test/r", notes: "New things", published: null, prerelease: false, self_install: true };
const api = { checkUpdate: vi.fn(), installUpdate: vi.fn(), prepareUpdate: vi.fn(() => Promise.resolve()) };
vi.mock("../../api", () => ({ api, errorText: (e: unknown) => String(e) }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn(() => Promise.resolve()) }));
const { UpdateRow, UpdatePill, autoChecks } = await import("../../Updates");

beforeEach(() => { localStorage.clear(); api.checkUpdate.mockReset().mockResolvedValue(found); api.installUpdate.mockReset().mockResolvedValue(undefined); });
afterEach(cleanup);

describe("updates", () => {
  it("checks once a day unless switched off", () => {
    expect(autoChecks()).toBe(true);
    localStorage.setItem("pf-auto-update", "0");
    expect(autoChecks()).toBe(false);
    render(<UpdatePill />);
    expect(api.checkUpdate).not.toHaveBeenCalled();
  });

  it("installs only after the question is answered", async () => {
    render(<UpdatePill />);
    fireEvent.click(await screen.findByRole("button", { name: /Update 1.1.0 available/ }));
    expect(api.installUpdate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Install and restart" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(api.installUpdate).toHaveBeenCalledTimes(1);
  });

  it("says why an install did not start", async () => {
    api.installUpdate.mockRejectedValue("Renders are still running.");
    render(<UpdateRow />);
    fireEvent.click(screen.getByRole("button", { name: /Check for updates/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Install 1.1.0" }));
    fireEvent.click(screen.getByRole("button", { name: "Install and restart" }));
    await new Promise((r) => setTimeout(r, 0));
    expect((await screen.findByRole("alert")).textContent).toContain("Renders are still running");
  });

  it("offers only the download page when this copy cannot install", async () => {
    api.checkUpdate.mockResolvedValue({ ...found, self_install: false });
    render(<UpdateRow />);
    fireEvent.click(screen.getByRole("button", { name: /Check for updates/ }));
    expect(await screen.findByRole("button", { name: "Open the download page" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Install 1.1.0" })).toBeNull();
  });
});
