import { t } from "./i18n";
import { useState } from "react";
import { useSheetsShown } from "./sheetsPref";
import { api, type ModelInput } from "./api";
import "./acting.css";

const ROLE_NAME: Record<string, string> = { first_frame: t("First frame"), reference: "Reference", end_frame: "End frame", audio: "Your recording" };

/**
 * What the video model is given for this shot, as pictures in the order it gets them: the first frame, each reference picture, the end frame, and your recording of the voice.
 * A picture the model will not take (it refuses references beside a first frame, or takes only so many) is shown dimmed and marked, so nothing is guesswork.
 */
export function GivenToModel({ dir, inputs }: { dir: string; inputs: ModelInput[] }) {
  const [big, setBig] = useState<string | null>(null);
  const [shown, toggle] = useSheetsShown();
  if (!inputs.length) return null;
  const sent = inputs.filter((i) => i.sent).length;
  return (
    <section className="mi" aria-label={t("What the model is given")}>
      <h4>{t("What the model is given")}{" "}<span className="dim">{t("· {sent} of {n} used", { sent: sent, n: inputs.length })}</span>
        <button className="link mi-hide" onClick={toggle} aria-expanded={shown} title={t("Hide or show these pictures in every shot panel. It only changes what is drawn, not what the model is given.")}>{shown ? t("Hide pictures") : t("Show pictures")}</button></h4>
      {shown && <ul className="mi-row">
        {inputs.map((i, k) => (
          <li key={k} className={`mi-item ${i.sent ? "" : "off"} role-${i.role}`}>
            {i.path
              ? <button className="mi-thumb" onClick={() => setBig(big === i.path ? null : i.path)} aria-label={t("{label}: show larger", { label: `${i.label}${i.sent ? "" : t(" (not used by this model)")}` })} aria-pressed={big === i.path}>
                  <img src={api.mediaUrl(`${dir}/${i.path}`)} alt="" draggable={false} /></button>
              : <span className="mi-thumb mi-audio" aria-hidden>♪</span>}
            <span className="mi-role">{ROLE_NAME[i.role] ?? i.role}</span>
            <span className="mi-label" title={i.label}>{i.label}</span>
            {!i.sent && <span className="mi-off">{t("not used: this model won't take it here")}</span>}
          </li>))}
      </ul>}
      {shown && big && <img className="mi-big" src={api.mediaUrl(`${dir}/${big}`)} alt={t("The picture, larger")} onClick={() => setBig(null)} />}
    </section>
  );
}
