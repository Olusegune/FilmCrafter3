import { t } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type AgentToolProposal, type AgentProposalList } from "./api";
import { SuggestedSet } from "./SetAsk";
import "./setplan.css";
import { filmDirOfRender, isRenderDir } from "./filmPaths";

const show = (v: unknown) => (v === "" || v == null ? "(empty)" : String(v));
const STATUS: Record<AgentToolProposal["status"], string> = { pending: "Waiting", applied: "Approved", rejected: "Rejected", stale: t("Out of date, not applied"), failed: t("Could not be applied") };

/**
 * What an AI agent has suggested for this film. It can only look and suggest: nothing changes until you approve here, and no tool it has can spend money, sign anything or approve itself.
 * Renders nothing when the agent has never suggested anything.
 */
export function AgentProposals({ dir, film: given, onChanged }: { dir: string; film?: string; onChanged?: () => void }) {
  const film = given ?? (isRenderDir(dir) ? filmDirOfRender(dir) : "");
  const [list, setList] = useState<AgentProposalList | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const load = useCallback(() => { if (film) api.agentProposals(film, "list").then((r) => { if (Array.isArray(r?.pending)) setList(r); }).catch((e) => setErr(errorText(e))); }, [film]);
  useEffect(() => { load(); window.addEventListener("focus", load); return () => window.removeEventListener("focus", load); }, [load]);      // an agent works outside the app: look again when you come back

  const decide = async (p: AgentToolProposal, approve: boolean) => {
    setBusy(p.id); setErr("");
    try {
      const r = await api.agentProposals(film, approve ? "apply" : "reject", approve ? { id: p.id, confirmed: true } : { id: p.id });
      setList(r);
      if (approve && r.outcome === "applied") { try { await api.make("sync", film); } catch { /* the change is saved; the plan is brought up to date the next time it is opened */ } window.dispatchEvent(new Event("pf-cut-changed")); onChanged?.(); }
    } catch (e) { setErr(errorText(e)); load(); } finally { setBusy(""); }
  };

  if (!list || (!list.pending.length && !list.decided.length)) return null;
  return (
    <section className="agent-proposals" aria-label={t("Agent proposals")}>
      <h2>{t("Agent proposals")}{" "}<span>{t("{n} waiting", { n: list.pending.length })}</span></h2>
      <p className="dim">{list.note}</p>
      {err && <p className="error-text" role="alert">{err}</p>}
      {list.pending.map((p) => (
        <article key={p.id} className="agent-proposal">
          <b>{p.summary}</b> <span className="dim">{t("from {actor}", { actor: p.actor })}</span>
          <p>{t("Why: {why}", { why: p.why })}</p>
          {p.tool === "propose_set_change" && <SuggestedSet dir={film} set={String(p.args?.set ?? "")} steps={p.args?.steps ?? []} preview={(data) => api.worldlock<{ view?: { file: string } }>("preview", film, data)} />}
          <ul>{p.changes.map((c, i) => <li key={i}>{c.field}: {c.from === "" ? "" : <><span className="dim">{show(c.from)}</span> → </>}{show(c.to)}</li>)}</ul>
          <div className="rp-actions">
            <button type="button" className="btn small primary" disabled={!!busy} onClick={() => void decide(p, true)}>{t("Approve")}</button>
            <button type="button" className="btn small ghost" disabled={!!busy} onClick={() => void decide(p, false)}>{t("Reject")}</button>
          </div>
        </article>))}
      {list.decided.length > 0 && (
        <details><summary>{t("Already decided ({n})", { n: list.decided.length })}</summary>
          {list.decided.map((p) => <p key={p.id} className="dim">{STATUS[p.status]}: {p.summary}{p.message ? `. ${p.message}` : ""}</p>)}</details>)}
    </section>
  );
}
