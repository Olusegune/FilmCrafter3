import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(), convertFileSrc: (p: string) => p }));

import { takesOf, tryText, TryModelSheet, type Alternative } from "../TryModel";
import { canTry } from "../MakeFilm";
import type { MakeShot } from "../api";

const take = (job: string, over: Record<string, unknown> = {}) => ({ job, video: `renders/${job}.mp4`, state: "ready", model: "hailuo/standard", provider: "kie", created: 1, error: null, cost: null, approved: false, ok: true, ...over });
const pic = (job: string, over: Record<string, unknown> = {}) => ({ job, image: `generations/${job}.png`, state: "ready", model: "google/nano", provider: "kie", created: 1, error: null, cost: null, ok: true, ...over });
const shot = (takes: unknown[] = [], pictures: unknown[] = [], chosen: string | null = null, locked = false) => ({ id: "S06-02", scene: 6, title: "", duration: 5, framing: "",
  storyboard: { options: [], chosen: null, locked: false }, keyframe: { options: pictures, chosen, locked }, video: { takes, approved: null } }) as unknown as MakeShot;
const opt: Alternative = { provider: "kie", model: "kling/x", label: "Kling", price_usd: 0.63, strength: "", tried: 0, last_error: "", warning: "" };

describe("the takes beside each other", () => {
  it("numbers them oldest first, as the card does, and marks the approved one", () => {
    const t = takesOf(shot([take("new"), take("old", { approved: true })]), "video");
    expect(t.map((x) => [x.job, x.n, x.chosen])).toEqual([["old", 1, true], ["new", 2, false]]);
  });
  it("with no take approved, the newest is the one in the film", () => {
    expect(takesOf(shot([take("new"), take("old")]), "video").find((x) => x.chosen)?.job).toBe("new");
  });
  it("a picture is in the film only when it was chosen", () => {
    expect(takesOf(shot([], [pic("b"), pic("a")]), "keyframe").some((x) => x.chosen)).toBe(false);
    expect(takesOf(shot([], [pic("b"), pic("a")], "generations/a.png"), "keyframe").find((x) => x.chosen)?.job).toBe("a");
  });
});

describe("before anything is sent", () => {
  it("asks with the shot, the model, the price, and says what is kept", () => {
    const q = tryText(opt, "S06-02", "video", "≈ $0.63");
    for (const bit of ["S06-02", "Kling", "Kie.ai", "≈ $0.63", "Only this shot", "is kept", "Nothing is made until you press Make"]) expect(q).toContain(bit);
  });
  it("repeats the one-model warning for pictures", () => {
    expect(tryText({ ...opt, warning: "Use one picture model." }, "S1", "keyframe", "$0.08")).toContain("Use one picture model.");
  });
});

describe("where it is offered", () => {
  it("is for a shot that has been made or has failed, not one still empty, and not for panels", () => {
    expect(canTry(shot([take("a")]), "video")).toBe(true);
    expect(canTry(shot([take("a", { state: "failed", ok: false })]), "video")).toBe(true);
    expect(canTry(shot(), "video")).toBe(false);
    expect(canTry(shot([], [pic("a")]), "keyframe")).toBe(true);
    expect(canTry(shot([take("a")], [pic("a")]), "storyboard")).toBe(false);
  });
  it("shows the take in the film and a place for the other one", () => {
    const html = renderToStaticMarkup(<TryModelSheet dir="f" rd="r" stage="video" s={shot([take("a")])} onClose={() => {}} onChanged={() => {}} />);
    expect(html).toContain("In the film now");
    expect(html).toContain("Another one appears here to compare.");
    expect(html).toContain("Models to try");
  });
});
