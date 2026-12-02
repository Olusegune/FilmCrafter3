import { useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { clearProblems, problems, report } from "./problemLog";

/** Settings: what has gone wrong on this computer, readable before it is copied. FilmCrafter sends nothing. */
export function ProblemReport() {
  const [text, setText] = useState("");
  const [said, setSaid] = useState("");
  const n = problems().length;
  const show = async () => { const v = await getVersion().catch(() => ""); setSaid(""); setText(report(v)); };
  return (
    <div className="field">
      <label><span>Problem report <span className="opt">{n ? `${n} recorded on this computer` : "nothing recorded"}</span></span></label>
      <div className="upd-row">
        <button className="btn" onClick={() => void show()}>Show the report</button>
        {text && <button className="btn ghost" onClick={() => void navigator.clipboard.writeText(text).then(() => setSaid("Copied."), () => setSaid("Couldn't copy: select the text instead."))}>Copy it</button>}
        {(text || n > 0) && <button className="btn ghost" onClick={() => { clearProblems(); setText(""); setSaid("Cleared."); }}>Clear</button>}
      </div>
      {text && <textarea className="text-input" readOnly rows={7} value={text} aria-label="Problem report" />}
      <p className="dim" role="status">{said || "Kept only here. Nothing is sent unless you copy it and send it yourself."}</p>
    </div>
  );
}
