// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CharacterPictureSheet } from "../../CharacterPicture";
import { api, type BibleCharacter } from "../../api";
import { ask } from "../../ask";

vi.mock("../../ask", () => ({ ask: vi.fn() }));

const sarah = { id: "c_sarah", name: "Sarah", media: [], wardrobe: [], shape: { schema: 1, profile: {}, words: "extremely long legs" } } as unknown as BibleCharacter;
const est = { usd: 0.02, basis: "Kie bills in credits", title: "Nano Banana", prompt: "Character sheet of Sarah", face_pictures: 0, shaped: true };

let calls: [string, Record<string, unknown>][] = [];
let pictures: unknown = { pictures: [], working: false };
beforeEach(() => {
  calls = []; pictures = { pictures: [], working: false };
  vi.spyOn(api, "charPicture").mockImplementation((async (_d: string, action: string, data: Record<string, unknown>) => { calls.push([action, data]); return action === "estimate" ? est : pictures; }) as never);
  vi.spyOn(api, "keyStatus").mockResolvedValue({ kie: true } as never);
  vi.spyOn(api, "renderCatalog").mockResolvedValue([]);
  vi.spyOn(api, "mediaUrl").mockImplementation((p: string) => p);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.mocked(ask).mockReset(); });
const queued = () => calls.filter(([a]) => a === "queue");
const button = () => screen.getByRole("button", { name: "Make the picture…" }) as HTMLButtonElement;
const show = () => render(<CharacterPictureSheet dir="f" character={sarah} rev={1} onClose={() => {}} onUsed={() => {}} />);

describe("making a picture of a character", () => {
  it("shows the shape and the price, and sends nothing when the answer is no", async () => {
    vi.mocked(ask).mockResolvedValue(false);
    show();
    expect(screen.getByText("extremely long legs", { exact: false })).toBeTruthy();
    await waitFor(() => expect(button().disabled).toBe(false));
    fireEvent.click(button());
    await waitFor(() => expect(ask).toHaveBeenCalled());
    expect(vi.mocked(ask).mock.calls[0][0]).toContain("about $0.02");
    expect(queued()).toHaveLength(0);
  });

  it("queues what was priced once the person says yes", async () => {
    vi.mocked(ask).mockResolvedValue(true);
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Full body" }));
    await waitFor(() => expect(button().disabled).toBe(false));
    fireEvent.click(button());
    await waitFor(() => expect(queued()).toHaveLength(1));
    expect(queued()[0][1]).toMatchObject({ id: "c_sarah", view: "full", provider: "kie", confirmed: true });
  });

  it("changes nothing until a finished picture is chosen", async () => {
    pictures = { working: false, pictures: [{ job: "j1", state: "ready", output: "render/generations/a.png", error: null, model: "m", provider: "kie", cost: 4, cost_unit: "credits", view: "sheet", used: false, old_shape: false }] };
    const used = vi.fn();
    render(<CharacterPictureSheet dir="f" character={sarah} rev={1} onClose={() => {}} onUsed={used} />);
    fireEvent.click(await screen.findByRole("button", { name: "Use this" }));
    await waitFor(() => expect(used).toHaveBeenCalled());
    expect(calls.find(([a]) => a === "use")?.[1]).toEqual({ id: "c_sarah", job: "j1" });
  });
});
