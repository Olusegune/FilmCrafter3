import { t as tr } from "./i18n";
import { useState } from "react";
import { api, errorText, type WlSet } from "./api";

type Wall = "none" | "back" | "left" | "right" | "front";
type Place = "left" | "middle" | "right";
type Kind = "table" | "chair" | "armchair" | "sofa" | "bed" | "box" | "item";
type Piece = { id: number; kind: Kind; name: string; across: number; depth: number; lift: number; turn: number; colour: string };

const KINDS: [Kind, string, string][] = [["table", "Table", "#82522f"], ["chair", "Chair", "#3a7a56"], ["armchair", "Armchair", "#358056"], ["sofa", "Sofa", "#6b5b95"], ["bed", "Bed", "#b9c4d6"], ["box", "Box or cupboard", "#a8763e"], ["item", "Small thing", "#c82222"]];
const WALLS: [Wall, string][] = [["none", "None"], ["back", "Back wall"], ["left", "Left wall"], ["right", "Right wall"], ["front", "Front wall"]];
const PLACES: [Place, string][] = [["left", "Left"], ["middle", "Middle"], ["right", "Right"]];
const MAX_PIECES = 20;

/** A 3D room made from a few measurements, so a shot can be seen from any side of it. Free and local; the engine checks every value. */
export function BoxRoom({ dir, disabled, onMade }: { dir: string; disabled?: boolean; onMade: (s: WlSet) => void }) {
  const [name, setName] = useState("");
  const [size, setSize] = useState({ width: 6, depth: 6, height: 3 });
  const [colours, setColours] = useState({ wall_colour: "#e7d6b8", floor_colour: "#9a7452" });
  const [door, setDoor] = useState<{ wall: Wall; place: Place; colour: string }>({ wall: "back", place: "right", colour: "#285aa8" });
  const [win, setWin] = useState<{ wall: Wall; place: Place }>({ wall: "back", place: "left" });
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const num = (label: string, value: number, step: number, on: (v: number) => void) => (
    <label className="dim">{label}{" "}<input className="text-input" type="number" step={step} aria-label={label} value={value} style={{ width: 80 }} onChange={(e) => on(Number(e.target.value))} /></label>);
  const colour = (label: string, value: string, on: (v: string) => void) => <label className="dim">{label}{" "}<input type="color" aria-label={label} value={value} onChange={(e) => on(e.target.value)} /></label>;
  const pick = <T extends string>(label: string, value: T, options: [T, string][], on: (v: T) => void) => (
    <label className="dim">{label}{" "}<select className="text-input" aria-label={label} value={value} onChange={(e) => on(e.target.value as T)}>{options.map(([k, l]) => <option key={k} value={k}>{tr(l)}</option>)}</select></label>);
  const change = (id: number, x: Partial<Piece>) => setPieces((p) => p.map((q) => (q.id === id ? { ...q, ...x } : q)));
  const add = (kind: Kind) => setPieces((p) => {
    const n = p.length, id = n ? p[n - 1].id + 1 : 1;
    return [...p, { id, kind, name: "", lift: 0, across: [0, -1.5, 1.5][n % 3], depth: Math.max(1, Math.round((size.depth * [0.65, 0.5, 0.35][Math.floor(n / 3) % 3]) * 10) / 10), turn: 0, colour: KINDS.find((k) => k[0] === kind)![2] }];
  });

  const make = async () => {
    setBusy(true); setErr("");
    try {
      const made = await api.worldlock<WlSet>("box_room", dir, {
        name, ...size, ...colours,
        door: door.wall === "none" ? null : door, window: win.wall === "none" ? null : win,
        pieces: pieces.map((p) => ({ kind: p.kind, name: p.name, lift: p.lift, across: p.across, depth: p.depth, turn: p.turn, colour: p.colour })),
      });
      onMade(made);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };

  return (
    <details className="ss-heard">
      <summary>{tr("Make a box room")}</summary>
      <p className="dim">{tr("A plain 3D room from a few measurements, with cameras at the front, on each side, opposite and above. A shot can then be seen from any of them. The shapes only say where things are: the picture model paints them. Free.")}</p>
      {err && <p className="ss-warn" role="alert">{err}</p>}
      <div className="sm-row"><input className="text-input" placeholder={tr("Name the room")} aria-label={tr("Room name")} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        {num(tr("Room width (m)"), size.width, 0.5, (width) => setSize({ ...size, width }))}
        {num(tr("Room depth (m)"), size.depth, 0.5, (depth) => setSize({ ...size, depth }))}
        {num(tr("Room height (m)"), size.height, 0.1, (height) => setSize({ ...size, height }))}
        {colour(tr("Wall colour"), colours.wall_colour, (wall_colour) => setColours({ ...colours, wall_colour }))}
        {colour(tr("Floor colour"), colours.floor_colour, (floor_colour) => setColours({ ...colours, floor_colour }))}</div>
      <div className="sm-row">{pick(tr("Door on"), door.wall, WALLS, (wall) => setDoor({ ...door, wall }))}
        {pick(tr("Door position"), door.place, PLACES, (place) => setDoor({ ...door, place }))}
        {colour(tr("Door colour"), door.colour, (c) => setDoor({ ...door, colour: c }))}</div>
      <div className="sm-row">{pick(tr("Window on"), win.wall, WALLS, (wall) => setWin({ ...win, wall }))}
        {pick(tr("Window position"), win.place, PLACES, (place) => setWin({ ...win, place }))}</div>
      {pieces.map((p, i) => (
        <div key={p.id} className="sm-row" role="group" aria-label={tr("Furniture {n}", { n: i + 1 })}><b>{tr(KINDS.find((k) => k[0] === p.kind)![1])}</b>
          <input className="text-input" placeholder={tr("Name, e.g. Red basket")} aria-label={tr("Furniture name")} value={p.name} maxLength={60} style={{ width: 170 }} onChange={(e) => change(p.id, { name: e.target.value })} />
          {num(tr("Across (m)"), p.across, 0.1, (across) => change(p.id, { across }))}
          {num(tr("Depth (m)"), p.depth, 0.1, (depth) => change(p.id, { depth }))}
          {num(tr("Off the floor (m)"), p.lift, 0.1, (lift) => change(p.id, { lift }))}
          {num(tr("Turn (°)"), p.turn, 15, (turn) => change(p.id, { turn }))}
          {colour(tr("Colour"), p.colour, (c) => change(p.id, { colour: c }))}
          <button className="btn sm ghost" onClick={() => setPieces((q) => q.filter((x) => x.id !== p.id))}>{tr("Remove")}</button></div>))}
      <div className="sm-row">
        <select className="text-input" aria-label={tr("Add furniture")} value="" disabled={pieces.length >= MAX_PIECES} onChange={(e) => { if (e.target.value) add(e.target.value as Kind); }}>
          <option value="">{tr("Add furniture…")}</option>{KINDS.map(([k, l]) => <option key={k} value={k}>{tr(l)}</option>)}</select>
        <button className="btn sm" disabled={disabled || busy} onClick={() => void make()}>{tr("Make the room")}</button></div>
      <p className="dim">{tr("Across is measured from the middle of the room, depth from the front wall. Give a thing a name so a story event can move it later.")}</p>
    </details>
  );
}
