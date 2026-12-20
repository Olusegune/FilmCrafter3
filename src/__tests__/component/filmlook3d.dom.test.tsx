// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { FilmLookPicker, type FilmLookChoice } from "../../FilmLookPicker";
import { api } from "../../api";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const opts = { modes: [{ id: "live", name: "Live action or other" }, { id: "anime", name: "Anime" }, { id: "cartoon", name: "2D Cartoon" }, { id: "3d", name: "Stylized 3D" }],
  looks: { anime: [{ n: 0, name: "Classic Cel", words: "w" }], cartoon: [{ n: 0, name: "Rubber Hose", words: "w" }], "3d": [{ n: 0, name: "Stylized 3D", words: "simplified shapes" }, { n: 1, name: "Clay-look 3D", words: "sculpted from clay" }] } };

function Harness({ seen }: { seen: (c: FilmLookChoice) => void }) {
  const [v, setV] = useState<FilmLookChoice>({ mode: "live", look: null });
  return <FilmLookPicker value={v} onChange={(c) => { seen(c); setV(c); }} />;
}

test("Stylized 3D is offered, starts at its first look, lists the 3D looks and shows no drawn sample picture", async () => {
  vi.spyOn(api, "film").mockResolvedValue(opts as never);
  const seen = vi.fn();
  render(<Harness seen={seen} />);
  fireEvent.click(await screen.findByRole("radio", { name: /Stylized 3D/ }));
  await waitFor(() => expect(seen).toHaveBeenLastCalledWith({ mode: "3d", look: "Stylized 3D" }));
  expect(await screen.findByText(/simplified shapes/)).toBeTruthy();
  expect(screen.queryByAltText(/sample drawing/)).toBeNull();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Clay-look 3D" } });
  await waitFor(() => expect(seen).toHaveBeenLastCalledWith({ mode: "3d", look: "Clay-look 3D" }));
  expect(screen.getByText(/boards are for drawn animation only/)).toBeTruthy();
});
