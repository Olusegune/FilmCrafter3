import { t } from "./i18n";
import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type FidelityCheck, type FidelityItem, type FidelityReport, type FidelityUpscaleStatus } from "./api";
import * as I from "./icons";

export const openFidelity = (shot: string) => window.dispatchEvent(new CustomEvent("pf-open-fidelity", { detail: shot }));

const STRENGTHS = [{ v: 0.3, label: t("Gentle") }, { v: 0.5, label: t("Balanced") }, { v: 0.8, label: t("Strong") }];
const WARN = new Set(["Soft", "High", "Moderate", "Dark", "Bright", "Low", "Smooth"]);

/** The measurements of one picture, in words, each with how sure the measurement is. Pure display. */
export function FidelityReportView({ report }: { report: FidelityReport }) {
  return (
    <div>
      <p className="dim" style={{ margin: "4px 0" }}>{report.width} × {report.height} · {report.aspect}{report.format ? ` · ${report.format}` : ""}{report.reduced ? t(" · measured on a reduced copy ({analysed_at})", { analysed_at: report.analysed_at }) : ""}</p>
      <div className="fid-rows" role="list">
        {report.rows.map((r) => (
          <div className="fid-row" role="listitem" key={r.id}>
            <b>{r.label}</b>
            <span className={`lvl ${r.id !== "texture" && r.id !== "contrast" && WARN.has(r.level) && r.level !== "Low" ? "warn" : ""}`}>{r.level}{r.confidence !== "high" ? <small>{t(" ({confidence} confidence)", { confidence: r.confidence })}</small> : null}</span>
            <small>{r.note}</small>
          </div>))}
      </div>
      <div className={`fid-verdict ${report.verdict}`} role="status"><b>{report.action}</b></div>
      <p className="dim" style={{ fontSize: 12 }}>{t("Not assessed:")}{" "}{report.not_assessed.join("; ")}.</p>
    </div>
  );
}

/** Drag to compare the original (left) and the cleaned picture (right), or look at either one at 100%. Both are the real files. */
export function BeforeAfter({ before, after, w, h }: { before: string; after: string; w: number; h: number }) {
  const [pos, setPos] = useState(50);
  const [full, setFull] = useState<"off" | "before" | "after">("off");
  if (full !== "off") return (
    <div>
      <div className="fid-compare full" aria-label={t("{n} at 100%", { n: full === "before" ? t("Original") : t("Cleaned") })}><img src={full === "before" ? before : after} width={w} height={h} alt={full === "before" ? t("Original at 100%") : t("Cleaned at 100%")} /></div>
      <div className="wiz-row" style={{ marginTop: 8 }}>
        <button className="btn small ghost" onClick={() => setFull(full === "before" ? "after" : "before")}>{t("Show")}{" "}{full === "before" ? t("cleaned") : t("original")}</button>
        <button className="btn small ghost" onClick={() => setFull("off")}>{t("Back to the slider")}</button>
        <span className="dim">{t("Showing the")}{" "}{full === "before" ? t("original") : t("cleaned picture")}{" "}{t("at 100%. Scroll to look around.")}</span>
      </div>
    </div>);
  return (
    <div>
      <div className="fid-compare">
        <img src={before} alt={t("Original")} />
        <div className="after" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}><img src={after} alt={t("Cleaned")} /></div>
        <span className="tag" style={{ left: 8 }}>{t("Original")}</span><span className="tag" style={{ right: 8 }}>{t("Cleaned")}</span>
      </div>
      <input className="fid-range" type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label={t("Compare original and cleaned: drag to move the divider")} />
      <div className="wiz-row"><button className="btn small ghost" onClick={() => setFull("before")}>{t("Original at 100%")}</button><button className="btn small ghost" onClick={() => setFull("after")}>{t("Cleaned at 100%")}</button></div>
    </div>);
}

/** Check a shot's keyframe, tidy it for free (Clean Enhance), compare, and choose. The original file is never changed. */
export function FidelitySheet({ dir, shot, onClose, onChanged }: { dir: string; shot: string; onClose: () => void; onChanged: () => void }) {
  const [check, setCheck] = useState<FidelityCheck | null>(null);
  const [item, setItem] = useState<FidelityItem | null>(null);
  const [strength, setStrength] = useState(0.5);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [applied, setApplied] = useState(false);
  const [up, setUp] = useState<FidelityUpscaleStatus | null>(null);
  const [anime, setAnime] = useState(false);
  const [isMaster, setIsMaster] = useState(false);
  useEffect(() => {
    setBusy(t("Measuring…"));
    api.fidelity<FidelityCheck>(dir, "check", { shot }).then(setCheck).catch((e) => setErr(errorText(e))).finally(() => setBusy(""));
    api.fidelity<FidelityUpscaleStatus>(dir, "upscale_status").then(setUp).catch(() => setUp(null));
  }, [dir, shot]);
  const clean = async () => {
    setBusy(t("Cleaning…")); setErr(""); setItem(null);
    try { setItem(await api.fidelity<FidelityItem>(dir, "enhance", { shot, strength })); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const larger = async (scale: number) => {
    setBusy(t("Enlarging…")); setErr(""); setItem(null); setApplied(false);
    try { setItem(await api.fidelity<FidelityItem>(dir, "upscale", { shot, scale, anime })); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const use = async () => {
    if (!item) return;
    setBusy(t("Saving…")); setErr("");
    try { await api.fidelity(dir, "apply", { id: item.id }); setApplied(true); onChanged(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const makeMaster = async () => {
    if (!item) return;
    setBusy(t("Saving…")); setErr("");
    try { await api.fidelity(dir, "master_set", { id: item.id }); setIsMaster(true); onChanged(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const clearMaster = async () => {
    setBusy(t("Saving…")); setErr("");
    try { await api.fidelity(dir, "master_clear", { shot }); setIsMaster(false); onChanged(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const undo = async () => {
    setBusy(t("Undoing…")); setErr("");
    try { await api.fidelity(dir, "revert", { shot }); setApplied(false); onChanged(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const diff = (id: string) => {
    const b = item?.before_report?.rows.find((r) => r.id === id), a = item?.after_report?.rows.find((r) => r.id === id);
    return b && a ? `${b.level} → ${a.level}` : "";
  };
  return (
    <Sheet label={t("Picture quality")} className="fid-sheet" onDismiss={() => !busy && onClose()}>
      <div className="vs-head"><h2><I.Sparkle size={18} />{" "}{t("Picture quality ·")}{" "}{shot}</h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label={t("Close")} disabled={!!busy}><I.Close size={18} /></button></div>
      <p className="sub">{t("Measured on this computer, free. Clean Enhance tidies noise and compression and sharpens what is already there. It cannot add detail that is not in the picture, and it never changes your original.")}</p>
      {!check && !err && <p className="dim" role="status">{busy || t("Measuring…")}</p>}
      {check && <FidelityReportView report={check.report} />}
      {check && (
        <div className="wiz-row" style={{ marginTop: 8 }}>
          <div role="radiogroup" aria-label={t("How strong")} style={{ display: "flex", gap: 6 }}>
            {STRENGTHS.map((s) => <button key={s.v} role="radio" aria-checked={s.v === strength} disabled={!!busy} className={`btn small ${s.v === strength ? "primary" : "ghost"}`} onClick={() => setStrength(s.v)}>{s.label}</button>)}
          </div>
          <button className="btn primary" onClick={clean} disabled={!!busy}>{busy === t("Cleaning…") ? busy : item && !item.method ? t("Clean again") : t("Clean up (free)")}</button>
        </div>)}
      {check && up && (
        <div className="fid-local" style={{ marginTop: 10 }}>
          <b>{t("Make it larger on this computer (free)")}</b>
          {up.available ? (
            <div className="wiz-row">
              <button className="btn small" onClick={() => larger(2)} disabled={!!busy}>{t("2× larger")}</button>
              <button className="btn small" onClick={() => larger(4)} disabled={!!busy}>{t("4× larger")}</button>
              <label className="dim"><input type="checkbox" checked={anime} onChange={(e) => setAnime(e.target.checked)} disabled={!!busy} />{" "}{t("Drawing or animation")}</label>
              <span className="dim">{busy === t("Enlarging…") ? t("Enlarging… this can take a few minutes.") : t("Uses your installed Real-ESRGAN, in small tiles. A model invents plausible detail, so check faces, hands and text.")}</span>
            </div>
          ) : <p className="dim" style={{ fontSize: 12, margin: "4px 0" }}>{up.help}</p>}
        </div>)}
      {item && item.source_path && item.output_path && (
        <div style={{ marginTop: 12 }}>
          <BeforeAfter before={api.mediaUrl(item.source_path)} after={api.mediaUrl(item.output_path)} w={item.size[0]} h={item.size[1]} />
          <p className="dim" style={{ marginTop: 6 }}>{item.method ? t("{scale}× larger ({n} × {n2}) with {model}. ", { scale: item.scale, n: item.size[0], n2: item.size[1], model: item.model }) : ""}{t("Measured again: sharpness")}{" "}{diff("sharpness")}{" "}{t("· noise")}{" "}{diff("noise")}{" "}{t("· compression blocks")}{" "}{diff("blocking")}{t(". Look at the picture too: numbers cannot see halos or changed faces.")}</p>
          <div className="wiz-row" style={{ marginTop: 8 }}>
            {!applied ? <button className="btn primary" onClick={use} disabled={!!busy}>{t("Use the cleaned picture")}</button> : <button className="btn ghost" onClick={undo} disabled={!!busy}>{t("Go back to the original")}</button>}
            {!isMaster ? <button className="btn ghost" onClick={makeMaster} disabled={!!busy || applied} title={t("The video model is given this picture; your keyframe stays as it is.")}>{t("Use as the animation master")}</button> : <button className="btn ghost" onClick={clearMaster} disabled={!!busy}>{t("Stop using it as the master")}</button>}
            <button className="btn ghost" onClick={onClose} disabled={!!busy}>{applied ? t("Done") : t("Keep the original")}</button>
          </div>
          {isMaster && <div className="note ok" role="status"><I.Check size={14} />{" "}{t("This is now the animation master: the video model is given this picture. The keyframe is unchanged.")}</div>}
          {applied && <div className="note ok" role="status"><I.Check size={14} />{" "}{t("The cleaned picture is now this shot's keyframe. The original is kept.")}</div>}
        </div>)}
      {err && <div className="error-text" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </Sheet>
  );
}
