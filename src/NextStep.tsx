import { t as tr } from "./i18n";
import { useEffect, useState } from "react";
import { api, type Readiness, type ReadinessItem } from "./api";
import { AgentProposals } from "./AgentProposals";
import { Sheet } from "./Sheet";
import { ReadinessSheet } from "./ReadinessSheet";
import { goLabel, moreWords, nextSentence } from "./readinessWords";

/**
 * One slim line under the film's header: the single next thing to do, a button that goes there, and the whole list a click away. It only reads; a step that costs money sends you to
 * the place where the price is shown first. If the film cannot be read it says nothing rather than guess.
 */
export function NextStep({ dir, refresh, onGo, onPolish, stage }: { dir: string; refresh: string; onGo: (item: ReadinessItem) => void; onPolish?: () => void; stage?: string }) {
  const [r, setR] = useState<Readiness | null>(null);
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [waiting, setWaiting] = useState(0);                 // what an AI agent has suggested and nobody has answered: it works outside this window, so this is where the person hears of it
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let live = true;
    const look = () => { api.agentProposals(dir, "list").then((x) => { if (live) setWaiting(Array.isArray(x?.pending) ? x.pending.length : 0); }).catch(() => { if (live) setWaiting(0); }); };
    look(); window.addEventListener("focus", look);
    return () => { live = false; window.removeEventListener("focus", look); };
  }, [dir, refresh, tick]);
  useEffect(() => { let live = true; api.filmReadiness(dir).then((x) => { if (live) setR(x); }).catch(() => { if (live) setR(null); }); return () => { live = false; }; }, [dir, refresh, tick]);
  if (!r || !r.items?.length) return null;
  const n = r.next;
  return (
    <>
    <div className={`nx ${r.ready ? "ready" : n?.level ?? "note"}`} role="status" aria-label={tr("The next step")}>
      <span className="nx-dot" aria-hidden="true" />
      {stage && <span className="nx-stage" title={tr("The step of the film you are on")}><span className="dim">{tr("Stage")}</span> <b className="num">{stage}</b></span>}
      <span className="nx-text"><span className="dim">{r.ready ? tr("Ready") : tr("Next")}</span> {nextSentence(n, r.ready)}</span>
      {n && <button className="btn sm" onClick={() => onGo(n)}>{goLabel(n.go)}</button>}
      {r.ready && onPolish && <button className="btn sm" onClick={onPolish} title={tr("Go through the cut, the colour and the titles one after another; skip any you do not want")}>{tr("Polish my film")}</button>}
      {waiting > 0 && <button className="btn sm" onClick={() => setAsked(true)} title={tr("Nothing changes until you say yes")}>{tr("Agent suggestions: {n}", { n: waiting })}</button>}
      {moreWords(r.items.length) && <button className="link" onClick={() => setOpen(true)}>{moreWords(r.items.length)}</button>}
    </div>
    {asked && <Sheet onDismiss={() => setAsked(false)} label={tr("Agent proposals")}>
      <AgentProposals dir={dir} film={dir} onChanged={() => setTick((t) => t + 1)} />
      <div className="sheet-actions"><button className="btn" onClick={() => { setAsked(false); setTick((t) => t + 1); }}>{tr("Close")}</button></div></Sheet>}
    {open && <ReadinessSheet dir={dir} onClose={() => { setOpen(false); setTick((t) => t + 1); }} onChanged={() => setTick((t) => t + 1)} onGo={(it) => { setOpen(false); onGo(it); }} />}
    </>
  );
}
