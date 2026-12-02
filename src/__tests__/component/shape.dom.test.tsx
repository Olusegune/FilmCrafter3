// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ShapeSection } from "../../shape/ShapeSection";
import { createProfile } from "../../shape/proportions";
import { applyTrait } from "../../shape/shapePresets";

afterEach(cleanup);

describe("saving a character's shape", () => {
  it("saves what was chosen even when the character is left at once", () => {
    const onSave = vi.fn();
    const view = render(<ShapeSection id="c" name="Sarah" saved={applyTrait(createProfile("c"), "long-legs", 2)} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Huge hands" }));
    expect(onSave).not.toHaveBeenCalled();
    view.unmount();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].words).toContain("huge hands");
    expect(onSave.mock.calls[0][0].words).toContain("long legs");
  });
  it("saves nothing for a character that was only looked at, and no shape for a natural one", () => {
    const onSave = vi.fn();
    const view = render(<ShapeSection id="c" name="Sarah" saved={applyTrait(createProfile("c"), "long-legs", 2)} onSave={onSave} />);
    view.unmount();
    expect(onSave).not.toHaveBeenCalled();
    const again = render(<ShapeSection id="c" name="Sarah" saved={applyTrait(createProfile("c"), "long-legs", 2)} onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Back to natural" }));
    again.unmount();
    expect(onSave.mock.calls[0][0]).toEqual({ profile: null, words: "" });
  });
});
