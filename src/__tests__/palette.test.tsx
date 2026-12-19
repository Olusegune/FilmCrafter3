import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Palette, arrangePalette, filterPalette, groupOf, type Command, type PaletteRow } from "../Palette";

const run = vi.fn();
const cmds: Command[] = [
  { id: "layers", label: "Open the Layers panel", hint: "Text, pictures, shapes drawn over the film", keys: "Y", run },
  { id: "export", label: "Export the film", keys: "Ctrl+E", run },
  { id: "colour", label: "Colour match", hint: "Even out brightness between shots", run },
];
const shots = ["S01-01", "S01-04", "S02-04", "S10-01"].map((id, i) => ({ id, start: i }));

describe("command palette", () => {
  it("lists every command when nothing is typed, and no shots", () => {
    const r = filterPalette("", cmds, shots);
    expect(r.commands).toHaveLength(3);
    expect(r.shots).toHaveLength(0);
  });

  it("matches commands on every word, in the label, the hint or the key", () => {
    expect(filterPalette("layers", cmds, shots).commands.map((c) => c.id)).toEqual(["layers"]);
    expect(filterPalette("film export", cmds, shots).commands.map((c) => c.id)).toEqual(["export"]);
    expect(filterPalette("brightness", cmds, shots).commands.map((c) => c.id)).toEqual(["colour"]);
    expect(filterPalette("ctrl+e", cmds, shots).commands.map((c) => c.id)).toEqual(["export"]);
    expect(filterPalette("zzz", cmds, shots).commands).toEqual([]);
  });

  it("puts a match in the label before a match only in the hint", () => {
    const list: Command[] = [{ id: "a", label: "Ask the Director", hint: "Change the video in plain words", run }, { id: "b", label: "Layers", run }, { id: "c", label: "Open the Layers panel", run }];
    expect(filterPalette("la", list, []).commands.map((c) => c.id)).toEqual(["b", "c", "a"]);
  });

  it("finds a shot by its number, with or without the S, 'shot' or 'go to'", () => {
    expect(filterPalette("01-04", cmds, shots).shots.map((s) => s.id)).toEqual(["S01-04"]);
    expect(filterPalette("s02-04", cmds, shots).shots.map((s) => s.id)).toEqual(["S02-04"]);
    expect(filterPalette("go to shot 04", cmds, shots).shots.map((s) => s.id)).toEqual(["S01-04", "S02-04"]);
  });

  it("caps the shots it lists", () => {
    const many = Array.from({ length: 70 }, (_, i) => ({ id: `S01-${String(i + 1).padStart(2, "0")}`, start: i }));
    expect(filterPalette("01", [], many).shots).toHaveLength(8);
  });

  it("draws a labelled search box and a list of options with the keys beside them", () => {
    const html = renderToStaticMarkup(<Palette commands={cmds} shots={shots} onShot={() => {}} onClose={() => {}} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-label="Search commands and shots"');
    expect(html).toContain('role="listbox"');
    expect((html.match(/role="option"/g) ?? []).length).toBe(3);
    expect(html).toContain("<kbd>Ctrl+E</kbd>");
    expect(html).toContain('aria-selected="true"');                 // the first one is chosen, so Enter does something
  });

  const shown = (rows: PaletteRow[]) => rows.map((r) => (r.kind === "head" ? `# ${r.label}` : r.kind === "cmd" ? r.c.id : `shot ${r.s.id}`));
  const all: Command[] = [
    { id: "export", label: "Export the film", run }, { id: "director", label: "Ask the Director", run }, { id: "settings", label: "Settings", run },
    { id: "broll", label: "B-roll: lay a picture or video over the film", run }, { id: "review", label: "Review", run }, { id: "batches", label: "Run shots as a batch", run },
    { id: "odd", label: "Something new", group: "Sound", run },
  ];

  it("with nothing typed, lists each command under its group, groups in a fixed order and unknown groups last", () => {
    expect(shown(arrangePalette("", all, shots))).toEqual([
      "# Ask and direct", "director", "# Make", "batches", "# Check and review", "review", "# Edit and finish", "export", "broll", "# App", "settings", "# Sound", "odd",
    ]);
    expect(groupOf({ id: "never-heard-of", label: "x", run })).toBe("App");
  });

  it("puts the recently used commands first under Recent, newest first, and not again in their groups", () => {
    expect(shown(arrangePalette("", all, shots, ["broll", "gone", "settings"])).slice(0, 4)).toEqual(["# Recent", "broll", "settings", "# Ask and direct"]);
    const rest = shown(arrangePalette("", all, shots, ["broll", "settings"]));
    expect(rest.filter((x) => x === "broll" || x === "settings")).toHaveLength(2);
    expect(rest).not.toContain("# App");                               // its only command is under Recent
  });

  it("once something is typed, one ranked list with no headings, a recent command first among equals, then shots", () => {
    const two: Command[] = [{ id: "a", label: "Open the cast", run }, { id: "b", label: "Open the story", run }];
    expect(shown(arrangePalette("open", two, shots))).toEqual(["a", "b"]);
    expect(shown(arrangePalette("open", two, shots, ["b"]))).toEqual(["b", "a"]);
    expect(shown(arrangePalette("01-04", all, shots))).toEqual(["shot S01-04"]);
  });

  it("the buried features can be found by what they do", () => {
    expect(filterPalette("over the film", all, []).commands.map((c) => c.id)).toEqual(["broll"]);
    expect(filterPalette("batch", all, []).commands.map((c) => c.id)).toEqual(["batches"]);
  });

  it("draws group headings that cannot be chosen, and chooses the first command", () => {
    const html = renderToStaticMarkup(<Palette commands={all} shots={[]} onShot={() => {}} onClose={() => {}} />);
    expect((html.match(/role="presentation"/g) ?? []).length).toBe(6);
    expect((html.match(/role="option"/g) ?? []).length).toBe(7);
    expect(html.indexOf('aria-selected="true"')).toBeGreaterThan(html.indexOf("Ask and direct"));
  });
});
