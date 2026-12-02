// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ART_IDS, EmptyArt, WorkspaceArtwork } from "../../WorkspaceArtwork";

afterEach(cleanup);
const shipped = Object.keys(import.meta.glob("../../../public/art/*/*.png"));

describe("sculpture art", () => {
  it("ships both sizes of every sculpture it names, so it works offline", () => {
    for (const id of ART_IDS) for (const size of [256, 512]) expect(shipped.some((f) => f.endsWith(`/art/${size}/${id}.png`)), `${size}/${id}`).toBe(true);
  });

  it("is decoration: silent to screen readers, not focusable, with its space kept", () => {
    const { container } = render(<EmptyArt id="fc-props"><p>No props yet.</p></EmptyArt>);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("aria-hidden")).toBe("true");
    expect(img.getAttribute("width")).toBe("144");
    expect(img.hasAttribute("tabindex")).toBe(false);
    expect(screen.getByText("No props yet.")).toBeTruthy();
  });

  it("becomes a plain shape, never a broken picture, if it cannot be loaded", () => {
    const { container } = render(<WorkspaceArtwork id="fc-story" size={96} />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".workspace-art.gone")).toBeTruthy();
  });
});
