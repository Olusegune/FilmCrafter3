import { createPortal } from "react-dom";
import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { Sheet } from "./Sheet";
import { api, errorText, type ShotCard, type ShotPackageCheck, type ShotPackageImpact, type ShotPackageState } from "./api";
import * as I from "./icons";

const fps = (r: number[]) => `${+(r[0] / (r[1] || 1)).toFixed(3)} fps`;
const STATUS = { imported: "Waiting for your decision", accepted: "Accepted", rejected: "Rejected", superseded: "Replaced by a later accepted revision" } as const;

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
    const f = await open({ multiple: false, filters: [{ name: "Shot packages", extensions: ["shotbridge", "zip"] }] });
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
    <Sheet label="Rough animation from Blender" className="library-sheet sp-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>Rough animation from Blender</h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
      <p className="sub">Bring a shot's rough animation (a <code>.shotbridge</code> package) in as a reference to look at. Free: nothing is sent, nothing is rendered, no take is changed.</p>
      <p className="dim sp-note" role="note">{st?.note ?? "A package is a reference. No model here takes a camera path as data, so a provider is never made to follow the camera."}</p>
      {err && <p className="error-text" role="alert">{err}</p>}

      <label className="field"><span>Shot</span>
        <select className="text-input" value={shot} onChange={(e) => setShot(e.target.value)} aria-label="Shot">
          {shots.length === 0 && <option value="">No shots yet: make the shot list first</option>}
          {shots.map((s) => <option key={s.id} value={s.id}>{s.id} · {s.title}</option>)}</select></label>

      <div className="sheet-actions">
        <button className="btn" disabled={!shot || !!busy} onClick={() => void choose()}>{busy === "check" ? "Looking inside…" : "Choose a package…"}</button>
        <span className="dim">{shot ? "It is checked before anything is copied into the film." : "Choose a shot first."}</span>
      </div>

      {picked && (
        <section className="sp-found" aria-label="What is in the package">
          <h3>In this package</h3>
          <ul>
            <li>Made for shot {picked.info.shot.id}{picked.info.shot.name ? ` (“${picked.info.shot.name}”)` : ""} with {picked.info.created_by.tool}{picked.info.created_by.blenderVersion ? `, Blender ${picked.info.created_by.blenderVersion}` : ""}</li>
            <li>{picked.info.timing.frames} frames at {fps(picked.info.timing.package_fps)} = {picked.info.timing.seconds} s{picked.info.timing.film_fps ? `; the film is ${fps(picked.info.timing.film_fps)}` : ""}</li>
            <li>{picked.info.camera ? `Camera “${picked.info.camera_name}”, every frame` : "No camera data: the picture is the only reference"}; {picked.info.stills} chosen frames; {picked.info.cues} cues</li>
            {picked.info.assignments.length > 0 && <li>Object labels (kept and shown, nothing is placed from them): {picked.info.assignments.map((a) => `${a.objectName} → ${a.assetId}`).join(", ")}</li>}
          </ul>
          {picked.info.warnings.map((w) => <p key={w} className="dim" role="note">{w}</p>)}
          <div className="sheet-actions">
            <button className="btn ghost" onClick={() => setPicked(null)}>Cancel</button><div style={{ flex: 1 }} />
            <button className="btn primary" disabled={!!busy} onClick={() => void run("import", () => api.shotPackage<ShotPackageState>(dir, "import", { path: picked.path, shot }))}>{busy === "import" ? "Copying…" : `Add as a new revision of ${shot}`}</button>
          </div>
        </section>)}

      <section aria-label="Revisions" className="sp-revs">
        <h3>Revisions of {shot || "this shot"}</h3>
        {st && revisions.length === 0 && <p className="dim">No package has been added to this shot yet.</p>}
        {revisions.map((r) => (
          <article key={r.n} className={`sp-rev ${r.status}`}>
            <div className="sp-revhead"><b>Revision {r.n}</b><span className={r.status === "accepted" ? "" : "dim"}>{STATUS[r.status]}</span>
              <span className="dim">{r.timing.frames} frames · {r.timing.seconds} s · {fps(r.timing.package_fps)} · {r.camera ? "camera data" : "no camera data"} · from {r.source_name}</span></div>
            {r.video_exists ? <video className="sp-video" controls muted src={api.mediaUrl(`${dir}/${r.dir}/rough.mp4`)} aria-label={`Rough animation, revision ${r.n}`} /> : <p className="error-text">This revision's video is missing from the film.</p>}
            {r.warnings.map((w) => <p key={w} className="dim" role="note">{w}</p>)}
            {!r.video_checked && <p className="dim">The video's size and length were not checked.</p>}
            {r.unknown_assets.length > 0 && <p className="dim">Not in Cast & World: {r.unknown_assets.join(", ")}. They are kept as labels only.</p>}
            {r.note && <p className="dim">Your note: {r.note}</p>}
            <div className="rp-actions">
              {r.status === "imported" && <>
                <button className="btn sm primary" disabled={!!busy || !r.video_exists} onClick={() => void run("accept", () => api.shotPackage<ShotPackageState>(dir, "review", { shot, revision: r.n, decision: "accept" }))}>Accept revision {r.n}</button>
                <button className="btn sm ghost" disabled={!!busy} onClick={() => void run("reject", () => api.shotPackage<ShotPackageState>(dir, "review", { shot, revision: r.n, decision: "reject" }))}>Reject</button></>}
              {r.status === "rejected" && <button className="btn sm" disabled={!!busy || !r.video_exists} onClick={() => void run("accept", () => api.shotPackage<ShotPackageState>(dir, "review", { shot, revision: r.n, decision: "accept" }))}>Accept after all</button>}
            </div>
          </article>))}
      </section>

      {impact && (
        <section aria-label="What this touches" className="sp-impact">
          <h3>What this touches</h3>
          <ul>
            <li>Takes already made for {impact.shot}: {impact.takes.length ? `${impact.takes.length} (they may have been made against an earlier rough animation: look and decide)` : "none"}</li>
            <li>Other shots that share its characters, places or props: {impact.shots_sharing_assets.length ? impact.shots_sharing_assets.join(", ") : "none"}</li>
            <li className="dim">{impact.changes_nothing}</li></ul>
        </section>)}
    </Sheet>, document.body)
  );
}
