import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { WalkCycles } from "./WalkCycles";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { api, errorText, type ActionPlan, type ActionTypes, type FeelOptions } from "./api";
import { AnimationFeel, BeatMoves } from "./AnimationFeel";

type Props = {
  dir: string;
  plan: ActionPlan;
  busy: boolean;
  change: (p: ActionPlan) => void;
  working: (s: string) => void;
  report: (s: string) => void;
};

export function AnimationBoards({ dir, plan, busy, change, working, report }: Props) {
  const paths = plan.beats.map(b=>b.drawings ?? []);
  type Review = {token:string; committed:boolean; shortened:number; edited?:boolean; moved?:{markers:number;ranges:number;cutaways:number}; stays_put?:{overlays:number;captions:boolean}; clips:{shot:string;before:number;frames:number;start:number}[]};
  const [review, setReview] = useState<Review>();
  const [message, notify] = useState("");
  const [confirmStyle, confirm] = useState(false);
  const [movie, setMovie] = useState("");
  const [selected, select] = useState(0);
  const beat = plan.beats[selected];
  const [draft, setDraft] = useState(beat);
  const [marks, mark] = useState((beat.drawingStarts??[]).join(", "));
  const dirty = draft !== beat || marks !== (beat.drawingStarts??[]).join(", ");
  const applied = plan.status === "applied";
  const valid = Number.isInteger(draft.frames) && (draft.frames ?? 0) >= 1 && (draft.frames ?? 0) <= 720 && !!draft.text.trim();
  const run = async (fn: () => Promise<void>) => {
    working("boards"); report("");
    try { await fn(); } catch (e) { report(errorText(e)); }
    finally { working(""); }
  };
  function show(p: ActionPlan) {
    change(p); setDraft(p.beats[selected]); mark((p.beats[selected].drawingStarts??[]).join(", ")); setReview(undefined); setMovie("");
  }
  async function pick() {
    const files = await open({ multiple: true, filters: [{ name: "Drawings", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    if (!files?.length) return;
    if (files.length > 48) throw Error("Select at most 48 drawings for each beat.");
    const ordered = [...files].sort((a,b) => a.localeCompare(b, undefined, { numeric: true }));
    show(await api.filmChoreography("attach",dir,{...base,n:beat.n,files:ordered}));
  }
  const base = { id: plan.id, revision: plan.revision };
  const [poseRefs, setPoseRefs] = useState<Record<string, string>>({});
  useEffect(() => { if (applied) api.filmPoseRef("status", dir, { id: plan.id }).then((r) => setPoseRefs(r.poseRefs ?? {})).catch(() => setPoseRefs({})); }, [dir, plan.id, applied]);
  async function pickPose() {
    const file = await open({ multiple: false, filters: [{ name: "Pose picture", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    if (typeof file !== "string") return;
    await api.filmPoseRef("attach", dir, { id: plan.id, n: beat.n, file });
    setPoseRefs((await api.filmPoseRef("status", dir, { id: plan.id })).poseRefs ?? {});
  }
  const [feelOpts, setFeelOpts] = useState<FeelOptions | null>(null);
  useEffect(() => { api.filmChoreography<ActionTypes>("types", dir).then((t) => setFeelOpts(t?.feel ?? null)).catch(() => setFeelOpts(null)); }, [dir]);
  return <section aria-label="Animation exposure sheet">
    <p><b>{plan.look} · {plan.cut}</b> — {plan.totalFrames} frames at 24 fps. Shot generation and edit lengths are separate.</p>
    <AnimationFeel dir={dir} plan={plan} busy={busy} change={show} working={working} report={report}/>
    <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
      {plan.beats.map((b,i) => <button key={b.n} className={i === selected ? "btn primary sm" : "btn sm"}
        disabled={busy || dirty} aria-pressed={i === selected} onClick={() => { select(i); setDraft(b); mark((b.drawingStarts??[]).join(", ")); }}>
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
      <details>
        <summary>Performance, camera and effects</summary>
        <fieldset disabled={applied} className="ac-grid">
          <label>Speaker<select className="text-input" value={draft.speaker??""} onChange={e=>setDraft({...draft,speaker:e.target.value})}>
            <option value="">Silent</option>{(plan.people??[]).map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>Dialogue<input className="text-input" maxLength={300} value={draft.line??""} onChange={e=>setDraft({...draft,line:e.target.value})}/></label>
          <label>Key pose<input className="text-input" maxLength={100} value={draft.pose??""} placeholder="Low stance, weight forward" onChange={e=>setDraft({...draft,pose:e.target.value})}/></label>
          <label>Expression<input className="text-input" maxLength={100} value={draft.expression??""} placeholder="Eyes widen before the turn" onChange={e=>setDraft({...draft,expression:e.target.value})}/></label>
          <label>Motion cue<select className="text-input" value={draft.timing??""} onChange={e=>setDraft({...draft,timing:e.target.value})}>
            <option value="">Default</option>
            {(plan.animation==="anime"?["Anticipation","Counterattack","Dodge","Smear into impact","Freeze on contact","Follow-through","Recovery"]:
              ["Anticipation","Squash and stretch","Overshoot","Delayed gravity","Double take","Elastic walk cycle","Follow-through","Slow settle"]).map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>Camera<select className="text-input" value={draft.movement} onChange={e=>setDraft({...draft,movement:e.target.value})}>
            {["locked off","tracking","push in","pull out","pan","tilt","dolly","orbit","crane","handheld","rack focus","subject tracking"].map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>Framing<select className="text-input" value={draft.framing} onChange={e=>setDraft({...draft,framing:e.target.value})}>
            {["establishing","wide","medium","close-up","extreme close-up","over the shoulder","point of view","insert"].map(v=><option key={v}>{v}</option>)}
          </select></label>
          <BeatMoves opts={feelOpts} disabled={applied} value={draft} set={(k, v) => setDraft({ ...draft, [k]: v })}/>
          <label>Board effect<select className="text-input" value={draft.effect??"None"} onChange={e=>setDraft({...draft,effect:e.target.value})}>
            {["None","Shock ring","Speed lines","Surprise rays","Energy blast","Debris"].map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>Intensity · {draft.energy??60}<input type="range" min={0} max={100} value={draft.energy??60} onChange={e=>setDraft({...draft,energy:Number(e.target.value)})}/></label>
        </fieldset>
        <p>Acting and camera guide new shots. Effects are drawn on board exports and described in generation prompts.</p>
      </details>
      {!applied && paths[selected].length>1 && <label>Drawing starts · optional frame offsets for mouth poses and holds
        <input className="text-input" placeholder="0, 4, 7" value={marks} onChange={e=>mark(e.target.value)}/>
        <small>One start per drawing, beginning at zero. Clear to use the regular exposure.</small></label>}
      {dirty && <div className="cv-actions">
        <button className="btn primary" disabled={!valid} onClick={() => void run(async () => {
          if (marks.trim() && !/^\d+(?:\s*,\s*\d+)*$/.test(marks.trim())) throw Error("Enter comma-separated frame numbers.");
          show(await api.filmChoreography("update",dir,{...base,beats:[{n:beat.n,text:draft.text,sound:draft.sound,speaker:draft.speaker,line:draft.line,drawingStarts:marks.trim()?marks.split(",").map(Number):[],frames:draft.frames,exposure:draft.exposure,pose:draft.pose,expression:draft.expression,timing:draft.timing,
              movement:draft.movement,framing:draft.framing,energy:draft.energy,effect:draft.effect,stance:draft.stance??"",pace:draft.pace??"",walk:draft.walk??""}]}));
        })}>Save beat</button>
        <button className="btn" onClick={() => {setDraft(beat); mark((beat.drawingStarts??[]).join(", "));}}>Discard</button></div>}
      <p className="why">Attach local drawings for a silent animatic. Files play in numeric filename order, then hold the last drawing. Copies are saved with your project.</p>
      <div className="cv-actions">
        <button className="btn" disabled={dirty} onClick={() => void run(pick)}>Choose drawings · {paths[selected].length}</button>
        <button className="btn" disabled={dirty || paths.some(p => !p.length)} onClick={() => void run(async () => {
          const result = await api.filmChoreography<{path:string}>("boards",dir,base);
          setMovie(result.path);
        })}>Export boards · 540p</button>
        {movie && <button className="link" onClick={() => void run(async () => {await revealItemInDir(movie);})}>Show MP4</button>}
      </div>
      {movie && <video controls preload="metadata" src={api.mediaUrl(movie)} style={{width:"100%", maxHeight:300}}/>}
      <WalkCycles dir={dir} plan={plan} beat={beat.n} disabled={dirty} show={show} run={run} />
      {applied && <div className="cv-actions" aria-label="Pose picture">
        <button className="btn sm" title="A picture of the body position this beat should show. It goes with this shot only and says: match the position, not the colours, style or face." onClick={() => void run(pickPose)}>{poseRefs[String(beat.n)] ? "Change pose picture" : "Pose picture…"}</button>
        {poseRefs[String(beat.n)] && <button className="btn sm" onClick={() => void run(async () => { await api.filmPoseRef("remove", dir, { id: plan.id, n: beat.n }); setPoseRefs((await api.filmPoseRef("status", dir, { id: plan.id })).poseRefs ?? {}); })}>Remove pose picture</button>}
        <span className="dim">{poseRefs[String(beat.n)] ? "Sent with this shot only. Nothing is rendered or charged." : "Optional: a picture of the body position this beat should show."}</span>
      </div>}
      {paths[selected].length>0 && <button className="btn sm" disabled={dirty} onClick={()=>void run(async()=>show(await api.filmChoreography("attach",dir,{...base,n:beat.n,files:[]})))}>Detach drawings</button>}
      <div className="cv-actions">
        {!confirmStyle ? <button className="btn" disabled={dirty} onClick={()=>confirm(true)}>Use look across project…</button> : <>
          <p>Replace the current Bible look with {plan.look} for future renders? Existing images stay unchanged.</p>
          <button className="btn" onClick={()=>void run(async()=>{
            await api.filmChoreography("project_style",dir,base);
            notify("Project look saved. Sync the film to refresh render settings."); confirm(false);
          })}>Set project look</button>
          <button className="btn" onClick={()=>confirm(false)}>Cancel</button></>}
      </div>
      {message && <p role="status">{message}</p>}
      {(applied || !!plan.sourceShots?.length) && !dirty && <div>
        {!applied && <p>Reuse the original takes with this timing. Changes to dialogue and art direction require new shots.</p>}
        <p>Sync the film first. The trims work on a silent timeline, edited or not: later shots, markers, ranges and cutaways move up with them. Recorded sound is never moved, so a film with a song or voices is refused, and so is a cutaway sitting over a trimmed part. Nothing is saved until you apply, and Undo puts the old cut back.</p>
        <button className="btn" onClick={()=>void run(async()=>setReview(await api.filmChoreography<Review>("conform",dir,base)))}>Preview timeline trims</button>
        {review && !review.committed && <>
          <ol>{review.clips.map(c=><li key={c.shot}>{c.shot} · {c.before} → {c.frames} frames · starts at {c.start}</li>)}</ol>
          <p>Trim from the ends and move following shots earlier by {(review.shortened/24).toFixed(3)}s.{review.edited && " This film was already edited; your edits are kept."}</p>
          {review.moved && (review.moved.markers+review.moved.ranges+review.moved.cutaways>0) && <p>Moves up with them: {review.moved.markers} marker(s), {review.moved.ranges} range(s), {review.moved.cutaways} cutaway(s).</p>}
          {review.stays_put && (review.stays_put.overlays>0 || review.stays_put.captions) && <p>Stays at its time (check it after): {review.stays_put.overlays} on-screen text item(s){review.stays_put.captions ? " and the captions" : ""}.</p>}
          <button className="btn primary" onClick={()=>void run(async()=>setReview(await api.filmChoreography<Review>("conform",dir,{...base,token:review.token})))}>Apply trims to master edit</button>
          <button className="btn" onClick={()=>setReview(undefined)}>Cancel</button></>}
        {review?.committed && <p role="status">Saved. Reopen the editor to inspect the cut or use Undo.</p>}
      </div>}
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
