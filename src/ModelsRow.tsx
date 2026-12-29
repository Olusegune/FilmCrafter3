import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type RecommendStatus, type RegistryRefresh, type RegistryStatus } from "./api";

const NAMES: Record<string, string> = { elevenlabs: "ElevenLabs voices", kie: "Kie.ai models", openrouter: "OpenRouter writing models" };
const when = (t: number | null) => (t ? new Date(t * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "never");

/**
 * Settings: when each provider's list of models was last read. Refreshing reads the providers' own lists (nothing is sent but the request, nothing is spent) and keeps them on this computer, apart from
 * the app and from every film. A list that cannot be read changes nothing. The models FilmCrafter knows by heart are always there.
 */
export function ModelsRow() {
  const [st, setSt] = useState<RegistryStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<RegistryRefresh | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => { api.registry().then(setSt).catch((e) => setErr(errorText(e))); }, []);
  useEffect(() => { load(); }, [load]);
  const refresh = async () => { setBusy(true); setErr(""); try { setRes(await api.registry<RegistryRefresh>("refresh")); load(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  return (
    <div className="field upd">
      <label style={{ display: "flex", justifyContent: "space-between" }}><span>{tr("AI models")}{" "}<span className="opt">{tr("which models each provider offers, kept apart from the app")}</span></span></label>
      <div className="upd-row"><button className="btn" onClick={() => void refresh()} disabled={busy}>{busy ? tr("Reading the lists…") : tr("Refresh the model lists")}</button>
        <span className="dim">{st ? tr("{models} models known", { models: st.models }) : ""}</span></div>
      {st && <ul className="mr-list">{Object.entries(st.providers).map(([p, v]) => <li key={p}><b>{NAMES[p] ?? p}</b> <span className="dim">{tr("last read")}{" "}{when(v.refreshed)}{v.stale ? tr(" · worth refreshing") : ""}</span>
        {v.last_error && <span className="error-text">{tr(" could not be read last time: {last_error}", { last_error: v.last_error })}</span>}</li>)}</ul>}
      {res && <p className="dim">{Object.entries(res.results).map(([p, r]) => `${NAMES[p] ?? p}: ${r.ok ? `${r.models} models` : `not changed (${r.error})`}`).join(" · ")}. {res.kept}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
    </div>
  );
}

/**
 * Settings: the signed list of recommended models that "Auto" follows. Read at most once a day from the project's public GitHub page (nothing about you is sent). New films use it;
 * a film that has already made pictures or videos is asked before it moves to a newer model. Switched off, Auto uses the lists built into this version.
 */
export function RecommendedRow() {
  const [st, setSt] = useState<RecommendStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { api.recommendations().then(setSt).catch((e) => setErr(errorText(e))); }, []);
  const run = async (action: "check" | "follow" | "unfollow") => {
    setBusy(true); setErr("");
    try { setSt(await api.recommendations(action, action === "check")); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const date = (s: string | null) => (s ? new Date(`${s}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
  return (
    <div className="field upd">
      <label style={{ display: "flex", justifyContent: "space-between" }}><span>{tr("Recommended models")}{" "}<span className="opt">{tr("which models Auto uses, updated without a new version")}</span></span></label>
      <div className="upd-row">
        <button className="btn" onClick={() => void run("check")} disabled={busy || !st?.follow}>{busy ? tr("Checking…") : tr("Check now")}</button>
        <label className="ov-check upd-auto" title={tr("Reads one public file once a day. Nothing about you is sent. A film that already has pictures or videos asks before it changes model.")}>
          <input type="checkbox" checked={!!st?.follow} disabled={busy || !st} onChange={(e) => void run(e.target.checked ? "follow" : "unfollow")} />{" "}{tr("Follow the recommendations")}</label>
      </div>
      {st && <p className="dim">{st.source === "published" && st.follow
        ? tr("Using recommendation list {sequence}, published {n}.{n2}", { sequence: st.sequence, n: date(st.published), n2: st.notes ? ` ${st.notes}` : "" })
        : tr("Using the models built into this version.")}{st.checked ? tr(" Last checked {n}.", { n: when(st.checked) }) : ""}</p>}
      {st?.error && st.follow && <p className="error-text">{tr("The last check changed nothing: {error}.", { error: st.error })}</p>}
      {st?.unpublished && st.follow && <p className="dim">{tr("No recommendations have been published yet, so Auto uses the models built into this version.")}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
    </div>
  );
}
