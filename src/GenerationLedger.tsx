import { useState } from "react";
import type { Job } from "./api";
import { Sheet } from "./Sheet";

/** Only aggregate actual, recorded amounts with an explicit unit. */
export function ledger(rows: Job[]) {
  const amounts = new Map<string, number>();
  let unknown = 0;
  for (const j of rows) {
    const unit = j.cost_unit?.trim();
    if (typeof j.cost !== "number" || !Number.isFinite(j.cost) || !unit) { unknown++; continue; }
    const key = unit.toLowerCase() === "usd" ? "USD" : j.provider + " · " + unit;
    amounts.set(key, (amounts.get(key) ?? 0) + j.cost);
  }
  return { amounts, unknown };
}

export function GenerationLedger({ jobs, close }: { jobs: Job[]; close: () => void }) {
  const [query, search] = useState("");
  const [state, filter] = useState("");
  const rows = jobs.filter(j => (!state || j.state === state) &&
    [j.provider,j.model,j.shot_id,j.kind,j.plan,j.asset_name].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => b.created - a.created);
  const { amounts, unknown } = ledger(rows);
  return <Sheet label="Generation history" className="ac" onDismiss={close}>
    <div className="vs-head"><h2>Generation history</h2><button className="btn" onClick={close}>Close</button></div>
    <div className="ac-grid">
      <input className="text-input" aria-label="Search generation history" value={query} placeholder="Shot, plan, asset, provider or model" onChange={e => search(e.target.value)}/>
      <select className="text-input" aria-label="Job status" value={state} onChange={e => filter(e.target.value)}><option value="">All states</option>
        {Array.from(new Set(jobs.map(j=>j.state))).map(s=><option key={s}>{s}</option>)}</select>
    </div>
    <p role="status">{rows.length} matching jobs · {unknown} without a confirmed amount and unit</p>
    <p>{Array.from(amounts, ([unit,n]) => unit+" "+Number(n.toFixed(6))).join(" / ")}</p>
    <p className="why">Recorded costs for loaded jobs only. Estimates and unreported charges are excluded.</p>
    <ol className="ac-beats">{rows.map(j=><li key={j.id} className="ac-beat">
      <b>{j.shot_id || j.asset_name || "Project"} · {j.state}</b> — {j.provider} / {j.model || "Model unrecorded"}
      <div className="dim">{j.kind ?? "video"} · {j.plan} · {new Date(j.created*1000).toLocaleString()} · {j.cost != null && j.cost_unit ? j.cost+" "+j.cost_unit : "Unknown cost"}</div>
    </li>)}</ol>
  </Sheet>;
}
