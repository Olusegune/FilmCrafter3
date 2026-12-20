import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, errorText, type ActionPlan, type WalkCycleList } from "./api";

/**
 * The walk-cycle library: draw a loop once, use it on any beat. Using one replaces only the drawings of the beat you are on, with the loop repeated to fill it. Free: nothing is rendered or sent.
 */
export function WalkCycles({ dir, plan, beat, disabled, show, run }: { dir: string; plan: ActionPlan; beat: number; disabled: boolean; show: (p: ActionPlan) => void; run: (fn: () => Promise<void>) => Promise<void> }) {
  const [lib, setLib] = useState<WalkCycleList | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("Walk");
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");
  const load = () => api.filmWalkCycles("list", dir).then(setLib).catch((e) => setErr(errorText(e)));
  useEffect(() => { void load(); }, [dir]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function add() {
    setErr("");
    const files = await open({ multiple: true, filters: [{ name: "Drawings", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    if (!Array.isArray(files) || !files.length) return;
    const ordered = [...files].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    try { await api.filmWalkCycles("add", dir, { name, kind, files: ordered }); setName(""); await load(); } catch (e) { setErr(errorText(e)); }
  }
  const chosen = pick || lib?.cycles[0]?.id || "";
  return (
    <details className="wc" aria-label="Walk cycles">
      <summary>Walk cycles{lib && lib.cycles.length ? ` · ${lib.cycles.length}` : ""}</summary>
      <p className="dim">A loop of drawings you keep in this film. Use one on a beat and the beat's drawings become the loop, repeated to fill it. Nothing is rendered or sent.</p>
      {err && <p className="error-text" role="alert">{err}</p>}
      {lib && lib.cycles.length > 0 && <div className="cv-actions">
        <label>Cycle <select className="text-input" value={chosen} onChange={(e) => setPick(e.target.value)} aria-label="Cycle to use">{lib.cycles.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.kind}, {c.frames.length} drawings)</option>)}</select></label>
        <button className="btn sm" disabled={disabled || !chosen} onClick={() => void run(async () => { show(await api.filmWalkCycles<ActionPlan>("use", dir, { plan: plan.id, revision: plan.revision, n: beat, id: chosen })); })}>Use on beat {beat}</button>
        <button className="btn ghost sm" onClick={() => void (async () => { setErr(""); try { await api.filmWalkCycles("remove", dir, { id: chosen }); setPick(""); await load(); } catch (e) { setErr(errorText(e)); } })()}>Remove from library</button>
      </div>}
      <div className="cv-actions">
        <label>Name <input className="text-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-label="Cycle name" /></label>
        <label>Kind <select className="text-input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Cycle kind">{(lib?.kinds ?? ["Walk"]).map((k) => <option key={k}>{k}</option>)}</select></label>
        <button className="btn sm" disabled={!name.trim()} onClick={() => void add()}>Add a cycle from drawings…</button>
        {!name.trim() && <span className="dim">Give the cycle a name first, then choose its drawings in order.</span>}
      </div>
    </details>
  );
}
