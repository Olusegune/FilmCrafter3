import { t as tr } from "./i18n";
import { AnimationBoards } from "./AnimationBoards";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { api, errorText, type FilmStatus, type ActionList, type ActionPlan, type ActionTypes, type ShotsView } from "./api";
import * as I from "./icons";
import { Sheet } from "./Sheet";
import { actionWords, beatLabel, momentumWords } from "./choreoWords";

/**
 * "Action scene": plan a fight, chase or sports moment as short shots a video model can really make. It plans and shows; nothing is sent anywhere and nothing is bought. Adding the plan to the
 * film creates NEW shots after a shot you choose: no existing shot is changed.
 */
export function ActionChoreo({ dir, shots, characters, onClose, onAdded }: { dir: string; shots: ShotsView; characters: string[]; onClose: () => void; onAdded: () => void }) {
  const [kinds, setKinds] = useState<ActionTypes | null>(null);
  const [plan, setPlan] = useState<ActionPlan | null>(null);
  const [earlier, setEarlier] = useState<ActionList["plans"]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const scenes = shots.scenes.map((s) => s.number);
  const [form, setForm] = useState({ type: "fight", scene: scenes[0] ?? 1, a: "", b: "", beats: 8, intensity: "grounded", outcome: "a_wins", place: "", weapon: "", variation: 0 });
  const [mode, setMode] = useState("");
  const [look, setLook] = useState("");
  const [recipe, setRecipe] = useState("");
  const [prop, setProp] = useState("pancake");
  const [after, setAfter] = useState("");
  const sceneShots = useMemo(() => shots.shots.filter((s) => s.scene === form.scene), [shots, form.scene]);
  const sceneNames = useMemo(() => [...new Set([...sceneShots.flatMap((s) => s.characters), ...characters])], [sceneShots, characters]);
  const kind = kinds?.types.find((t) => t.id === form.type);
  useEffect(() => {          // a film set up as Anime or 2D Cartoon opens the Action scene in that look (still changeable here)
    api.film<FilmStatus>("status", dir).then((st) => {
      const fl = st.film_look;
      if (fl && (fl.mode === "anime" || fl.mode === "cartoon") && fl.look) { setMode(fl.mode); setLook(fl.look); }
    }).catch(() => {});
  }, [dir]);
  useEffect(() => { api.filmChoreography<ActionTypes>("types", dir).then(setKinds).catch((e) => setErr(errorText(e))); api.filmChoreography<ActionList>("list", dir).then((l) => setEarlier(l.plans)).catch(() => {}); }, [dir, plan?.id, plan?.status]);
  useEffect(() => { if (mode && !recipe && kinds?.recipes?.[mode]?.[0]) setRecipe(kinds.recipes[mode][0]); }, [mode, recipe, kinds]);       // a look chosen for the film still needs a sequence
  useEffect(() => { setAfter(sceneShots[sceneShots.length - 1]?.id ?? ""); }, [sceneShots]);

  const split = (v: string) => v.split(/[,;&]|\band\b/).map((x) => x.trim()).filter(Boolean);
  const make = async (variation = form.variation) => {
    setBusy("plan"); setErr("");
    try { setPlan(await api.filmChoreography<ActionPlan>("generate", dir, { type: form.type, scene: form.scene, side_a: split(form.a), side_b: split(form.b), beats: form.beats, intensity: form.intensity, outcome: form.outcome, place: form.place, weapon: form.weapon, variation, ...(mode ? {animation: mode, look, recipe, prop} : {}) })); setForm((f) => ({ ...f, variation })); }
    catch (e) { setErr(errorText(e)); }
    setBusy("");
  };
  const edit = async (n: number, patch: Record<string, unknown>) => {
    if (!plan) return;
    try { setPlan(await api.filmChoreography<ActionPlan>("update", dir, { id: plan.id, beats: [{ n, ...patch }] })); } catch (e) { setErr(errorText(e)); }
  };
  const add = async () => {
    if (!plan) return;
    setBusy("add"); setErr("");
    try { const r = await api.filmChoreography<{ plan: ActionPlan; added: string[] }>("apply", dir, { id: plan.id, after }); setPlan(r.plan); onAdded(); } catch (e) { setErr(errorText(e)); }
    setBusy("");
  };
  const open = async (id: string) => { try { setPlan(await api.filmChoreography<ActionPlan>("get", dir, { id })); } catch (e) { setErr(errorText(e)); } };

  return createPortal(                                               // on the page itself: the Shots screen has its own layout, which would push a dialog off-centre
    <Sheet label={tr("Action scene")} className="ac" onDismiss={() => !busy && onClose()}>
      <div className="vs-head"><h2>{tr("Action scene")}</h2><div style={{ flex: 1 }} /><button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
      {err && <p className="why ac-warn" role="alert">{err}</p>}
      {!plan && kinds && <>
        <div className="cv-actions">{["", "anime", "cartoon"].map(m =>
          <button key={m} className={mode === m ? "btn primary" : "btn"} aria-pressed={mode === m}
            disabled={!!busy || (!!m && !kinds.looks?.[m])} onClick={() => {
              setMode(m); setLook((kinds.lookOrder?.[m] ?? [])[0] ?? ""); setRecipe(kinds.recipes?.[m]?.[0] ?? "");
              setForm({...form,type:"fight"});
            }}>{m === "anime" ? tr("Anime") : m ? tr("2D Cartoon") : tr("Classic action")}</button>)}</div>
        {mode ? <>
          <p className="why">{tr("Plan nine poses with up to four performers. List each side’s lead first, followed by allies separated by commas. Adjust the timing and export your drawings locally.")}</p>
          <div className="ac-grid">
            <label className="field">{tr("Sequence")}<select className="text-input" value={recipe} onChange={e=>setRecipe(e.target.value)}>
              {kinds.recipes?.[mode]?.map(x=><option key={x}>{x}</option>)}</select></label>
            <label className="field">{tr("Art direction")}<select className="text-input" value={look} onChange={e=>setLook(e.target.value)}>
              {(kinds.lookOrder?.[mode] ?? []).map(x=><option key={x}>{x}</option>)}</select></label>
            {mode==="cartoon" && <label className="field">{tr("Comic prop")}<input className="text-input" value={prop} onChange={e=>setProp(e.target.value)}/></label>}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(100px,1fr))",gap:6}}>
            {(kinds.lookOrder?.[mode] ?? []).map((name,i) => {

              return <button key={name} className="ac-kind" aria-pressed={look===name} onClick={()=>setLook(name)}
                style={{display:"block",padding:5,outline:look===name?"2px solid var(--gold, #e8b45c)":undefined}}>
                <img src={"/animation/"+mode+"/"+i+".webp"} loading="lazy" alt="" style={{display:"block",width:"100%",aspectRatio:"1",borderRadius:4}}/>
                {name}</button>;
            })}
          </div><div style={{display:"flex",alignItems:"center",gap:14,marginBlock:10}}>
            {look && <img alt={look+" preview"} width={180} height={180} src={"/animation/"+mode+"/"+kinds.lookOrder?.[mode]?.indexOf(look)+".webp"}/>}
            <div><b>{look}</b><p className="why">{kinds.looks?.[mode]?.[look]}</p></div>
          </div>
        </> : <><p className="ac-lead">{tr("Plan a fight, a chase or a sports moment as a run of short shots. Video models draw one clear thing well and long sequences badly, so the plan cuts the action the way an action editor does: the place first, then a swing and its landing in separate shots, a cut to a hand or a face, and the upper hand swinging from one side to the other. It is free and nothing is sent anywhere.")}</p>
        <div className="ac-kinds" role="radiogroup" aria-label={tr("Kind of action")}>
          {kinds.types.map((t) => <button key={t.id} role="radio" aria-checked={form.type === t.id} className={`ac-kind ${form.type === t.id ? "on" : ""}`} onClick={() => setForm({ ...form, type: t.id })}>
            <b>{t.label}</b><span>{t.blurb}</span></button>)}
        </div></>}
        <div className="ac-grid">
          <label className="field"><span>{tr("In which scene")}</span><select className="text-input" value={form.scene} onChange={(e) => setForm({ ...form, scene: Number(e.target.value) })}>{scenes.map((n) => <option key={n} value={n}>{tr("Scene {n}", { n: n })}</option>)}</select></label>
          <label className="field"><span>{form.type === "chase" || form.type === "vehicle" ? tr("Who runs (or drives)") : form.type === "sport" ? tr("The player") : tr("First side")}</span>
            <input className="text-input" list="ac-names" value={form.a} onChange={(e) => setForm({ ...form, a: e.target.value })} placeholder={sceneNames[0] ?? tr("A name")} /></label>
          <label className="field"><span>{form.type === "chase" || form.type === "vehicle" ? tr("Who follows") : form.type === "sport" ? tr("The opponent (optional)") : tr("Other side")}</span>
            <input className="text-input" list="ac-names" value={form.b} onChange={(e) => setForm({ ...form, b: e.target.value })} placeholder={sceneNames[1] ?? tr("A name")} /></label>
          <datalist id="ac-names">{sceneNames.map((n) => <option key={n} value={n} />)}</datalist>
          {!mode && <><label className="field"><span>{tr("How it ends")}</span><select className="text-input" value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })}>{kinds.outcomes.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
          <label className="field"><span>{tr("How it feels")}</span><select className="text-input" value={form.intensity} onChange={(e) => setForm({ ...form, intensity: e.target.value })}>{kinds.intensity.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
          <label className="field"><span>{tr("How many shots: {beats}", { beats: form.beats })}</span><input type="range" min={kinds.limits.min_beats} max={kinds.limits.max_beats} value={form.beats} onChange={(e) => setForm({ ...form, beats: Number(e.target.value) })} aria-label={tr("How many shots")} /></label></>}
          {(form.type === "armed" || form.type === "vehicle") && <label className="field"><span>{form.type === "armed" ? tr("The weapon") : tr("The vehicle")}</span><input className="text-input" value={form.weapon} onChange={(e) => setForm({ ...form, weapon: e.target.value })} placeholder={form.type === "armed" ? tr("a staff") : tr("the car")} /></label>}
          <label className="field"><span>{tr("Where (optional)")}</span><input className="text-input" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} placeholder={tr("the scene's place")} /></label>
        </div>
        {!mode && kind && <p className="why">{tr("Good for: {good_for}", { good_for: kind.good_for })}</p>}
        <div className="cv-actions"><button className="btn primary" disabled={!!busy || !form.a.trim() || (!!mode && !form.b.trim())} onClick={() => void make(0)}>{busy === "plan" ? tr("Planning…") : tr("Plan it")}</button>
          <span className="why">{tr("Free. The same choices always give the same plan;")}{" "}<b>{tr("Try another")}</b>{" "}{tr("gives a different one.")}</span></div>
        {earlier.length > 0 && <details className="ac-earlier"><summary>{tr("Earlier plans ({n})", { n: earlier.length })}</summary><ul>{earlier.map((p) => <li key={p.id}><button className="link" onClick={() => void open(p.id)}>{p.animation ? p.recipe + " · " + p.cut : actionWords(p.type)}{" "}{tr("in scene")}{" "}{p.scene}, {p.beats}{" "}{tr("shots,")}{" "}{p.seconds} s{p.status === "applied" ? tr(" (in the film)") : ""}</button></li>)}</ul></details>}
      </>}
      {plan?.animation && <>
        <AnimationBoards key={plan.id} dir={dir} plan={plan} busy={!!busy} change={next => { setPlan(next); if(next.status==="applied") onAdded(); }}
          working={setBusy} report={setErr}/>
        <button className="btn ghost" disabled={!!busy} onClick={()=>setPlan(null)}>{tr("Back to plans")}</button>
      </>}
      {plan && !plan.animation && <>
        <p className="ac-lead"><b>{actionWords(plan.type)}</b>{" "}{tr("in scene")}{" "}{plan.scene}: {plan.beats.length}{" "}{tr("shots, about")}{" "}{plan.seconds}{" "}{tr("seconds.")}{" "}{plan.status === "applied" ? <>{tr("Added to the film as")}{" "}{plan.applied.join(", ")}.</> : tr("Change any line, then add it to the film.")}</p>
        <p className="why"><b>{tr("Geography.")}</b> {plan.geography}</p>
        <ol className="ac-beats">{plan.beats.map((b) => (
          <li key={b.n} className={`ac-beat ${b.kind}`}>
            <div className="ac-head"><b>{b.n}. {beatLabel(b.kind)}</b><span className="dim">{b.framing}, {b.movement}, {b.seconds} s</span><span className={`ac-mom ${b.momentum}`}>{momentumWords(b.momentum, plan.sides.a[0], plan.sides.b[0])}</span></div>
            {plan.status === "applied" ? <p className="ac-text">{b.text}</p>
              : <textarea className="text-input" rows={2} defaultValue={b.text} aria-label={tr("Shot {n} text", { n: b.n })} onBlur={(e) => { if (e.target.value.trim() && e.target.value !== b.text) void edit(b.n, { text: e.target.value }); }} />}
            <div className="dim ac-sound">{tr("Sound: {sound}", { sound: b.sound })}</div>
          </li>))}</ol>
        {plan.warnings.map((w) => <p key={w} className="why">{w}</p>)}
        {plan.status !== "applied" && <div className="cv-actions">
          <label className="ac-after">{tr("Add after")}{" "}<select className="text-input" value={after} onChange={(e) => setAfter(e.target.value)}>{sceneShots.map((s) => <option key={s.id} value={s.id}>{s.id}{s.title && s.title !== "New shot" ? ` · ${s.title}` : ""}</option>)}</select></label>
          <button className="btn primary" disabled={!!busy} onClick={() => void add()}>{busy === "add" ? tr("Adding…") : tr("Add these {n} shots to the film", { n: plan.beats.length })}</button>
          <button className="btn" disabled={!!busy} onClick={() => void make(form.variation + 1)}>{tr("Try another")}</button>
          <button className="btn ghost" disabled={!!busy} onClick={() => setPlan(null)}>{tr("Back")}</button>
          <span className="why">{tr("New shots only: no existing shot is changed.")}</span></div>}
        {plan.status === "applied" && <div className="cv-actions"><button className="btn primary" onClick={onClose}>{tr("Done")}</button><button className="btn" onClick={() => setPlan(null)}>{tr("Plan another")}</button></div>}
      </>}
    </Sheet>,
    document.body,
  );
}
