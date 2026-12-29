import { t } from "./i18n";
import { useEffect, useState } from "react";
import { api, errorText, type VdDirect, type VdShotRead } from "./api";

const PRICE: Record<string, string> = { documented: "the provider's published price, dearest resolution", unknown: "no price recorded" };
const usd = (n: number | null | undefined): string => (n === null || n === undefined ? "no price known" : `$${n.toFixed(2)}`);
const nameOf = (m: { label: string; provider: string } | null | undefined) => (m ? `${m.label} (${m.provider})` : "no model pinned: Auto decides");

/** The providers you have a key for. The engine is given no keys, so the app says which ones exist. */
const connected = (): Promise<string[]> => Promise.resolve().then(() => api.keyStatus()).then((k) => (["kie", "fal"] as const).filter((p) => k?.[p])).catch(() => []);

function ShotDetail({ dir, shot }: { dir: string; shot: string }) {
  const [r, setR] = useState<VdShotRead | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { connected().then((providers) => api.filmVideoDirector<VdShotRead>("shot", dir, { shot, providers })).then(setR).catch((e) => setErr(errorText(e))); }, [dir, shot]);
  if (err) return <p className="error-text" role="alert">{err}</p>;
  if (!r) return <p className="dim">{t("Reading {shot}…", { shot: shot })}</p>;
  return (
    <div className="vdir-detail">
      <ul aria-label={t("Models for {shot}", { shot: shot })}>
        {r.models.map((m) => (
          <li key={`${m.provider}/${m.model}`} className={m.fits ? "" : "no"}>
            <b>{m.label}</b> <span className="dim">{m.provider}{m.current ? t(" · in use") : ""}{m.preview ? t(" · preview") : ""}{m.verified ? t(" · rendered here before") : ""}{m.key ? "" : t(" · no key")}</span>
            <span> {usd(m.usd)} <span className="dim">({PRICE[m.price_basis] ?? m.price_basis})</span></span>
            {m.hard.map((h) => <span key={h} className="ad-warn">{t(" Cannot do this shot: {h}.", { h: h })}</span>)}
            {m.soft.map((s) => <span key={s} className="dim">{t(" Would change: {s}.", { s: s })}</span>)}
            {!m.documented && <span className="dim">{" "}{t("No provider documentation recorded for its limits.")}</span>}
          </li>))}
      </ul>
      {r.not_connected.length > 0 && <p className="dim" role="note">{t("Not connected, so they cannot be used yet:")}{" "}{r.not_connected.map((n) => n.label).join(", ")}.</p>}
    </div>
  );
}

/**
 * The Video Director: for each shot, what the video model in use would leave out or cannot do, and which model fits better. It advises only: a model you pinned is never swapped, what a model
 * drops is named, a provider preview is marked, a model with no documentation says so, and models the app cannot call yet are listed apart. Free: nothing is rendered or charged.
 */
export function VideoDirectorPanel({ dir }: { dir: string }) {
  const [d, setD] = useState<VdDirect | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { connected().then((providers) => api.filmVideoDirector<VdDirect>("direct", dir, { providers })).then(setD).catch((e) => setErr(errorText(e))); }, [dir]);
  if (err) return <p className="error-text" role="alert">{err}</p>;
  if (!d) return <p className="dim">{t("Reading the shots…")}</p>;
  const flagged = d.shots.filter((s) => s.current_hard.length || s.current_soft.length);
  return (
    <section className="vdir" aria-label={t("The film's shots")}>
      <p className="dim">{t("Each shot is judged against what its video model is documented to take: longest take, reference pictures, end picture and your film's {aspect} shape. This only advises: nothing is rendered, charged or switched.", { aspect: d.aspect })}</p>
      {d.shots.length === 0 && <p className="dim">{t("This film has no shots yet.")}</p>}
      {d.shots.length > 0 && flagged.length === 0 && <p className="status-ok">{t("The model in use can take everything each shot asks of it.")}</p>}
      <ul className="vdir-shots">
        {flagged.map((s) => (
          <li key={s.shot}>
            <div><b>{s.shot}</b> <span className="dim">{s.seconds ? `${s.seconds} s · ` : ""}{nameOf(s.current)}</span></div>
            {s.current_hard.map((h) => <div key={h} className="ad-warn">{t("Cannot do this shot: {h}.", { h: h })}</div>)}
            {s.current_soft.map((x) => <div key={x} className="dim">{x}.</div>)}
            {s.changes_model && s.best && <div>{t("A better fit:")}{" "}<b>{nameOf(s.best)}</b>{t(". Your model stays until you change it in Routing.")}</div>}
            <button className="btn ghost sm" aria-expanded={open === s.shot} onClick={() => setOpen(open === s.shot ? null : s.shot)}>{open === s.shot ? t("Hide the models") : t("Compare the models")}</button>
            {open === s.shot && <ShotDetail dir={dir} shot={s.shot} />}
          </li>))}
      </ul>
      {d.shots.length > 0 && flagged.length === 0 && <button className="btn ghost sm" aria-expanded={open === d.shots[0].shot} onClick={() => setOpen(open ? null : d.shots[0].shot)}>{open ? t("Hide the models") : t("Compare the models for {shot}", { shot: d.shots[0].shot })}</button>}
      {flagged.length === 0 && open && <ShotDetail dir={dir} shot={open} />}
      {d.not_connected.length > 0 && <>
        <h4>{t("Not connected yet")}</h4>
        <ul className="vdir-nc">{d.not_connected.map((n) => <li key={n.label}><b>{n.label}</b> <span className="dim">{n.note}</span></li>)}</ul>
      </>}
      {d.caps_checked[0] && <p className="dim">{t("Provider limits last read from their documentation on")}{" "}{d.caps_checked[0]}{t(". A model with no limits recorded is shown, not judged.")}</p>}
    </section>
  );
}
