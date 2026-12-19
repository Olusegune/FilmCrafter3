// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppPalette } from "../../AppPalette";
import { highContrast, setHighContrast } from "../../comfort";
import { clearProblems, noteProblem, problems, report, scrub } from "../../problemLog";

Element.prototype.scrollIntoView = () => {};               // jsdom has none; the palette keeps its chosen row in view
afterEach(() => { cleanup(); localStorage.clear(); });

describe("comfort and care", () => {
  it("higher contrast is remembered and applied", () => {
    setHighContrast(true);
    expect(highContrast() && document.documentElement.classList.contains("hc")).toBe(true);
    setHighContrast(false);
    expect(document.documentElement.classList.contains("hc")).toBe(false);
  });

  it("a problem report never carries a key or the person's folder name", () => {
    const s = scrub("failed with sk-proj-abcdefghijklmnop1234567890 at C:\\Users\\jordan\\Documents\\x.json and /Users/jordan/y");
    expect(s).not.toContain("abcdefghijklmnop");
    expect(s).not.toContain("jordan");
    for (let i = 0; i < 40; i++) noteProblem(`p${i}`, i);
    expect(problems()).toHaveLength(25);
    expect(report("1.0", [])).toContain("No problems recorded.");
    clearProblems();
    expect(problems()).toHaveLength(0);
  });

  it("the palette opens with Ctrl+K only where it is active", () => {
    const run = vi.fn();
    const { rerender } = render(<AppPalette active={false} commands={[{ id: "a", label: "New film", run }]} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<AppPalette active commands={[{ id: "a", label: "New film", run }]} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();
  });
});

describe("the palette remembers what you used", () => {
  it("a command chosen once is listed first under Recent the next time, and the arrow keys skip the headings", async () => {
    localStorage.removeItem("pf-palette-recent");
    const ran: string[] = [];
    const cmds = [{ id: "new", label: "New film", run: () => ran.push("new") }, { id: "settings", label: "Settings and connections", run: () => ran.push("settings") }];
    render(<AppPalette active commands={cmds} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const box = screen.getByRole("combobox");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    await new Promise((r) => setTimeout(r, 5));
    expect(ran).toEqual(["settings"]);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const opts = screen.getAllByRole("option").map((o) => o.textContent);
    expect(opts[0]).toBe("Settings and connections");
    expect(screen.getByText("Recent")).toBeTruthy();
  });
});
