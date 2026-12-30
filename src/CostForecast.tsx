import { t as tr, pluralS } from "./i18n";
import { useState } from "react";
import { api, errorText, type Forecast } from "./api";

const money = (usd: number | null, unknown: number) => usd === null || (usd === 0 && unknown > 0) ? "Price not available" : `about $${usd.toFixed(2)}${unknown ? " or more" : ""}`;
const wait = (s: number) => s < 90 ? `${s} seconds` : `${Math.round(s / 60)} minutes`;

/** The likely cost of everything still to be made, at three levels of model, before anything is made. Asked for by a button: it reads prices and never renders. */
export function CostForecast({ dir }: { dir: string }) {
  const [f, setF] = useState<Forecast | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = () => { setBusy(true); setErr(""); api.costForecast(dir).then(setF).catch((e) => setErr(errorText(e))).finally(() => setBusy(false)); };
  return (
    <div className="fc-cast">
      <div className="fc-cast-head">
        <button type="button" className="btn ghost sm" disabled={busy} onClick={f ? () => setF(null) : run}>{busy ? tr("Working out the prices…") : f ? tr("Hide the forecast") : tr("What will the rest of the film cost?")}</button>
        {!f && <span className="dim">{tr("Free: it reads prices and makes nothing.")}</span>}
      </div>
      {err && <p className="error-text" role="alert">{err}</p>}
      {f && <div role="status">
        <p className="dim">{f.need_keyframes}{" "}{tr("keyframe")}{f.need_keyframes === 1 ? "" : pluralS}{" "}{tr("and")}{" "}{f.need_video}{" "}{tr("take")}{f.need_video === 1 ? "" : pluralS}{" "}{tr("still to make, of")}{" "}{f.shots}{" "}{tr("shots.")}{f.seconds_per_video ? tr(" Your finished videos have usually taken {n} each.", { n: wait(f.seconds_per_video) }) : ""}</p>
        <ul className="fc-tiers">{f.tiers.map((t) => <li key={t.id}>
          <b>{t.name}</b><span className="fc-sum num">{money(t.usd, t.unknown)}</span>
          <span className="dim">{tr("{label} for video, {label2} for pictures", { label: t.video.label, label2: t.pictures.label })}</span>
          {t.unknown > 0 && <span className="dim">{t.unknown}{" "}{tr("not priced")}{!t.video.connected ? tr(": add a {provider} key to read its prices", { provider: t.video.provider }) : ""}</span>}
        </li>)}</ul>
        <p className="dim">{f.note}</p>
      </div>}
    </div>
  );
}
