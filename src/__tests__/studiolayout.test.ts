import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { plain } from "./unwrapped";
import {
  ALL_LANES, DENSITIES, MAX_SAVED, WORKSPACES, activeWorkspace, cleanLanes, deleteLayout, densityOf, idlePreview, laneStack, neighbours, readLanes, readSaved, saveLayout,
  shotTrail, timelineMode, toggleLane, writeLanes, type IdleMedia,
} from "../studioLayout";

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }; };

describe("workspaces", () => {
  it("names the four arrangements, and only moves panels", () => {
    expect(Object.keys(WORKSPACES)).toEqual(["studio", "cinema", "editing", "agent"]);
    for (const w of Object.values(WORKSPACES)) expect(Object.keys(w.layout).every((k) => ["inspector", "timeline", "agent"].includes(k))).toBe(true);
  });
  it("recognises the workspace the panels make, and calls anything else the person's own", () => {
    expect(activeWorkspace({ inspector: true, timeline: "strip", agent: false })).toBe("studio");
    expect(activeWorkspace({ inspector: false, timeline: "hidden", agent: false })).toBe("cinema");
    expect(activeWorkspace({ inspector: false, timeline: "edit", agent: false })).toBe("editing");
    expect(activeWorkspace({ inspector: true, timeline: "edit", agent: false })).toBeNull();
    expect(activeWorkspace({ inspector: false, timeline: "hidden", agent: true })).toBe("agent");
  });
  it("reads the timeline's state from its two switches", () => {
    expect(timelineMode(false, true)).toBe("hidden");
    expect(timelineMode(true, false)).toBe("strip");
    expect(timelineMode(true, true)).toBe("edit");
  });
  it("saves up to eight layouts, replaces one of the same name, and deletes", () => {
    const s = memory();
    let list = saveLayout("Colour pass", { inspector: false, timeline: "edit" }, s);
    expect(list.map((x) => x.name)).toEqual(["Colour pass"]);
    list = saveLayout("  colour PASS ", { inspector: true, timeline: "strip" }, s);
    expect(list).toHaveLength(1);
    expect(list[0].layout).toEqual({ inspector: true, timeline: "strip" });
    expect(saveLayout("   ", { inspector: true, timeline: "strip" }, s)).toHaveLength(1);
    for (let i = 0; i < 10; i++) list = saveLayout(`L${i}`, { inspector: true, timeline: "hidden" }, s);
    expect(list).toHaveLength(MAX_SAVED);
    expect(readSaved(s)).toHaveLength(MAX_SAVED);
    expect(deleteLayout(list[0].id, s)).toHaveLength(MAX_SAVED - 1);
  });
  it("drops damaged saved layouts instead of failing", () => {
    const s = memory();
    s.setItem("fc-workspaces", JSON.stringify([{ id: "a", name: "Good", layout: { inspector: true, timeline: "edit" } }, { id: "b", name: "Bad", layout: { inspector: "yes", timeline: "edit" } },
      { id: "c", name: "", layout: { inspector: true, timeline: "edit" } }, { id: "d", name: "Odd", layout: { inspector: true, timeline: "sideways" } }, null]));
    expect(readSaved(s).map((x) => x.name)).toEqual(["Good"]);
    s.setItem("fc-workspaces", "{not json");
    expect(readSaved(s)).toEqual([]);
    expect(readSaved(null)).toEqual([]);
  });
});

describe("timeline lanes and density", () => {
  it("keeps only known lanes, once each, in the timeline's order", () => {
    expect(cleanLanes(["sound", "scenes", "nonsense", "scenes"])).toEqual(["scenes", "sound"]);
    expect(cleanLanes("scenes")).toBeUndefined();
  });
  it("names the three densities and calls anything else custom", () => {
    expect(densityOf(DENSITIES.compact)).toBe("compact");
    expect(densityOf(DENSITIES.standard)).toBe("standard");
    expect(densityOf(ALL_LANES)).toBe("full");
    expect(densityOf(toggleLane(ALL_LANES, "dialogue"))).toBe("custom");
    expect(toggleLane(toggleLane(ALL_LANES, "dialogue"), "dialogue")).toEqual([...ALL_LANES]);
  });
  it("with every lane shown, puts the rows where the timeline always had them", () => {
    const t = laneStack(ALL_LANES, { cut: 0, layers: 0, voices: 0, sound: 0 }, 112);
    expect([t.scenes, t.soundtrack, t.dialogue, t.cut]).toEqual([6, 32, 90, 118]);
    expect(t.shots).toBe(124);                              // no layer lanes: the shots sit 6 px under the dialogue row, as before
    expect(t.transitions).toBe(124 + 112 + 6);
  });
  it("a hidden lane takes no room, and the shots move up", () => {
    const z = { cut: 50, layers: 40, voices: 60, sound: 30 };
    const full = laneStack(ALL_LANES, z, 100), compact = laneStack(DENSITIES.compact, z, 100);
    expect(compact.shots).toBeLessThan(full.shots);
    expect(compact.total).toBe(compact.shots + 100 + 6);
    expect(full.total).toBe(full.transitions + 28 + 60 + 30);
    expect(full.voices).toBe(full.transitions + 28);
    expect(full.sound).toBe(full.voices + 60);
  });
  it("remembers the lanes for each film, and an old Compact switch becomes the compact set", () => {
    const s = memory();
    expect(readLanes("/films/a", false, s)).toEqual([...ALL_LANES]);
    expect(readLanes("/films/a", true, s)).toEqual([...DENSITIES.compact]);
    writeLanes("/films/a", ["dialogue", "scenes"], s);
    expect(readLanes("/films/a", true, s)).toEqual(["scenes", "dialogue"]);
    expect(readLanes("/films/b", false, s)).toEqual([...ALL_LANES]);
    s.setItem("fc-lanes:/films/c", "[[[");
    expect(readLanes("/films/c", false, s)).toEqual([...ALL_LANES]);
  });
});

describe("where am I", () => {
  const shots = [{ id: "S01-01" }, { id: "S01-02" }, { id: "S02-01" }];
  it("gives the shots either side and the place in the film", () => {
    expect(neighbours(shots, "S01-02")).toEqual({ prev: "S01-01", next: "S02-01", at: 2, of: 3 });
    expect(neighbours(shots, "S01-01")).toMatchObject({ prev: null, at: 1 });
    expect(neighbours(shots, "S02-01")).toMatchObject({ next: null, at: 3 });
    expect(neighbours(shots, "gone")).toEqual({ prev: null, next: null, at: 0, of: 3 });
  });
  it("says Film › Scene › Shot, keeping the heading for the tooltip", () => {
    expect(shotTrail({ id: "S02-01", scene: 2 }, { number: 2, heading: "INT. PLATFORM - NIGHT" })).toEqual({ film: "Film", scene: "Scene 2", sceneTitle: "INT. PLATFORM - NIGHT", shot: "Shot S02-01" });
    expect(shotTrail({ id: "S02-01", scene: 2 }).scene).toBe("Scene 2");
  });
});

describe("the picture while nothing plays", () => {
  const shots = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const media = new Map<string, IdleMedia>([["a", { id: "a" }], ["b", { id: "b", keyframe: "kf/b.png" }], ["c", { id: "c", preview: "still/c.png", preview_kind: "image", keyframe: "kf/c.png" }]]);
  it("shows the chosen shot's own picture, a still before a keyframe", () => {
    expect(idlePreview(shots, media, "c", false, false)).toEqual({ id: "c", src: "still/c.png", what: "still" });
  });
  it("falls back to the first shot that has a picture, never a made-up one", () => {
    expect(idlePreview(shots, media, "a", false, false)).toEqual({ id: "b", src: "kf/b.png", what: "keyframe" });
    expect(idlePreview(shots, new Map([["a", { id: "a" }]]), null, false, false)).toBeNull();
  });
  it("never replaces a playing film or a shot under the playhead", () => {
    expect(idlePreview(shots, media, "c", true, false)).toBeNull();
    expect(idlePreview(shots, media, "c", false, true)).toBeNull();
  });
});

describe("the Studio uses them", () => {
  const src = plain(readFileSync("src/Studio.tsx", "utf8"));
  it("puts the workspace menu where Agent Studio was, and keeps Agent Studio in it and in the palette", () => {
    expect(src).toContain("<WorkspaceMenu active={activeWorkspace(layoutNow)}");
    expect(src).toContain('{ id: "agent-studio", label: "Agent Studio"');
  });
  it("shows the where-am-I line in the shot panel and the progress row for a film", () => {
    expect(src).toContain("where={<WhereAmI");
    expect(src).toContain("<NextStep dir={filmDirOfRender(project.dir)} stage=");
  });
});
