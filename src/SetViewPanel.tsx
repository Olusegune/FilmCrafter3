import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type SetViewStatus } from "./api";
import { PanelHead } from "./Dock";
import * as I from "./icons";

/**
 * The shot's set as its camera sees it: the layout the starting picture is painted from. Shown only for a film that has sets.
 * Drawing is free and local; nothing is made again by itself when the set changes.
 */
export function SetViewPanel({ dir, shot }: { dir: string; shot: string | undefined }) {
  const [state, setState] = useState<SetViewStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async (f: () => Promise<SetViewStatus>, changes = true) => {
    setBusy(true); setErr("");
    try { const r = await f(); setState(r ?? null); if (changes) window.dispatchEvent(new Event("pf-setview-changed")); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    setState(null);
    if (!shot) return;
    const read = () => { void load(async () => api.setView(dir, "status", { shot }), false); };
    read();
    window.addEventListener("pf-media-changed", read);
    return () => window.removeEventListener("pf-media-changed", read);
  }, [dir, shot, load]);

  if (!shot || !state?.film || !state.sets?.length) return err ? <p className="error-text">{err}</p> : null;
  const chosen = state.chosen ? `${state.chosen.set}/${state.chosen.camera}` : "";
  const view = state.view;
  const pick = (v: string) => { const [set, camera] = v.split("/"); void load(() => api.setView(dir, "camera", { shot, set: set ?? "", camera: camera ?? "" })); };
  return (
    <section className="panel" aria-label={tr("Set view")}>
      <PanelHead icon={<I.Cube size={18} />} title={tr("Set view")} tone="free" tag={view?.file ? tr("on") : tr("off")}
                 hint={tr("The set as this shot's camera sees it. The starting picture is painted from it, so walls, furniture and props stay where you put them.")} />
      <select className="text-input" aria-label={tr("Set camera for this shot")} value={chosen} disabled={busy} onChange={(e) => pick(e.target.value)}>
        <option value="">{tr("Pick a camera")}</option>
        {state.sets.map((s) => <optgroup key={s.id} label={s.name}>{s.cameras.map((c) => <option key={c.id} value={`${s.id}/${c.id}`}>{s.name}: {c.name}</option>)}</optgroup>)}
      </select>
      {chosen && <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
        <input type="checkbox" checked={state.on} disabled={busy} onChange={(e) => { const on = e.target.checked; void load(() => api.setView(dir, "use", { shot, on })); }} />
        {tr("Use the set for this shot's picture")}
      </label>}
      {chosen && state.on && state.picture_camera && <label style={{ display: "block", marginTop: 8 }}>
        <span className="dim">{tr("The place picture shows the view from")}</span>
        <select className="text-input" aria-label={tr("The place picture shows the view from")} value={state.picture_camera} disabled={busy}
                onChange={(e) => { const camera = e.target.value; void load(() => api.setView(dir, "picture", { shot, set: state.chosen!.set, camera })); }}>
          {state.sets.find((s) => s.id === state.chosen!.set)?.cameras.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="any">{tr("Any angle (always use it)")}</option>
        </select>
      </label>}
      {view?.file && view.other_angle && <p className="dim">{tr("This camera sees the place from another angle, so the place picture does not set the layout here.")}</p>}
      {view?.file && <img src={api.mediaUrl(`${dir}/${view.file}`)} alt={tr("The set from this shot's camera")} style={{ width: "100%", borderRadius: 6, marginTop: 8 }} />}
      {view?.file && view.warning && <p className="ss-warn" role="status">{tr(view.warning)} {tr("Or switch the set off for this shot's picture.")}</p>}
      {view?.words && <p className="dim">{view.words}</p>}
      {view?.reason && <p className="dim">{tr(view.reason)}</p>}
      {state.changed && <p className="error-text" role="status">{tr("The set has changed since this shot's picture was made.")}</p>}
      {err && <p className="error-text">{err}</p>}
    </section>
  );
}
