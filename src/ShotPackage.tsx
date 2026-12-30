import { t } from "./i18n";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { Sheet } from "./Sheet";
import { api, errorText, type ShotCard, type ShotPackageCheck, type ShotPackageImpact, type ShotPackageState } from "./api";
import * as I from "./icons";

const fps = (r: number[]) => `${+(r[0] / (r[1] || 1)).toFixed(3)} fps`;
const STATUS = { imported: t("Waiting for your decision"), accepted: t("Accepted"), rejected: "Rejected", superseded: t("Replaced by a later accepted revision") } as const;

/**
 * Rough animation from Blender (or any rough video), as a `.shotbridge` package, attached to one shot as numbered revisions.
 * It is a reference to look at: no model is made to follow its camera. Free and local; importing never queues a render, spends money or changes a take.
 */
export function ShotPackage({ dir, initialShot, onClose }: { dir: string; initialShot?: string; onClose: () => void }) {
  const [shots, setShots] = useState<ShotCard[]>([]);
  const [shot, setShot] = useState(initialShot ?? "");
  const [st, setSt] = useState<ShotPackageState | null>(null);
  const [picked, setPicked] = useState<{ path: string; info: ShotPackageCheck } | null>(null);
  const [impact, setImpact] = useState<ShotPackageImpact | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => { api.shots("get", dir).then((v) => { setShots(v.shots); setShot((s) => s || v.shots[0]?.id || ""); }).catch((e) => setErr(errorText(e))); }, [dir]);
  const load = useCallback(async () => { if (shot) setSt(await api.shotPackage<ShotPackageState>(dir, "state", { shot })); }, [dir, shot]);
  useEffect(() => { setSt(null); setPicked(null); setImpact(null); load().catch((e) => setErr(errorText(e))); }, [load]);

  const choose = async () => {
    setErr("");
    const f = await open({ multiple: false, filters: [{ name: t("Shot packages"), extensions: ["shotbridge", "zip"] }] });
    if (typeof f !== "string") return;
    setBusy("check");
    try { setPicked({ path: f, info: await api.shotPackage<ShotPackageCheck>(dir, "check", { path: f }) }); }
    catch (e) { setPicked(null); setErr(errorText(e)); } finally { setBusy(""); }
  };
  const run = async (label: string, fn: () => Promise<ShotPackageState>) => {
    setBusy(label); setErr("");
    try { const next = await fn(); setSt(next); setImpact(next.impact ?? null); setPicked(null); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const revisions = [...(st?.revisions ?? [])].reverse();

  return (
    createPortal(      // its own layer: opened from DirectorCam's panel, which would otherwise clip it
    <Sheet label={t("Rough animation from Blender")} className="library-sheet sp-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>{t("Rough animation from Blender")}</h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label={t("Close")}><I.Close size={18} /></button></div>
      <p className="sub">{t("Bring a shot's rough animation (a")}{" "}<code>.shotbridge</code>{" "}{t("package) in as a reference to look at. Free: nothing is sent, nothing is rendered, no take is changed.")}</p>
      <p className="dim sp-note" role="note">{st?.note ?? t("A package is a reference. No model here takes a camera path as data, so a provider is never made to follow the camera.")}</p>
      {err && <p className="error-text" role="alert">{err}</p>}

      <label className="field"><span>{t("Shot")}</span>
        <select className="text-input" value={shot} onChange={(e) => setShot(e.target.value)} aria-label={t("Shot")}>
          {shots.length === 0 && <option value="">{t("No shots yet: make the shot list first")}</option>}
          {shots.map((s) => <option key={s.id} value={s.id}>{s.id} · {s.title}</option>)}</select></label>

      <div className="sheet-actions">
        <button className="btn" disabled={!shot || !!busy} onClick={() => void choose()}>{busy === "check" ? t("Looking inside…") : t("Choose a package…")}</button>
        <span className="dim">{shot ? t("It is checked before anything is copied into the film.") : t("Choose a shot first.")}</span>
      </div>

      {picked && (
        <section className="sp-found" aria-label={t("What is in the package")}>
          <h3>{t("In this package")}</h3>
          <ul>
            <li>{t("Made for shot")}{" "}{picked.info.shot.id}{picked.info.shot.name ? ` (“${picked.info.shot.name}”)` : ""}{" "}{t("with")}{" "}{picked.info.created_by.tool}{picked.info.created_by.blenderVersion ? t(", Blender {blenderVersion}", { blenderVersion: picked.info.created_by.blenderVersion }) : ""}</li>
            <li>{picked.info.timing.frames}{" "}{t("frames at")}{" "}{fps(picked.info.timing.package_fps)} = {picked.info.timing.seconds} s{picked.info.timing.film_fps ? t("; the film is {n}", { n: fps(picked.info.timing.film_fps) }) : ""}</li>
            <li>{picked.info.camera ? t("Camera “{camera_name}”, every frame", { camera_name: picked.info.camera_name }) : t("No camera data: the picture is the only reference")}; {picked.info.stills}{" "}{t("chosen frames;")}{" "}{picked.info.cues}{" "}{t("cues")}</li>
            {picked.info.assignments.length > 0 && <li>{t("Object labels (kept and shown, nothing is placed from them):")}{" "}{picked.info.assignments.map((a) => `${a.objectName} → ${a.assetId}`).join(", ")}</li>}
          </ul>
          {picked.info.warnings.map((w) => <p key={w} className="dim" role="note">{w}</p>)}
          <div className="sheet-actions">
            <button className="btn ghost" onClick={() => setPicked(null)}>{t("Cancel")}</button><div style={{ flex: 1 }} />
            <button className="btn primary" disabled={!!busy} onClick={() => void run("import", () => api.shotPackage<ShotPackageState>(dir, "import", { path: picked.path, shot }))}>{busy === "import" ? t("Copying…") : t("Add as a new revision of {shot}", { shot: shot })}</button>
          </div>
        </section>)}

      <section aria-label={t("Revisions")} className="sp-revs">
        <h3>{t("Revisions of")}{" "}{shot || t("this shot")}</h3>
        {st && revisions.length === 0 && <p className="dim">{t("No package has been added to this shot yet.")}</p>}
        {revisions.map((r) => (
          <article key={r.n} className={`sp-rev ${r.status}`}>
            <div className="sp-revhead"><b>{t("Revision {n}", { n: r.n })}</b><span className={r.status === "accepted" ? "" : "dim"}>{STATUS[r.status]}</span>
              <span className="dim">{r.timing.frames}{" "}{t("frames ·")}{" "}{r.timing.seconds} s · {fps(r.timing.package_fps)} · {r.camera ? t("camera data") : t("no camera data")}{" "}{t("· from")}{" "}{r.source_name}</span></div>
            {r.video_exists ? <video className="sp-video" controls muted src={api.mediaUrl(`${dir}/${r.dir}/rough.mp4`)} aria-label={t("Rough animation, revision {n}", { n: r.n })} /> : <p className="error-text">{t("This revision's video is missing from the film.")}</p>}
            {r.warnings.map((w) => <p key={w} className="dim" role="note">{w}</p>)}
            {!r.video_checked && <p className="dim">{t("The video's size and length were not checked.")}</p>}
            {r.unknown_assets.length > 0 && <p className="dim">{t("Not in Cast & World:")}{" "}{r.unknown_assets.join(", ")}{t(". They are kept as labels only.")}</p>}
            {r.note && <p className="dim">{t("Your note: {note}", { note: r.note })}</p>}
            <div className="rp-actions">
              {r.status === "imported" && <>
                <button className="btn sm primary" disabled={!!busy || !r.video_exists} onClick={() => void run("accept", () => api.shotPackage<ShotPackageState>(dir, "review", { shot, revision: r.n, decision: "accept" }))}>{t("Accept revision {n}", { n: r.n })}</button>
                <button className="btn sm ghost" disabled={!!busy} onClick={() => void run("reject", () => api.shotPackage<ShotPackageState>(dir, "review", { shot, revision: r.n, decision: "reject" }))}>{t("Reject")}</button></>}
              {r.status === "rejected" && <button className="btn sm" disabled={!!busy || !r.video_exists} onClick={() => void run("accept", () => api.shotPackage<ShotPackageState>(dir, "review", { shot, revision: r.n, decision: "accept" }))}>{t("Accept after all")}</button>}
            </div>
          </article>))}
      </section>

      {impact && (
        <section aria-label={t("What this touches")} className="sp-impact">
          <h3>{t("What this touches")}</h3>
          <ul>
            <li>{t("Takes already made for")}{" "}{impact.shot}: {impact.takes.length ? t("{n} (they may have been made against an earlier rough animation: look and decide)", { n: impact.takes.length }) : t("none")}</li>
            <li>{t("Other shots that share its characters, places or props:")}{" "}{impact.shots_sharing_assets.length ? impact.shots_sharing_assets.join(", ") : t("none")}</li>
            <li className="dim">{impact.changes_nothing}</li></ul>
        </section>)}
    </Sheet>, document.body)
  );
}
