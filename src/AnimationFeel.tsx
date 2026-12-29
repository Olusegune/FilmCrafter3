import { t as tr } from "./i18n";
import { useEffect, useState } from "react";
import { api, errorText, type ActionPlan, type ActionTypes, type AnimationFeel, type FeelOptions } from "./api";

type Props = { dir: string; plan: ActionPlan; busy: boolean; change: (p: ActionPlan) => void; working: (s: string) => void; report: (s: string) => void };

const NONE: AnimationFeel = { personality: "Custom", cadence: 2, squash: 0, anticipation: 0, overshoot: 0, smear: 0, comic_pause: 0, face: 0 };

/** How the film moves: an Animation Personality to start from, then every setting on its own. Cadence and comic pauses change the film's real timing; the rest change the words the pictures are asked with. */
export function AnimationFeel({ dir, plan, busy, change, working, report }: Props) {
  const [opts, setOpts] = useState<FeelOptions | null>(null);
  const [draft, setDraft] = useState<AnimationFeel>(plan.feel ?? NONE);
  const applied = plan.status === "applied";
  useEffect(() => { api.filmChoreography<ActionTypes>("types", dir).then((t) => setOpts(t?.feel ?? null)).catch(() => setOpts(null)); }, [dir]);
  useEffect(() => { setDraft(plan.feel ?? NONE); }, [plan.id, plan.revision]);
  if (!opts?.controls) return null;
  const base = { id: plan.id, revision: plan.revision };
  const changed = JSON.stringify(draft) !== JSON.stringify(plan.feel ?? NONE);
  const send = async (patch: Record<string, unknown>) => {
    working("boards"); report("");
    try { change(await api.filmChoreography("update", dir, { ...base, ...patch })); } catch (e) { report(errorText(e)); } finally { working(""); }
  };
  const pick = (name: string) => setDraft(name === tr("Custom") ? { ...draft, personality: "Custom" } : { personality: name, ...opts.personalities[name] });
  return <details aria-label={tr("How it moves")}>
    <summary>{tr("How it moves")}{plan.feel ? ` · ${plan.feel.personality}` : ""}</summary>
    <fieldset disabled={busy || applied} className="ac-grid">
      <label className="field">{tr("Animation Personality")}<select className="text-input" value={draft.personality} onChange={(e) => pick(e.target.value)}>
        <option value="Custom">{tr("Custom")}</option>{Object.keys(opts.personalities).map((n) => <option key={n}>{n}</option>)}</select></label>
      <label className="field">{tr("Cadence")}<select className="text-input" value={draft.cadence} onChange={(e) => setDraft({ ...draft, personality: "Custom", cadence: Number(e.target.value) as 1 | 2 | 3 })}>
        {Object.entries(opts.cadences).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {opts.controls.map((c) => <label className="field" key={c.id}>{c.name}
        <select className="text-input" value={draft[c.id as keyof AnimationFeel] as number} onChange={(e) => setDraft({ ...draft, personality: "Custom", [c.id]: Number(e.target.value) })}>
          {opts.levels.map((l, i) => <option key={l} value={i}>{l}</option>)}</select></label>)}
    </fieldset>
    <p className="why">{tr("Cadence sets how often a new drawing appears and changes the board and the timeline. Comic pauses hold the reaction and reveal beats by {pause_frames} frames a step. The other settings change the wording the pictures are asked with.", { pause_frames: opts.pause_frames })}</p>
    {!applied && <div className="cv-actions">
      <button className="btn primary" disabled={busy || !changed} onClick={() => void send({ feel: draft })}>{tr("Use this feel")}</button>
      <button className="btn" disabled={busy} onClick={() => void send({ pacing: "suggested" })}>{tr("Suggest slow, hold and speed-up for each beat")}</button>
    </div>}
  </details>;
}

/** The three per-beat choices: whether the beat attacks, defends, counters or recovers; whether it slows, holds or speeds up; and which walk cycle a character uses. */
export function BeatMoves({ opts, value, disabled, set }: { opts: FeelOptions | null; value: { stance?: string; pace?: string; walk?: string }; disabled: boolean; set: (k: "stance" | "pace" | "walk", v: string) => void }) {
  if (!opts?.stances) return null;
  const one = (k: "stance" | "pace" | "walk", label: string, list: string[]) => <label>{label}
    <select className="text-input" disabled={disabled} value={value[k] ?? ""} onChange={(e) => set(k, e.target.value)}><option value="">{tr("Not set")}</option>{list.map((v) => <option key={v}>{v}</option>)}</select></label>;
  return <>{one("stance", "Stance", opts.stances)}{one("pace", "Pace", opts.paces)}{one("walk", "Walk cycle", opts.walks)}</>;
}
