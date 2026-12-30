import { t as tr, pluralS } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { api, errorText, type ScCompare, type ScFinding, type ScReport } from "./api";

const SEV: Record<ScFinding["severity"], string> = { warning: tr("Likely problem"), advice: "Worth a look", note: tr("For your information") };

/**
 * The continuity inspector for one set: what is where in every shot, and what a viewer might see go wrong from one shot to the next. Everything here is worked out from the set's own data (positions, events,
 * cameras), so the answers are the same every time. A finding that is meant can be marked deliberate, with a note; that is kept beside the set and changes nothing in it. The picture viewer is advisory only.
 */
export function SetContinuity({ dir, set }: { dir: string; set: string }) {
  const [r, setR] = useState<ScReport | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [shot, setShot] = useState("");
  const [cmp, setCmp] = useState<ScCompare | null>(null);
  const [showAll, setShowAll] = useState(false);
  const run = useCallback(async (label: string, f: () => Promise<void>) => { setErr(""); setBusy(label); try { await f(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); } }, []);
  const inspect = useCallback(() => run("inspect", async () => setR(await api.setContinuity("inspect", dir, { set }))), [run, dir, set]);
  useEffect(() => { setR(null); setCmp(null); void inspect(); }, [inspect]);
  const mark = (f: ScFinding, on: boolean) => run("mark", async () => setR(await api.setContinuity("override", dir, { set, key: f.key, note: notes[f.key] ?? f.note, on })));
  const withCam = (r?.timeline ?? []).filter((t) => t.camera);
  const compare = () => run("compare", async () => {
    const f = await openDialog({ multiple: false, filters: [{ name: "Pictures", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    if (typeof f === "string") setCmp(await api.setContinuity<ScCompare>("compare", dir, { set, shot: shot || withCam[0]?.shot, picture: f }));
  });
  const live = (r?.findings ?? []).filter((f) => !f.overridden), kept = (r?.findings ?? []).filter((f) => f.overridden);
  return (
    <section aria-label={tr("Continuity")}>
      <p className="dim">{tr("Checks what is where in every shot and what a viewer might see go wrong from one shot to the next. It is worked out from this set's own positions, events and cameras, so it says the same thing every time; it reads no pictures. Mark a finding deliberate if you meant it (that works on a locked set too: it changes nothing in the set).")}</p>
      <div className="sm-row"><button className="btn sm" disabled={!!busy} onClick={() => void inspect()}>{busy === "inspect" ? tr("Inspecting…") : tr("Inspect again")}</button>
        {r && <span role="status" aria-label={tr("Continuity summary")}>{r.counts.warning}{" "}{tr("likely problem")}{r.counts.warning === 1 ? "" : pluralS} · {r.counts.advice}{" "}{tr("worth a look ·")}{" "}{r.counts.note}{" "}{tr("for information")}{r.counts.deliberate ? tr(" · {deliberate} marked deliberate", { deliberate: r.counts.deliberate }) : ""}</span>}</div>
      {err && <p className="ss-warn" role="alert">{err}</p>}
      {r && r.shots_without_camera.length > 0 && <p className="dim">{tr("{n} of {n2} shots have no camera chosen in this set, so what they show cannot be checked. Choose them in the Over the shots tab.", { n: r.shots_without_camera.length, n2: r.timeline.length })}</p>}
      {r && live.length === 0 && <p className="dim" role="status">{tr("Nothing to flag")}{r.shots_without_camera.length ? tr(" among the shots that have a camera") : ""}.</p>}
      {live.length > 0 && <ul className="ss-cues" aria-label={tr("Findings")}>{live.map((f) => <li key={f.key} aria-label={tr("Finding {kind}", { kind: f.kind })}>
        <div className="sm-row"><b className={f.severity === "warning" ? "ss-warn" : ""}>{SEV[f.severity]}</b><span>{f.text}</span></div>
        <div className="sm-row"><span className="dim">{f.shots.length ? tr("Shot{n} {n2}", { n: f.shots.length === 1 ? "" : "s", n2: f.shots.join(" → ") }) : tr("The whole set")}</span>
          <input className="text-input" aria-label={tr("Why it is deliberate ({kind})", { kind: f.kind })} placeholder={tr("Why it is meant (optional)")} maxLength={300} value={notes[f.key] ?? ""} onChange={(e) => setNotes({ ...notes, [f.key]: e.target.value })} style={{ flex: 1, minWidth: 160 }} />
          <button className="btn sm ghost" disabled={!!busy} onClick={() => void mark(f, true)}>{tr("It is deliberate")}</button></div></li>)}</ul>}
      {kept.length > 0 && <details><summary>{tr("Marked deliberate ({n})", { n: kept.length })}</summary><ul className="ss-cues" aria-label={tr("Deliberate")}>{kept.map((f) => <li key={f.key} className="sm-row"><span>{f.text}</span><span className="dim">{f.note || tr("no note")}</span>
        <button className="link" disabled={!!busy} onClick={() => void mark(f, false)}>{tr("Check it again")}</button></li>)}</ul></details>}

      <h4>{tr("Shot by shot")}</h4>
      {r && <><table className="ss-table" aria-label={tr("Shot by shot")}><thead><tr><th>{tr("Shot")}</th><th>{tr("Camera")}</th><th>{tr("In view")}</th><th>{tr("Changes during the shot")}</th></tr></thead>
        <tbody>{r.timeline.slice(0, showAll ? undefined : 12).map((t) => <tr key={t.shot}><td>{t.shot}</td><td>{t.camera?.name ?? <span className="dim">{tr("none")}</span>}</td>
          <td>{t.camera ? t.things.filter((x) => x.in_frame).map((x) => x.name).join(", ") || <span className="dim">{tr("nothing")}</span> : <span className="dim">{tr("not checked")}</span>}</td><td>{t.events.join("; ") || <span className="dim">{tr("none")}</span>}</td></tr>)}</tbody></table>
        {r.timeline.length > 12 && <button className="link" onClick={() => setShowAll((v) => !v)}>{showAll ? tr("Show fewer shots") : tr("Show all {n} shots", { n: r.timeline.length })}</button>}</>}

      <h4>{tr("Compare a picture with the set")}{" "}<span className="dim">{tr("advice, not proof")}</span></h4>
      <p className="dim">{tr("Put a generated picture of a shot beside the set's own view of it. Look at the layout: where things stand and which way they face. Colour and detail will differ.")}</p>
      <div className="sm-row"><select className="text-input" aria-label={tr("Shot to compare")} value={shot} onChange={(e) => setShot(e.target.value)}><option value="">{withCam.length ? tr("Choose a shot…") : tr("No shot has a camera yet")}</option>{withCam.map((t) => <option key={t.shot} value={t.shot}>{t.shot} ({t.camera!.name})</option>)}</select>
        <button className="btn sm" disabled={!!busy || withCam.length === 0} onClick={() => void compare()}>{busy === "compare" ? tr("Comparing…") : tr("Choose a picture to compare…")}</button></div>
      {cmp && <figure aria-label={tr("Picture comparison")} style={{ margin: 0 }}><img alt={tr("The set's view, the picture, and where they differ")} src={`${api.mediaUrl(`${dir}/${cmp.file}`)}?v=${cmp.file}`} style={{ maxWidth: "100%", borderRadius: 6 }} />
        <figcaption><span className="dim">{tr("Left: the set. Middle: your picture. Right: where they differ (red is more).")}</span><br />{cmp.words}<br /><span className="dim">{cmp.note}</span></figcaption></figure>}
    </section>
  );
}
