import { t } from "./i18n";
import { useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type ExportResult } from "./api";
import * as I from "./icons";

/**
 * A quick look at part of the film: from the playhead for a few seconds, at small size, with its layers, captions and sound. Free (nothing is sent anywhere)
 * and quick (small, and only that part is put together). Plays here; the file is kept under exports/previews in the project.
 */
export function PreviewSheet({ dir, from, duration, onClose }: { dir: string; from: number; duration: number; onClose: () => void }) {
  const [length, setLength] = useState(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [made, setMade] = useState<ExportResult | null>(null);
  const start = Math.max(0, Math.min(from, Math.max(0, duration - 1)));
  const end = Math.min(duration, start + length);

  const go = async () => {
    setBusy(true); setErr(""); setMade(null);
    try { setMade(await api.exportPreview(dir, start, end)); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Sheet label={t("Preview")} className="preview-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>{t("Preview")}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={t("Close")}><I.Close size={18} /></button></div>
        <p className="sub">{t("A small, quick version of {n} s to {n2} s with its layers, captions and sound. Free: nothing is sent anywhere. It shows the shots as they are now (slates where nothing is rendered).", { n: start.toFixed(1), n2: end.toFixed(1) })}</p>
        <div className="if-row">
          <label className="field"><span>{t("Length")}</span>
            <select className="text-input" value={length} onChange={(e) => setLength(Number(e.target.value))}>{[5, 10, 20, 30].map((n) => <option key={n} value={n}>{t("{n} seconds", { n: n })}</option>)}</select></label>
          <button className="btn primary" disabled={busy} onClick={go}><I.Play size={14} /> {busy ? t("Making the preview…") : made ? t("Make it again") : t("Make the preview")}</button></div>
        {err && <p className="error-text" role="alert">{err}</p>}
        {made?.overlay_error && <p className="error-text">{t("The layers were not drawn: {overlay_error}", { overlay_error: made.overlay_error })}</p>}
        {made && <video className="pv-video" src={api.mediaUrl(made.path)} controls autoPlay playsInline />}
    </Sheet>
  );
}
