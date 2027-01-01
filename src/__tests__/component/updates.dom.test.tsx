// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";

const found = { status: "update", current: "1.0.0", latest: "1.1.0", url: "https://example.test/r", notes: "New things", published: null, prerelease: false, self_install: true };
const api = { checkUpdate: vi.fn(), installUpdate: vi.fn(), prepareUpdate: vi.fn(() => Promise.resolve()) };
vi.mock("../../api", () => ({ api, errorText: (e: unknown) => String(e) }));
const getVersion = vi.fn();
vi.mock("@tauri-apps/api/app", () => ({ getVersion }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn(() => Promise.resolve()) }));
const { UpdateRow, UpdatePill, autoChecks } = await import("../../Updates");

beforeEach(() => { localStorage.clear(); getVersion.mockReset().mockResolvedValue("1.0.0"); api.checkUpdate.mockReset().mockResolvedValue(found); api.installUpdate.mockReset().mockResolvedValue(undefined); });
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

  const remember = () => { localStorage.setItem("pf-update-found", JSON.stringify(found)); localStorage.setItem("pf-update-last", String(Date.now())); };

  it("remembers what the last check found", async () => {
    remember();
    render(<UpdatePill />);
    expect(await screen.findByRole("button", { name: /Update 1.1.0 available/ })).toBeTruthy();
    expect(api.checkUpdate).not.toHaveBeenCalled();
  });

  it("stops offering an update once it is installed, and looks again", async () => {
    remember();
    getVersion.mockResolvedValue("1.1.0");
    api.checkUpdate.mockResolvedValue({ ...found, status: "up_to_date", current: "1.1.0" });
    render(<UpdatePill />);
    await waitFor(() => expect(api.checkUpdate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(localStorage.getItem("pf-update-found")).toBeNull());
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not look again by itself when automatic checks are off", async () => {
    remember();
    localStorage.setItem("pf-auto-update", "0");
    getVersion.mockResolvedValue("1.1.0");
    render(<UpdatePill />);
    await waitFor(() => expect(localStorage.getItem("pf-update-found")).toBeNull());
    expect(api.checkUpdate).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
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
