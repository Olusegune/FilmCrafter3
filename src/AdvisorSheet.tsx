import { t } from "./i18n";
import { useEffect, useState } from "react";
import { api, errorText, type VisualDnaFindings, type VisualDnaProfile, type EnhanceAdvice, type GovActivity, type GovRegistry, type GovStanding } from "./api";
import * as I from "./icons";
import { Sheet } from "./Sheet";

const POLICIES: { id: string; label: string; blurb: string }[] = [
  { id: "adaptive", label: t("Off (any picture model)"), blurb: t("Any model may be used. The default: nothing about your film changes.") },
  { id: "locked", label: t("Locked"), blurb: t("One model makes every picture, so the look stays the same. Another model is refused before anything is sent or charged.") },
];

/**
 * "AI and advice": what every AI part of FilmCrafter may do and where it sends things, where this film stands, what was requested, the picture-model lock, and which takes would be better
 * for a sharper copy. It reads and advises. The only thing it changes is the picture-model lock setting, and only when you press the button for it. Free: nothing is sent or bought.
 */
export function AdvisorSheet({ dir, onClose, onGo }: { dir: string; onClose: () => void; onGo: (shot: string) => void }) {
  const [reg, setReg] = useState<GovRegistry | null>(null);
  const [st, setSt] = useState<GovStanding | null>(null);
  const [act, setAct] = useState<GovActivity | null>(null);
  const [enh, setEnh] = useState<EnhanceAdvice | null>(null);
  const [dna, setDna] = useState<VisualDnaProfile | null>(null);
  const [drift, setDrift] = useState<VisualDnaFindings | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const load = () => {
    api.filmGovernance<GovRegistry>("registry", dir).then(setReg).catch((e) => setErr(errorText(e)));
    api.filmGovernance<GovStanding>("standing", dir).then(setSt).catch((e) => setErr(errorText(e)));
    api.filmGovernance<GovActivity>("activity", dir).then(setAct).catch((e) => setErr(errorText(e)));
    api.filmVisualDna<VisualDnaProfile>("profile", dir).then(setDna).catch(() => setDna(null));
    api.filmVisualDna<VisualDnaFindings>("findings", dir).then(setDrift).catch(() => setDrift(null));
  };
  useEffect(load, [dir]);   // eslint-disable-line react-hooks/exhaustive-deps
  const setPolicy = async (image_policy: string) => {
    setErr("");
    try { await api.routing(dir, "set", { image_policy }); load(); } catch (e) { setErr(errorText(e)); }
  };
  const look = async () => {
    setBusy(true); setErr("");
    try { setEnh(await api.filmEnhanceAdvice(dir)); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const locked = st?.picture_lock.policy === "locked";
  return (
    <Sheet label={t("AI and advice")} className="pc" onDismiss={onClose}>
      <div className="vs-head"><h2>{t("AI and advice")}</h2><div style={{ flex: 1 }} /><button className="icon-btn" onClick={onClose} aria-label={t("Close")}><I.Close size={18} /></button></div>
      {err && <p className="why" role="alert">{err}</p>}

      <h3>{t("This film now")}</h3>
      {!st && !err && <p className="why">{t("Reading…")}</p>}
      {st && <ul className="pc-list">
        <li className="pc-item plain note"><div className="pc-main"><b>{t("Production agreement:")}</b> {st.agreement.signed ? t("signed, ${n} left of ${n2}", { n: st.agreement.room_usd ?? "?", n2: st.agreement.cap_usd ?? "?" }) : t("not signed. Supervised batches cannot start; the normal price sheet still works.")}
          {st.agreement.uncertain > 0 && <p className="why">{t("{uncertain} reservation(s) waiting for you to say whether anything was sent.", { uncertain: st.agreement.uncertain })}</p>}</div></li>
        <li className="pc-item plain note"><div className="pc-main"><b>{t("Budget:")}</b> {st.budget_usd ? `$${st.budget_usd}` : t("none set")}</div></li>
        <li className="pc-item plain note"><div className="pc-main"><b>{t("Picture-model lock:")}</b> {locked ? (st.picture_lock.baseline ? t("on, pictures are made with {model}", { model: st.picture_lock.baseline }) : t("on, the first picture will set the model")) : t("off")}
          <div className="cv-actions" role="radiogroup" aria-label={t("Picture-model lock")}>
            {POLICIES.map((p) => <button key={p.id} className={(locked ? "locked" : "adaptive") === p.id ? "btn primary sm" : "btn sm"} role="radio" aria-checked={(locked ? "locked" : "adaptive") === p.id} title={p.blurb} onClick={() => void setPolicy(p.id)}>{p.label}</button>)}
          </div>
          <p className="why">{POLICIES.find((p) => p.id === (locked ? "locked" : "adaptive"))?.blurb}{" "}{t("Two picture models draw the same person differently, so mixing them makes a film drift.")}</p></div></li>
      </ul>}

      <h3>{t("The film's look")}</h3>
      {dna && <ul className="pc-list" aria-label={t("The film's look")}>{dna.checklist.map((c) => (
        <li key={c.id} className={`pc-item plain ${c.state === "set" ? "note" : "look"}`}><div className="pc-main"><b>{c.label}</b>: {c.state === "set" ? t("set") : c.state === "partial" ? t("partly set") : t("missing")}{c.hint && <p className="why">{c.hint}</p>}</div></li>))}</ul>}
      {drift && drift.findings.length > 0 && <>
        <p className="why">{t("Where a shot may have wandered from the look. These only flag; nothing is changed or remade.")}</p>
        <ul className="pc-list" aria-label={t("Where the look may drift")}>{drift.findings.map((f, i) => (
          <li key={i} className={`pc-item plain ${f.severity === "info" ? "note" : "look"}`}><div className="pc-main"><b>{f.title}</b> ({f.shot})<p className="why">{f.detail}</p></div>
            <button className="btn sm" onClick={() => onGo(f.shot)}>{t("Go to {shot}", { shot: f.shot })}</button></li>))}</ul></>}

      <h3>{t("Better copies")}</h3>
      <p className="why">{t("Finds takes that are smaller than the export, or much softer or grainier than the rest. It measures three frames of each take and changes nothing; an upscale is something you start yourself, and it shows its price first.")}</p>
      <div className="cv-actions"><button className="btn" disabled={busy} onClick={() => void look()}>{busy ? t("Looking…") : t("Look at my takes")}</button></div>
      {enh && <>
        <p className="why">{t("{measured} measured. {note}", { measured: enh.measured, note: enh.note })}</p>
        {enh.findings.length > 0 && <ul className="pc-list">{enh.findings.map((f) => (
          <li key={f.shot} className="pc-item plain look"><div className="pc-main"><b>{f.shot}</b> ({f.kind}): {f.why}<p className="why">{f.tool ? t("Suggested: {label}, {factor}×. Price shown when you start.", { label: f.tool.label, factor: f.factor }) : t("No upscale tool has a key here.")}</p></div>
            <button className="btn sm" onClick={() => onGo(f.shot)}>{t("Go to {shot}", { shot: f.shot })}</button></li>))}</ul>}
      </>}

      <h3>{t("What was requested")}</h3>
      {act && <>
        <p className="why">{act.total}{" "}{t("request(s).")}{" "}{act.recorded_usd > 0 ? t("${recorded_usd} recorded by providers. ", { recorded_usd: act.recorded_usd }) : ""}{act.note}</p>
        <ul className="pc-list" aria-label={t("Recent requests")}>{act.rows.slice(0, 25).map((r, i) => (
          <li key={i} className="pc-item plain note"><div className="pc-main"><b>{r.what}</b><p className="why">{r.detail}{r.usd != null ? ` · $${r.usd}` : ""}</p></div></li>))}</ul>
      </>}

      <h3>{t("What each AI part may do")}</h3>
      {reg && <div role="list" aria-label={t("The AI parts")}>{reg.parts.map((p) => (
        <details key={p.id} role="listitem"><summary>{t("{label} · spends: {spends}", { label: p.label, spends: p.spends })}</summary>
          <p className="why"><b>{t("Does:")}</b> {p.what}</p><p className="why"><b>{t("Leaves this computer:")}</b> {p.sends}</p><p className="why"><b>{t("Changes:")}</b> {p.changes}</p>
          <p className="why"><b>{t("Money:")}</b> {p.spend_note}</p><p className="why"><b>{t("You stay in charge:")}</b> {p.approval} <b>{t("Undo:")}</b> {p.undo}</p></details>))}
        <p className="why">{reg.note}</p></div>}
      <div className="cv-actions"><button className="btn" onClick={onClose}>{t("Close")}</button></div>
    </Sheet>
  );
}
