import { t, pluralS } from "./i18n";
import type { ChangesSince as Changes } from "./api";
import "./acting.css";

const LABEL: Record<string, string> = {
  model: "Model", keyframe: "Keyframe", first_frame: t("First frame"), audio: "Your recording", references: "Pictures", length: "Length",
  prompt_added: t("Added to the prompt"), prompt_removed: t("Removed from the prompt"), prompt_more: "",
};

/** What would be different if this shot were rendered again, in the words of what the model is told and shown. Pure display: the Video tab asks the engine (free). */
export function ChangesSince({ changes, busy }: { changes: Changes | null; busy?: boolean }) {
  if (!changes || !changes.has_take) return null;
  if (changes.same) {
    return <p className="cs cs-same" role="status"><b>{t("Since the last take:")}</b> {busy ? t("checking…") : changes.note}</p>;
  }
  const n = changes.changes.filter((c) => c.kind !== "prompt_more").length;
  return (
    <details className="cs cs-diff" open={n <= 4}>
      <summary><b>{t("Since the last take:")}</b> {n}{" "}{t("change")}{n === 1 ? "" : pluralS}{" "}{t("to what the model is told or shown")}{busy ? t(" (checking…)") : ""}</summary>
      <ul>
        {changes.changes.map((c, i) => (
          <li key={i} className={`cs-${c.kind}`}>
            {LABEL[c.kind] ? <span className="cs-tag">{LABEL[c.kind]}</span> : null}
            <span className="cs-text">{c.kind === "prompt_added" ? "+ " : c.kind === "prompt_removed" ? "− " : ""}{c.text}</span>
          </li>))}
      </ul>
    </details>
  );
}
