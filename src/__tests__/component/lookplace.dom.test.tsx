// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { LookPlace } from "../../LookPlace";

afterEach(cleanup);

describe("Look", () => {
  it("gathers the film's look, Looks, the library and Director style, each opening its own sheet and closing Look", () => {
    const f = { onLook: vi.fn(), onLooks: vi.fn(), onLibrary: vi.fn(), onDirectorStyle: vi.fn(), onClose: vi.fn() };
    render(<LookPlace lookLabel="Shonen action anime" {...f} />);
    const sheet = screen.getByRole("dialog", { name: "Look" });
    expect(within(sheet).getByText(/Now: Shonen action anime/)).toBeInTheDocument();
    for (const [btn, fn] of [["Change the look", f.onLook], ["Open Looks", f.onLooks], ["Open the library", f.onLibrary], ["Choose a style", f.onDirectorStyle]] as const) {
      fireEvent.click(within(sheet).getByRole("button", { name: btn }));
      expect(fn).toHaveBeenCalledOnce();
    }
    expect(f.onClose).toHaveBeenCalledTimes(4);
    expect(within(sheet).getByText(/Library and Looks moved here/)).toBeInTheDocument();
  });
  it("leaves out what this screen cannot open", () => {
    render(<LookPlace onLooks={() => {}} onLibrary={() => {}} onClose={() => {}} />);
    expect(screen.queryByRole("button", { name: "Change the look" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Choose a style" })).toBeNull();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
