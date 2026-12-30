import { t as tr } from "./i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type RefPackageEstimate, type RefPackageImpact, type RefPackageRow, type RefPackageState } from "./api";
import { ModelChoice, usePictureModel } from "./CharacterPicture";
import { PictureViewer } from "./PictureViewer";
import { ask } from "./ask";
import * as I from "./icons";

const SHOWS: [string, string][] = [["face", tr("The face clearly")], ["full_body", tr("The whole body, head to feet")], ["side", tr("The side (profile)")], ["back", tr("The back")]];
const STATUS: Record<RefPackageRow["status"], string> = { not_started: tr("Not made"), generating: "Making…", ready_to_add: tr("Finished"), review: tr("Waiting for your decision"), approved: "Approved", failed: "Failed" };
const price = (e: RefPackageEstimate) => e.usd != null ? `about $${e.usd.toFixed(2)}${e.kie_credits_est ? ` (${e.kie_credits_est} Kie credits)` : ""}` : "a price this model doesn't publish";

/**
 * The reference package of one character: an approved master, then turnaround, expression, pose and detail panels, each a picture of its own.
 * A finished picture is only a proposal: it reaches a shot only after the person approves it AND sends it there. Nothing is regenerated or replaced on its own.
 */
export function RefPackage({ dir, entry, onClose, onChanged }: { dir: string; entry: { id: string; name: string }; onClose: () => void; onChanged: () => void }) {
  const [st, setSt] = useState<RefPackageState | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [est, setEst] = useState<RefPackageEstimate | null>(null);
  const [priceErr, setPriceErr] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [file, setFile] = useState("");
  const [shows, setShows] = useState<string[]>(SHOWS.map(([k]) => k));
  const [inferred, setInferred] = useState("");
  const [onlyThem, setOnlyThem] = useState(false);
  const [stylized, setStylized] = useState(false);
  const [impact, setImpact] = useState<RefPackageImpact | null>(null);
  const [viewing, setViewing] = useState<{ src: string; title: string }[] | null>(null);
  const m = usePictureModel();
  const adopting = useRef(false);
  const id = entry.id;

  const load = useCallback(async () => {
    let next = await api.refPackage<RefPackageState>(dir, "state", { id });
    if (!adopting.current) {                                                  // a finished picture becomes a proposal (free, local); it is not approved and no shot sees it
      adopting.current = true;
      try {
        for (const row of next.sheets.flatMap((s) => s.panels)) {
          if (row.status === "ready_to_add" && row.job) { try { next = await api.refPackage<RefPackageState>(dir, "adopt", { id, job: row.job.id }); } catch { /* already added by an earlier check */ } }
        }
      } finally { adopting.current = false; }
    }
    setSt(next);
  }, [dir, id]);
  useEffect(() => { load().catch((e) => setErr(errorText(e))); }, [load]);
  const working = !!st?.sheets.some((s) => s.panels.some((r) => r.status === "generating"));
  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => { load().catch(() => {}); }, 4000);
    return () => window.clearInterval(t);
  }, [working, load]);

  const rows = st?.sheets.flatMap((s) => s.panels) ?? [];
  const makeable = picked.filter((p) => rows.find((r) => r.panel === p)?.can_make);
  const request = { id, panels: makeable, provider: m.provider, model: m.model };
  const asked = JSON.stringify(request);
  useEffect(() => {
    setEst(null); setPriceErr("");
    if (!makeable.length || !m.model || !st?.master_ok) return;
    let alive = true;
    api.refPackage<RefPackageEstimate>(dir, "estimate", JSON.parse(asked)).then((e) => alive && setEst(e)).catch((e) => alive && setPriceErr(errorText(e)));
    return () => { alive = false; };
  }, [asked, dir, st?.master_ok]);       // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (label: string, action: Parameters<typeof api.refPackage>[1], data: Record<string, unknown>, after?: () => void) => {
    setBusy(label); setErr("");
    try { setSt(await api.refPackage<RefPackageState>(dir, action, { id, ...data })); after?.(); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const approveMaster = () => act("master", "master", { file, shows, inferred, only_them: onlyThem, stylized }, () => { setChoosing(false); onChanged(); });
  const make = async () => {
    if (!est) return;
    const ok = await ask(`Make ${est.count} reference ${est.count === 1 ? tr("picture") : tr("pictures")} of ${entry.name} with ${est.uses?.[0]?.title ?? est.title} on ${m.providerName}?\n\n${est.panels.join("\n")}\n\nPrice${est.count > 1 ? " for all" : ""}: ${price(est)}.${est.basis ? `\n${est.basis}.` : ""}\n\nNothing is sent until you press Make. Every picture is only a proposal: none is used in a shot until you approve it and send it there.`, { ok: tr("Make") });
    if (!ok) return;
    await act("queue", "queue", { ...request, confirmed: true }, () => setPicked([]));
  };
  const show = (src: string, title: string) => setViewing([{ src: api.mediaUrl(`${dir}/${src}`), title }]);
  const toggle = (p: string) => setPicked((now) => now.includes(p) ? now.filter((x) => x !== p) : [...now, p]);
  const stale = st && st.master && !st.master_ok;
  const editingMaster = choosing || !st?.master;
  const candidates = (st?.pictures ?? []).filter((p) => p.kind !== "other");
  const latest = (r: RefPackageRow) => r.versions.find((v) => v.v === r.approved) ?? r.versions[r.versions.length - 1];

  return (
    <>
      <Sheet label={tr("Reference package: {name}", { name: entry.name })} className="library-sheet cp-sheet rp-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>{tr("Reference package · {name}", { name: entry.name })}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
        <p className="sub">{tr("Approve one master picture, then make panels from it one at a time. Imported, app-made and stylised characters all work the same way.")}</p>
        <p className="dim rp-notice" role="note">{st?.notice ?? tr("A picture the model drew is not proof that the face, body or outfit match the master. Look at it before you approve it.")}</p>
        {err && <p className="error-text" role="alert">{err}</p>}

        <section aria-label={tr("Master picture")} className="rp-master">
          <h3>{tr("1. Master picture")}</h3>
          {st?.master && !editingMaster && (
            <div className="rp-masterrow">
              {st.master_ok ? <img src={api.mediaUrl(`${dir}/${st.master.file}`)} alt={tr("Approved master of {name}", { name: entry.name })} /> : null}
              <div>
                <b>{st.master_ok ? tr("Master approved (design {n})", { n: st.master.n }) : tr("The approved master is missing or has changed")}</b>
                <span className="dim">{st.master.origin === "app-made" ? tr("Made in this app") : tr("Your own picture")}{st.master.stylized ? tr(" · stylised: its own art style is kept") : ""}</span>
                {st.master.inferred && <span className="dim">{tr("For the parts it does not show: {inferred}", { inferred: st.master.inferred })}</span>}
                {stale && <span className="error-text">{tr("Nothing can be made or approved until you approve a master again.")}</span>}
                <button className="btn sm" onClick={() => setChoosing(true)}>{tr("Choose a different master…")}</button>
              </div>
            </div>)}
          {editingMaster && (
            <div className="rp-choose">
              {candidates.length === 0 ? <p className="dim">{tr("{name} has no pictures yet. Add one under Cast & World, or make one with Create a picture, then come back.", { name: entry.name })}</p> : (
                <div className="rp-pics" role="radiogroup" aria-label={tr("Choose the master picture")}>
                  {candidates.map((p) => (
                    <label key={p.path} className={file === p.path ? "on" : ""}><input type="radio" name="rp-master" checked={file === p.path} onChange={() => setFile(p.path)} />
                      <img src={api.mediaUrl(`${dir}/${p.path}`)} alt={p.label} /><span>{p.label}</span></label>))}
                </div>)}
              <fieldset><legend>{tr("What this picture shows")}</legend>
                {SHOWS.map(([k, label]) => <label key={k} className="cp-keep"><input type="checkbox" checked={shows.includes(k)} onChange={(e) => setShows((s) => e.target.checked ? [...s, k] : s.filter((x) => x !== k))} /> {label}</label>)}</fieldset>
              {shows.length < SHOWS.length && <label className="field"><span>{tr("What should be drawn for the parts it does not show?")}</span>
                <input className="text-input" maxLength={600} value={inferred} onChange={(e) => setInferred(e.target.value)} placeholder={tr("Tall and slim, dark trousers, brown boots…")} /></label>}
              <label className="cp-keep"><input type="checkbox" checked={onlyThem} onChange={(e) => setOnlyThem(e.target.checked)} />{" "}{tr("This picture shows")}{" "}{entry.name}{" "}{tr("and nobody else")}</label>
              <label className="cp-keep"><input type="checkbox" checked={stylized} onChange={(e) => setStylized(e.target.checked)} />{" "}{tr("It is a stylised design (cartoon, painted, 3D…): keep its own art style")}</label>
              {(!file || !onlyThem || (shows.length < SHOWS.length && !inferred.trim())) && <p className="dim" role="note">{tr("To approve:")}{" "}{!file ? tr("choose a picture") : !onlyThem ? tr("confirm the picture shows {name} and nobody else", { name: entry.name }) : tr("say what to draw for the parts it does not show")}.</p>}
              <div className="sheet-actions">
                {st?.master && <button className="btn ghost" onClick={() => setChoosing(false)}>{tr("Keep the current master")}</button>}
                <div style={{ flex: 1 }} />
                <button className="btn primary" disabled={!file || !onlyThem || (shows.length < SHOWS.length && !inferred.trim()) || !!busy} onClick={() => void approveMaster()}>{busy === "master" ? tr("Saving…") : tr("Approve as master")}</button>
              </div>
              {st?.master && <p className="dim">{tr("Panels drawn from the earlier master are marked out of date. Nothing is replaced, regenerated or removed from shots on its own.")}</p>}
            </div>)}
        </section>

        <section aria-label={tr("Panels")} className="rp-panels">
          <h3>{tr("2. Panels")}</h3>
          {!st?.master_ok && <p className="dim" role="note">{tr("Approve a master picture first:")}{" "}{st?.master ? tr("the approved one is missing or has changed.") : tr("panels are drawn from it.")}</p>}
          {st?.sheets.map((sheet) => (
            <div key={sheet.id} className="rp-sheet-group">
              <div className="rp-sheethead"><h4>{sheet.title}</h4>
                <button className="btn sm ghost" disabled={!!busy || !sheet.panels.some((r) => r.approved)} title={sheet.panels.some((r) => r.approved) ? tr("Put the approved panels in one picture to look at, on this computer. The panels themselves stay as they are.") : tr("Approve at least one panel first.")} onClick={() => void act("sheet", "sheet", { sheet: sheet.id })}>{tr("Assemble a sheet here")}</button>
                {sheet.contact_sheets.map((c, i) => <button key={c.file} className="link" onClick={() => show(c.file, `${entry.name} · ${sheet.title} sheet ${i + 1}`)}>{tr("sheet")}{" "}{i + 1}</button>)}</div>
              <ul className="rp-list">
                {sheet.panels.map((r) => {
                  const v = latest(r);
                  const pending = r.versions.filter((x) => x.status === "proposed");
                  return (
                    <li key={r.panel} className={`rp-row ${r.status}`}>
                      <label className="rp-pick" title={r.disabled_reason ?? ""}><input type="checkbox" disabled={!r.can_make || r.status === "generating"} checked={picked.includes(r.panel)} onChange={() => toggle(r.panel)} aria-label={tr("Make {label}", { label: r.label })} /></label>
                      {v ? <button type="button" className="cp-open rp-thumb" onClick={() => show(v.file, `${entry.name} · ${r.label} · version ${v.v}`)} title={tr("See it large")}><img src={api.mediaUrl(`${dir}/${v.file}`)} alt={tr("{label}, version {v}", { label: r.label, v: v.v })} loading="lazy" /></button>
                        : <div className="rp-thumb rp-empty">{r.status === "generating" ? <span className="spin" /> : <I.ImageIcon size={16} />}</div>}
                      <div className="rp-meta"><b>{r.label}</b>
                        <span className="dim">{STATUS[r.status]}{r.approved ? tr(" · version {approved} approved", { approved: r.approved }) : ""}</span>
                        {r.outdated && <span className="error-text">{tr("Drawn from an earlier master. Make it again before using it.")}</span>}
                        {r.unseen_in_master.length > 0 && <span className="dim">{tr("The master does not show")}{" "}{r.unseen_in_master.join(", ")}{tr(": drawn from your description.")}</span>}
                        {r.status === "failed" && r.job?.error && <span className="error-text">{r.job.error}</span>}
                        {!r.can_make && r.disabled_reason && <span className="dim">{r.disabled_reason}</span>}
                        {r.versions.length > 1 && <span className="dim">{r.versions.length}{" "}{tr("versions kept:")}{" "}{r.versions.map((x) => `${x.v} ${x.status}`).join(", ")}</span>}</div>
                      <div className="rp-actions">
                        {pending.map((x) => (
                          <span key={x.v} className="rp-decide">
                            <button className="btn sm primary" disabled={!!busy || x.design !== st.master?.n} title={x.design !== st.master?.n ? tr("Drawn from an earlier master") : ""} onClick={() => void act("approve", "approve", { panel: r.panel, version: x.v })}>{tr("Approve v{v}", { v: x.v })}</button>
                            <button className="btn sm ghost" disabled={!!busy} onClick={() => void act("reject", "reject", { panel: r.panel, version: x.v })}>{tr("Reject v{v}", { v: x.v })}</button></span>))}
                        {r.approved && !r.in_shots && <button className="btn sm" disabled={!!busy || r.outdated} title={r.outdated ? tr("Drawn from an earlier master") : tr("Add it to this character's pictures. Shots are given it by the usual matching.")} onClick={() => void act("route", "route", { panel: r.panel, enabled: true })}>{tr("Send to shots")}</button>}
                        {r.in_shots && <>
                          {r.routed_version !== r.approved && <button className="btn sm" disabled={!!busy || r.outdated} onClick={() => void act("route", "route", { panel: r.panel, enabled: true }, onChanged)}>{tr("Update in shots (v{approved})", { approved: r.approved })}</button>}
                          <button className="btn sm ghost" disabled={!!busy} onClick={() => void act("route", "route", { panel: r.panel, enabled: false }, onChanged)}>{tr("Take out of shots")}</button></>}
                      </div>
                    </li>);
                })}
              </ul>
            </div>))}
          <ModelChoice m={m} est={est} />
          {est && <details className="cp-prompt"><summary>{tr("What will be made")}</summary><ul>{est.panels.map((p) => <li key={p}>{p}</li>)}</ul></details>}
          {priceErr && <p className="error-text" role="alert">{priceErr}</p>}
          <div className="sheet-actions">
            <span className="dim">{!picked.length ? tr("Tick the panels to make. Each is its own picture and its own price.") : !st?.master_ok ? tr("Approve a master picture first.") : est ? tr("{n} for {count} {n2}", { n: price(est), count: est.count, n2: est.count === 1 ? tr("picture") : tr("pictures") }) : priceErr ? "" : tr("Working out the price…")}</span>
            <div style={{ flex: 1 }} />
            <button className="btn primary" disabled={!est || !!busy || m.noKey || !makeable.length} onClick={() => void make()}>{busy === "queue" ? tr("Sending…") : est && est.count > 1 ? tr("Make {count} pictures…", { count: est.count }) : tr("Make picture…")}</button>
          </div>
          {m.noKey && <p className="dim">{tr("Add your {providerName} key in Settings to use it.", { providerName: m.providerName })}</p>}
        </section>

        <section aria-label={tr("What a change touches")} className="rp-impact">
          <h3>{tr("3. What changing the master touches")}</h3>
          <button className="btn sm ghost" disabled={!!busy} onClick={async () => { setErr(""); try { setImpact(await api.refPackage<RefPackageImpact>(dir, "impact", { id })); } catch (e) { setErr(errorText(e)); } }}>{tr("Check")}</button>
          {impact && (
            <ul>
              <li>{tr("Panels from an earlier master:")}{" "}{impact.outdated_panels.length ? impact.outdated_panels.join(", ") : tr("none")}</li>
              <li>{tr("Panels in shots that are out of date:")}{" "}{impact.routed_out_of_date.length ? impact.routed_out_of_date.join(", ") : tr("none")}</li>
              <li>{tr("Shots that mention")}{" "}{entry.name}: {impact.shots_mentioning_character.length ? impact.shots_mentioning_character.join(", ") : tr("none found")}</li>
              <li className="dim">{impact.changes_nothing}</li></ul>)}
        </section>
      </Sheet>
      {viewing && <PictureViewer at={0} onClose={() => setViewing(null)} pictures={viewing} />}
    </>
  );
}
