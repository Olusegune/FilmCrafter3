import { useCallback, useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type CoverageProposal, type CoverageState } from "./api";
import * as I from "./icons";

const KIND: Record<CoverageProposal["kind"], string> = { establishing: "Opening wide", closeup: "Close-up", reaction: "Reaction", insert: "Detail", cutin: "Cut-in" };

/**
 * What each scene is missing, as suggestions with their reasons. Free: nothing is generated or sent. Accepting adds ONE planned shot (no picture yet, not in the cut until placed);
 * no existing shot, take or approval changes. A suggestion made from an older look at the scene is refused rather than guessed at.
 */
export function Coverage({ dir, onClose, onChanged }: { dir: string; onClose: () => void; onChanged?: () => void }) {
  const [st, setSt] = useState<CoverageState | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");
  const load = useCallback(() => api.coverage(dir, "state").then(setSt).catch((e) => setErr(errorText(e))), [dir]);
  useEffect(() => { void load(); }, [load]);

  const act = async (action: "accept" | "dismiss" | "restore", p: CoverageProposal) => {
    setBusy(p.id); setErr(""); setDone("");
    try {
      const r = await api.coverage(dir, action, action === "accept" ? { id: p.id, basis: p.basis } : { id: p.id });
      setSt(r);
      if (action === "accept") { setDone(r.next ?? ""); try { await api.make("sync", dir); } catch { /* the shot is added; the plan is brought up to date the next time it is opened */ } onChanged?.(); }
    } catch (e) { setErr(errorText(e)); void load(); } finally { setBusy(""); }
  };
  const scenes = st?.scenes ?? [];

  return (
    <Sheet label="Coverage" className="library-sheet cv-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>Coverage <span className="dim">what each scene may be missing</span></h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
      <p className="sub">{st?.changes_nothing ?? "Looking at coverage changes nothing."}</p>
      <p className="dim" role="note">{st?.note}</p>
      {err && <p className="error-text" role="alert">{err}</p>}
      {done && <p className="cw-note" role="status">{done}</p>}
      {st && scenes.length === 0 && <p className="dim">There are no shots yet: make the shot list first.</p>}
      {scenes.map((sc) => {
        const mine = st!.proposals.filter((p) => p.scene === sc.scene);
        return (
          <section key={sc.scene} className="cv-scene" aria-label={`Scene ${sc.scene}`}>
            <h3>Scene {sc.scene} <span className="dim">{sc.shots} shot{sc.shots === 1 ? "" : "s"} · {sc.seconds} s · {sc.framings.join(", ")}</span></h3>
            {mine.length === 0 && <p className="dim">Nothing to suggest.</p>}
            {mine.map((p) => (
              <article key={p.id} className="cv-prop">
                <div className="cv-head"><span className="cv-kind">{KIND[p.kind]}</span><b>{p.title}</b></div>
                <p>{p.why}</p>
                <ul className="dim">{p.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
                <p className="dim">If you accept: a planned {p.draft.camera.framing} shot, about {p.draft.generation.duration} s{p.after ? `, after ${p.after}` : ", at the start of the scene"}. No picture is made.</p>
                {p.blocked && <p className="dim" role="note">{p.blocked}</p>}
                <div className="rp-actions">
                  <button type="button" className="btn small primary" disabled={!!busy || !!p.blocked} onClick={() => void act("accept", p)} title={p.blocked || "Add this as a planned shot"}>Add this shot</button>
                  <button type="button" className="btn small ghost" disabled={!!busy} onClick={() => void act("dismiss", p)} title="Hide this suggestion (you can bring it back)">Not needed</button>
                </div>
              </article>))}
            {sc.more > 0 && <p className="dim">{sc.more} more once these are dealt with.</p>}
          </section>);
      })}
      {st && st.dismissed.length > 0 && (
        <details className="cv-dismissed"><summary>Hidden suggestions ({st.dismissed.length})</summary>
          {st.dismissed.map((p) => <div key={p.id} className="cv-hidden"><span>Scene {p.scene}: {p.title}</span> <button type="button" className="btn small ghost" disabled={!!busy} onClick={() => void act("restore", p)}>Bring back</button></div>)}</details>)}
      {st && st.accepted.length > 0 && <p className="dim">Added from suggestions: {st.accepted.map((a) => `${a.shot} (${a.title})`).join(", ")}.</p>}
    </Sheet>
  );
}
