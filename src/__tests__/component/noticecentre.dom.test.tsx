// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { NoticeCentre } from "../../NoticeCentre";
import { _reset, notify, unread } from "../../notices";

describe("the notification centre", () => {
  beforeEach(() => _reset());
  afterEach(cleanup);
  it("counts what needs you and unseen messages; opening it shows both and marks the messages seen", () => {
    const fix = vi.fn(), open = vi.fn();
    notify({ title: "Can't play", text: "The soundtrack can't be played.", tone: "error", actions: [{ label: "Choose the soundtrack…", run: fix }] });
    render(<NoticeCentre needs={[{ id: "failed:a", title: "Shot 1 did not render", text: "Refused.", tone: "error", action: { label: "Open the shot", run: open } }]} />);
    const bell = screen.getByRole("button", { name: /Notices/ });
    expect(within(bell).getByLabelText("2 need attention")).toBeInTheDocument();
    fireEvent.click(bell);
    const box = screen.getByRole("dialog", { name: "Notices" });
    expect(within(box).getByText("Shot 1 did not render")).toBeInTheDocument();
    expect(within(box).getByText("The soundtrack can't be played.")).toBeInTheDocument();
    expect(unread()).toBe(0);
    expect(within(bell).getByLabelText("1 need attention")).toBeInTheDocument();     // what needs you stays until it is dealt with
    fireEvent.click(within(box).getByRole("button", { name: "Choose the soundtrack…" }));
    expect(fix).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog", { name: "Notices" })).toBeNull();          // a way forward closes the list and takes you there
    fireEvent.click(bell);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Open the shot" }));
    expect(open).toHaveBeenCalledOnce();
  });
  it("says plainly when nothing is waiting, and Escape closes it", () => {
    render(<NoticeCentre />);
    const bell = screen.getByRole("button", { name: /Notices/ });
    expect(bell).toHaveAttribute("title", "Nothing needs you");
    fireEvent.click(bell);
    expect(screen.getByText("Nothing is waiting for you.")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("a message that arrives while it is open appears at once", () => {
    render(<NoticeCentre />);
    fireEvent.click(screen.getByRole("button", { name: /Notices/ }));
    act(() => { notify({ title: "Your media", text: "Placed 3 files." }); });
    expect(screen.getByText("Placed 3 files.")).toBeInTheDocument();
  });
});
