import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type RerenderPlan, type RerenderVariant } from "./api";
import { ask } from "./ask";

/** Pure: the price line, or why there is none. */
export function rerenderPrice(p: RerenderPlan | null): string {
  if (!p?.model) return "";
  if (p.usd_est == null) return `On ${p.model}: price not known yet`;
  return `On ${p.model}: about $${p.usd_est < 0.1 ? p.usd_est.toFixed(3) : p.usd_est.toFixed(2)}`;
}

/**
 * Re-render Image: this keyframe again with the Rendering & Shading treatment, made FROM the picture (an edit, not a new drawing), so the people, their complexion, pose,
 * costume, camera, background and framing are asked to stay. What it cannot promise and what it costs are shown before anything is sent. The new picture waits beside the
 * original: compare them (A/B), use it, or keep the original. Revert puts the original back at any time.
 */
export function Rerender({ dir, shot, original, onClose, onOpenShading }: { dir: string; shot: string; original: string; onClose: () => void; onOpenShading?: () => void }) {
  const [plan, setPlan] = useState<RerenderPlan | null>(null);
  const [pick, setPick] = useState<{ provider: string; model: string } | null>(null);
  const [choice, setChoice] = useState<"keep" | "drop" | null>(null);   // Clay Render on a shot whose costume colours are to be kept
  const [variants, setVariants] = useState<RerenderVariant[]>([]);
  const [showing, setShowing] = useState<"a" | "b">("b");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  const loadPlan = useCallback(() => api.rerender<RerenderPlan>(dir, "plan", { shot, ...(pick ?? {}), ...(choice ? { colour_policy: choice } : {}) }).then(setPlan).catch((e) => setErr(errorText(e))), [dir, shot, pick, choice]);
  const loadVariants = useCallback(() => api.rerender<RerenderVariant[]>(dir, "variants", { shot }).then(setVariants).catch(() => setVariants([])), [dir, shot]);
  useEffect(() => { loadPlan(); }, [loadPlan]);
  useEffect(() => { loadVariants(); const t = setInterval(loadVariants, 4000); return () => clearInterval(t); }, [loadVariants]);

  const go = async () => {
    if (!plan?.model) return;
    if (!(await ask(tr("Re-render {shot}'s keyframe with {treatment}. {n}.\n\n{n2}\n\nStart?", { shot: shot, treatment: plan.treatment, n: rerenderPrice(plan), n2: plan.limits.join(" ") }), { ok: "Re-render" }))) return;
    setBusy(true); setErr("");
    try {
      await api.rerender(dir, "queue", { shot, provider: plan.provider, model: plan.model_id, ...(choice ? { colour_policy: choice } : {}) });
      setInfo("Started. The new picture appears here when it is ready; your keyframe is not changed until you use it.");
      loadVariants();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const act = async (action: "accept" | "revert" | "reject", v: RerenderVariant, done: string) => {
    setErr("");
    try { await api.rerender(dir, action, { job: v.id }); setInfo(done); loadVariants(); } catch (e) { setErr(errorText(e)); }
  };
  const latest = variants.find((v) => !v.rejected);
  const making = latest && ["queued", "submitting", "submitted", "uncertain"].includes(latest.state);
  const ready = latest?.state === "ready" && latest.output ? latest : null;
  const shown = ready && showing === "b" ? ready.output! : (ready?.parent ?? original);

  return (
    <Sheet label={tr("Re-render {shot}'s keyframe", { shot: shot })} className="rr-sheet" onDismiss={onClose}>
      <div className="rv-head"><div><h2>{tr("Re-render image")}</h2>
        <p className="sub">{tr("The same picture with a new Rendering & Shading treatment, made from the picture itself. The original is kept.")}</p></div></div>
      <div className="rr-stage">
        <img src={api.mediaUrl(`${dir}/${shown}`)} alt={ready && showing === "b" ? tr("The re-rendered keyframe of {shot}", { shot: shot }) : tr("The original keyframe of {shot}", { shot: shot })} />
        {ready && <div className="rr-ab" role="group" aria-label={tr("Compare")}>
          <button aria-pressed={showing === "a"} className={showing === "a" ? "on" : ""} onClick={() => setShowing("a")}>{tr("A · Original")}</button>
          <button aria-pressed={showing === "b"} className={showing === "b" ? "on" : ""} onClick={() => setShowing("b")}>{tr("B · Re-rendered")}</button>
        </div>}
      </div>
      {ready ? <div className="rr-row">
        <span className="dim">{ready.treatment} · {ready.model.split("/").slice(-1)[0]}</span><div style={{ flex: 1 }} />
        {ready.accepted ? <><span className="rr-tag">{tr("In use")}</span><button className="btn ghost small" onClick={() => act("revert", ready, "The original keyframe is back.")}>{tr("Revert to the original")}</button></>
          : <><button className="btn ghost small" onClick={() => act("reject", ready, "Kept the original. The re-render is set aside.")}>{tr("Keep the original")}</button>
              <button className="btn primary small" onClick={() => act("accept", ready, "The re-rendered picture is now this shot's keyframe. Revert puts the original back.")}>{tr("Use the re-render")}</button></>}
      </div> : making ? <p className="dim rr-row"><span className="spin" />{" "}{tr("Re-rendering…")}</p>
        : latest?.state === "failed" ? <p className="error-text rr-row">{tr("The re-render did not work: {error}", { error: latest.error })}</p> : null}
      {plan && <section className="rr-plan">
        {plan.problem ? <p className="rs-note warn" role="alert">{plan.problem}{!plan.treatment && onOpenShading && <> <button className="link" onClick={onOpenShading}>{tr("Choose a treatment…")}</button></>}</p> : <>
          <p><b>{plan.treatment}</b>: <span className="dim">{plan.words}</span></p>
          {!!plan.conflicts?.length && <div className="rs-note warn" role="group" aria-label={tr("Choose first")}><p>{plan.conflicts[0].why}</p>
            <button className="btn ghost small" onClick={() => setChoice("keep")}>{tr("Keep the colours (matte shading only)")}</button>
            <button className="btn ghost small" onClick={() => setChoice("drop")}>{tr("Let the colours go")}</button></div>}
          {choice && <p className="dim">{tr("Chosen:")}{" "}{choice === "drop" ? tr("let the colours go") : tr("keep the colours")}.</p>}
          {!!plan.skipped?.length && <p className="dim">{tr("Left out for this picture:")}{" "}{plan.skipped.map((x) => x.why).join("; ")}.</p>}
        </>}
        <ul className="rr-limits">{plan.limits.map((l) => <li key={l}>{l}</li>)}</ul>
        {plan.editors.length > 0 && <label className="dim">{tr("Picture model")}{" "}<select aria-label={tr("Picture model")} value={plan.model ? `${plan.provider}|${plan.model_id}` : ""}
            onChange={(e) => { const [provider, model] = e.target.value.split("|"); setPick({ provider, model }); }}>
          {!plan.model && <option value="">{tr("Choose…")}</option>}
          {plan.editors.map((m) => <option key={`${m.provider}|${m.model}`} value={`${m.provider}|${m.model}`}>{m.label}</option>)}</select></label>}
      </section>}
      <div className="rr-row"><span className="dim">{rerenderPrice(plan)}</span><div style={{ flex: 1 }} />
        <button className="btn ghost" onClick={onClose}>{tr("Close")}</button>
        <button className="btn primary" disabled={!plan?.model || !!plan.problem || (!!plan.conflicts?.length && !choice) || busy || !!making} onClick={go}>{busy ? tr("Starting…") : tr("Re-render")}</button></div>
      {info && <p className="dim" role="status">{info}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
    </Sheet>
  );
}
