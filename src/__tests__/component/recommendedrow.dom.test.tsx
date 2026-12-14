// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let status: Record<string, unknown> = {};
vi.mock("@tauri-apps/api/core", () => ({ convertFileSrc: (p: string) => p, invoke: async () => status }));

import { RecommendedRow } from "../../ModelsRow";

const base = { source: "built-in", sequence: 0, published: null, expires: null, notes: "", checked: 1765600000, updated: null, follow: true };
afterEach(cleanup);

describe("Settings > Recommended models", () => {
  it("says plainly that nothing has been published yet, not as an error", async () => {
    status = { ...base, error: null, unpublished: true };
    render(<RecommendedRow />);
    expect(await screen.findByText(/No recommendations have been published yet/)).toBeTruthy();
    expect(screen.queryByText(/changed nothing/)).toBeNull();
  });

  it("still reports a real problem", async () => {
    status = { ...base, error: "no internet connection, or the site did not answer", unpublished: false };
    render(<RecommendedRow />);
    expect(await screen.findByText(/The last check changed nothing: no internet connection/)).toBeTruthy();
    expect(screen.queryByText(/published yet/)).toBeNull();
  });
});
