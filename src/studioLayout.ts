import { t as tr } from "./i18n";
/**
 * The Studio's arrangement, kept apart from the screen so it can be tested: workspaces (which panels are open), the timeline's lanes and density, the "where am I" line, and the picture
 * the player shows while nothing plays. Adapted from Pulseframe 1.123 ("Calm Studio") to a film's lanes. Nothing here changes the film: it only decides what is on screen.
 * Storage can be missing, blocked or damaged, so every read is checked and every write is guarded.
 */
type Store = Pick<Storage, "getItem" | "setItem">;
const local = (): Store | null => { try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; } };

// ---------------- workspaces ----------------

export type TimelineMode = "hidden" | "strip" | "edit";
export type Layout = { inspector: boolean; timeline: TimelineMode; agent?: boolean };
export type WorkspaceId = "studio" | "cinema" | "editing" | "agent";

export const WORKSPACES: Record<WorkspaceId, { label: string; note: string; layout: Layout }> = {
  studio: { label: tr("Studio"), note: tr("Balanced: the player, the shot panel and the film strip"), layout: { inspector: true, timeline: "strip" } },
  cinema: { label: tr("Cinema"), note: tr("The film first: the side panel and the timeline put away"), layout: { inspector: false, timeline: "hidden" } },
  editing: { label: tr("Editing"), note: tr("The full timeline, with the side panel away"), layout: { inspector: false, timeline: "edit" } },
  agent: { label: tr("Agent Studio"), note: tr("Guided production with milestone approvals"), layout: { inspector: true, timeline: "strip", agent: true } },
};
export const WORKSPACE_IDS = Object.keys(WORKSPACES) as WorkspaceId[];

/** How the timeline is shown, from the two flags that decide it. */
export const timelineMode = (open: boolean, edit: boolean): TimelineMode => (!open ? "hidden" : edit ? "edit" : "strip");

/** The named workspace these panels make, or null when it is the person's own arrangement. Agent Studio is its own screen, so only it is matched when it is open. */
export function activeWorkspace(cur: { inspector: boolean; timeline: TimelineMode; agent: boolean }): WorkspaceId | null {
  if (cur.agent) return "agent";
  return WORKSPACE_IDS.find((id) => { const l = WORKSPACES[id].layout; return !l.agent && l.inspector === cur.inspector && l.timeline === cur.timeline; }) ?? null;
}

export type Saved = { id: string; name: string; layout: Layout };
export const MAX_SAVED = 8;
const WS_KEY = "fc-workspaces";
const cleanLayout = (v: unknown): Layout | null => {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.inspector !== "boolean" || !["hidden", "strip", "edit"].includes(String(o.timeline))) return null;
  const l: Layout = { inspector: o.inspector, timeline: o.timeline as TimelineMode };
  if (o.agent === true) l.agent = true;
  return l;
};
/** The person's saved layouts. Damaged entries are dropped; at most MAX_SAVED are kept. */
export function readSaved(store: Store | null = local()): Saved[] {
  try {
    const raw = JSON.parse(store?.getItem(WS_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const out: Saved[] = [];
    for (const r of raw) { const l = cleanLayout(r?.layout); const name = typeof r?.name === "string" ? r.name.trim().slice(0, 40) : ""; if (l && name && typeof r.id === "string") out.push({ id: r.id, name, layout: l }); }
    return out.slice(0, MAX_SAVED);
  } catch { return []; }
}
function writeSaved(list: Saved[], store: Store | null) { try { store?.setItem(WS_KEY, JSON.stringify(list.slice(0, MAX_SAVED))); } catch { /* remembering is a convenience only */ } }
/** Save the current layout under a name (the same name, in any case, replaces the older one). Returns the new list, or the old one when the name is empty or the list is full. */
export function saveLayout(name: string, layout: Layout, store: Store | null = local()): Saved[] {
  const n = name.trim().slice(0, 40);
  const cur = readSaved(store);
  if (!n) return cur;
  const same = cur.find((s) => s.name.toLowerCase() === n.toLowerCase());
  if (!same && cur.length >= MAX_SAVED) return cur;
  const next = same ? cur.map((s) => (s === same ? { ...s, layout } : s)) : [...cur, { id: `w${Date.now().toString(36)}${cur.length}`, name: n, layout }];
  writeSaved(next, store);
  return next;
}
export function deleteLayout(id: string, store: Store | null = local()): Saved[] {
  const next = readSaved(store).filter((s) => s.id !== id);
  writeSaved(next, store);
  return next;
}

// ---------------- timeline lanes and density ----------------

/** The timeline's lanes, top to bottom. The shots are always shown. Hiding a lane hides only its row: nothing is deleted, muted or stopped. Layers, voices and planned sound exist in Edit only. */
export const LANES = [
  ["scenes", "Scenes"],
  ["soundtrack", "Soundtrack"],
  ["dialogue", "Dialogue"],
  ["layers", tr("Layers (text, pictures, shapes)")],
  ["transitions", tr("Transitions")],
  ["voices", "Voices"],
  ["sound", "Planned sound"],
] as const;
export type LaneId = (typeof LANES)[number][0];
export const ALL_LANES: readonly LaneId[] = LANES.map((l) => l[0]);
export const EDIT_ONLY: readonly LaneId[] = ["layers", "voices", "sound"];
export type Density = "compact" | "standard" | "full" | "custom";
export const DENSITIES: Record<Exclude<Density, "custom">, readonly LaneId[]> = {
  compact: ["scenes"],
  standard: ["scenes", "soundtrack", "dialogue", "transitions", "voices"],
  full: ALL_LANES,
};
export const DENSITY_NOTE: Record<Exclude<Density, "custom">, string> = {
  compact: tr("Scenes and shots only"),
  standard: tr("Adds the soundtrack, dialogue, transitions and voices"),
  full: tr("Every lane, with layers and planned sound"),
};
export const densityLabel = (d: Density) => ({ compact: tr("Compact view"), standard: tr("Standard"), full: tr("Full"), custom: tr("Custom") })[d];

/** Only known lane ids, once each, in the timeline's own order. Anything else is dropped; something that is not a list gives undefined (the caller's default applies). */
export function cleanLanes(v: unknown): LaneId[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const set = new Set(v.filter((x): x is LaneId => (ALL_LANES as readonly unknown[]).includes(x)));
  return ALL_LANES.filter((t) => set.has(t));
}
/** The named density these lanes make, or "custom". */
export function densityOf(lanes: readonly LaneId[]): Density {
  const s = new Set(lanes);
  for (const [name, list] of Object.entries(DENSITIES) as [Exclude<Density, "custom">, readonly LaneId[]][]) if (list.length === s.size && list.every((t) => s.has(t))) return name;
  return "custom";
}
export const toggleLane = (lanes: readonly LaneId[], id: LaneId): LaneId[] => ALL_LANES.filter((t) => (t === id ? !lanes.includes(t) : lanes.includes(t)));

export const SCENES_ROW = 26, SOUNDTRACK_ROW = 58, DIALOGUE_ROW = 28, TRANSITIONS_ROW = 28;
export type LaneSizes = { cut: number; layers: number; voices: number; sound: number };
export type LaneTops = { scenes: number; soundtrack: number; dialogue: number; cut: number; layers: number; shots: number; transitions: number; voices: number; sound: number; total: number };
/**
 * Where each shown row sits, stacked from the top of the timeline. With every lane shown the tops are the ones the timeline always had (6, 32, 90, then 118 for what follows).
 * `z` gives the heights of the rows that vary (0 for a row that is not on screen); a hidden lane takes no room.
 */
export function laneStack(show: readonly LaneId[], z: LaneSizes, cardH: number): LaneTops {
  const on = new Set(show);
  let y = 6;
  const t = { scenes: y, soundtrack: y, dialogue: y, cut: 0, layers: 0, shots: 0, transitions: 0, voices: 0, sound: 0, total: 0 };
  if (on.has("scenes")) y += SCENES_ROW;
  t.soundtrack = y; if (on.has("soundtrack")) y += SOUNDTRACK_ROW;
  t.dialogue = y; if (on.has("dialogue")) y += DIALOGUE_ROW;
  t.cut = y; y += z.cut;
  t.layers = y; y += on.has("layers") && z.layers ? z.layers : 6;
  t.shots = y; y += cardH + 6;
  t.transitions = y; if (on.has("transitions")) y += TRANSITIONS_ROW;
  t.voices = y; if (on.has("voices")) y += z.voices;
  t.sound = y; if (on.has("sound")) y += z.sound;
  t.total = y;
  return t;
}

const LANES_KEY = (dir: string) => `fc-lanes:${String(dir).slice(0, 300)}`;
/** The lanes this film shows. A film with none saved shows every lane (as before), or the compact set if the old Compact switch was on. */
export function readLanes(dir: string, oldCompact = false, store: Store | null = local()): LaneId[] {
  try { const v = cleanLanes(JSON.parse(store?.getItem(LANES_KEY(dir)) ?? "null")); if (v) return v; } catch { /* damaged: the default */ }
  return [...(oldCompact ? DENSITIES.compact : ALL_LANES)];
}
export function writeLanes(dir: string, lanes: readonly LaneId[], store: Store | null = local()): void {
  try { store?.setItem(LANES_KEY(dir), JSON.stringify(cleanLanes([...lanes]) ?? [])); } catch { /* remembering is a convenience only */ }
}

// ---------------- where am I ----------------

export type Near = { prev: string | null; next: string | null; at: number; of: number };
/** The shot before and after this one in the film's order, and its place ("4 of 23"). */
export function neighbours(shots: { id: string }[], id: string): Near {
  const i = shots.findIndex((s) => s.id === id);
  if (i < 0) return { prev: null, next: null, at: 0, of: shots.length };
  return { prev: i > 0 ? shots[i - 1].id : null, next: i < shots.length - 1 ? shots[i + 1].id : null, at: i + 1, of: shots.length };
}
/** The words of the line: Film › Scene 3 › Shot S12. The scene's heading is kept for the tooltip. */
export function shotTrail(shot: { id: string; scene: number }, scene?: { number: number; heading?: string }): { film: string; scene: string; sceneTitle: string; shot: string } {
  return { film: "Film", scene: `Scene ${scene?.number ?? shot.scene}`, sceneTitle: scene?.heading ?? "", shot: `Shot ${shot.id}` };
}

// ---------------- the picture while nothing plays ----------------

export type IdleMedia = { id: string; keyframe?: string | null; preview?: string | null; preview_kind?: string | null };
/**
 * What the player shows when nothing is playing and no shot is under the playhead: the selected shot's picture, or else the first shot that has one, labelled as a preview.
 * Never while playing (a black frame in a playing film is the film), and never a made-up picture: only a keyframe or still the film already has.
 */
export function idlePreview(shots: { id: string }[], media: Map<string, IdleMedia>, selected: string | null, playing: boolean, hasShown: boolean): { id: string; src: string; what: string } | null {
  if (playing || hasShown) return null;
  const pic = (id: string) => { const m = media.get(id); if (!m) return null; if (m.preview && m.preview_kind === "image") return { id, src: m.preview, what: "still" }; return m.keyframe ? { id, src: m.keyframe, what: "keyframe" } : null; };
  return (selected ? pic(selected) : null) ?? shots.map((s) => pic(s.id)).find(Boolean) ?? null;
}
