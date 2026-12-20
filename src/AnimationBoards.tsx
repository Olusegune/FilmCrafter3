import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { api, errorText, type ActionPlan } from "./api";

type Props = {
  dir: string;
  plan: ActionPlan;
  busy: boolean;
  change: (p: ActionPlan) => void;
  working: (s: string) => void;
  report: (s: string) => void;
};

export function AnimationBoards({ dir, plan, busy, change, working, report }: Props) {
  const [paths, setPaths] = useState<string[][]>(() => plan.beats.map(() => []));
  const [movie, setMovie] = useState("");
  const [selected, select] = useState(0);
  const beat = plan.beats[selected];
  const [draft, setDraft] = useState(beat);
  const dirty = draft !== beat;
  const applied = plan.status === "applied";
  const valid = Number.isInteger(draft.frames) && (draft.frames ?? 0) >= 1 && (draft.frames ?? 0) <= 720 && !!draft.text.trim();
  const run = async (fn: () => Promise<void>) => {
    working("boards"); report("");
    try { await fn(); } catch (e) { report(errorText(e)); }
    finally { working(""); }
  };
  function show(p: ActionPlan) {
    change(p); setDraft(p.beats[selected]); setMovie("");
  }
  async function pick() {
    const files = await open({ multiple: true, filters: [{ name: "Drawings", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    if (!files?.length) return;
    if (files.length > 48) throw Error("Select at most 48 drawings for each beat.");
    const ordered = [...files].sort((a,b) => a.localeCompare(b, undefined, { numeric: true }));
    setPaths(paths.map((v,i) => i === selected ? ordered : v)); setMovie("");
  }
  const base = { id: plan.id, revision: plan.revision };
  return <section aria-label="Animation exposure sheet">
    <p><b>{plan.look} · {plan.cut}</b> — {plan.totalFrames} frames at 24 fps. Board timing is independent of generated film shots.</p>
    <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
      {plan.beats.map((b,i) => <button key={b.n} className={i === selected ? "btn primary sm" : "btn sm"}
        disabled={busy || dirty} aria-pressed={i === selected} onClick={() => { select(i); setDraft(b); }}>
        {b.n} · {b.title} · {b.frames}f{paths[i].length ? " ✓" : ""}</button>)}
    </div>
    <fieldset disabled={busy} style={{border:"none",margin:"12px 0",padding:0}}>
      <b>Frame {beat.startFrame} · {beat.framing} · {beat.movement}</b>
      <textarea aria-label="Pose and action" className="text-input" rows={3} disabled={applied} value={draft.text}
        onChange={e => setDraft({...draft,text:e.target.value})}/>
      <div className="ac-grid">
        <label className="field">Frames<input className="text-input" type="number" min={1} max={720} disabled={applied} value={draft.frames ?? ""}
          onChange={e => setDraft({...draft,frames:Number(e.target.value)})}/></label>
        <label className="field">Exposure<select className="text-input" disabled={applied} value={draft.exposure}
          onChange={e => setDraft({...draft,exposure:Number(e.target.value)})}>
          {[1,2,3].map(x => <option key={x} value={x}>On {x}s</option>)}</select></label>
        <label className="field">Sound cue<input className="text-input" disabled={applied} value={draft.sound} onChange={e => setDraft({...draft,sound:e.target.value})}/></label>
      </div>
      {dirty && <div className="cv-actions">
        <button className="btn primary" disabled={!valid} onClick={() => void run(async () => {
          show(await api.filmChoreography("update",dir,{...base,beats:[{n:beat.n,text:draft.text,sound:draft.sound,frames:draft.frames,exposure:draft.exposure}]}));
        })}>Save beat</button>
        <button className="btn" onClick={() => setDraft(beat)}>Discard</button></div>}
      <p className="why">Attach local drawings for a silent animatic. Files play in numeric filename order, then hold the last drawing. Reattach after closing.</p>
      <div className="cv-actions">
        <button className="btn" onClick={() => void run(pick)}>Choose drawings · {paths[selected].length}</button>
        <button className="btn" disabled={dirty || paths.some(p => !p.length)} onClick={() => void run(async () => {
          const result = await api.filmChoreography<{path:string}>("boards",dir,{...base,drawings:paths});
          setMovie(result.path);
        })}>Export boards · 540p</button>
        {movie && <button className="link" onClick={() => void run(async () => {await revealItemInDir(movie);})}>Show MP4</button>}
      </div>
      {movie && <video controls preload="metadata" src={api.mediaUrl(movie)} style={{width:"100%", maxHeight:300}}/>}
      <p className="why">Frame timing applies to the board movie only. Added shots use three-second takes on the film timeline.</p>
      {paths[selected].length > 0 && <p className="why">{paths[selected].map(p=>p.split(/[\\/]/).pop()).join(" · ")}</p>}
      <div className="cv-actions">Duplicate timing
        {["Original","Cinematic","Kinetic","Comedy"].map(cut => <button key={cut} className="btn sm" disabled={dirty}
          onClick={() => void run(async () => show(await api.filmChoreography("generate",dir,{sourcePlan:plan.id,revision:plan.revision,cut})))}>{cut}</button>)}
      </div>
      {!applied && <button className="btn primary" disabled={dirty} onClick={() => void run(async () => {
        const r=await api.filmChoreography<{plan:ActionPlan}>("apply",dir,{...base,after:plan.after});
        show(r.plan);
      })}>Add 9 new shots to scene {plan.scene} · 3s per take</button>}
      {applied && <p>Added to film · {plan.applied.join(", ")}</p>}
    </fieldset>
  </section>;
}
