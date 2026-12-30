import { t, pluralS } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type ColourMatchState } from "./api";
import * as I from "./icons";

/**
 * Colour match: shots made by AI can differ in brightness and colour from one to the next. Look at the shots, see which are off, and have the export nudge them towards the
 * typical shot (or one you choose). The takes are never changed; the nudge happens only when the film is put together, and it can be switched off at any time. Free and local.
 */
export function ColourMatchSheet({ dir, onClose }: { dir: string; onClose: () => void }) {
  const [st, setSt] = useState<ColourMatchState | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [strength, setStrength] = useState(0.7);
  const [all, setAll] = useState(false);               // by default only the shots that stand out are listed
  const load = useCallback(() => api.colourMatch(dir, "state").then((s) => { setSt(s); setStrength(s.strength); }).catch((e) => setErr(errorText(e))), [dir]);
  useEffect(() => { load(); }, [load]);

  const run = async (what: string, action: "analyze" | "set" | "clear", data: Record<string, unknown> = {}) => {
    setBusy(what); setErr("");
    try { const s = await api.colourMatch(dir, action, data); setSt(s); setStrength(s.strength); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const looked = !!st?.analysed;
  return (
    <Sheet label={t("Colour match")} className="colour-match" onDismiss={onClose}>
        <div className="vs-head"><h2>{t("Colour match")}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={t("Close")}><I.Close size={18} /></button></div>
        <p className="sub">{t("Shots can differ in brightness and colour from one to the next. This looks at the take each shot uses and, when you turn it on, nudges the shots that stand out towards the typical shot when the film is put together. Your takes are never changed. Free: nothing is sent anywhere.")}</p>
        <div className="if-row">
          <button className="btn primary" disabled={!!busy} onClick={() => run("look", "analyze", { strength })}>{busy === "look" ? t("Looking…") : looked ? t("Look again") : t("Look at the shots")}</button>
          {looked && <label className="ly-check"><input type="checkbox" checked={st!.enabled} disabled={!!busy} onChange={(e) => run("on", "set", { enabled: e.target.checked })} />{" "}{t("Use it when exporting (")}{st!.adjusted}{" "}{t("shot")}{st!.adjusted === 1 ? "" : pluralS}{" "}{t("nudged)")}</label>}
          {looked && <button className="btn ghost small" disabled={!!busy} onClick={() => run("clear", "clear")}>{t("Clear")}</button>}</div>
        {looked && <div className="if-row">
          <label className="field cm-strength"><span>{t("How much to nudge ({n}%)", { n: Math.round(strength * 100) })}</span>
            <input type="range" min={0.1} max={1} step={0.05} value={strength} onChange={(e) => setStrength(Number(e.target.value))} onPointerUp={() => run("strength", "set", { strength })} onKeyUp={() => run("strength", "set", { strength })} /></label>
          <label className="field"><span>{t("Match to")}</span>
            <select className="text-input" value={st!.reference ?? ""} onChange={(e) => run("ref", "set", { reference: e.target.value })}>
              <option value="">{t("The typical shot")}</option>{st!.rows.map((r) => <option key={r.shot} value={r.shot}>{r.shot}</option>)}</select></label></div>}
        <section className="cm-care" aria-label={t("Colour cast, noise and skin")}>
          <h3>{t("Yellow tint, noise and waxy skin")}</h3>
          <p className="sub">{t("Some AI models put a yellow or golden tint over everything, leave a layer of noise, or make skin look smooth and waxy. Matching shots to each other cannot remove a tint they all share, so these work on the whole film.")}</p>
          {looked && st!.cast_seen && <p className={st!.cast_seen.noticeable ? "cm-cast" : "dim"} role="status">{st!.cast_seen.noticeable
            ? <>{t("This film leans")}{" "}<b>{st!.cast_seen.label}</b>{" "}{t("(about")}{" "}{Math.round(st!.cast_seen.size)}{" "}{t("on the colour scale).")}{" "}</>
            : t("No colour cast worth correcting was found. ")}{st!.cast ? (st!.cast_fix ? t("It is being taken out when you export.") : "") : st!.cast_seen.noticeable ? t("Turn on the first option below to take it out.") : ""}</p>}
          {!looked && <p className="dim">{t("Press")}{" "}<b>{t("Look at the shots")}</b>{" "}{t("first, so the film's colour can be measured.")}</p>}
          <label className="ly-check"><input type="checkbox" checked={st?.cast ?? false} disabled={!!busy || !looked} onChange={(e) => run("cast", "set", { cast: e.target.checked, enabled: e.target.checked ? true : st?.enabled })} />{" "}{t("Take out a colour cast that runs through the whole film")}</label>
          {st?.cast && <label className="field cm-strength"><span>{t("How much to take out ({n}%)", { n: Math.round((st.cast_strength ?? 0.85) * 100) })}</span>
            <input type="range" min={0.2} max={1} step={0.05} value={st.cast_strength} onChange={(e) => setSt({ ...st, cast_strength: Number(e.target.value) })} onPointerUp={() => run("caststrength", "set", { cast_strength: st.cast_strength })} onKeyUp={() => run("caststrength", "set", { cast_strength: st.cast_strength })} /></label>}
          <label className="ly-check"><input type="checkbox" checked={st?.denoise ?? false} disabled={!!busy} onChange={(e) => run("denoise", "set", { denoise: e.target.checked, enabled: e.target.checked ? true : st?.enabled })} />{" "}{t("Reduce noise a little (a light clean-up)")}</label>
          <label className="ly-check"><input type="checkbox" checked={st?.grain ?? false} disabled={!!busy} onChange={(e) => run("grain", "set", { grain: e.target.checked, enabled: e.target.checked ? true : st?.enabled })} />{" "}{t("Add a fine, even grain (hides an over-smooth, waxy look)")}</label>
          <label className="ly-check"><input type="checkbox" checked={st?.picture_care ?? true} disabled={!!busy} onChange={(e) => run("prompts", "set", { prompts: e.target.checked })} />{" "}{t("When pictures and video are made, ask the models for natural skin, neutral colour and a clean image (this only changes pictures made from now on)")}</label>
          <p className="dim">{t("All of this is applied when the film is put together. Your takes are never changed, and turning \"Use it when exporting\" off shows them as they are.")}</p>
        </section>
        {err && <p className="error-text" role="alert">{err}</p>}
        {looked && !st!.rows.some((r) => r.adjusted) && <p className="cm-ok">{t("Your shots already match well. Nothing needs nudging.")}</p>}
        {looked && <ul className="cm-list">
          {st!.rows.filter((r) => all || r.adjusted || r.is_reference).map((r) => (
            <li key={r.shot} className={r.adjusted ? "off" : ""}>
              <span className="num">{r.shot}</span>
              <span className="cm-bar"><i style={{ width: `${Math.min(100, r.distance * 250)}%` }} /></span>
              <span className="dim">{r.is_reference ? t("reference") : r.adjusted ? t("{n} than the typical shot: nudged", { n: r.bright > 0 ? t("brighter") : t("darker") }) : t("close enough")}</span>
            </li>))}
        </ul>}
        {looked && st!.rows.some((r) => !r.adjusted && !r.is_reference) && <button className="link cm-more" onClick={() => setAll((v) => !v)}>{all ? t("Show only the shots that stand out") : t("Show all {n} shots", { n: st!.rows.length })}</button>}
        {looked && <p className="dim">{t("Check the result with")}{" "}<b>{t("Preview")}</b>{" "}{t("under the player, or an export. Turn it off to see the film as the takes are.")}</p>}
    </Sheet>
  );
}
