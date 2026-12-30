import { t as tr } from "./i18n";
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
    const files = await open({ multiple: true, filters: [{ name: tr("Drawings"), extensions: ["png", "jpg", "jpeg", "webp"] }] });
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
  return <section aria-label={tr("Animation exposure sheet")}>
    <p><b>{plan.look} · {plan.cut}</b> — {plan.totalFrames}{" "}{tr("frames at 24 fps. Shot generation and edit lengths are separate.")}</p>
    <AnimationFeel dir={dir} plan={plan} busy={busy} change={show} working={working} report={report}/>
    <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
      {plan.beats.map((b,i) => <button key={b.n} className={i === selected ? "btn primary sm" : "btn sm"}
        disabled={busy || dirty} aria-pressed={i === selected} onClick={() => { select(i); setDraft(b); mark((b.drawingStarts??[]).join(", ")); }}>
        {b.n} · {b.title} · {b.frames}f{paths[i].length ? " ✓" : ""}</button>)}
    </div>
    <fieldset disabled={busy} style={{border:"none",margin:"12px 0",padding:0}}>
      <b>{tr("Frame {startFrame} · {framing} · {movement}", { startFrame: beat.startFrame, framing: beat.framing, movement: beat.movement })}</b>
      <textarea aria-label={tr("Pose and action")} className="text-input" rows={3} disabled={applied} value={draft.text}
        onChange={e => setDraft({...draft,text:e.target.value})}/>
      <div className="ac-grid">
        <label className="field">{tr("Frames")}<input className="text-input" type="number" min={1} max={720} disabled={applied} value={draft.frames ?? ""}
          onChange={e => setDraft({...draft,frames:Number(e.target.value)})}/></label>
        <label className="field">{tr("Exposure")}<select className="text-input" disabled={applied} value={draft.exposure}
          onChange={e => setDraft({...draft,exposure:Number(e.target.value)})}>
          {[1,2,3].map(x => <option key={x} value={x}>{tr("On {x}s", { x: x })}</option>)}</select></label>
        <label className="field">{tr("Sound cue")}<input className="text-input" disabled={applied} value={draft.sound} onChange={e => setDraft({...draft,sound:e.target.value})}/></label>
      </div>
      <details>
        <summary>{tr("Performance, camera and effects")}</summary>
        <fieldset disabled={applied} className="ac-grid">
          <label>{tr("Speaker")}<select className="text-input" value={draft.speaker??""} onChange={e=>setDraft({...draft,speaker:e.target.value})}>
            <option value="">{tr("Silent")}</option>{(plan.people??[]).map(v=><option key={v}>{v}</option>)}
          </select></label>
          <label>{tr("Dialogue")}<input className="text-input" maxLength={300} value={draft.line??""} onChange={e=>setDraft({...draft,line:e.target.value})}/></label>
          <label>{tr("Key pose")}<input className="text-input" maxLength={100} value={draft.pose??""} placeholder={tr("Low stance, weight forward")} onChange={e=>setDraft({...draft,pose:e.target.value})}/></label>
          <label>{tr("Expression")}<input className="text-input" maxLength={100} value={draft.expression??""} placeholder={tr("Eyes widen before the turn")} onChange={e=>setDraft({...draft,expression:e.target.value})}/></label>
          <label>{tr("Motion cue")}<select className="text-input" value={draft.timing??""} onChange={e=>setDraft({...draft,timing:e.target.value})}>
            <option value="">{tr("Default")}</option>
            {(plan.animation==="anime"?["Anticipation","Counterattack","Dodge","Smear into impact","Freeze on contact","Follow-through","Recovery"]:
              ["Anticipation","Squash and stretch","Overshoot","Delayed gravity","Double take","Elastic walk cycle","Follow-through","Slow settle"]).map(v=><option key={v} value={v}>{tr(v)}</option>)}
          </select></label>
          <label>{tr("Camera")}<select className="text-input" value={draft.movement} onChange={e=>setDraft({...draft,movement:e.target.value})}>
            {["locked off","tracking","push in","pull out","pan","tilt","dolly","orbit","crane","handheld","rack focus","subject tracking"].map(v=><option key={v} value={v}>{tr(v)}</option>)}
          </select></label>
          <label>{tr("Framing")}<select className="text-input" value={draft.framing} onChange={e=>setDraft({...draft,framing:e.target.value})}>
            {["establishing","wide","medium","close-up","extreme close-up","over the shoulder","point of view","insert"].map(v=><option key={v} value={v}>{tr(v)}</option>)}
          </select></label>
          <BeatMoves opts={feelOpts} disabled={applied} value={draft} set={(k, v) => setDraft({ ...draft, [k]: v })}/>
          <label>{tr("Board effect")}<select className="text-input" value={draft.effect??"None"} onChange={e=>setDraft({...draft,effect:e.target.value})}>
            {["None","Shock ring","Speed lines","Surprise rays","Energy blast","Debris"].map(v=><option key={v} value={v}>{tr(v)}</option>)}
          </select></label>
          <label>{tr("Intensity ·")}{" "}{draft.energy??60}<input type="range" min={0} max={100} value={draft.energy??60} onChange={e=>setDraft({...draft,energy:Number(e.target.value)})}/></label>
        </fieldset>
        <p>{tr("Acting and camera guide new shots. Effects are drawn on board exports and described in generation prompts.")}</p>
      </details>
      {!applied && paths[selected].length>1 && <label>{tr("Drawing starts · optional frame offsets for mouth poses and holds")}
        <input className="text-input" placeholder="0, 4, 7" value={marks} onChange={e=>mark(e.target.value)}/>
        <small>{tr("One start per drawing, beginning at zero. Clear to use the regular exposure.")}</small></label>}
      {dirty && <div className="cv-actions">
        <button className="btn primary" disabled={!valid} onClick={() => void run(async () => {
          if (marks.trim() && !/^\d+(?:\s*,\s*\d+)*$/.test(marks.trim())) throw Error("Enter comma-separated frame numbers.");
          show(await api.filmChoreography("update",dir,{...base,beats:[{n:beat.n,text:draft.text,sound:draft.sound,speaker:draft.speaker,line:draft.line,drawingStarts:marks.trim()?marks.split(",").map(Number):[],frames:draft.frames,exposure:draft.exposure,pose:draft.pose,expression:draft.expression,timing:draft.timing,
              movement:draft.movement,framing:draft.framing,energy:draft.energy,effect:draft.effect,stance:draft.stance??"",pace:draft.pace??"",walk:draft.walk??""}]}));
        })}>{tr("Save beat")}</button>
        <button className="btn" onClick={() => {setDraft(beat); mark((beat.drawingStarts??[]).join(", "));}}>{tr("Discard")}</button></div>}
      <p className="why">{tr("Attach local drawings for a silent animatic. Files play in numeric filename order, then hold the last drawing. Copies are saved with your project.")}</p>
      <div className="cv-actions">
        <button className="btn" disabled={dirty} onClick={() => void run(pick)}>{tr("Choose drawings ·")}{" "}{paths[selected].length}</button>
        <button className="btn" disabled={dirty || paths.some(p => !p.length)} onClick={() => void run(async () => {
          const result = await api.filmChoreography<{path:string}>("boards",dir,base);
          setMovie(result.path);
        })}>{tr("Export boards · 540p")}</button>
        {movie && <button className="link" onClick={() => void run(async () => {await revealItemInDir(movie);})}>{tr("Show MP4")}</button>}
      </div>
      {movie && <video controls preload="metadata" src={api.mediaUrl(movie)} style={{width:"100%", maxHeight:300}}/>}
      <WalkCycles dir={dir} plan={plan} beat={beat.n} disabled={dirty} show={show} run={run} />
      {applied && <div className="cv-actions" aria-label={tr("Pose picture")}>
        <button className="btn sm" title={tr("A picture of the body position this beat should show. It goes with this shot only and says: match the position, not the colours, style or face.")} onClick={() => void run(pickPose)}>{poseRefs[String(beat.n)] ? tr("Change pose picture") : tr("Pose picture…")}</button>
        {poseRefs[String(beat.n)] && <button className="btn sm" onClick={() => void run(async () => { await api.filmPoseRef("remove", dir, { id: plan.id, n: beat.n }); setPoseRefs((await api.filmPoseRef("status", dir, { id: plan.id })).poseRefs ?? {}); })}>{tr("Remove pose picture")}</button>}
        <span className="dim">{poseRefs[String(beat.n)] ? tr("Sent with this shot only. Nothing is rendered or charged.") : tr("Optional: a picture of the body position this beat should show.")}</span>
      </div>}
      {paths[selected].length>0 && <button className="btn sm" disabled={dirty} onClick={()=>void run(async()=>show(await api.filmChoreography("attach",dir,{...base,n:beat.n,files:[]})))}>{tr("Detach drawings")}</button>}
      <div className="cv-actions">
        {!confirmStyle ? <button className="btn" disabled={dirty} onClick={()=>confirm(true)}>{tr("Use look across project…")}</button> : <>
          <p>{tr("Replace the current Bible look with {look} for future renders? Existing images stay unchanged.", { look: plan.look })}</p>
          <button className="btn" onClick={()=>void run(async()=>{
            await api.filmChoreography("project_style",dir,base);
            notify(tr("Project look saved. Sync the film to refresh render settings.")); confirm(false);
          })}>{tr("Set project look")}</button>
          <button className="btn" onClick={()=>confirm(false)}>{tr("Cancel")}</button></>}
      </div>
      {message && <p role="status">{message}</p>}
      {(applied || !!plan.sourceShots?.length) && !dirty && <div>
        {!applied && <p>{tr("Reuse the original takes with this timing. Changes to dialogue and art direction require new shots.")}</p>}
        <p>{tr("Sync the film first. The trims work on a silent timeline, edited or not: later shots, markers, ranges and cutaways move up with them. Recorded sound is never moved, so a film with a song or voices is refused, and so is a cutaway sitting over a trimmed part. Nothing is saved until you apply, and Undo puts the old cut back.")}</p>
        <button className="btn" onClick={()=>void run(async()=>setReview(await api.filmChoreography<Review>("conform",dir,base)))}>{tr("Preview timeline trims")}</button>
        {review && !review.committed && <>
          <ol>{review.clips.map(c=><li key={c.shot}>{tr("{shot} · {before} → {frames} frames · starts at {start}", { shot: c.shot, before: c.before, frames: c.frames, start: c.start })}</li>)}</ol>
          <p>{tr("Trim from the ends and move following shots earlier by")}{" "}{(review.shortened/24).toFixed(3)}s.{review.edited && tr(" This film was already edited; your edits are kept.")}</p>
          {review.moved && (review.moved.markers+review.moved.ranges+review.moved.cutaways>0) && <p>{tr("Moves up with them: {markers} marker(s), {ranges} range(s), {cutaways} cutaway(s).", { markers: review.moved.markers, ranges: review.moved.ranges, cutaways: review.moved.cutaways })}</p>}
          {review.stays_put && (review.stays_put.overlays>0 || review.stays_put.captions) && <p>{tr("Stays at its time (check it after):")}{" "}{review.stays_put.overlays}{" "}{tr("on-screen text item(s)")}{review.stays_put.captions ? tr(" and the captions") : ""}.</p>}
          <button className="btn primary" onClick={()=>void run(async()=>setReview(await api.filmChoreography<Review>("conform",dir,{...base,token:review.token})))}>{tr("Apply trims to master edit")}</button>
          <button className="btn" onClick={()=>setReview(undefined)}>{tr("Cancel")}</button></>}
        {review?.committed && <p role="status">{tr("Saved. Reopen the editor to inspect the cut or use Undo.")}</p>}
      </div>}
      <div className="cv-actions">{tr("Duplicate timing")}
        {["Original","Cinematic","Kinetic","Comedy"].map(cut => <button key={cut} className="btn sm" disabled={dirty}
          onClick={() => void run(async () => show(await api.filmChoreography("generate",dir,{sourcePlan:plan.id,revision:plan.revision,cut})))}>{tr(cut)}</button>)}
      </div>
      {!applied && <button className="btn primary" disabled={dirty} onClick={() => void run(async () => {
        const r=await api.filmChoreography<{plan:ActionPlan}>("apply",dir,{...base,after:plan.after});
        show(r.plan);
      })}>{tr("Add 9 new shots to scene {scene} · 3s per take", { scene: plan.scene })}</button>}
      {applied && <p>{tr("Added to film ·")}{" "}{plan.applied.join(", ")}</p>}
    </fieldset>
  </section>;
}
