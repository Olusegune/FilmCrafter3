// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CastWorld } from "../../CastWorld";
import { api } from "../../api";
import { draftOf, isUnsaved, keptDrafts, mergeDraft } from "../../rulesDraft";

const sarah = { id: "c_sarah", name: "Sarah", role: "", age: "", physical: "", relationships: "", arc: "", voice: "", notes: "", wardrobe: [], states: [{ id: "s1", label: "Default", notes: "" }], media: [], scenes: [1], source: "story" };
const view = (more: Record<string, unknown> = {}) => ({
  rev: 3, updated: 0, rules: { world: "", tone: "", rules: "", avoid: "" }, philosophy: { visual: "", cinematography: "", lighting: "", acting: "", colour: "", continuity: "" },
  style: { lane: "", notes: "", traits: "", references: [] }, characters: [sarah], environments: [], props: [], families: [], genres: [], lanes: [], look: "", genre: "", family: "",
  principles: [], principles_on: [], principles_custom: false, media_kinds: ["master", "reference"], need: [], sound_style: { sound: {}, music: {} },
  counts: { characters: 1, environments: 0, props: 0, characters_with_pictures: 0 }, ...more,
});

let bible: { mock: { calls: unknown[][] }; mockImplementation: (f: never) => unknown };
beforeEach(() => { keptDrafts.clear(); bible = vi.spyOn(api, "bible") as never; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const calls = (action: string) => bible.mock.calls.filter((c: unknown[]) => c[0] === action);

describe("Cast & World holds on to what was typed", () => {
  it("keeps the words on screen when a save fails", async () => {
    bible.mockImplementation((async (action: string) => { if (action === "upsert") throw "The film folder can't be written to."; return view(); }) as never);
    render(<CastWorld dir="f" />);
    const role = await screen.findByLabelText("Role in the story");
    fireEvent.change(role, { target: { value: "The keeper" } });
    fireEvent.blur(role);
    await screen.findByText("The film folder can't be written to.");
    expect((role as HTMLInputElement).value).toBe("The keeper");
  });

  it("saves a field that was never left when the screen closes", async () => {
    bible.mockImplementation((async () => view()) as never);
    const shown = render(<CastWorld dir="f" />);
    fireEvent.change(await screen.findByLabelText("Role in the story"), { target: { value: "The keeper" } });
    shown.unmount();
    await waitFor(() => expect(calls("upsert")).toHaveLength(1));
    expect(calls("upsert")[0][2]).toEqual({ kind: "character", item: { id: "c_sarah", role: "The keeper" } });
  });

  it("keeps unsaved rules while another tab is looked at, without saving them", async () => {
    bible.mockImplementation((async () => view()) as never);
    render(<CastWorld dir="f" initialTab="bible" />);
    fireEvent.change(await screen.findByLabelText("Tone"), { target: { value: "Quiet" } });
    fireEvent.click(screen.getByRole("tab", { name: /Characters/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Rules & style" }));
    expect((screen.getByLabelText("Tone") as HTMLTextAreaElement).value).toBe("Quiet");
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
    expect(calls("update_rules")).toHaveLength(0);
  });
});

describe("merging saved rules with unsaved ones", () => {
  it("takes what changed underneath and keeps what the person changed", () => {
    const was = view() as never as Parameters<typeof draftOf>[0];
    const mine = { ...draftOf(was), rules: { ...was.rules, tone: "mine" } };
    const now = { ...was, rules: { ...was.rules, world: "added by the helper", tone: "theirs" } };
    const out = mergeDraft(mine, draftOf(was), draftOf(now));
    expect(out.rules).toMatchObject({ world: "added by the helper", tone: "mine" });
    expect(isUnsaved(out, now)).toBe(true);
    expect(isUnsaved(draftOf(now), now)).toBe(false);
  });
});
