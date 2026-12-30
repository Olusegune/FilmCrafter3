import { t } from "./i18n";
import { Badge, lookGlyph } from "./glyphs";
import { Sheet } from "./Sheet";
import { useEffect, useMemo, useState } from "react";
import { api, type Look, type Style } from "./api";
import * as I from "./icons";

let cache: Style[] | null = null;
export function useStyles(): Style[] {
  const [styles, setStyles] = useState<Style[]>(cache ?? []);
  useEffect(() => { if (!cache) api.listStyles().then((s) => { cache = s; setStyles(s); }).catch(() => {}); }, []);
  return styles;
}

/** The look's example picture (public/looks, one per id, made small for the app). A look without one simply shows no picture. */
export function LookThumb({ id }: { id: string }) {
  const [missing, setMissing] = useState(false);
  return missing ? null : <img className="look-thumb" src={`/looks/${id}.webp`} alt="" width={384} height={216} loading="lazy" decoding="async" draggable={false} onError={() => setMissing(true)} />;
}

export const normalizeLook = (l: Look | string | undefined): Look =>
  !l ? { style: "auto" } : typeof l === "string" ? { style: "auto", notes: l } : l;

export function lookName(styles: Style[], look: Look) {
  return styles.find((s) => s.id === look.style)?.name ?? "Auto: match my references";
}

/** One visual choice for the whole video. Its wording is injected into every shot's render prompt. */
export function LookPicker({ value, director, onCancel, onSave, shot }: {
  value: Look; director: boolean; onCancel: () => void; onSave: (l: Look) => void;
  /** Picking for one shot instead of the whole film: no notes or wording (those belong to the film's look), and a button to go back to what the shot inherits (`sameAs`). */
  shot?: { id: string; own: boolean; sameAs: string; onClear: () => void };
}) {
  const styles = useStyles();
  const [sel, setSel] = useState(value.style);
  const [notes, setNotes] = useState(value.notes ?? "");
  const [prompt, setPrompt] = useState(value.prompt ?? "");
  const [avoid, setAvoid] = useState(value.avoid ?? "");
  const [q, setQ] = useState("");
  const chosen = styles.find((s) => s.id === sel);

  const groups = useMemo(() => {
    const m = new Map<string, Style[]>();
    for (const s of styles) {
      if (s.family === "genre") continue;                 // genre feels are layered on a look in Rules & style; they are not looks of their own
      if (q && !`${s.name} ${s.description} ${s.group} ${t(s.name)} ${t(s.description)} ${t(s.group)}`.toLowerCase().includes(q.toLowerCase())) continue;
      m.set(s.group, [...(m.get(s.group) ?? []), s]);
    }
    return [...m.entries()];
  }, [styles, q]);

  const pick = (id: string) => { setSel(id); if (id !== value.style) { setPrompt(""); setAvoid(""); } };
  const save = () => shot ? onSave({ style: sel }) : onSave({
    style: sel, ...(notes.trim() && { notes: notes.trim() }),
    ...(director && prompt.trim() && { prompt: prompt.trim() }), ...(director && avoid.trim() && { avoid: avoid.trim() }),
  });

  return (
    <Sheet label={shot ? t("Choose a look for shot {id}", { id: shot.id }) : t("Choose a look")} className="look-sheet" onDismiss={onCancel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 12 }}>
          <div>
            <h2>{shot ? t("Look for shot {id}", { id: shot.id }) : t("Look")}</h2>
            <p className="sub">{shot ? t("Only this shot is made in it. Pictures and takes already made are left as they are, and a new take shows its price first.") : t("One style for the whole video. FilmCrafter applies it to every shot automatically.")}</p>
          </div>
          <button className="icon-btn" onClick={onCancel} aria-label={t("Close")}><I.Close /></button>
        </div>
        <input className="text-input" placeholder={t("Search looks")} value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 14 }} />
        <div className="look-scroll">
          {groups.map(([g, list]) => (
            <div key={g} className="look-group">
              <h4>{g}</h4>
              <div className="look-grid" role="radiogroup" aria-label={g}>
                {list.map((s) => (
                  <button key={s.id} role="radio" aria-checked={sel === s.id} className={`look-card ${sel === s.id ? "on" : ""}`} onClick={() => pick(s.id)}>
                    <LookThumb id={s.id} />
                    <span className="ln"><Badge icon={lookGlyph(s.id, s.name)} size={18} />{t(s.name)}</span>
                    <span className="ld">{t(s.description)}</span>
                    {s.fit && <span className="lf">{s.fit}</span>}
                    {sel === s.id && <span className="look-on" aria-hidden="true"><I.Check size={12} /></span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {!shot && <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="look-notes">{t("Your notes")}{" "}<span className="opt">{t("Optional · added to every shot, e.g. “keep Sege's beard and linen shirt”")}</span></label>
          <input id="look-notes" className="text-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>}
        {!shot && director && chosen && (
          <div className="look-advanced">
            <div className="field">
              <label htmlFor="look-prompt">{t("Prompt wording")}{" "}<span className="opt">{t("Sent with every shot · leave empty for the library wording")}</span></label>
              <textarea id="look-prompt" className="text-input" rows={3} placeholder={chosen.prompt} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="look-avoid">{t("Avoid")}{" "}<span className="opt">{t("Negative prompt when the model supports one")}</span></label>
              <input id="look-avoid" className="text-input" placeholder={chosen.avoid} value={avoid} onChange={(e) => setAvoid(e.target.value)} />
            </div>
          </div>
        )}
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onCancel}>{t("Cancel")}</button>
          {shot?.own && <button className="btn ghost" onClick={shot.onClear}>{shot.sameAs}</button>}
          <button className="btn primary" onClick={save} disabled={!sel}>{t("Use")}{" "}{chosen ? t(chosen.name) : t("this look")}</button>
        </div>
    </Sheet>
  );
}
