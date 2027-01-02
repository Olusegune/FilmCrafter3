import { t as tr } from "./i18n";
import { useRef, useState } from "react";
import "./setplan.css";

/* The set seen from above, to take hold of and move. The same file in FilmCrafter and PulseFrame. */

export type PlanItem = { id: string; kind: "person" | "thing" | "camera" | "picture"; name: string; x: number; z: number; turn: number; width: number; depth: number; top?: number; view?: number; steep?: boolean };
export type PlanRoom = { left: number; right: number; front: number; back: number; walls: boolean };
type Spot = { x: number; z: number; turn: number };
type Model = { id: string; name: string; x: number; y: number; z: number; yaw: number; scale?: number; wall?: boolean; visible?: boolean; summary?: { bbox: number[][] } };
type Shown = {
  models?: Model[]; characters?: { id: string; name: string; x: number; z: number; facing: number }[];
  cameras: { id: string; name: string; x: number; z: number; yaw: number; pitch: number; fov: number }[]; assets?: { id: string; name: string; x: number; z: number; width: number }[];
  world?: { bounds: { x: [number, number]; z: [number, number] } };
};

const COLOURS = ["#f08a24", "#8a4fd0", "#28b4c8", "#e85a9a", "#9ccc2c", "#f2d230"];      // as setkit/people.py: a person has the same colour here as in the camera's view
const W = 480, PAD = 26, STEP = 0.05;
const rad = (deg: number) => (deg * Math.PI) / 180;
const snap = (v: number) => Math.round(Math.round(v / STEP) * STEP * 100) / 100;
/** Degrees from -180 up to 180. */
const whole = (deg: number) => { const d = (((deg + 180) % 360) + 360) % 360 - 180; return d === -180 ? 180 : d; };

/** Everything in a set that stands on the plan, lowest first so a basket lies on its table. */
export function planItems(s: Shown): PlanItem[] {
  const things = (s.models ?? []).filter((m) => !m.wall && m.visible !== false).map((m): PlanItem & { low: number } => {
    const [lo, hi] = m.summary?.bbox ?? [[-0.25, 0, -0.25], [0.25, 0.5, 0.25]], k = m.scale ?? 1;
    return { id: m.id, kind: "thing", name: m.name, x: m.x, z: m.z, turn: m.yaw, width: (hi[0] - lo[0]) * k, depth: Math.max(hi[2] - lo[2], 0.08) * k, low: m.y };
  }).sort((a, b) => a.low - b.low || b.width * b.depth - a.width * a.depth);
  return [...(s.assets ?? []).map((a): PlanItem => ({ id: a.id, kind: "picture", name: a.name, x: a.x, z: a.z, turn: 0, width: a.width, depth: 0.06 })), ...things,
    ...s.cameras.map((c): PlanItem => ({ id: c.id, kind: "camera", name: c.name, x: c.x, z: c.z, turn: c.yaw, width: 0.3, depth: 0.3, view: c.fov, steep: Math.abs(c.pitch) > 60 })),
    ...(s.characters ?? []).map((c): PlanItem => ({ id: c.id, kind: "person", name: c.name, x: c.x, z: c.z, turn: c.facing, width: 0.5, depth: 0.4 }))];
}

/** The inside of the room, from its walls; a set without walls is shown by its bounds, or by what stands in it. */
export function planRoom(s: Shown): PlanRoom {
  const walls = (s.models ?? []).filter((m) => m.wall), all = planItems(s);
  if (walls.length >= 3) { const x = walls.map((m) => m.x), z = walls.map((m) => m.z); return { left: Math.min(...x), right: Math.max(...x), front: Math.min(...z), back: Math.max(...z), walls: true }; }
  if (s.world) return { left: s.world.bounds.x[0], right: s.world.bounds.x[1], front: s.world.bounds.z[0], back: s.world.bounds.z[1], walls: false };
  return { left: Math.min(-3, ...all.map((i) => i.x - 1)), right: Math.max(3, ...all.map((i) => i.x + 1)), front: Math.min(0, ...all.map((i) => i.z - 1)), back: Math.max(6, ...all.map((i) => i.z + 1)), walls: false };
}

export function SetPlan({ items, ghosts, room, selected, disabled, onSelect, onPut }: {
  items: PlanItem[]; ghosts?: PlanItem[]; room: PlanRoom; selected: string; disabled: boolean; onSelect: (i: PlanItem) => void; onPut: (i: PlanItem, to: { x: number; z: number } | { turn: number }) => Promise<unknown>;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [held, setHeld] = useState<(Spot & { id: string; mode: "move" | "turn"; dx: number; dz: number; moved: boolean }) | null>(null);      // what is under the pointer, until the set says where it now is
  const k = (W - 2 * PAD) / Math.max(room.right - room.left, 0.5), H = Math.min(420, (room.back - room.front) * k + 2 * PAD);
  const s = Math.min(k, (H - 2 * PAD) / Math.max(room.back - room.front, 0.5)), off = (W - (room.right - room.left) * s) / 2;
  const px = (x: number) => off + (x - room.left) * s, py = (z: number) => H - PAD - (z - room.front) * s;
  const metres = (e: React.PointerEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect(), f = r.width ? W / r.width : 1;
    return [room.left + ((e.clientX - r.left) * f - off) / s, room.front + (H - PAD - (e.clientY - r.top) * f) / s];
  };
  const inside = (x: number, z: number) => room.walls ? { x: Math.min(room.right, Math.max(room.left, x)), z: Math.min(room.back, Math.max(room.front, z)) } : { x, z };
  const at = (i: PlanItem): PlanItem => (held?.id === i.id ? { ...i, x: held.x, z: held.z, turn: held.turn } : i);
  const put = (i: PlanItem, to: { x: number; z: number } | { turn: number }) => { if (!disabled) void onPut(i, to).finally(() => setHeld(null)); else setHeld(null); };
  // the way an item's front points: people and things face down the plan at no turn, a camera up it
  const ahead = (i: PlanItem, far: number): [number, number] => { const a = rad(i.turn), up = i.kind === "camera" ? 1 : -1; return [px(i.x) + up * Math.sin(a) * far, py(i.z) - up * Math.cos(a) * far]; };

  const grab = (e: React.PointerEvent, i: PlanItem, mode: "move" | "turn") => {
    e.stopPropagation();
    if (e.button > 0) return;
    if (disabled) { onSelect(i); return; }
    const [x, z] = metres(e);      // choosing it waits until it is let go: its number boxes make the window grow, which would slide the plan under the pointer
    try { svg.current?.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ }
    setHeld({ id: i.id, mode, x: i.x, z: i.z, turn: i.turn, dx: x - i.x, dz: z - i.z, moved: false });
  };
  const drag = (e: React.PointerEvent) => {
    if (!held || disabled) return;
    const [x, z] = metres(e), i = items.find((n) => n.id === held.id);
    if (!i) return;
    if (held.mode === "move") {
      const to = inside(snap(x - held.dx), snap(z - held.dz));
      if (held.moved || Math.hypot(to.x - i.x, to.z - i.z) > 0.04) setHeld({ ...held, ...to, moved: true });
    } else {
      const way = i.kind === "camera" ? 1 : -1;
      setHeld({ ...held, turn: whole(Math.round((Math.atan2(way * (x - i.x), way * (z - i.z)) * 180) / Math.PI / 5) * 5), moved: true });
    }
  };
  const drop = () => {
    if (!held) return;
    const i = items.find((n) => n.id === held.id);
    if (i) onSelect(i);
    if (!i || !held.moved) { setHeld(null); return; }
    put(i, held.mode === "move" ? { x: held.x, z: held.z } : { turn: held.turn });
  };
  const key = (e: React.KeyboardEvent, i: PlanItem) => {
    const far = e.shiftKey ? 0.5 : 0.1, way = ({ ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, far], ArrowDown: [0, -far] } as Record<string, [number, number]>)[e.key];
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(i); return; }
    if (disabled || (!way && !(i.kind !== "picture" && "[]".includes(e.key)))) return;
    e.preventDefault();
    onSelect(i);
    put(i, way ? inside(snap(i.x + way[0]), snap(i.z + way[1])) : { turn: whole(i.turn + (e.key === "[" ? 15 : -15)) });
  };
  const people = items.filter((i) => i.kind === "person").map((i) => i.id);
  const body = (i: PlanItem, n: number) => {
    const spin = `translate(${px(i.x)} ${py(i.z)}) rotate(${i.kind === "camera" ? i.turn : -i.turn})`;
    if (i.kind === "camera") {
      const half = rad((i.view ?? 50) / 2), far = 1.6 * s;
      return <g transform={`translate(${px(i.x)} ${py(i.z)}) rotate(${i.turn})`}>{!i.steep && <path className="sp-wedge" d={`M0 0 L${-Math.tan(half) * far} ${-far} L${Math.tan(half) * far} ${-far} Z`} />}<circle className="sp-camera" r={8} /><path className="sp-lens" d="M-3 -3 L0 -7 L3 -3 Z" /></g>;
    }
    if (i.kind === "person") return <g transform={spin}><ellipse rx={Math.max(9, 0.25 * s)} ry={Math.max(7, 0.17 * s)} style={{ fill: COLOURS[Math.max(0, n) % COLOURS.length] }} /><circle className="sp-head" r={Math.max(4.5, 0.11 * s)} /><path className="sp-nose" d={`M-4 ${Math.max(7, 0.17 * s)} L0 ${Math.max(7, 0.17 * s) + 7} L4 ${Math.max(7, 0.17 * s)} Z`} /></g>;
    const w = Math.max(6, i.width * s), h = Math.max(5, i.depth * s);
    return <g transform={spin}><rect x={-w / 2} y={-h / 2} width={w} height={h} rx={3} />{i.kind === "thing" && <path className="sp-front" d={`M${-w / 4} ${h / 2} L${w / 4} ${h / 2}`} />}</g>;
  };
  const chosen = items.find((i) => i.id === selected), now = chosen && at(chosen);
  const grip = now && now.kind !== "picture" ? ahead(now, Math.max(now.depth / 2 * s, 12) + 24) : null;

  return <div className="set-plan">
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={tr("Floor plan")} onPointerMove={drag} onPointerUp={drop} onPointerCancel={() => setHeld(null)}>
      <rect className={`sp-room ${room.walls ? "walls" : ""}`} x={px(room.left)} y={py(room.back)} width={(room.right - room.left) * s} height={(room.back - room.front) * s} />
      <text className="sp-side" x={W / 2} y={PAD - 10}>{tr("Back")}</text><text className="sp-side" x={W / 2} y={H - 9}>{tr("Front")}</text>
      {items.map((raw) => { const i = at(raw); const dim = ghosts && !ghosts.some((g) => g.id === i.id && g.x === i.x && g.z === i.z && g.turn === i.turn);
        return <g key={i.id} data-testid={`plan-${i.id}`} className={`sp-item ${i.kind}${i.id === (held?.id ?? selected) ? " on" : ""}${dim ? " going" : ""}`} role="button" tabIndex={0} aria-pressed={i.id === selected}
                  aria-label={tr("{name}: {x} m across, {z} m deep", { name: i.name, x: Math.round(i.x * 100) / 100, z: Math.round(i.z * 100) / 100 })} onPointerDown={(e) => grab(e, raw, "move")} onKeyDown={(e) => key(e, raw)}>
          {body(i, people.indexOf(i.id))}<title>{i.name}</title></g>; })}
      {ghosts?.filter((g) => !items.some((i) => i.id === g.id && i.x === g.x && i.z === g.z && i.turn === g.turn)).map((g) => <g key={`g-${g.id}`} className={`sp-item ghost ${g.kind}`} data-testid={`ghost-${g.id}`}>
        {body(g, people.includes(g.id) ? people.indexOf(g.id) : people.length)}<text className="sp-name" x={px(g.x)} y={py(g.z) - 16}>{g.name}</text></g>)}
      {items.map(at).filter((i) => i.id === (held?.id ?? selected) || i.kind === "person").map((i) => <text key={`n-${i.id}`} className="sp-name" x={px(i.x)} y={py(i.z) - Math.max(14, (i.depth / 2) * s + 6)}>{i.name}</text>)}
      {grip && !disabled && !ghosts && <g className="sp-grip" data-testid="plan-turn" onPointerDown={(e) => grab(e, chosen!, "turn")}>
        <line x1={px(now!.x)} y1={py(now!.z)} x2={grip[0]} y2={grip[1]} /><circle cx={grip[0]} cy={grip[1]} r={7} /><title>{tr("Drag to turn {name}", { name: now!.name })}</title></g>}
    </svg>
    <p className="dim">{tr("Drag anything to move it, and the round handle to turn it. Or use the arrow keys, and [ and ] to turn.")}</p>
  </div>;
}
