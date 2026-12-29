import { t } from "./i18n";
import { useState } from "react";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { api, errorText, type ExportResult, type ReviewPackage } from "./api";
import { tellWhenAway } from "./attention";

/** See the film and share it before paying for video: an animatic (the stills, timed, with the sound) and a review page others can open and write notes on. Both are made on this computer. */
export function FirstLook({ dir, rd, pictures, disabled }: { dir: string; rd: string; pictures: number; disabled?: boolean }) {
  const [busy, setBusy] = useState<"" | "animatic" | "review">("");
  const [film, setFilm] = useState<ExportResult | null>(null);
  const [pack, setPack] = useState<ReviewPackage | null>(null);
  const [err, setErr] = useState("");
  const animatic = async () => {
    setBusy("animatic"); setErr("");
    try { setFilm(await api.exportProject(rd, "animatic")); tellWhenAway("Animatic ready"); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const review = async () => {
    setBusy("review"); setErr("");
    try { const p = await api.reviewPackage(rd); setPack(p); await revealItemInDir(p.path).catch(() => {}); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  return (
    <section className="fc-firstlook" aria-label={t("Before you render")} data-film={dir}>
      <div><h3>{t("Before you render")}</h3>
        <p className="dim">{t("Watch the film as still pictures with its timing and sound, or send it to someone for notes. Free, and nothing is uploaded.")}</p></div>
      <div className="fc-firstlook-actions">
        <button type="button" className="btn" disabled={disabled || !!busy || pictures === 0} onClick={() => void animatic()}>{busy === "animatic" ? t("Making the animatic…") : t("Make an animatic")}</button>
        <button type="button" className="btn ghost" disabled={disabled || !!busy} onClick={() => void review()}>{busy === "review" ? t("Packing…") : t("Make a review package")}</button>
      </div>
      {pictures === 0 && <p className="dim">{t("The animatic needs at least one storyboard picture or keyframe.")}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
      {film && <p className="fc-made" role="status"><b>{t("Animatic made")}</b> · {film.rendered}{" "}{t("of")}{" "}{film.shots}{" "}{t("shots have a picture ·")}{" "}{film.duration.toFixed(1)}s <button className="link" onClick={() => void revealItemInDir(film.path)}>{t("Show in folder")}</button></p>}
      {pack && <p className="fc-made" role="status"><b>{t("Review package made")}</b> · {pack.shots}{" "}{t("shots,")}{" "}{pack.pictures}{" "}{t("with pictures")}{pack.animatic ? t(", animatic included") : ""}{t(". Send the zip; the reviewer unzips it, opens index.html and sends their notes back.")}{" "}<button className="link" onClick={() => void revealItemInDir(pack.path)}>{t("Show in folder")}</button></p>}
    </section>
  );
}
