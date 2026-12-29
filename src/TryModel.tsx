import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type Estimate, type MakeShot } from "./api";
import { ask } from "./ask";
import { providerName, shotPrice, listPrice } from "./price";
import { Sheet } from "./Sheet";
import * as I from "./icons";

export type Alternative = { provider: string; model: string; label: string; price_usd: number; strength: string; tried: number; last_error: string; warning: string };
type Offer = { options: Alternative[]; reason?: string };
export type Take = { job: string; n: number; src: string; model: string; provider: string; chosen: boolean };

const PENDING = ["queued", "submitting", "submitted"];

/** The finished takes (or keyframes) of a shot, numbered oldest first, so a new one never renumbers the others. The one the film uses is marked: the chosen one; for video with none chosen, the newest. */
export function takesOf(s: MakeShot, stage: "keyframe" | "video"): Take[] {
  const raw = stage === "video"
    ? s.video.takes.filter((t) => t.ok && t.video).map((t) => ({ job: t.job, src: t.video!, model: t.model, provider: t.provider, chosen: t.approved }))
    : s.keyframe.options.filter((o) => o.ok && o.image).map((o) => ({ job: o.job, src: o.image!, model: o.model, provider: o.provider, chosen: o.image === s.keyframe.chosen }));
  const list = raw.reverse().map((t, i) => ({ ...t, n: i + 1 }));          // the list arrives newest first
  if (stage === "video" && list.length && !list.some((t) => t.chosen)) list[list.length - 1] = { ...list[list.length - 1], chosen: true };
  return list;
}

const shortModel = (m: string) => m.split("/").slice(-2).join("/");

/** What is asked before anything is sent. */
export function tryText(o: Alternative, shot: string, stage: "keyframe" | "video", price: string): string {
  const what = stage === "video" ? "video take" : "picture";
  return `Make 1 more ${what} of ${shot} with ${o.label} on ${providerName(o.provider)}?\n\nPrice: ${price}.\nOnly this shot uses that model; the film's own choice of model stays. What you have now is kept, and stays the one in the film until you pick the new one.`
    + (o.warning ? `\n\n${o.warning}` : "")
    + `\n\nThis is billed by ${providerName(o.provider)} and can't be undone. Nothing is made until you press Make.`;
}

/**
 * A take that rendered but isn't what you wanted (a stray person, the wrong setting): make this one shot on another proven model and see the two side by side.
 * Looking and comparing are free. Making asks first, with the price of this shot, and the project's budget applies as to any render.
 */
export function TryModelSheet({ dir, rd, stage, s, onClose, onChanged }: { dir: string; rd: string; stage: "keyframe" | "video"; s: MakeShot; onClose: () => void; onChanged: () => unknown }) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [prices, setPrices] = useState<Record<string, Estimate | null>>({});
  const [other, setOther] = useState<string | null>(null);                    // the take shown beside the one in use
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const kind = stage === "video" ? "video" : "image";
  const takes = takesOf(s, stage);
  const used = takes.find((t) => t.chosen);
  const rest = takes.filter((t) => !t.chosen);
  const beside = rest.find((t) => t.job === other) ?? rest[rest.length - 1];
  const jobs = stage === "video" ? s.video.takes : s.keyframe.options;
  const making = jobs.find((t) => PENDING.includes(t.state));
  const failed = !making && jobs[0]?.state === "failed" ? jobs[0] : null;     // the newest try
  const locked = stage === "keyframe" && s.keyframe.locked;
  const url = (rel: string) => api.mediaUrl(`${rd}/${rel}`);

  const read = useCallback(async () => {
    try {
      const o = await api.retryCheaper<Offer>(rd, "alternatives", { shot: s.id, kind });
      setOffer(o);
      const got = await Promise.all(o.options.map(async (r) => [r.model, await api.renderEstimate(rd, [s.id], r.provider, r.model, kind).catch(() => null)] as const));
      setPrices(Object.fromEntries(got));
    } catch (e) { setErr(errorText(e)); }
  }, [rd, s.id, kind]);
  const seen = jobs.map((t) => `${t.job}${t.state}`).join() + (used?.job ?? "");
  useEffect(() => { void read(); }, [read, seen]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const priceOf = (o: Alternative) => shotPrice(prices[o.model] ?? null, listPrice(o.price_usd));
  const make = async (o: Alternative) => {
    setErr("");
    if (!await ask(tryText(o, s.id, stage, priceOf(o)), { ok: tr("Make") })) return;
    setBusy(o.model);
    try {
      if (stage === "video" && used && !s.video.approved) await api.make("choose", dir, { shot: s.id, stage, job: used.job });     // or the newest take would quietly become the film's
      const made = await api.queueRender(rd, [s.id], o.provider, o.model, stage === "video" ? {} : { _variants: 1 }, [], kind);
      if (stage === "keyframe") {
        await api.make("tag", dir, { jobs: made.map((j) => j.id), purpose: stage });
        await api.make("reference", dir, { shot: s.id }).catch(() => {});
      }
      setOther(made[0]?.id ?? null);
      await onChanged();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const pick = async (job: string) => {
    setErr(""); setBusy("pick");
    try { await api.make("choose", dir, { shot: s.id, stage, job }); setOther(used?.job ?? null); await onChanged(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const view = (t: Take, label: string) => stage === "video" ? <video key={t.job} src={url(t.src)} controls preload="metadata" aria-label={label} /> : <img key={t.job} src={url(t.src)} alt={label} />;
  const noun = stage === "video" ? "Take" : "Picture";

  return (
    <Sheet label={tr("Try another model")} className="tm-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>{tr("Try another model · {id}", { id: s.id })}</h2><div style={{ flex: 1 }} /><button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
      <p className="sub">{tr("When a")}{" "}{stage === "video" ? tr("take") : tr("picture")}{" "}{tr("came out wrong, make this one shot on another model and compare. Nothing replaces what you have until you pick it.")}</p>
      <div className="tm-pair">
        <section className="tm-side" aria-label={tr("In the film now")}>
          {used ? view(used, `${noun} ${used.n}, in the film now`) : <div className="tm-empty dim">{takes.length ? tr("None chosen yet") : tr("Nothing finished yet")}</div>}
          <div className="film-actions"><b>{tr("In the film now")}</b>{used && <span className="dim">{noun} {used.n} · {shortModel(used.model)}{" "}{tr("on")}{" "}{providerName(used.provider)}</span>}</div>
        </section>
        <section className="tm-side" aria-label={tr("Compare with")}>
          {beside ? view(beside, `${noun} ${beside.n}, to compare`) : <div className="tm-empty dim" role="status">{making ? tr("Making it with {n}… it appears here.", { n: shortModel(making.model) }) : tr("Another one appears here to compare.")}</div>}
          <div className="film-actions">
            <b>{tr("Compare with")}</b>
            {rest.length > 0 && <select className="text-input" aria-label={tr("Which one to compare")} value={beside?.job ?? ""} onChange={(e) => setOther(e.target.value)}>
              {rest.map((t) => <option key={t.job} value={t.job}>{noun} {t.n} · {shortModel(t.model)}</option>)}</select>}
            {beside && <button className="btn primary sm" disabled={!!busy || locked} onClick={() => pick(beside.job)}>{tr("Use this one")}</button>}
            {making && beside && <span className="dim" role="status">{tr("Making another…")}</span>}
          </div>
        </section>
      </div>
      {failed && <p className="error-text" role="alert">{tr("The last try failed:")}{" "}{failed.error ?? tr("no reason was given")}</p>}
      {locked && <p className="dim" role="note">{tr("This picture is locked. Unlock it to try another model or to change which one is used.")}</p>}
      <h3>{tr("Models to try")}</h3>
      {!offer && !err && <p className="dim">{tr("Reading the models…")}</p>}
      {offer && !offer.options.length && <p className="dim">{offer.reason}</p>}
      <div className="tm-list">{offer?.options.map((o) => (
        <div className="tm-row" key={o.provider + o.model}>
          <div><b>{o.label}</b> <span className="dim">· {providerName(o.provider)}</span>
            <p className="dim">{o.strength}{o.tried ? tr(" Already tried on this shot ({tried}).", { tried: o.tried }) : ""}{o.last_error ? tr(" Failed here last time: {last_error}", { last_error: o.last_error }) : ""}</p></div>
          <span className="num">{priceOf(o)}</span>
          <button className="btn sm" disabled={!!busy || !!making || locked} onClick={() => make(o)} aria-label={tr("Try {label}", { label: o.label })}>{busy === o.model ? tr("Sending…") : tr("Try it…")}</button>
        </div>))}</div>
      {err && <p className="error-text" role="alert">{err}</p>}
    </Sheet>
  );
}
