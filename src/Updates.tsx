import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api, errorText, type UpdateInfo } from "./api";
import * as I from "./icons";

const AUTO = "pf-auto-update", LAST = "pf-update-last", FOUND = "pf-update-found";
const DAY = 24 * 3600 * 1000;
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* optional */ } };
const savedUpdate = (): UpdateInfo | null => { try { const v = JSON.parse(get(FOUND) || "null"); return v && v.status === "update" ? v : null; } catch { return null; } };
export const autoChecks = () => get(AUTO) !== "0";      // on unless switched off
/** Mirrors `ENABLED` in updates.py. */
export const UPDATES_ENABLED = true;

/** Before anyone is sent to a new version: a snapshot of every recent film's records and a copy of the app's settings (never a key), then the page opens. A failure to snapshot is not hidden: it is
 *  shown in the way the page is opened, but it does not stop the person from updating. */
export async function goToUpdate(u: UpdateInfo): Promise<void> {
  try { if (u.latest) await api.prepareUpdate(u.latest); } catch { /* the update page still opens; the snapshot is a safety net */ }
  await openUrl(u.url).catch(() => {});
}

/** What a check found, in words. Pure, so it can be tested. */
export function updateText(u: UpdateInfo): { tone: "ok" | "new" | "warn"; text: string } {
  if (u.status === "disabled") return { tone: "warn", text: tr("Update checks are off in this version. You have {current}. New versions are shared with you directly.", { current: u.current }) };
  if (u.status === "update") return { tone: "new", text: tr("FilmCrafter {latest} is available (you have {current}).", { latest: u.latest, current: u.current }) };
  if (u.status === "up_to_date") return { tone: "ok", text: tr("You have the latest version ({current}).", { current: u.current }) };
  if (u.status === "offline") return { tone: "warn", text: tr("Couldn't reach the update list. Check your internet connection and try again.") };
  return { tone: "warn", text: tr("The update list isn't available to this app right now. Open the releases page to look for a newer version yourself.") };
}

/** Asks before installing: the app closes and reopens. A copy that cannot install by itself, or a failed install, still has the download page. */
function InstallSheet({ u, onClose }: { u: UpdateInfo; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const install = async () => { setBusy(true); setErr(""); try { if (u.latest) await api.prepareUpdate(u.latest).catch(() => {}); await api.installUpdate(); } catch (e) { setErr(errorText(e)); setBusy(false); } };
  return (
    <Sheet onDismiss={busy ? undefined : onClose} label={tr("Install FilmCrafter {latest}", { latest: u.latest })}>
      <h2>{tr("Install FilmCrafter {latest}?", { latest: u.latest })}</h2>
      <p className="sub">{tr("FilmCrafter downloads it, closes, installs and opens again. Your projects and keys stay as they are.")}</p>
      {u.notes && <p className="dim">{u.notes}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
      <div className="sheet-actions">
        <button className="btn ghost" onClick={onClose} disabled={busy}>{tr("Not now")}</button>
        <button className="btn ghost" onClick={() => openUrl(u.url).catch(() => {})} disabled={busy}>{tr("Open the download page")}</button>
        <button className="btn primary" onClick={install} disabled={busy}>{busy ? tr("Installing…") : tr("Install and restart")}</button>
      </div>
    </Sheet>
  );
}

/** Settings: the version, a button to check, and a switch for one automatic check a day (on unless switched off: a check tells GitHub this computer asked). Nothing installs without a press. */
export function UpdateRow() {
  if (!UPDATES_ENABLED) return (
    <div className="field upd">
      <label style={{ display: "flex", justifyContent: "space-between" }}><span>{tr("Updates")}{" "}<span className="opt">{tr("checking is off in this version")}</span></span></label>
      <p className="upd-msg warn">{tr("FilmCrafter does not check for updates yet, because there is no public release list for it to read. New versions are shared with you directly; nothing here contacts anyone.")}</p>
    </div>);
  return <UpdateRowLive />;
}

function UpdateRowLive() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [auto, setAuto] = useState(autoChecks());
  const [asking, setAsking] = useState(false);
  const run = useCallback(async () => {
    setBusy(true); setErr("");
    try { const u = await api.checkUpdate(); setInfo(u); put(LAST, String(Date.now())); put(FOUND, u.status === "update" ? JSON.stringify(u) : null); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }, []);
  const t = info ? updateText(info) : null;
  return (
    <div className="field upd">
      <label style={{ display: "flex", justifyContent: "space-between" }}><span>{tr("Updates")}{" "}<span className="opt">{tr("FilmCrafter checks the public release list on GitHub")}</span></span></label>
      <div className="upd-row">
        <button className="btn" onClick={run} disabled={busy}><I.Refresh size={14} /> {busy ? tr("Checking…") : tr("Check for updates")}</button>
        {info?.status === "update" && info.self_install && <button className="btn primary" onClick={() => setAsking(true)}>{tr("Install {latest}", { latest: info.latest })}</button>}
        {info && info.status !== "offline" && info.status !== "disabled" && <button className="btn ghost" onClick={() => void goToUpdate(info)}>{info.status === "update" ? tr("Open the download page") : tr("Open the releases page")}</button>}
        <label className="ov-check upd-auto" title={tr("Asks once a day. GitHub can see that this computer asked; nothing else is sent.")}><input type="checkbox" checked={auto}
               onChange={(e) => { setAuto(e.target.checked); put(AUTO, e.target.checked ? "1" : "0"); }} />{" "}{tr("Check once a day")}</label>
      </div>
      {t && <p className={`upd-msg ${t.tone}`}>{t.text}{info?.status === "update" && info.notes ? <span className="dim"> {info.notes}</span> : null}</p>}
      {err && <p className="error-text">{err}</p>}
      {asking && info && <InstallSheet u={info} onClose={() => setAsking(false)} />}
    </div>
  );
}

/** Home: a small amber pill when a newer version is known (from the daily check, if it is switched on, or a check made in Settings). */
export function UpdatePill() {
  if (!UPDATES_ENABLED) return null;
  return <UpdatePillLive />;
}

function UpdatePillLive() {
  const [asking, setAsking] = useState(false);
  const [u, setU] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const saved = savedUpdate();
      const running = saved ? await getVersion().catch(() => saved.current) : "";
      if (saved && saved.current !== running) { put(FOUND, null); put(LAST, null); }      // found by an earlier version: this one may be that update, so look again
      else if (live) setU(saved);
      if (!live || !autoChecks() || Date.now() - (Number(get(LAST)) || 0) < DAY) return;
      const r = await api.checkUpdate();
      put(LAST, String(Date.now())); put(FOUND, r.status === "update" ? JSON.stringify(r) : null);
      if (live) setU(r.status === "update" ? r : null);
    })().catch(() => { /* no answer: nothing to say */ });
    return () => { live = false; };
  }, []);
  if (!u) return null;
  return (<>
    <button className="upd-pill" onClick={() => (u.self_install ? setAsking(true) : void goToUpdate(u))} title={u.notes || (u.self_install ? tr("Install it") : tr("Open the download page"))}><I.Rocket size={13} />{" "}{tr("Update")}{" "}{u.latest}{" "}{tr("available")}</button>
    {asking && <InstallSheet u={u} onClose={() => setAsking(false)} />}
  </>);
}
