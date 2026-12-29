import { t } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type KeyStatus } from "./api";

const KEY = "pf-setup-hidden";
const hidden = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } };
const hasKey = (k: KeyStatus | null) => !!k && Object.values(k).some(Boolean);

/** A short getting-started list for someone new: try the sample film, connect a model, check the connection, begin a film. It goes away once done, or when hidden. */
export function SetupList({ films, loaded, sample, onSample, onSettings, onNewFilm }: {
  films: number; loaded: boolean; sample: string | null; onSample: (dir: string) => void; onSettings: () => void; onNewFilm: () => void;
}) {
  const [off, setOff] = useState(hidden);
  const [keys, setKeys] = useState<KeyStatus | null>(null);
  const [busy, setBusy] = useState<"" | "sample" | "test">("");
  const [said, setSaid] = useState("");
  const [err, setErr] = useState("");
  const read = useCallback(() => { api.keyStatus().then(setKeys).catch(() => {}); }, []);
  useEffect(() => { read(); window.addEventListener("pf-keys-changed", read); return () => window.removeEventListener("pf-keys-changed", read); }, [read]);
  const own = films - (sample ? 1 : 0);
  if (off || !loaded || !keys || (hasKey(keys) && own > 0)) return null;
  const trySample = async () => {
    if (sample) return onSample(sample);
    setBusy("sample"); setErr("");
    try { onSample((await api.sampleFilm()).dir); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test"); setErr(""); setSaid("");
    try {
      const found = (await api.diagnostics())?.providers ?? [];
      const good = found.filter((p) => p.status === "verified" || p.status === "unverified");
      const bad = found.filter((p) => p.status === "blocked");
      setSaid(good.length ? `${t("Signed in: {names}.", { names: good.map((p) => p.name).join(", ") })}${bad.length ? ` ${t("Out of credit: {names}.", { names: bad.map((p) => p.name).join(", ") })}` : ""}` : t("No provider could sign in. Open Settings to see why."));
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const step = (done: boolean, title: string, text: string, action: React.ReactNode) =>
    <li className={done ? "done" : ""}><i aria-hidden="true">{done ? "✓" : ""}</i><div><b>{title}</b>{done && <span className="sr-only"> {t("(done)")}</span>}<span className="dim">{text}</span></div>{action}</li>;
  return (
    <section className="hm-section fc-setup" aria-labelledby="fc-setup-h">
      <div className="hm-shead"><h2 id="fc-setup-h">{t("Getting started")}</h2>
        <button type="button" className="link" onClick={() => { try { localStorage.setItem(KEY, "1"); } catch { /* optional */ } setOff(true); }}>{t("Hide this list")}</button></div>
      <ol>
        {step(!!sample, t("Try the sample film"), t("A short scene with sketched pictures. No keys needed, nothing spent."),
          <button type="button" className="btn sm" disabled={!!busy} onClick={() => void trySample()}>{busy === "sample" ? t("Setting it up…") : sample ? t("Open it") : t("Try it")}</button>)}
        {step(hasKey(keys), t("Connect a model"), t("Add a key when you want the app to make pictures, video or voices."),
          <button type="button" className="btn ghost sm" onClick={onSettings}>{t("Open Settings")}</button>)}
        {step(false, t("Check the connection"), t("Signs in and reads your balance. It never starts a render."),
          <button type="button" className="btn ghost sm" disabled={!!busy || !hasKey(keys)} onClick={() => void test()}>{busy === "test" ? t("Checking…") : t("Test connection")}</button>)}
        {step(own > 0, t("Start your own film"), t("From a screenplay, a logline or an idea."),
          <button type="button" className="btn ghost sm" onClick={onNewFilm}>{t("New film")}</button>)}
      </ol>
      {said && <p role="status">{said}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
    </section>
  );
}
