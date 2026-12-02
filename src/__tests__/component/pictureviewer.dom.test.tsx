// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PictureViewer } from "../../PictureViewer";

afterEach(cleanup);
const pictures = [{ src: "a.png", title: "Sarah · Master" }, { src: "b.png", title: "Sarah · Front view" }];

describe("the picture viewer", () => {
  it("shows the chosen picture whole and walks the others with the arrows", () => {
    render(<PictureViewer pictures={pictures} at={0} onClose={() => {}} />);
    expect(screen.getByRole("img", { name: "Sarah · Master" }).getAttribute("src")).toBe("a.png");
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "Sarah · Front view" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "Sarah · Master" })).toBeTruthy();
  });

  it("switches between fit and actual size, and closes on Escape", () => {
    const close = vi.fn();
    render(<PictureViewer pictures={[pictures[0]]} at={0} onClose={close} />);
    expect(screen.queryByRole("button", { name: "Next picture" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Actual size" }));
    expect(screen.getByRole("button", { name: "Fit" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).toHaveBeenCalled();
  });
});
