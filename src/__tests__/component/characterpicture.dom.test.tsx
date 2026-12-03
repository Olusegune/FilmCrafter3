// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CharacterPictureSheet, MissingPicturesSheet, PictureSheet } from "../../CharacterPicture";
import { api, type BibleCharacter } from "../../api";
import { ask } from "../../ask";

vi.mock("../../ask", () => ({ ask: vi.fn() }));

const sarah = { id: "c_sarah", name: "Sarah", media: [], wardrobe: [], shape: { schema: 1, profile: { traits: [{ id: "long-legs", level: 3, set: {} }, { id: "huge-hands", level: 2, set: {} }] }, words: "extremely long legs" } } as unknown as BibleCharacter;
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
    expect(screen.getByText("Long legs · extreme")).toBeTruthy();
    expect(screen.getByText("Huge hands")).toBeTruthy();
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

describe("what is chosen is what runs", () => {
  it("marks the text-to-image model when there is no picture to edit", async () => {
    vi.spyOn(api, "renderCatalog").mockResolvedValue([{ provider: "kie", model: "google/nano-banana-edit", category: "image", title: "Google - Nano Banana Edit", sees: true, rec: 0 }] as never);
    vi.spyOn(api, "charPicture").mockImplementation((async (_d: string, action: string) => action === "estimate" ? { ...est, uses: [{ model: "google/nano-banana", title: "Google - Nano Banana", count: 1 }] } : pictures) as never);
    show();
    const card = await screen.findByRole("button", { name: /^Nano Banana(?! Edit)/ });
    await waitFor(() => expect(card.getAttribute("aria-pressed")).toBe("true"));
    expect(screen.getByRole("button", { name: /^Nano Banana Edit/ }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText(/cannot see your character sheets/)).toBeNull();
  });

  it("opens a finished picture large, and puts two side by side", async () => {
    const one = { job: "j1", state: "ready", output: "render/generations/a.png", error: null, model: "m", provider: "kie", cost: 4, cost_unit: "credits", view: "sheet", used: false, old_shape: false };
    pictures = { working: false, pictures: [one, { ...one, job: "j2", output: "render/generations/b.png", view: "face" }] };
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Compare side by side" }));
    expect(screen.getByRole("dialog", { name: "Compare pictures of Sarah" })).toBeTruthy();
    expect(screen.getAllByTitle("See it large").length).toBe(4);
  });

  it("opens a picture large on a click", async () => {
    pictures = { working: false, pictures: [{ job: "j1", state: "ready", output: "render/generations/a.png", error: null, model: "m", provider: "kie", cost: 4, cost_unit: "credits", view: "sheet", used: false, old_shape: false }] };
    show();
    fireEvent.click(await screen.findByTitle("See it large"));
    expect(screen.getByRole("dialog", { name: "Sarah · Character sheet" })).toBeTruthy();
  });
});

describe("making the missing pictures", () => {
  const people = { working: false, people: [{ id: "a", name: "Sarah", working: false, pictures: [] }, { id: "b", name: "John", working: false, pictures: [] }] };
  const total = { ...est, usd: 0.04, count: 2, people: [{ id: "a", name: "Sarah" }, { id: "b", name: "John" }] };
  beforeEach(() => { vi.spyOn(api, "charPicture").mockImplementation((async (_d: string, action: string, data: Record<string, unknown>) => { calls.push([action, data]); return action === "estimate" ? total : people; }) as never); });
  const open = () => render(<MissingPicturesSheet dir="f" ids={["a", "b"]} rev={1} onClose={() => {}} onUsed={() => {}} />);

  it("shows one price for everyone, and sends nothing without a yes", async () => {
    vi.mocked(ask).mockResolvedValue(false);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Make 2 pictures…" }));
    await waitFor(() => expect(ask).toHaveBeenCalled());
    expect(vi.mocked(ask).mock.calls[0][0]).toContain("Price for all: about $0.04");
    expect(vi.mocked(ask).mock.calls[0][0]).toContain("Sarah, John");
    expect(queued()).toHaveLength(0);
  });

  it("queues them all with one yes", async () => {
    vi.mocked(ask).mockResolvedValue(true);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Make 2 pictures…" }));
    await waitFor(() => expect(queued()).toHaveLength(1));
    expect(queued()[0][1]).toMatchObject({ ids: ["a", "b"], confirmed: true });
  });
});

describe("places, props and named pictures", () => {
  const kitchen = { id: "e_kitchen", name: "Kitchen", media: [] };
  const place = (media: unknown[] = []) => render(<PictureSheet dir="f" kind="environment" entry={{ ...kitchen, media: media as never }} rev={1} onClose={() => {}} onUsed={() => {}} />);
  const estimates = () => calls.filter(([a]) => a === "estimate").map(([, d]) => d);

  it("starts with the wide view for a place that has no picture, and warns before other angles", async () => {
    place();
    await waitFor(() => expect(estimates()[estimates().length - 1]).toMatchObject({ kind: "environment", id: "e_kitchen", view: "wide" }));
    fireEvent.click(screen.getByRole("button", { name: "Reverse angle" }));
    expect(screen.getByRole("note").textContent).toContain("wide view first");
  });

  it("prices several angles together", async () => {
    place([{ path: "a.png", kind: "master", label: "Wide" }]);
    fireEvent.click(screen.getByLabelText("Choose several kinds at once, under one price"));
    fireEvent.click(screen.getByRole("button", { name: "High angle" }));
    await waitFor(() => expect(estimates()[estimates().length - 1]).toMatchObject({ views: ["reverse", "high"] }));
  });

  it("asks which expression before asking for a price", async () => {
    show();
    await waitFor(() => expect(estimates()).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Expression" }));
    expect(screen.getByText("Say which expression to see the price.")).toBeTruthy();
    expect(estimates()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "+ worried" }));
    await waitFor(() => expect(estimates()[estimates().length - 1]).toMatchObject({ view: "expression", what: { expression: "worried" } }));
  });
});

