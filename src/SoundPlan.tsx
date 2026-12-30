import { t, pluralS } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type SoundPlan as Plan } from "./api";
import * as I from "./icons";
import { Sheet } from "./Sheet";
import { DialogueTiming } from "./DialogueTiming";
import { creditsWords, routeOrder, routeWords, settingWords, videoCostWords } from "./soundPlanWords";

/**
 * "Sound plan": for every shot with dialogue, how its voice will be made and why, in one list. It reads the film as it is and spends nothing. The only thing it can change is a shot's own
 * "someone on screen speaks this" setting, and only when you press a button: Apply marks the voice-over shots "nobody on screen speaks" (so they are made silent and no lip-sync is asked for).
 */
export function SoundPlan({ dir, onClose, onGo }: { dir: string; onClose: () => void; onGo: (shot: string) => void }) {
  const [r, setR] = useState<Plan | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tier, setTier] = useState<"draft" | "final">("draft");
  const [msg, setMsg] = useState("");
  const [view, setView] = useState<"plan" | "timing">("plan");
  const load = useCallback(() => api.filmAudioPlan("report", dir, { tier }).then(setR).catch((e) => setErr(errorText(e))), [dir, tier]);
  useEffect(() => { load(); }, [load]);
  const run = async (action: "apply" | "set", data: Record<string, unknown> = {}) => {
    setBusy(true); setErr(""); setMsg("");
    try {
      const x = await api.filmAudioPlan(action, dir, { ...data, tier });
      setR(x);
      if (action === "apply") setMsg(x.changed?.length ? t("{n} voice-over shot{n2} marked: nobody on screen speaks.", { n: x.changed.length, n2: x.changed.length === 1 ? "" : "s" }) : t("Nothing needed changing."));
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const rows = r ? [...r.shots].sort((a, b) => routeOrder(a.route) - routeOrder(b.route)) : [];
  const toApply = r ? r.shots.filter((s) => s.route === "voice_over" && s.setting === "auto").length : 0;
  return (
    <Sheet label={t("Sound plan")} className="sp-plan" onDismiss={onClose}>
      <div className="vs-head"><h2>{t("Sound plan")}</h2><div style={{ flex: 1 }} /><button className="icon-btn" onClick={onClose} aria-label={t("Close")}><I.Close size={18} /></button></div>
      {err && <p className="why" role="alert">{err}</p>}
      {!r && !err && <p className="why">{t("Reading the film…")}</p>}
      {r && <>
        <p className="sp-lead">
          {r.model_known ? <>{t("The video model is")}{" "}<b>{r.model}</b>{t(", which")}{" "}{r.model_takes_recording ? t("can be given a recording to follow") : t("cannot be given a recording")}{r.model_makes_sound ? t(" and can make its own sound") : ""}.</> : <>{t("The video model is not chosen yet, so the plan assumes recordings are laid over the picture at export.")}</>}
          {" "}{r.lines_to_speak ? <><b>{r.lines_to_speak}</b>{" "}{t("line")}{r.lines_to_speak === 1 ? "" : pluralS}{" "}{t("still need a voice (speaking them with your voices would use")}{" "}{creditsWords(r.tts_credits, r.tts_unpriced)}).</> : t("Every line has its voice.")}
        </p>
        {videoCostWords(r.video_cost) && <p className="why sp-cost">{videoCostWords(r.video_cost)}</p>}
        <div className="sp-tier" role="group" aria-label={t("How many tries to allow for")}>
          <span className="dim">{t("Tries to allow for")}</span>
          <button className={`btn ghost sm ${tier === "draft" ? "on" : ""}`} aria-pressed={tier === "draft"} onClick={() => setTier("draft")}>{t("Draft")}</button>
          <button className={`btn ghost sm ${tier === "final" ? "on" : ""}`} aria-pressed={tier === "final"} onClick={() => setTier("final")}>{t("Final")}</button>
          <span className="dim">{t("about {tries} per shot ({n}% kept)", { tries: r.tries, n: Math.round(r.keep_rate * 100) })}</span>
        </div>
        <div className="sp-tier" role="tablist" aria-label={t("What to show")}>
          <button role="tab" aria-selected={view === "plan"} className={`btn ghost sm ${view === "plan" ? "on" : ""}`} onClick={() => setView("plan")}>{t("How each voice is made")}</button>
          <button role="tab" aria-selected={view === "timing"} className={`btn ghost sm ${view === "timing" ? "on" : ""}`} onClick={() => setView("timing")}>{t("When each voice falls")}</button>
        </div>
        {msg && <p className="why" role="status">{msg}</p>}
        {view === "timing" ? <DialogueTiming dir={dir} shots={r.shots} onGo={onGo} /> : <ul className="sp-list">
          {rows.map((s) => (
            <li key={s.shot} className={`sp-item ${s.route}`}>
              <span className="sp-route">{routeWords(s.route)}</span>
              <div className="sp-main">
                <b>{s.shot} <span className="dim">{s.title}</span></b>
                <p className="why">{s.why}</p>
                {s.lines.length > 0 && <p className="why sp-lines">{s.lines.map((l, i) => <span key={i} className={l.has_voice ? "" : "sp-missing"}>{l.speaker}{l.voice_over ? " (V.O.)" : ""}: {l.line}{" "}</span>)}</p>}
                {s.warnings.map((w, i) => <p key={i} className="why sp-warn">{w}</p>)}
                {s.route !== "none" && (
                  <label className="sp-set">{t("On-screen speaking:")}{" "}
                    <select value={s.setting} disabled={busy} onChange={(e) => run("set", { shot: s.shot, value: e.target.value })} aria-label={t("Who speaks on screen in {shot}", { shot: s.shot })}>
                      {["auto", "on", "off"].map((v) => <option key={v} value={v}>{settingWords(v)}</option>)}
                    </select>
                    {s.differs && <span className="dim">{" "}{t("(a voice-over is best set to “nobody on screen speaks”)")}</span>}
                  </label>)}
              </div>
              <button className="btn ghost sm" onClick={() => onGo(s.shot)}>{t("Go to {shot}", { shot: s.shot })}</button>
            </li>))}
        </ul>}
        <p className="why">{r.note}</p>
      </>}
      <div className="cv-actions">
        {r && toApply > 0 && <button className="btn" disabled={busy} onClick={() => run("apply")} title={t("Marks the voice-over shots as nobody on screen speaks. Shots you set yourself are left alone.")}>{t("Mark")}{" "}{toApply}{" "}{t("voice-over shot")}{toApply === 1 ? "" : pluralS}{" "}{t("as silent on screen")}</button>}
        <button className="btn ghost" onClick={onClose}>{t("Close")}</button>
      </div>
    </Sheet>
  );
}
