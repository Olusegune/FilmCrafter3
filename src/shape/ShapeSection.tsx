import { t as tr } from "../i18n";
import { useEffect, useRef, useState } from "react";
import * as I from "../icons";
import "./shape.css";
import { Mannequin } from "./Mannequin";
import {
  commit, controlSpecs, createProfile, describe, newHistory, presetFor, presets, readProfile, redo, resetControl, setLinked, setNotes, setPreset, undo, warnings,
  MAX_SHAPE_NOTES, type ControlId, type PresetId, type ProportionProfile,
} from "./proportions";
import { LEVELS, applyRecipe, applyTrait, clearTraits, groupLabel, hasTrait, levelLabel, presetById, recipes, removeTrait, setTraitLevel, shapePresets, traitsOf, type Level, type PresetGroup } from "./shapePresets";

/** What is sent to the engine for a profile: the words for the prompts (none for a natural shape) and the numbers behind them. */
export function shapePayload(profile: ProportionProfile): { profile: ProportionProfile | null; words: string } {
  const words = describe(profile);
  return { profile: words ? profile : null, words };
}

const SAVE_AFTER_MS = 600;

function Picture({ id, size }: { id: string; size: number }) {
  const [missing, setMissing] = useState(false);
  return missing ? <span className="sh-icon" style={{ width: size, height: size }} aria-hidden="true" />
    : <img className="sh-icon" src={`/art/shape/128/${id}.png`} width={size} height={size} alt="" loading="lazy" draggable={false} onError={() => setMissing(true)} />;
}

/**
 * A character's body and face: make them longer, wider, bigger-headed, or exaggerate one feature. Ready-made presets (stacking, each at three strengths), whole character types,
 * and a slider for every measurement. Saved on the character by itself, like the other fields; Undo takes a change back. It only changes words in prompts: nothing is made or paid for here.
 */
export function ShapeSection({ name, saved, id, onSave }: { id: string; name: string; saved: unknown; onSave: (payload: { profile: ProportionProfile | null; words: string }) => void }) {
  const [history, setHistory] = useState(() => newHistory(saved ? readProfile(saved, id) : createProfile(id)));
  const profile = history.present;
  const [level, setLevel] = useState<Level>(2);
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [said, setSaid] = useState("");
  const [open, setOpen] = useState(!!saved);

  // Saving waits for a pause (a slider moves many times), and happens at once when this character is left.
  const pending = useRef<ProportionProfile | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const save = useRef(onSave);
  save.current = onSave;
  const flush = useRef(() => {
    window.clearTimeout(timer.current);
    const p = pending.current;
    pending.current = null;
    if (p) save.current(shapePayload(p));
  });
  useEffect(() => flush.current, []);
  const keep = (next: ProportionProfile) => {
    pending.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush.current, SAVE_AFTER_MS);
  };
  const change = (next: ProportionProfile, tell = "") => {
    if (next === profile) return;
    setHistory((h) => commit(h, next));
    keep(next);
    setSaid(tell);
  };
  const step = (move: typeof undo<ProportionProfile>) => { const h = move(history); if (h !== history) { setHistory(h); keep(h.present); setSaid(tr("Shape changed.")); } };

  const on = traitsOf(profile);
  const words = describe(profile);
  const q = find.trim().toLowerCase();
  const match = (text: string) => !q || text.toLowerCase().includes(q);
  const summary = on.length ? on.map((t) => presetById(t.id)?.label).join(", ") : words ? "Adjusted" : "Natural";
  const sliders = controlSpecs.filter((c) => all || c.main || profile.controls[c.id].source === "override");
  const concerns = warnings(profile);

  const togglePreset = (pid: string, label: string) => hasTrait(profile, pid)
    ? change(removeTrait(profile, pid), `${label} taken off.`)
    : change(applyTrait(profile, pid, level), `${label} on, ${levelLabel[level].toLowerCase()}.`);
  const toggleRecipe = (rid: string, label: string, traits: ReadonlyArray<readonly [string, Level]>) => traits.every(([t]) => hasTrait(profile, t))
    ? change(traits.reduce((p, [t]) => removeTrait(p, t), profile), `${label} taken off.`)
    : change(applyRecipe(profile, rid), `${label} on.`);

  const shownRecipes = recipes.filter((r) => match(`${r.label} ${r.hint}`));
  const groups: PresetGroup[] = ["whole", "part", "feature"];
  const shownPresets = groups.map((g) => [g, shapePresets.filter((p) => p.group === g && match(`${p.label} ${p.hint} ${p.words}`))] as const).filter(([, l]) => l.length);

  return (
    <details className="sh" open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><h3>{tr("Body & face shape")}</h3><span className="dim">{summary}</span></summary>
      {open && <div className="sh-body">
        <aside className="sh-figure">
          <Mannequin profile={profile} compare />
          <p className="dim">{tr("A diagram of the target, not a picture of {name}. The dashed outline is the natural shape.", { name: name })}</p>
          <div className="sh-actions">
            <button type="button" className="btn ghost sm" disabled={!history.past.length} onClick={() => step(undo)}>{tr("Undo")}</button>
            <button type="button" className="btn ghost sm" disabled={!history.future.length} onClick={() => step(redo)}>{tr("Redo")}</button>
            <button type="button" className="btn ghost sm" disabled={!words} onClick={() => change(createProfile(id), "Back to the natural shape.")}>{tr("Back to natural")}</button>
          </div>
          {concerns.length > 0 && <ul className="sh-warn" aria-label={tr("Things to check")}>{concerns.slice(0, 3).map((w) => <li key={w.id}><I.Alert size={13} /> <span>{w.message}</span></li>)}</ul>}
        </aside>

        <div className="sh-controls">
          <div className="sh-bar">
            <input type="search" className="text-input" value={find} onChange={(e) => setFind(e.target.value)} placeholder={tr("Find: long, wide, ears, hands…")} aria-label={tr("Find a shape preset")} />
            <div className="sh-levels" role="group" aria-label={tr("Strength of the next preset")}>
              {LEVELS.map((l) => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{levelLabel[l]}</button>)}
            </div>
          </div>

          {on.length > 0 && <section aria-label={tr("On this character")}>
            <div className="sh-head"><h4>{tr("On this character")}</h4><button type="button" className="link" onClick={() => change(clearTraits(profile), "All presets taken off.")}>{tr("Take all off")}</button></div>
            <ul className="sh-on">{on.map((t) => {
              const p = presetById(t.id);
              if (!p) return null;
              return <li key={t.id}><Picture id={t.id} size={28} /><b>{p.label}</b>
                <span className="sh-levels" role="group" aria-label={tr("Strength of {label}", { label: p.label })}>{LEVELS.map((l) => <button key={l} type="button" aria-pressed={t.level === l} onClick={() => change(setTraitLevel(profile, t.id, l), `${p.label} is now ${levelLabel[l].toLowerCase()}.`)}>{levelLabel[l]}</button>)}</span>
                <button type="button" className="icon-btn" aria-label={tr("Take off {label}", { label: p.label })} onClick={() => change(removeTrait(profile, t.id), `${p.label} taken off.`)}><I.Close size={13} /></button></li>;
            })}</ul>
          </section>}

          {shownPresets.map(([g, list]) => <section key={g} aria-label={groupLabel[g]}><h4>{groupLabel[g]}</h4>
            <div className="sh-grid">{list.map((p) => <button key={p.id} type="button" className="sh-card" aria-pressed={!!hasTrait(profile, p.id)} title={p.hint} onClick={() => togglePreset(p.id, p.label)}><Picture id={p.id} size={56} /><span>{p.label}</span></button>)}</div></section>)}
          {shownRecipes.length > 0 && <section aria-label={tr("Character types")}><h4>{tr("Character types")}{" "}<span className="dim">{tr("several presets at once")}</span></h4>
            <div className="sh-grid">{shownRecipes.map((r) => <button key={r.id} type="button" className="sh-card" aria-pressed={r.traits.every(([t]) => hasTrait(profile, t))} title={r.hint} onClick={() => toggleRecipe(r.id, r.label, r.traits)}><Picture id={r.id} size={56} /><span>{r.label}</span></button>)}</div></section>}
          {!shownRecipes.length && !shownPresets.length && <p className="dim" role="status">{tr("No preset matches that. Try a body part (arms, hands, eyes) or a word like long or wide.")}</p>}

          <section aria-label={tr("Measurements")}>
            <div className="sh-head"><h4>{tr("Measurements")}</h4>
              <label className="sh-start"><span className="dim">{tr("Starting figure")}</span>
                <select className="text-input" value={profile.preset} onChange={(e) => change(setPreset(profile, e.target.value as PresetId), `Starting figure: ${presetFor(e.target.value as PresetId).label}.`)}>
                  {presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label></div>
            <div className="sh-sliders">{sliders.map((c) => {
              const v = profile.controls[c.id];
              return <div key={c.id} className="sh-slider">
                <label htmlFor={`sh-${c.id}`}>{c.label}</label><output className="num">{v.value} <span className="dim">{c.shown ?? c.unit}</span></output>
                <input id={`sh-${c.id}`} type="range" min={c.min} max={c.max} step={c.step} value={v.value} title={c.measure} onChange={(e) => change(setLinked(profile, c.id as ControlId, Number(e.target.value)))} />
                {v.source === "override" && <button type="button" className="link" onClick={() => change(resetControl(profile, c.id), `${c.label} reset.`)}>{tr("Reset")}<span className="sr-only"> {c.label}</span></button>}
              </div>;
            })}</div>
            <button type="button" className="link" onClick={() => setAll(!all)}>{all ? tr("Fewer measurements") : tr("All measurements")}</button>
          </section>

          <label className="field"><span>{tr("Anything else about the shape")}</span>
            <textarea className="text-input" rows={2} maxLength={MAX_SHAPE_NOTES} defaultValue={profile.notes ?? ""} key={profile.notes ?? ""} placeholder={tr("A barrel chest, one shoulder higher than the other…")} onBlur={(e) => { if (e.target.value.trim() !== (profile.notes ?? "")) change(setNotes(profile, e.target.value)); }} /></label>

          <details className="sh-words"><summary>{tr("What gets added to prompts")}</summary><p>{words || tr("Nothing: this character has a natural shape.")}</p></details>
          <p className="dim">{tr("Saved on {name} and written into the prompts of their shots from the next time you open Make. Pictures already made are not changed. Models follow shape in words only loosely, so check the first picture before making video.", { name: name })}</p>
        </div>
      </div>}
      <p className="sr-only" role="status">{said}</p>
    </details>
  );
}
