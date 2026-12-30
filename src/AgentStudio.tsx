import { t as tr, pluralS } from "./i18n";
import { WorkspaceArtwork } from "./WorkspaceArtwork";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { api, errorText, type AgentImpact, type AgentStudioState, type DirectorStyle, type LoadedProject } from "./api";
import { DirectorChat } from "./DirectorChat";
import { AgentProposals } from "./AgentProposals";
import { AgentConnect } from "./AgentConnect";
import "./agent-studio.css";

const STATUS: Record<string, string> = { not_started: tr("Not started"), ready: tr("Ready"), working: tr("Working"), needs_approval: tr("Needs approval"), complete: tr("Complete"), failed: tr("Failed"), paused: tr("Paused") };
const VISUAL_STYLES = [
  ["auto", tr("Let the agent suggest"), tr("Best fit after reading the script")], ["cinematic", tr("Cinematic"), tr("Composed, dramatic and filmic")],
  ["photoreal", tr("Photoreal"), tr("Natural, grounded live action")], ["stylized-3d", tr("Stylized 3D"), tr("Expressive animated characters")],
  ["2d-animation", tr("2D animation"), tr("Illustrated motion and graphic shapes")], ["storybook", tr("Storybook"), tr("Painterly, tactile illustration")],
  ["documentary", tr("Documentary"), tr("Observational and immediate")], ["commercial", tr("Commercial"), tr("Polished, clear and product-led")],
] as const;
type MediaModel = { label: string; provider: string; model: string; price_usd?: number | null };
type AudioProvider = { id: string; label: string; kind: "sfx" | "music"; cost_words: string };

export function AgentStudio({ project, onManual, onHome, rail }: { project: LoadedProject; onManual: () => void; onHome: () => void; onSettings?: () => void; rail?: ReactNode }) {
  const [state, setState] = useState<AgentStudioState | null>(null);
  const [draft, setDraft] = useState<AgentStudioState["brief"] | null>(null);
  const [editing, setEditing] = useState(false);
  const [revision, setRevision] = useState("");
  const [impact, setImpact] = useState<AgentImpact | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [chat, setChat] = useState(false);
  const [styles, setStyles] = useState<DirectorStyle[]>([]);
  const [directorStyle, setDirectorStyle] = useState("");
  const [overnight, setOvernight] = useState<{ ready?: boolean; active?: boolean; needs_confirm?: boolean; usd?: number; label?: string } | null>(null);
  const [mediaModels, setMediaModels] = useState<{ image: MediaModel[]; video: MediaModel[] }>({ image: [], video: [] });
  const [audioProviders, setAudioProviders] = useState<AudioProvider[]>([]);
  const load = () => api.agentStudio(project.dir, "state").then((s) => { setState(s); setDraft(s.brief); }).catch((e) => setError(errorText(e)));
  useEffect(() => { void load(); }, [project.dir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api.directorStyle(project.dir, "list").then((r) => { setStyles(r.styles ?? []); setDirectorStyle(r.current ?? ""); }).catch(() => {}); }, [project.dir]);
  useEffect(() => { api.overnight<typeof overnight>(project.dir, "status").then(setOvernight).catch(() => {}); }, [project.dir]);
  useEffect(() => { api.routing<typeof mediaModels>(project.dir, "models").then((r) => { if (Array.isArray(r?.image) && Array.isArray(r?.video)) setMediaModels(r); }).catch(() => {}); api.audioGen<{ providers: AudioProvider[] }>("providers", project.dir).then((r) => { if (Array.isArray(r?.providers)) setAudioProviders(r.providers); }).catch(() => {}); }, [project.dir]);
  useEffect(() => {
    if (state?.first_scene_proof?.state !== "working" || state.paused) return;
    const timer = window.setInterval(() => { api.agentStudio(project.dir, "orchestrate").then((next) => { setState(next); setDraft(next.brief); }).catch(() => {}); }, 5000);
    return () => window.clearInterval(timer);
  }, [project.dir, state?.first_scene_proof?.state, state?.paused]);
  const run = async (action: Parameters<typeof api.agentStudio>[1], data: Record<string, unknown> = {}) => {
    setBusy(true); setError("");
    try { const s = await api.agentStudio(project.dir, action, data); setState(s); setDraft(s.brief); return s; }
    catch (e) { setError(errorText(e)); return null; }
    finally { setBusy(false); }
  };
  const current = state?.stages.find((s) => s.id === state.current) ?? state?.stages[0];
  const hasPlan = !!state?.stages.some((s) => s.state !== "not_started");
  const thumbs = useMemo(() => {
    const jobs = [...(project.jobs ?? [])].filter((j) => j.state === "ready" && j.output).sort((a, b) => b.updated - a.updated).slice(0, 3);
    return jobs.map((j) => ({ id: j.id, shot: j.shot_id, src: api.mediaUrl(`${project.dir}/${j.output}`), video: /\.(mp4|mov|webm|m4v)$/i.test(String(j.output)) }));
  }, [project]);
  if (!state || !draft) return <div className="agent-loading" role="status">{tr("Opening Agent Studio…")}</div>;

  const saveBrief = async () => { if (await run("update_brief", draft)) setEditing(false); };
  const previewRevision = async () => {
    setBusy(true); setError("");
    try { setImpact(await api.agentStudio<AgentImpact>(project.dir, "impact", { stage: current?.id, note: revision })); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  const recordRevision = async () => {
    if (!impact) return;
    if (await run("request_changes", { stage: impact.stage, note: revision, affected: impact.affected_shots })) { setRevision(""); setImpact(null); }
  };
  const upload = async () => {
    const f = await openDialog({ multiple: false, filters: [{ name: tr("Story or script"), extensions: ["txt", "md", "pdf", "docx", "fountain"] }] });
    if (typeof f === "string") setError(tr("The script is attached to the project in Manual Studio. Paste its story text here so Agent Studio can plan from it."));
  };
  return <div className="agent-shell">
    {rail}
    <header className="agent-header">
      <button className="agent-brand" onClick={onHome}>{tr("FilmCrafter")}</button><span className="agent-divider" />
      <span className="agent-project">{tr("Project:")}{" "}<b>{project.project.title}</b></span>
      <div className="agent-switch" role="group" aria-label={tr("Workspace")}>
        <button className="on" aria-pressed="true">{tr("Agent Studio")}</button><button onClick={onManual}>{tr("Manual Studio")}</button>
      </div>
      <button className="btn ghost" onClick={() => setChat(true)}>{tr("Ask the director")}</button>
      <button className="btn ghost" disabled={busy} onClick={() => run(state.paused ? "resume" : "pause")}>{state.paused ? tr("▶ Resume") : tr("Ⅱ Pause")}</button>
      <span className="agent-saved">{tr("● Saved")}</span>
    </header>
    <AgentProposals dir={project.dir} onChanged={load} />
    <AgentConnect dir={project.dir} />
    {!hasPlan && state.analysis?.status !== "proposed" ? <main className="agent-intake">
      <section>
        <WorkspaceArtwork id="fc-agent" size={104} />
        <p className="eyebrow">{tr("New production")}</p><h1>{tr("What should FilmCrafter make?")}</h1>
        <p className="agent-lead">{tr("Paste a story or describe the film. You will approve the plan before any production work begins.")}</p>
        <label htmlFor="agent-story">{tr("Story or idea")}</label>
        <textarea id="agent-story" value={draft.story} onChange={(e) => setDraft({ ...draft, story: e.target.value })} placeholder={tr("A young artist discovers…")} />
        <div className="agent-inline"><button className="btn ghost" onClick={upload}>{tr("Attach script")}</button><span>{tr("Nothing is generated or charged yet.")}</span></div>
      </section>
      <aside className="agent-setup" aria-label={tr("Project preferences")}>
        <h2>{tr("Project preferences")}</h2><BriefFields brief={draft} setBrief={setDraft} /><ProductionModels brief={draft} setBrief={setDraft} media={mediaModels} audio={audioProviders} />
        <button className="btn hero agent-primary" disabled={busy || draft.story.trim().length < 20} onClick={async () => { const saved = await run("update_brief", draft); if (saved) await run("analyze"); }}>{busy ? tr("Analysing…") : tr("Analyse script")}</button>
        <button className="btn ghost agent-secondary" disabled={busy || draft.story.trim().length < 20} onClick={async () => { const saved = await run("update_brief", draft); if (saved) await run("create_plan"); }}>{tr("Skip analysis and create plan")}</button>
        <p className="agent-fine">{tr("Analysis makes optional suggestions only. Your script remains the source of truth and nothing is generated or charged.")}</p>
      </aside>
    </main> : !hasPlan && state.analysis?.status === "proposed" ? <main className="agent-analysis">
      <section className="analysis-main"><p className="eyebrow">{tr("Script analysis · suggestion")}</p><h1>{state.analysis.logline}</h1>
        <div className="analysis-tags"><span>{state.analysis.genre}</span><span>{state.analysis.tone}</span><span>{tr("{n} scenes", { n: state.analysis.scenes.length })}</span><span>{tr("{n} characters", { n: state.analysis.characters.length })}</span></div>
        <div className="analysis-facts"><section><h2>{tr("Character design")}</h2><ul>{state.analysis.characters.slice(0, 12).map((c) => <li key={c.name}><b>{c.name}</b><span>{c.role} · {c.appearance}</span><span>{tr("Wardrobe: {wardrobe}", { wardrobe: c.wardrobe })}</span><span>{tr("Voice: {voice}", { voice: c.voice })}</span></li>)}</ul></section><section><h2>{tr("Sets & locations")}</h2><ul>{state.analysis.locations?.map((l) => <li key={l.name}><b>{l.name}</b><span>{l.design}</span><span>{tr("Light: {lighting}", { lighting: l.lighting })}</span></li>)}</ul></section><section><h2>{tr("Scene outline")}</h2><ol>{state.analysis.scenes.slice(0, 10).map((s, i) => <li key={`${i}-${s.heading}`}><b>{s.heading}</b><span>{s.summary}</span></li>)}</ol></section><section><h2>{tr("Score, SFX & graphics")}</h2><p><b>{tr("Score prompt")}</b><br />{state.analysis.score_prompt}</p><p><b>{tr("Sound direction")}</b><br />{state.analysis.sound_direction}</p><ul>{state.analysis.sfx_plan?.slice(0, 8).map((s, i) => <li key={`${i}-${s.sound}`}><b>{s.sound}</b><span>{s.scene} · {s.purpose}</span></li>)}</ul>{state.analysis.motion_graphics?.map((m, i) => <p key={`${i}-${m.text}`}><b>{m.type}:</b> “{m.text}” <span className="dim">{m.when}</span></p>)}</section></div>
        {!!state.analysis.questions.length && <div className="analysis-questions"><h2>{tr("Useful questions")}</h2>{state.analysis.questions.map((q) => <p key={q}>• {q}</p>)}</div>}
      </section>
      <aside className="analysis-decisions"><p className="eyebrow">{tr("You decide")}</p><h2>{tr("Choose a visual direction")}</h2><p className="dim">{tr("The agent recommends")}{" "}<b>{state.analysis.visual_style}</b>: {state.analysis.visual_style_reason}</p>
        <StyleCards value={draft.style === "auto" ? state.analysis.visual_style : draft.style} onChange={(style) => setDraft({ ...draft, style })} compact />
        <h2>{tr("Filmmaker craft profile")}{" "}<small>{tr("optional")}</small></h2><p className="dim">{tr("A profile influences camera, lenses, lighting, blocking and pace—not your story.")}</p>
        <select aria-label={tr("Filmmaker craft profile")} value={directorStyle || state.analysis.director_style_id} onChange={(e) => setDirectorStyle(e.target.value)}><option value="">{tr("No director profile")}</option>{styles.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.region}</option>)}</select>
        {state.analysis.director_style_reason && <p className="agent-fine">{tr("Agent suggestion: {director_style_reason}", { director_style_reason: state.analysis.director_style_reason })}</p>}
        <button className="btn hero agent-primary" disabled={busy} onClick={async () => { await run("update_brief", draft); if (draft.image_provider && draft.image_provider !== "auto" && draft.image_model && draft.image_model !== "auto") await api.routing(project.dir, "set", { pin: { kind: "image", provider: draft.image_provider, model: draft.image_model } }); if (draft.video_provider && draft.video_provider !== "auto" && draft.video_model && draft.video_model !== "auto") await api.routing(project.dir, "set", { pin: { kind: "video", provider: draft.video_provider, model: draft.video_model } }); await api.directorStyle(project.dir, directorStyle ? "set" : "clear", directorStyle ? { id: directorStyle } : {}); const accepted = await run("accept_analysis", { style: draft.style === "auto" ? state.analysis?.visual_style : draft.style, director_style_id: directorStyle }); if (accepted) await run("create_plan"); }}>{tr("Use choices & build plan")}</button>
        <button className="btn ghost agent-secondary" disabled={busy} onClick={() => run("create_plan")}>{tr("Ignore suggestions & build plan")}</button>
      </aside>
    </main> : <main className="agent-workspace">
      <aside className="agent-brief">
        <h2>{tr("Creative brief")}</h2>{editing ? <><BriefFields brief={draft} setBrief={setDraft} story /><div className="agent-inline"><button className="btn hero" onClick={saveBrief}>{tr("Save brief")}</button><button className="btn ghost" onClick={() => { setDraft(state.brief); setEditing(false); }}>{tr("Cancel")}</button></div></> : <>
          <p className="agent-story-summary">{state.brief.story || tr("Story already stored with this project.")}</p>
          <dl><dt>{tr("Visual style")}</dt><dd>{state.brief.style}</dd><dt>{tr("Target length")}</dt><dd>{state.brief.duration}</dd><dt>{tr("Aspect ratio")}</dt><dd>{state.brief.aspect}</dd><dt>{tr("Check-ins")}</dt><dd>{state.brief.checkin_mode}</dd><dt>{tr("Images")}</dt><dd>{state.brief.image_provider === "auto" || !state.brief.image_provider ? tr("Automatic") : state.brief.image_provider}</dd><dt>{tr("Video")}</dt><dd>{state.brief.video_provider === "auto" || !state.brief.video_provider ? tr("Automatic") : state.brief.video_provider}</dd><dt>{tr("Voices")}</dt><dd>{state.brief.voice_provider ?? tr("ElevenLabs")}</dd><dt>{tr("Score / SFX")}</dt><dd>{state.brief.music_provider ?? tr("Automatic")} / {state.brief.sfx_provider ?? tr("Automatic")}</dd></dl>
          <button className="btn ghost" onClick={() => setEditing(true)}>{tr("Edit brief")}</button></>}
        <div className="agent-budget"><h3>{tr("Budget")}</h3><div><b>{tr("${n} limit", { n: state.spending.limit.toFixed(2) })}</b><span>{tr("${n} spent", { n: state.spending.actual.toFixed(2) })}</span></div><div><span>{tr("${n} committed", { n: state.spending.committed.toFixed(2) })}</span><span>{tr("{working} running", { working: state.jobs.working })}</span></div></div>
      </aside>
      <section className="agent-current">
        <div className={`agent-orchestration ${state.orchestration.status}`}><div><span className="agent-live-dot" /><b>{state.orchestration.status === "ready" ? tr("Ready to continue") : state.orchestration.status === "running" ? tr("Production is running") : state.orchestration.status === "paused" ? tr("Production paused") : tr("Waiting for you")}</b><small>{state.orchestration.next_action}</small></div><button className="btn ghost" disabled={busy} onClick={() => run("orchestrate")}>{tr("Recheck project")}</button></div>
        <p className="eyebrow">{tr("Current check-in")}</p><h1>{current?.state === "needs_approval" ? tr("Review before FilmCrafter continues") : current?.label}</h1>
        <div className="agent-progress" aria-label={tr("Production progress")}>{state.stages.slice(0, 5).map((s) => <span key={s.id} className={s.state} title={`${s.label}: ${STATUS[s.state]}`} />)}</div>
        <section className={`agent-proof ${state.first_scene_proof.state}`}><div className="agent-proof-head"><div><p className="eyebrow">{tr("First-scene proof")}</p><h2>{state.first_scene_proof.heading || tr("Prove the creative direction before the whole film")}</h2></div><span>{state.first_scene_proof.state}</span></div><p>{state.first_scene_proof.message}</p>{state.first_scene_proof.shots.length > 0 && <div className="agent-proof-facts"><span><b>{state.first_scene_proof.shots.length}</b>{" "}{tr("shots only")}</span><span><b>{state.first_scene_proof.missing_keyframes?.length ?? 0}</b>{" "}{tr("keyframes needed")}</span><span><b>{state.first_scene_proof.missing_video?.length ?? 0}</b>{" "}{tr("videos needed")}</span><span><b>{state.first_scene_proof.requires_cost_review ? `~$${(state.first_scene_proof.estimated_usd ?? 0).toFixed(2)}` : tr("$0 cloud")}</b>{" "}{tr("estimated")}</span></div>}{state.first_scene_proof.departments && <div className="agent-departments">{[["visuals","Picture"],["dialogue","Dialogue"],["score",tr("Score")],["sfx","SFX"],["graphics",tr("Graphics")],["mix",tr("Mix")],["preview","Preview"]].map(([id, label]) => { const dep = state.first_scene_proof.departments?.[id]; return dep ? <div key={id} className={dep.status}><span>{dep.status === "complete" || dep.status === "prepared" || dep.status === "skipped" ? "✓" : dep.status === "needs_cost_review" || dep.status === "needs_media" ? "!" : "○"}</span><b>{label}</b><small>{dep.status.replace(/_/g, " ")}{dep.items ? ` · ${dep.items}` : ""}</small></div> : null; })}</div>}<div className="agent-inline">{state.first_scene_proof.can_start_local && <button className="btn hero" disabled={busy || state.paused} onClick={() => run("start_first_scene")}>{tr("Make first scene locally")}</button>}{state.first_scene_proof.requires_cost_review && <button className="btn hero" onClick={onManual}>{tr("Review price & make first scene")}</button>}<button className="btn ghost" disabled={busy || !state.first_scene_proof.shots.length} onClick={() => run("prepare_first_scene_departments")}>{tr("Prepare sound & graphics")}</button>{state.first_scene_proof.state === "working" && <button className="btn ghost" disabled={busy} onClick={() => run("orchestrate")}>{tr("Refresh progress")}</button>}{state.first_scene_proof.state === "complete" && !state.first_scene_proof.departments?.preview?.file && <button className="btn hero" disabled={busy} onClick={() => run("build_first_scene_preview")}>{tr("Build local preview")}</button>}{state.first_scene_proof.departments?.preview?.file && <b className="agent-proof-ready">{tr("Preview ready")}</b>}</div><small>{tr("Remaining scenes stay untouched. Paid voice, music and SFX always stop for their own cost and rights review.")}</small></section>
        <div className="agent-review">
          <div><h2>{current?.label}</h2><p>{current?.id === "story" ? tr("Your brief and production sequence are ready. Approving this records the checkpoint; it does not spend money.") : current?.state === "ready" ? tr("This stage is ready to prepare. Open Manual Studio for precise shot and asset controls, then return here to review progress.") : tr("Review the real project assets below. Approved work is preserved when you request a change.")}</p></div>
          {thumbs.length ? <div className="agent-previews">{thumbs.map((t) => <figure key={t.id}>{t.video ? <video src={t.src} muted preload="metadata" aria-label={tr("Preview for {shot}", { shot: t.shot })} /> : <img src={t.src} alt={tr("Preview for {shot}", { shot: t.shot })} />}<figcaption>{t.shot}</figcaption></figure>)}</div> : <div className="agent-empty-preview"><b>{state.existing.shots || 0}{" "}{tr("shots in this project")}</b><span>{current?.id === "story" ? tr("The plan uses your existing project and approved work.") : tr("Generated previews will appear here as they finish.")}</span></div>}
          <div className="agent-actions">{current?.state === "needs_approval" ? <button className="btn hero" disabled={busy || state.paused} onClick={() => run("approve", { stage: current.id, asset_versions: thumbs.map((x) => x.id) })}>{tr("Approve & continue")}</button> : <button className="btn hero" onClick={onManual}>{tr("Open in Manual Studio")}</button>}<button className="btn ghost" onClick={() => document.getElementById("agent-revision")?.focus()}>{tr("Request changes")}</button></div>
          <div className="agent-revision"><label htmlFor="agent-revision">{tr("Ask for a focused change")}</label><div><input id="agent-revision" value={revision} onChange={(e) => { setRevision(e.target.value); setImpact(null); }} placeholder={tr("Make Chloe's playground shots warmer…")} /><button aria-label={tr("Preview revision impact")} disabled={!revision.trim() || busy} onClick={previewRevision}>→</button></div><small>{tr("First review what changes and what stays locked. Recording a request does not spend money.")}</small>
            {impact && <div className={`agent-impact ${impact.needs_clarification ? "ambiguous" : ""}`} role="status"><div><b>{impact.needs_clarification ? tr("Choose a more specific scope") : tr("{regeneration_count} shot{n} affected", { regeneration_count: impact.regeneration_count, n: impact.regeneration_count === 1 ? "" : "s" })}</b><span>{impact.warning}</span></div><dl><dt>{tr("Scenes")}</dt><dd>{impact.affected_scenes.length ? impact.affected_scenes.join(", ") : tr("None matched")}</dd><dt>{tr("Approved work kept")}</dt><dd>{impact.preserved_approved_assets}{" "}{tr("asset")}{impact.preserved_approved_assets === 1 ? "" : pluralS}</dd><dt>{tr("Downstream review")}</dt><dd>{impact.downstream_stages.length}{" "}{tr("stage")}{impact.downstream_stages.length === 1 ? "" : pluralS}</dd></dl><div className="agent-inline"><button className="btn hero" disabled={busy || impact.needs_clarification} onClick={recordRevision}>{tr("Record focused revision")}</button><button className="btn ghost" onClick={() => setImpact(null)}>{tr("Edit request")}</button></div></div>}
          </div>
        </div>
      </section>
      <aside className="agent-plan"><section className="agent-inbox"><h2>{tr("Production inbox")}{" "}<span>{state.inbox.length}</span></h2>{state.inbox.length ? <ul>{state.inbox.slice(0, 5).map((item) => <li key={item.id} className={item.kind}><span aria-hidden="true">{item.kind === "failure" || item.kind === "uncertain" ? "!" : item.kind === "approval" ? "✓" : "↻"}</span><button onClick={item.action === "manual" ? onManual : () => document.getElementById("agent-revision")?.focus()}><b>{item.title}</b><small>{item.detail}</small></button></li>)}</ul> : <p>{tr("Nothing needs your attention.")}</p>}</section><h2>{tr("Production plan")}</h2><ol>{state.stages.map((s) => <li key={s.id} className={s.id === state.current ? "current" : ""}><span className={`agent-status ${s.state}`} aria-hidden="true" /><div><b>{s.label}</b><small>{STATUS[s.state]}</small></div></li>)}</ol>
        {state.brief.checkin_mode === "autopilot" && <div className="agent-autopilot"><h3>{tr("Autopilot")}</h3><p>{tr("Runs unattended on ComfyUI. Cloud keyframes still show their price first.")}</p><button className="btn hero" disabled={busy || !overnight?.ready || overnight?.active} onClick={async () => { try { const r = await api.overnight<typeof overnight>(project.dir, "start"); setOvernight(r); if (r?.needs_confirm) setError(`Cloud keyframes need approval${r.usd != null ? ` (about $${r.usd.toFixed(2)})` : ""}. Open Manual Studio to review and confirm.`); } catch (e) { setError(errorText(e)); } }}>{overnight?.active ? tr("Autopilot running") : overnight?.ready ? tr("Start Autopilot") : tr("Set up ComfyUI to start")}</button></div>}
        <h3>{tr("Latest activity")}</h3><ul className="agent-activity">{[...state.activity].reverse().slice(0, 5).map((a) => <li key={a.id}>{a.text}</li>)}</ul>
        {state.jobs.failed > 0 && <button className="btn ghost" onClick={onManual}>{tr("Review")}{" "}{state.jobs.failed}{" "}{tr("failed job")}{state.jobs.failed === 1 ? "" : pluralS}</button>}
      </aside>
    </main>}
    {error && <div className="agent-error" role="alert">{error}<button onClick={() => setError("")} aria-label={tr("Dismiss")}>×</button></div>}
    {chat && <DirectorChat dir={project.dir} onClose={() => setChat(false)} onChanged={load} />}
  </div>;
}

function BriefFields({ brief, setBrief, story = false }: { brief: AgentStudioState["brief"]; setBrief: (b: AgentStudioState["brief"]) => void; story?: boolean }) {
  return <div className="agent-fields">{story && <label>{tr("Story")}<textarea value={brief.story} onChange={(e) => setBrief({ ...brief, story: e.target.value })} /></label>}
    <fieldset><legend>{tr("Visual style")}</legend><StyleCards value={brief.style} onChange={(style) => setBrief({ ...brief, style })} /></fieldset>
    <label>{tr("Target length")}<select value={brief.duration} onChange={(e) => setBrief({ ...brief, duration: e.target.value })}><option value="30–60 seconds">{tr("30–60 seconds")}</option><option value="1–2 minutes">{tr("1–2 minutes")}</option><option value="3–4 minutes">{tr("3–4 minutes")}</option><option value="5–8 minutes">{tr("5–8 minutes")}</option></select></label>
    <label>{tr("Aspect ratio")}<select value={brief.aspect} onChange={(e) => setBrief({ ...brief, aspect: e.target.value })}>{["2.39:1", "21:9", "16:9", "4:3", "1:1", "4:5", "9:16"].map((x) => <option key={x}>{x}</option>)}</select></label>
    <label>{tr("Budget limit ($)")}<input type="number" min="0" step="1" value={brief.budget_limit} onChange={(e) => setBrief({ ...brief, budget_limit: Number(e.target.value) })} /></label>
    <label>{tr("How should the agent work?")}<select value={brief.checkin_mode} onChange={(e) => setBrief({ ...brief, checkin_mode: e.target.value as typeof brief.checkin_mode })}><option value="guided">{tr("Guide me — every stage")}</option><option value="balanced">{tr("Collaborate — key milestones")}</option><option value="autopilot">{tr("Autopilot — budget and ambiguity only")}</option></select></label>
  </div>;
}

function StyleCards({ value, onChange, compact = false }: { value: string; onChange: (value: string) => void; compact?: boolean }) {
  return <div className={`style-cards ${compact ? "compact" : ""}`}>{VISUAL_STYLES.map(([id, title, hint]) => <button type="button" key={id} className={value === id ? "selected" : ""} aria-pressed={value === id} onClick={() => onChange(id)}><b>{title}</b><span>{hint}</span></button>)}</div>;
}

function ProductionModels({ brief, setBrief, media, audio }: { brief: AgentStudioState["brief"]; setBrief: (b: AgentStudioState["brief"]) => void; media: { image: MediaModel[]; video: MediaModel[] }; audio: AudioProvider[] }) {
  const setMedia = (kind: "image" | "video", value: string) => { const row = media[kind].find((m) => `${m.provider}|${m.model}` === value); setBrief({ ...brief, [`${kind}_provider`]: row?.provider ?? "auto", [`${kind}_model`]: row?.model ?? "auto" }); };
  const val = (kind: "image" | "video") => `${brief[`${kind}_provider` as "image_provider" | "video_provider"] ?? "auto"}|${brief[`${kind}_model` as "image_model" | "video_model"] ?? "auto"}`;
  const music = audio.filter((p) => p.kind === "music"), sfx = audio.filter((p) => p.kind === "sfx");
  const chosen = [brief.image_provider, brief.video_provider, brief.voice_provider, brief.music_provider, brief.sfx_provider].filter((x) => x && x !== "auto").length;
  return <details className="production-models"><summary><span>{tr("Production models")}</span><small>{chosen ? tr("{chosen} department choice{n}", { chosen: chosen, n: chosen === 1 ? "" : "s" }) : tr("Automatic for every department")}</small></summary><p className="agent-fine">{tr("Choose each department. “Automatic” follows Plan & budget and can be changed later.")}</p>
    <label>{tr("Character, set & keyframe images")}<select value={val("image")} onChange={(e) => setMedia("image", e.target.value)}><option value="auto|auto">{tr("Automatic image model")}</option>{media.image.map((m) => <option key={`${m.provider}|${m.model}`} value={`${m.provider}|${m.model}`}>{m.label} · {m.provider}</option>)}</select></label>
    <label>{tr("Shot video")}<select value={val("video")} onChange={(e) => setMedia("video", e.target.value)}><option value="auto|auto">{tr("Automatic video model")}</option>{media.video.map((m) => <option key={`${m.provider}|${m.model}`} value={`${m.provider}|${m.model}`}>{m.label} · {m.provider}</option>)}</select></label>
    <label>{tr("Voices")}<select value={brief.voice_provider ?? "elevenlabs"} onChange={(e) => setBrief({ ...brief, voice_provider: e.target.value })}><option value="elevenlabs">{tr("ElevenLabs voice design")}</option><option value="own">{tr("Use recorded/imported voices")}</option><option value="none">{tr("No dialogue generation")}</option></select></label>
    <label>{tr("Score / music")}<select value={brief.music_provider ?? "auto"} onChange={(e) => setBrief({ ...brief, music_provider: e.target.value })}><option value="auto">{tr("Automatic music model")}</option><option value="own">{tr("Use my music")}</option><option value="none">{tr("No score")}</option>{music.map((p) => <option key={p.id} value={p.id}>{p.label} · {p.cost_words}</option>)}</select></label>
    <label>{tr("SFX & ambience")}<select value={brief.sfx_provider ?? "auto"} onChange={(e) => setBrief({ ...brief, sfx_provider: e.target.value })}><option value="auto">{tr("Automatic SFX model")}</option><option value="library">{tr("Use my sound library first")}</option><option value="none">{tr("No generated SFX")}</option>{sfx.map((p) => <option key={p.id} value={p.id}>{p.label} · {p.cost_words}</option>)}</select></label>
  </details>;
}
