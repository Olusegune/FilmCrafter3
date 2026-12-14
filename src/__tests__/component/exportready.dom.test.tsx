// @vitest-environment jsdom
// The export sheet must not call a film ready when a take's file has gone: the job still says finished, the film's own check says there is no picture.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const none = { value: 0 };
vi.mock("../../api", async (orig) => {
  const real = await orig<typeof import("../../api")>();
  return { ...real, api: {
    ...real.api,
    onEngine: () => Promise.resolve(() => {}),
    golden: () => Promise.resolve({ video: [], still: [], none: Array(none.value).fill("s"), stale: [] }),
    supervisor: () => Promise.resolve({ summary: { major: 0, minor: 0 } }),
  } };
});
vi.mock("../../Captions", () => ({ CaptionsPanel: () => null }));
vi.mock("../../Overlays", () => ({ OverlaysPanel: () => null }));
vi.mock("../../FinishPanel", () => ({ FinishPanel: () => null }));

import { ExportSheet } from "../../Export";

const open = () => render(<ExportSheet dir="film/render" projectAspect="16:9" shots={5} rendered={5} onClose={() => {}} />);
const header = () => screen.getByText(/shots rendered\./).textContent;
afterEach(cleanup);

describe("the export sheet's readiness line", () => {
  it("says ready when every take is on disk", async () => {
    none.value = 0;
    open();
    await waitFor(() => expect(header()).toContain("5 of 5 shots rendered. Ready for a final export."));
  });

  it("says it will be a draft when a finished take's file is missing", async () => {
    none.value = 1;
    open();
    await waitFor(() => expect(header()).toContain("4 of 5 shots rendered."));
    expect(header()).toContain("draft cut");
    expect(header()).not.toContain("Ready for a final export");
  });
});
