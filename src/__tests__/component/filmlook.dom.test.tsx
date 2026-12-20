// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (cmd: string, args: unknown) => invoke(cmd, args), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));

import { NewFilm } from "../../NewFilm";
import { FilmLookSection } from "../../FilmView";
import type { FilmStatus } from "../../api";

const OPTIONS = {
  modes: [{ id: "live", name: "Live action or other" }, { id: "anime", name: "Anime" }, { id: "cartoon", name: "2D Cartoon" }],
  looks: { anime: [{ n: 0, name: "Classic Cel", words: "Clean contours" }, { n: 2, name: "Shonen Action", words: "Angular silhouettes" }], cartoon: [{ n: 0, name: "Rubber Hose", words: "flexible curved limbs" }] },
};
const backend = (cmd: string, a: { action?: string }) => {
  if (cmd === "film" && a.action === "film_look_options") return Promise.resolve(OPTIONS);
  if (cmd === "film" && a.action === "create") return Promise.resolve({ dir: "C:/films/Roof" });
  if (cmd === "film" && a.action === "preview") return Promise.resolve({ kind: "idea", words: 3, scenes: 0, characters: 0, locations: 0, seconds: 0, has_headings: false });
  return Promise.resolve({});
};
afterEach(() => { cleanup(); invoke.mockReset(); });
const created = () => (invoke.mock.calls.find(([c, a]) => c === "film" && (a as { action: string }).action === "create")![1] as { data: Record<string, unknown> }).data;

async function fill() {
  invoke.mockImplementation(backend);
  const onCreated = vi.fn();
  render(<NewFilm kind="idea" onClose={() => {}} onCreated={onCreated} />);
  fireEvent.change(screen.getByPlaceholderText(/Write or paste the story/), { target: { value: "A guardian reverses gravity." } });
  await screen.findByRole("radio", { name: /Anime/ });
  return onCreated;
}

describe("What kind of film is it? on the New film screen", () => {
  it("starts on live action with no look to choose and sends no look", async () => {
    const onCreated = await fill();
    expect(screen.getByRole("radio", { name: /Live action or other/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByLabelText("Look")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create film" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("C:/films/Roof"));
    expect(created()).not.toHaveProperty("film_look");
  });

  it("offers Anime and 2D Cartoon, shows the look with its sample drawing, and creates the film in it", async () => {
    const onCreated = await fill();
    fireEvent.click(screen.getByRole("radio", { name: /Anime/ }));
    expect(screen.getByLabelText("Look")).toHaveValue("Classic Cel");
    expect(screen.getByAltText("Classic Cel sample drawing")).toHaveAttribute("src", "/animation/anime/0.webp");
    fireEvent.change(screen.getByLabelText("Look"), { target: { value: "Shonen Action" } });
    expect(screen.getByAltText("Shonen Action sample drawing")).toHaveAttribute("src", "/animation/anime/2.webp");
    expect(screen.getByText("Angular silhouettes.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create film" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(created().film_look).toEqual({ mode: "anime", look: "Shonen Action" });
  });

  it("switching to 2D Cartoon starts at that mode's first look, and back to live sends nothing", async () => {
    const onCreated = await fill();
    fireEvent.click(screen.getByRole("radio", { name: /Anime/ }));
    fireEvent.click(screen.getByRole("radio", { name: /2D Cartoon/ }));
    expect(screen.getByLabelText("Look")).toHaveValue("Rubber Hose");
    fireEvent.click(screen.getByRole("radio", { name: /Live action or other/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create film" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(created()).not.toHaveProperty("film_look");
  });

  it("is a labelled radio group a keyboard can reach, and the Anime and Cartoon blurbs say the whole film inherits it", async () => {
    await fill();
    expect(screen.getByRole("radiogroup", { name: "What kind of film is it?" })).toBeInTheDocument();
    expect(screen.getAllByText(/Cast, World, shots and pictures all start in the look you pick/)).toHaveLength(2);
  });
});

describe("a film started from the Anime or 2D Cartoon button on Home", () => {
  it("opens already set to that mode, with its first look chosen, and creates the film in it", async () => {
    invoke.mockImplementation(backend);
    const onCreated = vi.fn();
    render(<NewFilm kind="idea" look="cartoon" onClose={() => {}} onCreated={onCreated} />);
    fireEvent.change(screen.getByPlaceholderText(/Write or paste the story/), { target: { value: "A pancake falls." } });
    await screen.findByRole("radio", { name: /2D Cartoon/ });
    expect(screen.getByRole("radio", { name: /2D Cartoon/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("Look")).toHaveValue("Rubber Hose");
    fireEvent.click(screen.getByRole("button", { name: "Create film" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const sent = created().film_look as { mode: string; look: string | null };
    expect(sent.mode).toBe("cartoon");
    expect([null, "Rubber Hose"]).toContain(sent.look);          // no look sent means the engine's first look, which is the one shown: the same film either way
  });
});

const status = (fl?: Partial<NonNullable<FilmStatus["film_look"]>>, note?: string) =>
  ({ film_look: fl ? { mode: "anime", look: "Classic Cel", words: "Clean contours", applied: true, name: "Anime", ...fl } : undefined, film_look_note: note }) as FilmStatus;

describe("Kind of film for a film that already exists", () => {
  it("shows the current look and only offers to apply a change", async () => {
    invoke.mockImplementation(backend);
    const apply = vi.fn();
    render(<FilmLookSection f={status({})} busy={false} onApply={apply} />);
    await screen.findByRole("radio", { name: /Anime/ });
    expect(screen.getByRole("radio", { name: /Anime/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("Look")).toHaveValue("Classic Cel");
    expect(screen.getByRole("button", { name: /Use Classic Cel for the whole film/ })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Look"), { target: { value: "Shonen Action" } });
    fireEvent.click(screen.getByRole("button", { name: "Use Shonen Action for the whole film" }));
    expect(apply).toHaveBeenCalledWith({ mode: "anime", look: "Shonen Action" });
    expect(screen.getByText(/What is already made stays as it was/)).toBeInTheDocument();
  });

  it("a film with no look reads as live and can be set to a cartoon", async () => {
    invoke.mockImplementation(backend);
    const apply = vi.fn();
    render(<FilmLookSection f={status()} busy={false} onApply={apply} />);
    await screen.findByRole("radio", { name: /2D Cartoon/ });
    expect(screen.getByRole("radio", { name: /Live action or other/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: /2D Cartoon/ }));
    fireEvent.click(screen.getByRole("button", { name: "Use Rubber Hose for the whole film" }));
    expect(apply).toHaveBeenCalledWith({ mode: "cartoon", look: "Rubber Hose" });
  });

  it("says so when the look could not be written into Rules & style, and lets you press the button again", async () => {
    invoke.mockImplementation(backend);
    render(<FilmLookSection f={status({ applied: false }, "Shorten the existing style notes first.")} busy={false} onApply={() => {}} />);
    await screen.findByRole("radio", { name: /Anime/ });
    expect(screen.getByText("Shorten the existing style notes first.")).toBeInTheDocument();
    expect(screen.getByText(/could not be written into Rules & style yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Use Classic Cel for the whole film/ })).toBeEnabled();
  });

  it("cannot be changed while something is running", async () => {
    invoke.mockImplementation(backend);
    render(<FilmLookSection f={status({})} busy={true} onApply={() => {}} />);
    await screen.findByRole("radio", { name: /Anime/ });
    expect(screen.getByRole("radiogroup").closest("fieldset")).toBeDisabled();
  });
});
