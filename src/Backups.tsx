import { t } from "./i18n";
import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText } from "./api";
import * as I from "./icons";
import { ask } from "./ask";

type Backup = { name: string; at: number; reason: string; files: string[] };
const REASON: Record<string, string> = { auto: "Automatic", saved: "Saved", "before restore": t("Before a restore") };

/** Go back to an earlier state of the project. Only the decisions are restored (plan, choices, approvals, library);
 *  media is never deleted, and the current state is snapshotted first so a restore can be undone. */
export function BackupsSheet({ dir, filmDir = null, onClose, onRestored }: { dir: string | null; filmDir?: string | null; onClose: () => void; onRestored: () => void }) {
  const [list, setList] = useState<Backup[] | null>(null);
  const [records, setRecords] = useState<{ name: string; at: number; reason: string; files: number; damaged?: boolean }[] | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { if (dir) api.backups<{ backups: Backup[] }>(dir, "backups").then((r) => setList(r.backups)).catch((e) => setErr(errorText(e))); }, [dir]);
  useEffect(() => { if (filmDir) api.filmBackup<{ backups: NonNullable<typeof records> }>(filmDir, "list").then((r) => setRecords(r.backups)).catch((e) => setErr(errorText(e))); }, [filmDir]);
  const [label, setLabel] = useState("");
  const savePoint = async () => {
    if (!filmDir || !label.trim()) return;
    setBusy("point"); setErr("");
    try {
      await api.filmBackup(filmDir, "make", `point:${label.trim().slice(0, 80)}`);
      setRecords((await api.filmBackup<{ backups: NonNullable<typeof records> }>(filmDir, "list")).backups); setLabel("");
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const restoreRecords = async (b: { name: string; at: number }) => {
    if (!filmDir || !await ask(t("Put the film's records back to how they were on {n}? (script versions, cast, voices and notes.) The records as they are now are backed up first, so you can undo this. Pictures, video and audio are never touched, and the record of what voice generation has used is kept as it is.", { n: new Date(b.at * 1000).toLocaleString() }))) return;
    setBusy(b.name); setErr("");
    try { await api.filmBackup(filmDir, "restore", b.name); onRestored(); } catch (e) { setErr(errorText(e)); setBusy(""); }
  };
  const restore = async (b: Backup) => {
    if (!await ask(t("Go back to {n}? The project as it is now is backed up first, so you can undo this.", { n: new Date(b.at * 1000).toLocaleString() }), { ok: t("Go back") })) return;
    setBusy(b.name); setErr("");
    try { if (dir) await api.backups(dir, "restore", b.name); onRestored(); } catch (e) { setErr(errorText(e)); setBusy(""); }
  };
  return (
    <Sheet label={t("Restore from backup")} style={{ width: "min(560px, calc(100vw - 48px))" }} onDismiss={onClose}>
        <div className="vs-head"><h2>{t("Restore from backup")}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={t("Close")}><I.Close size={18} /></button></div>
        <p className="sub">{t("FilmCrafter keeps the last 20 versions of this timeline's decisions: when you open it, every 10 minutes if something changed, and each time you save. Your renders and media are never touched.")}</p>
        {filmDir && <>
          <h3 className="bk-h">{t("The film's records")}</h3>
          <p className="dim">{t("Script versions, cast, voices and notes. Made when the film opens and whenever they change.")}</p>
          <form className="bk-point" onSubmit={(e) => { e.preventDefault(); void savePoint(); }}>
            <input className="text-input" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder={t("Name this moment, e.g. before the new ending")} aria-label={t("Name of the restore point")} />
            <button className="btn sm" type="submit" disabled={!!busy || !label.trim()}>{busy === "point" ? t("Saving…") : t("Save a restore point")}</button>
          </form>
          {records === null && !err && <p className="dim"><span className="spin sm" />{" "}{t("Loading…")}</p>}
          {records?.length === 0 && <p className="dim">{t("No backups of the film's records yet.")}</p>}
          <ul className="bk-list">
            {records?.map((b) => (
              <li key={b.name}>
                <span><b>{b.damaged ? t("Damaged backup") : new Date(b.at * 1000).toLocaleString()}</b> <span className="dim">· {b.damaged ? t("can't be used") : `${b.reason.startsWith("point:") ? `★ ${b.reason.slice(6)}` : REASON[b.reason] ?? (b.reason === "open" ? t("When opened") : b.reason)} · ${t("{n} files", { n: b.files })}`}</span></span>
                <button className="btn ghost sm" disabled={!!busy || b.damaged} onClick={() => restoreRecords(b)}>{busy === b.name ? t("Restoring…") : t("Restore")}</button>
              </li>))}
          </ul>
        </>}
        {dir && filmDir && <h3 className="bk-h">{t("The timeline")}</h3>}
        {dir && list === null && !err && <p className="dim"><span className="spin sm" />{" "}{t("Loading…")}</p>}
        {list?.length === 0 && <p className="dim">{t("No backups yet. One is made when the project opens and whenever it changes.")}</p>}
        <ul className="bk-list">
          {list?.map((b) => (
            <li key={b.name}>
              <span><b>{new Date(b.at * 1000).toLocaleString()}</b> <span className="dim">· {REASON[b.reason] ?? b.reason}</span></span>
              <button className="btn ghost sm" disabled={!!busy} onClick={() => restore(b)}>{busy === b.name ? t("Restoring…") : t("Restore")}</button>
            </li>))}
        </ul>
        {err && <div className="error-text" role="alert">{err}</div>}
    </Sheet>
  );
}
