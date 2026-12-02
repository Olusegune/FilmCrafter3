// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Dialog } from "../../ask";
import { ConfirmRender } from "../../Render";

afterEach(cleanup);

describe("a box that spends or removes opens on Cancel", () => {
  it("selects Cancel in the confirmation box, red or not", () => {
    for (const danger of [false, true]) {
      render(<Dialog message={"Make 4 pictures?\n\nPrice: about $0.42."} ok="Make" danger={danger} done={vi.fn()} />);
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
      cleanup();
    }
  });
  it("selects Cancel in the render box, however small the price", () => {
    render(<ConfirmRender count={1} seconds={4} provider="kie" model="m" onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
  });
});
