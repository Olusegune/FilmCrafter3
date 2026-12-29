import { t } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { api, errorText, type BlockingPlanData, type BlockingView, type SceneMapData } from "./api";
import { ask } from "./ask";
import { ROOM, along, bearing, clampRoom, coneEdges, initials, lineThrough, norm360, round1, toRoom, type Pt } from "./blockingMath";

type Drag = { kind: "person" | "face" | "cam" | "aim" | "prop"; i: number } | null;
const COLOURS = ["#e8b45c", "#64b7ff", "#5fd49a", "#f08ab6", "#b79cff", "#ff9b6b"];

/**
 * The floor plan of a shot: where each person stands and which way they face, where the camera is and what it looks at, the line between the first two people (the camera should stay on one
 * side of it), and the other shots of the scene as small ghost cameras. Drag anything. What it says, as the camera sees it, is added to the shot's prompts.
 */
export function BlockingPlan({ dir, shot, locked, plan, onSaved }: { dir: string; shot: string; locked: boolean; plan: BlockingPlanData | null; onSaved: (patch: Record<string, unknown>) => Promise<void> }) {
  const [view, setView] = useState<BlockingView | null>(null);
  const [draft, setDraft] = useState<BlockingPlanData | null>(plan);
  const [drag, setDrag] = useState<Drag>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [hereOnly, setHereOnly] = useState(false);
  const svg = useRef<SVGSVGElement | null>(null);

  const load = (mode: "get" | "suggest" | "carry" = "get") => api.shots<BlockingView>("blocking", dir, { id: shot, mode }).then((r) => { setView(r); return r; });
  useEffect(() => { setDraft(plan); setErr(""); load().then((r) => { if (r?.map) setDraft(r.plan); }).catch((e) => setErr(errorText(e))); }, [shot, plan && JSON.stringify(plan)]);      // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (next: BlockingPlanData | null) => {
    setErr("");
    try { await onSaved({ plan: next }); const r = await load(); if (r?.map) setDraft(r.plan); } catch (e) { setErr(errorText(e)); }
  };
  /** The scene map is shared by every shot of the scene: map_draft makes one, map_save changes it, map_clear gives each shot its own plan back. */
  const changeMap = async (mode: "map_draft" | "map_save" | "map_clear", next?: SceneMapData) => {
    if (locked) return;
    setErr("");
    try { const r = await api.shots<BlockingView>("blocking", dir, { id: shot, mode, ...(next ? { map: next } : {}) }); setView(r); setDraft(r.plan); } catch (e) { setErr(errorText(e)); }
  };
  const map = view?.map ?? null;
  const shown = draft?.people ?? (map ? view?.stands ?? [] : []);
  /** A person was put somewhere new: on the scene's map, or (from this shot on) as this shot's movement. */
  const commitPerson = (p: BlockingPlanData["people"][number]) => {
    if (!map) { if (draft) void save(draft); return; }
    if (draft?.camera && (hereOnly || view?.moved?.[p.name])) void save({ ...draft, moves: [...(draft.moves ?? []).filter((m) => m.name !== p.name), p] });
    else void changeMap("map_save", { ...map, people: map.people.map((m) => (m.name === p.name ? p : m)) });
  };
  const suggest = async (mode: "suggest" | "carry") => {
    if (locked) return;
    if (draft && !await ask(mode === "carry" ? t("Use the same floor as the shot before? Where you put people and the camera in this shot is replaced.") : t("Replace this plan with a suggested layout? Where you put people and the camera is replaced."), { ok: t("Replace") })) return;
    setBusy(true);
    try { const r = await load(mode); if (r.suggested) { setDraft(r.suggested); await save(r.suggested); } } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };

  const point = (e: React.PointerEvent): Pt => toRoom(e.clientX, e.clientY, svg.current!.getBoundingClientRect());
  const start = (kind: NonNullable<Drag>["kind"], i: number) => (e: React.PointerEvent) => {
    if (locked || !(draft || map)) return;
    e.preventDefault();
    try { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); } catch { /* a pointer that cannot be captured still drags while it moves over the plan */ }
    setDrag({ kind, i });
  };
  const move = (e: React.PointerEvent) => {
    if (!drag || !(draft || map)) return;
    const p = point(e);
    const d: BlockingPlanData = JSON.parse(JSON.stringify(draft ?? { people: shown, props: map!.props, camera: null }));
    if (drag.kind === "person") Object.assign(d.people[drag.i], clampRoom(p));
    else if (drag.kind === "prop") Object.assign(d.props[drag.i], clampRoom(p));
    else if (drag.kind === "face") d.people[drag.i].facing = round1(bearing(d.people[drag.i], p));
    else if (drag.kind === "cam" && d.camera) Object.assign(d.camera, clampRoom(p));
    else if (drag.kind === "aim" && d.camera) d.camera.aim = round1(bearing(d.camera, p));
    setDraft(d);
  };
  const end = () => {
    if (drag && draft) {
      if (drag.kind === "person" || drag.kind === "face") commitPerson(draft.people[drag.i]);
      else if (drag.kind === "prop" && map) void changeMap("map_save", { ...map, props: draft.props });
      else void save(draft);
    }
    setDrag(null);
  };
  const setFov = (fov: number) => { if (!draft?.camera || locked) return; const d = { ...draft, camera: { ...draft.camera, fov } }; setDraft(d); void save(d); };
  const turn = (i: number, by: number) => {
    if (locked || !shown[i]) return;
    const p = { ...shown[i], facing: norm360(shown[i].facing + by) };
    if (map) commitPerson(p);
    else if (draft) { const d = { ...draft, people: draft.people.map((q, j) => (j === i ? p : q)) }; setDraft(d); void save(d); }
  };

  const people = shown;
  const absent = map ? map.people.filter((p) => !people.some((q) => q.name === p.name)) : [];
  const cam = draft?.camera ?? null;
  const ends = map ? map.line.map((n) => people.find((p) => p.name === n) ?? absent.find((p) => p.name === n)).filter((p) => !!p) : people.slice(0, 2);
  const line = ends.length === 2 ? lineThrough(ends[0]!, ends[1]!) : null;
  const cone = cam ? coneEdges(cam, cam.aim, cam.fov, 46) : null;
  const here = view?.crossings.find((x) => x.shot === shot);
  const ghosts = (view?.scene_shots ?? []).filter((s) => s.id !== shot && s.plan?.camera);

  return (
    <div className="bp">
      <div className="bp-bar">
        <button className="btn sm" disabled={locked || busy} onClick={() => suggest("suggest")}>{t("Suggest a layout")}</button>
        {view?.has_previous && !map && <button className="btn ghost sm" disabled={locked || busy} onClick={() => suggest("carry")}>{t("Same floor as the shot before")}</button>}
        {draft && <button className="btn ghost sm" disabled={locked || busy} onClick={async () => { if (await ask(t("Clear this shot's blocking plan?"), { ok: t("Clear") })) { setDraft(null); await save(null); } }}>{t("Clear")}</button>}
        {view && !map && <button className="btn ghost sm" disabled={locked || busy} onClick={() => changeMap("map_draft")}>{t("Make a scene map")}</button>}
        <span className="dim">{locked ? t("This shot's storyboard is locked, so its blocking is fixed. Unlock it to change the plan.") : t("A top-down view, as if from the ceiling. Drag people, the camera and the arrows.")}</span>
      </div>
      {map && <div className="bp-bar bp-scene">
        <b>{t("Scene map")}</b>
        <label className="field"><span>{t("Moving people changes")}</span>
          <select className="text-input" value={hereOnly ? "here" : "scene"} disabled={locked || !draft?.camera} onChange={(e) => setHereOnly(e.target.value === "here")}>
            <option value="scene">{t("The whole scene")}</option>
            <option value="here">{t("From this shot on")}</option>
          </select></label>
        {map.line.length === 2 && [0, 1].map((k) => <label key={k} className="field"><span>{k ? t("and") : t("Line of action between")}</span>
          <select className="text-input" value={map.line[k]} disabled={locked} onChange={(e) => changeMap("map_save", { ...map, line: k ? [map.line[0], e.target.value] : [e.target.value, map.line[1]] })}>
            {map.people.filter((p) => p.name !== map.line[1 - k]).map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
          </select></label>)}
        {!!draft?.moves?.length && <button className="btn ghost sm" disabled={locked} onClick={() => save({ ...draft, moves: [] })}>{t("Undo this shot's moves")}</button>}
        <button className="btn ghost sm" disabled={locked} onClick={async () => { if (await ask(t("Remove this scene's map? Each shot keeps the layout it shows now, as its own plan."), { ok: t("Remove") })) await changeMap("map_clear"); }}>{t("Remove the map")}</button>
      </div>}
      {err && <p className="error-text" role="alert">{err}</p>}
      <svg ref={svg} className={`bp-room ${locked ? "locked" : ""}`} viewBox={`0 0 ${ROOM.w} ${ROOM.h}`} role="img" aria-label={t("Top-down blocking plan of this shot")}
           onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <defs><pattern id="bp-grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="rgba(244,247,250,0.06)" strokeWidth="0.25" /></pattern></defs>
        <rect x="0" y="0" width={ROOM.w} height={ROOM.h} fill="url(#bp-grid)" />
        <text x="50" y="5" className="bp-note" textAnchor="middle">{t("far wall")}</text>
        <text x="50" y={ROOM.h - 1.6} className="bp-note" textAnchor="middle">{t("near wall (the audience side)")}</text>
        {line && <line x1={line[0].x} y1={line[0].y} x2={line[1].x} y2={line[1].y} className={`bp-line ${here ? "cross" : ""}`} />}
        {ghosts.map((g) => <g key={g.id} className="bp-ghost"><circle cx={g.plan!.camera!.x} cy={g.plan!.camera!.y} r="1.8" /><text x={g.plan!.camera!.x + 2.6} y={g.plan!.camera!.y + 1}>{g.id.replace(/^S0*/, "")}</text></g>)}
        {cone && cam && <polygon points={`${cam.x},${cam.y} ${cone[0].x},${cone[0].y} ${cone[1].x},${cone[1].y}`} className="bp-cone" />}
        {(draft?.props ?? []).map((p, i) => <g key={p.name + i} onPointerDown={start("prop", i)} className="bp-prop"><rect x={p.x - 2} y={p.y - 2} width="4" height="4" rx="0.6" /><text x={p.x} y={p.y + 5.6} textAnchor="middle">{p.name}</text></g>)}
        {absent.map((p) => <g key={"off" + p.name} className="bp-ghost"><circle cx={p.x} cy={p.y} r="3.6" /><text x={p.x} y={p.y - 5.2} textAnchor="middle">{t("{name} (not in this shot)", { name: p.name })}</text></g>)}
        {people.map((p, i) => {
          const tip = along(p, p.facing, 8.5);
          const c = COLOURS[i % COLOURS.length];
          return (
            <g key={p.name} className="bp-person">
              <line x1={p.x} y1={p.y} x2={tip.x} y2={tip.y} stroke={c} strokeWidth="0.6" />
              <circle cx={tip.x} cy={tip.y} r="1.6" fill={c} className="bp-handle" onPointerDown={start("face", i)} onDoubleClick={() => turn(i, 180)}><title>{t("Drag to turn {name}; double-click to turn around", { name: p.name })}</title></circle>
              <circle cx={p.x} cy={p.y} r="3.6" fill="#10131a" stroke={c} strokeWidth="0.8" className="bp-dot" onPointerDown={start("person", i)} />
              <text x={p.x} y={p.y + 1.3} textAnchor="middle" className="bp-init" pointerEvents="none">{initials(p.name)}</text>
              <text x={p.x} y={p.y - 5.2} textAnchor="middle" className="bp-name" pointerEvents="none">{p.name}</text>
            </g>);
        })}
        {cam && (() => {
          const tip = along(cam, cam.aim, 11);
          return (
            <g className="bp-cam">
              <line x1={cam.x} y1={cam.y} x2={tip.x} y2={tip.y} stroke="#e8b45c" strokeWidth="0.5" strokeDasharray="1 1" />
              <circle cx={tip.x} cy={tip.y} r="1.6" fill="#e8b45c" className="bp-handle" onPointerDown={start("aim", 0)}><title>{t("Drag to aim the camera")}</title></circle>
              <g transform={`translate(${cam.x} ${cam.y}) rotate(${cam.aim})`} onPointerDown={start("cam", 0)} className="bp-camicon"><rect x="-3.4" y="-2.4" width="5" height="4.8" rx="0.8" /><path d="M1.6 -1.6 L4.6 -3 L4.6 3 L1.6 1.6 Z" /></g>
            </g>);
        })()}
        {!draft && !map && <g><rect x="22" y="26" width="56" height="18" rx="1" className="bp-empty" /><text x="50" y="35.5" textAnchor="middle" className="bp-emptytext">{t("No plan yet. Press “Suggest a layout”.")}</text></g>}
      </svg>
      <div className="bp-side">
        {cam && <label className="field"><span>{t("Lens width of view: {n}°", { n: Math.round(cam.fov) })}</span>
          <input type="range" min="15" max="100" value={cam.fov} disabled={locked} onChange={(e) => setDraft({ ...draft!, camera: { ...cam, fov: Number(e.target.value) } })} onPointerUp={(e) => setFov(Number((e.target as HTMLInputElement).value))} onKeyUp={(e) => setFov(Number((e.target as HTMLInputElement).value))} />
          <span className="dim">{t("Narrow is a close, long lens; wide takes in the room.")}</span></label>}
        {here && <div className="bp-warn" role="status"><b>{t("The camera crossed the line.")}</b> {here.message} <span className="dim">{here.fix}</span></div>}
        <div className="bp-words"><span className="dim">{t("What this adds to the prompt, as the camera sees it")}</span>
          <p>{view?.text || (draft ? t("Nobody is in the camera's view yet. Aim the camera at the people.") : t("Nothing yet."))}</p></div>
      </div>
    </div>
  );
}
