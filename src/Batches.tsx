import { t as tr } from "./i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type AgreementState, type Batch, type BatchesState } from "./api";
import * as I from "./icons";

type Model = { label: string; provider: string; model: string };
const PAID = ["fal", "kie", "byteplus", "openai", "google"];
const STATE: Record<Batch["state"], string> = { draft: "Not started", running: "Running", paused: "Paused", blocked: tr("Blocked"), done: tr("Finished"), stopped: tr("Stopped") };
export const STEP_MS = 6000;

/**
 * Supervised batches: pick shots, see the total, approve once, and they are made one at a time inside a spending limit you sign. Any problem stops it for you to look.
 * Work is queued only while this window is open; closing it queues nothing more.
 */
export function Batches({ dir, onClose, onChanged }: { dir: string; onClose: () => void; onChanged?: () => void }) {
  const [st, setSt] = useState<BatchesState | null>(null);
  const [models, setModels] = useState<{ image: Model[]; video: Model[] }>({ image: [], video: [] });
  const [kind, setKind] = useState<"image" | "video">("image");
  const [choice, setChoice] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [cap, setCap] = useState("10");
  const [most, setMost] = useState("5");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const stepping = useRef(false);

  const load = useCallback(() => api.batches(dir, "status").then((r) => { if (Array.isArray(r?.batches)) setSt(r); }).catch((e) => setErr(errorText(e))), [dir]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { api.routing<typeof models>(`${dir}/render`, "models").then((r) => { if (Array.isArray(r?.image) && Array.isArray(r?.video)) setModels(r); }).catch(() => {}); }, [dir]);

  const running = st?.batches.find((b) => b.state === "running" || b.items.some((i) => i.state === "queued" || i.state === "sending"));
  useEffect(() => {
    if (!running) return;
    const tick = async () => {
      if (stepping.current) return;
      stepping.current = true;
      try { const r = await api.batches(dir, "step", { id: running.id }); if (Array.isArray(r?.batches)) { setSt(r); onChanged?.(); } }
      catch (e) { setErr(errorText(e)); } finally { stepping.current = false; }
    };
    void tick();
    const t = window.setInterval(() => void tick(), STEP_MS);
    return () => window.clearInterval(t);
  }, [dir, running?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); void load(); }
  };
  const ag: AgreementState = st?.agreement ?? {};
  const terms = ag.agreement;
  const signed = !!ag.binding;
  const options: Model[] = [...models[kind].filter((m) => PAID.includes(m.provider)), ...(st?.local ?? []).filter((m) => m.kind === kind)];
  const chosen = options.find((m) => `${m.provider}|${m.model}` === choice);
  const without = (st?.shots ?? []).filter((s) => !s.has.includes(kind)).map((s) => s.id);
  const paidServices = [...new Set([...models.image, ...models.video].map((m) => m.provider).filter((p) => PAID.includes(p)))];

  const sign = () => run(async () => {
    await api.agreements(dir, "propose", { terms: { cap_usd: Number(cap), batch_max_usd: Number(most), providers: paidServices, kinds: ["image", "video"] } });
    const s = await api.agreements<AgreementState>(dir, "status");
    await api.agreements(dir, "sign", { confirmed: true, revision: s.agreement?.revision });
  });

  return (
    <Sheet label={tr("Supervised batches")} className="library-sheet bt-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>{tr("Supervised batches")}{" "}<span className="dim">{tr("one shot at a time, inside your limit")}</span></h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
      <p className="sub">{tr("Making shots with a cloud service costs money. Work is queued only while this window is open, and anything that goes wrong stops the batch for you to look.")}</p>
      {err && <p className="error-text" role="alert">{err}</p>}

      <section aria-label={tr("Spending limit")}>
        <h3>{tr("Spending limit")}</h3>
        {ag.error && <p className="error-text" role="alert">{ag.error}</p>}
        {signed && terms ? (
          <p>{tr("Signed: ${n} in total, ${n2} at a time. Spent or queued ${n3}, room left ${n4}.", { n: terms.cap_usd.toFixed(2), n2: terms.batch_max_usd.toFixed(2), n3: (ag.committed_usd ?? 0).toFixed(2), n4: (ag.room_usd ?? 0).toFixed(2) })}</p>
        ) : <p className="dim">{tr("No signed limit yet. Cloud batches cannot start without one. Signing does not spend anything.")}</p>}
        <label>{tr("Total limit ($)")}{" "}<input type="number" min="1" max="500" value={cap} onChange={(e) => setCap(e.target.value)} /></label>{" "}
        <label>{tr("Most at a time ($)")}{" "}<input type="number" min="0.5" value={most} onChange={(e) => setMost(e.target.value)} /></label>{" "}
        <button type="button" className="btn small" disabled={busy || !paidServices.length || !(Number(cap) >= 1)} onClick={() => void sign()} title={paidServices.length ? tr("Covers: {list}", { list: paidServices.join(", ") }) : tr("No cloud service is set up")}>{tr("Sign limit")}</button>
        {!paidServices.length && <p className="dim" role="note">{tr("No cloud service is set up, so there is nothing to sign a limit for. Add a service key in Settings.")}</p>}
      </section>

      <section aria-label={tr("New batch")}>
        <h3>{tr("New batch")}</h3>
        <label>{tr("Make")}{" "}<select value={kind} onChange={(e) => { setKind(e.target.value as "image" | "video"); setChoice(""); setPicked([]); }}><option value="image">{tr("Pictures")}</option><option value="video">{tr("Video")}</option></select></label>{" "}
        <label>{tr("With")}{" "}<select value={choice} onChange={(e) => setChoice(e.target.value)}><option value="">{tr("Choose a model")}</option>{options.map((m) => <option key={`${m.provider}|${m.model}`} value={`${m.provider}|${m.model}`}>{m.label}</option>)}</select></label>
        {st && !options.length && <p className="dim" role="note">{tr("No model can make")}{" "}{kind === "image" ? tr("pictures") : tr("video")}{" "}{tr("yet. Add a service key in Settings, or a ComfyUI workflow in Settings → ComfyUI.")}</p>}
        {st && st.shots.length === 0 && <p className="dim">{tr("There are no shots yet: make the shot list first.")}</p>}
        {st && st.shots.length > 0 && (
          <fieldset><legend>{tr("Shots")}</legend>
            <button type="button" className="btn small ghost" onClick={() => setPicked(without)} disabled={!without.length}>{tr("All without")}{" "}{kind === "image" ? tr("a picture") : tr("video")} ({without.length})</button>
            <div className="bt-shots">{st.shots.map((s) => <label key={s.id}><input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} /> {s.id}</label>)}</div>
          </fieldset>)}
        <button type="button" className="btn small primary" disabled={busy || !chosen || !picked.length} title={!chosen ? tr("Choose a model") : !picked.length ? tr("Choose shots") : tr("Work out the price. Nothing is made yet.")}
          onClick={() => void run(async () => { await api.batches(dir, "create", { provider: chosen!.provider, model: chosen!.model, kind, shots: st!.shots.map((s) => s.id).filter((i) => picked.includes(i)) }); setPicked([]); })}>{tr("Price this batch")}</button>
      </section>

      {st?.batches.map((b) => {
        const free = b.provider === "comfyui";
        const done = b.items.filter((i) => i.state === "done").length;
        const startable = b.state === "draft" || b.state === "paused" || b.state === "blocked";
        const why = !free && !signed ? "Sign a spending limit first" : "";
        return (
          <article key={b.id} className="bt-batch" aria-label={tr("Batch {id}", { id: b.id })}>
            <h3>{b.items.length} {b.kind === "image" ? tr("pictures") : tr("videos")} <span className="dim">{b.model} · {STATE[b.state]} · {done}{" "}{tr("of")}{" "}{b.items.length}{" "}{tr("done")}</span></h3>
            <p>{free ? tr("Runs on your ComfyUI: no provider charge.") : tr("Estimated ${n} in total. The final bill comes from {provider}.", { n: b.usd.toFixed(2), provider: b.provider })}</p>
            {b.why && <p className="cw-note" role="status">{b.why}</p>}
            <ul>{b.items.map((i) => <li key={i.shot}>{i.shot}: {i.state}{i.note ? `. ${i.note}` : ""}</li>)}</ul>
            <div className="rp-actions">
              {startable && <button type="button" className="btn small primary" disabled={busy || !!why} title={why || tr("Approve these shots at this price")}
                onClick={() => void run(() => api.batches(dir, "start", { id: b.id, usd: b.usd, confirmed: true }))}>{b.state === "draft" ? tr("Approve and start{n}", { n: free ? "" : ` ($${b.usd.toFixed(2)})` }) : tr("Resume")}</button>}
              {b.state === "running" && <button type="button" className="btn small" disabled={busy} onClick={() => void run(() => api.batches(dir, "pause", { id: b.id }))}>{tr("Pause")}</button>}
              {b.state !== "done" && b.state !== "stopped" && <button type="button" className="btn small ghost" disabled={busy} onClick={() => void run(() => api.batches(dir, "stop", { id: b.id }))}>{tr("Stop")}</button>}
            </div>
          </article>);
      })}
    </Sheet>
  );
}
