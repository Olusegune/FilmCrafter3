import { useEffect, useState } from "react";
import { api, errorText, type VisualDnaFindings, type VisualDnaProfile, type EnhanceAdvice, type GovActivity, type GovRegistry, type GovStanding } from "./api";
import * as I from "./icons";
import { Sheet } from "./Sheet";

const POLICIES: { id: string; label: string; blurb: string }[] = [
  { id: "adaptive", label: "Off (any picture model)", blurb: "Any model may be used. The default: nothing about your film changes." },
  { id: "locked", label: "Locked", blurb: "One model makes every picture, so the look stays the same. Another model is refused before anything is sent or charged." },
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
    <Sheet label="AI and advice" className="pc" onDismiss={onClose}>
      <div className="vs-head"><h2>AI and advice</h2><div style={{ flex: 1 }} /><button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
      {err && <p className="why" role="alert">{err}</p>}

      <h3>This film now</h3>
      {!st && !err && <p className="why">Reading…</p>}
      {st && <ul className="pc-list">
        <li className="pc-item plain note"><div className="pc-main"><b>Production agreement:</b> {st.agreement.signed ? `signed, $${st.agreement.room_usd ?? "?"} left of $${st.agreement.cap_usd ?? "?"}` : "not signed. Supervised batches cannot start; the normal price sheet still works."}
          {st.agreement.uncertain > 0 && <p className="why">{st.agreement.uncertain} reservation(s) waiting for you to say whether anything was sent.</p>}</div></li>
        <li className="pc-item plain note"><div className="pc-main"><b>Budget:</b> {st.budget_usd ? `$${st.budget_usd}` : "none set"}</div></li>
        <li className="pc-item plain note"><div className="pc-main"><b>Picture-model lock:</b> {locked ? `on${st.picture_lock.baseline ? `, pictures are made with ${st.picture_lock.baseline}` : ", the first picture will set the model"}` : "off"}
          <div className="cv-actions" role="radiogroup" aria-label="Picture-model lock">
            {POLICIES.map((p) => <button key={p.id} className={(locked ? "locked" : "adaptive") === p.id ? "btn primary sm" : "btn sm"} role="radio" aria-checked={(locked ? "locked" : "adaptive") === p.id} title={p.blurb} onClick={() => void setPolicy(p.id)}>{p.label}</button>)}
          </div>
          <p className="why">{POLICIES.find((p) => p.id === (locked ? "locked" : "adaptive"))?.blurb} Two picture models draw the same person differently, so mixing them makes a film drift.</p></div></li>
      </ul>}

      <h3>The film's look</h3>
      {dna && <ul className="pc-list" aria-label="The film's look">{dna.checklist.map((c) => (
        <li key={c.id} className={`pc-item plain ${c.state === "set" ? "note" : "look"}`}><div className="pc-main"><b>{c.label}</b>: {c.state === "set" ? "set" : c.state === "partial" ? "partly set" : "missing"}{c.hint && <p className="why">{c.hint}</p>}</div></li>))}</ul>}
      {drift && drift.findings.length > 0 && <>
        <p className="why">Where a shot may have wandered from the look. These only flag; nothing is changed or remade.</p>
        <ul className="pc-list" aria-label="Where the look may drift">{drift.findings.map((f, i) => (
          <li key={i} className={`pc-item plain ${f.severity === "info" ? "note" : "look"}`}><div className="pc-main"><b>{f.title}</b> ({f.shot})<p className="why">{f.detail}</p></div>
            <button className="btn sm" onClick={() => onGo(f.shot)}>Go to {f.shot}</button></li>))}</ul></>}

      <h3>Better copies</h3>
      <p className="why">Finds takes that are smaller than the export, or much softer or grainier than the rest. It measures three frames of each take and changes nothing; an upscale is something you start yourself, and it shows its price first.</p>
      <div className="cv-actions"><button className="btn" disabled={busy} onClick={() => void look()}>{busy ? "Looking…" : "Look at my takes"}</button></div>
      {enh && <>
        <p className="why">{enh.measured} measured. {enh.note}</p>
        {enh.findings.length > 0 && <ul className="pc-list">{enh.findings.map((f) => (
          <li key={f.shot} className="pc-item plain look"><div className="pc-main"><b>{f.shot}</b> ({f.kind}): {f.why}<p className="why">{f.tool ? `Suggested: ${f.tool.label}, ${f.factor}×. Price shown when you start.` : "No upscale tool has a key here."}</p></div>
            <button className="btn sm" onClick={() => onGo(f.shot)}>Go to {f.shot}</button></li>))}</ul>}
      </>}

      <h3>What was requested</h3>
      {act && <>
        <p className="why">{act.total} request(s). {act.recorded_usd > 0 ? `$${act.recorded_usd} recorded by providers. ` : ""}{act.note}</p>
        <ul className="pc-list" aria-label="Recent requests">{act.rows.slice(0, 25).map((r, i) => (
          <li key={i} className="pc-item plain note"><div className="pc-main"><b>{r.what}</b><p className="why">{r.detail}{r.usd != null ? ` · $${r.usd}` : ""}</p></div></li>))}</ul>
      </>}

      <h3>What each AI part may do</h3>
      {reg && <div role="list" aria-label="The AI parts">{reg.parts.map((p) => (
        <details key={p.id} role="listitem"><summary>{p.label} · spends: {p.spends}</summary>
          <p className="why"><b>Does:</b> {p.what}</p><p className="why"><b>Leaves this computer:</b> {p.sends}</p><p className="why"><b>Changes:</b> {p.changes}</p>
          <p className="why"><b>Money:</b> {p.spend_note}</p><p className="why"><b>You stay in charge:</b> {p.approval} <b>Undo:</b> {p.undo}</p></details>))}
        <p className="why">{reg.note}</p></div>}
      <div className="cv-actions"><button className="btn" onClick={onClose}>Close</button></div>
    </Sheet>
  );
}
