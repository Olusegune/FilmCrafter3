import { t as tr } from "./i18n";
import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";
import { api, errorText, type EngineEvent, type UpscaleRun, type UpscaleTool } from "./api";
import { ask } from "./ask";
import * as I from "./icons";

export type UpscaleRequest = { kind: "keyframe" | "take"; shot: string; job?: string };
export const openUpscale = (req: UpscaleRequest) => window.dispatchEvent(new CustomEvent("pf-open-upscale", { detail: req }));

/** What each choice means, in words: the tool, how much bigger, what it costs. Pure display. */
/** The tool and size chosen last time, for pictures and for videos apart. */
export type UpscalePick = { tool?: string; factor?: number };
export function readPick(media: string): UpscalePick {
  try { const v = JSON.parse(localStorage.getItem(`pf-upscale-${media}`) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function writePick(media: string, pick: UpscalePick) {
  try { localStorage.setItem(`pf-upscale-${media}`, JSON.stringify(pick)); } catch { /* storage off: the choice just is not remembered */ }
}

export function UpscaleChoices({ tools, tool, factor, busy, onTool, onFactor }: {
  tools: UpscaleTool[]; tool: string; factor: number; busy: boolean; onTool: (id: string) => void; onFactor: (n: number) => void;
}) {
  const t = tools.find((x) => x.id === tool);
  return (
    <div className="up-choices">
      <div role="radiogroup" aria-label={tr("Upscaler")} className="up-tools">
        {tools.map((x) => (
          <button key={x.id} role="radio" aria-checked={x.id === tool} disabled={busy || !x.ready} className={`up-tool ${x.id === tool ? "on" : ""}`} onClick={() => onTool(x.id)}
                  title={x.ready ? x.blurb : tr("Add your {n} key in Settings to use this", { n: x.provider === "kie" ? "Kie.ai" : "fal.ai" })}>
            <b>{x.label}</b><span>{x.ready ? x.blurb : tr("needs a {n} key", { n: x.provider === "kie" ? "Kie.ai" : "fal.ai" })}</span></button>))}
      </div>
      <div role="radiogroup" aria-label={tr("How much bigger")} className="up-factors">
        {(t?.factors ?? [2, 4]).map((n) => <button key={n} role="radio" aria-checked={n === factor} disabled={busy} className={`btn small ${n === factor ? "primary" : "ghost"}`} onClick={() => onFactor(n)}>{tr("{n}× bigger", { n: n })}</button>)}
        <span className="dim">{tr("Width and height each ×")}{factor}: {factor * factor}{tr("× the pixels.")}</span>
      </div>
    </div>
  );
}

/** Upscale a shot's approved keyframe, or one of its finished takes. The result replaces it for the film, the original is kept, and Undo brings it back. */
export function UpscaleSheet({ dir, req, onClose, onChanged }: { dir: string; req: UpscaleRequest; onClose: () => void; onChanged: () => void }) {
  const media = req.kind === "keyframe" ? "image" : "video";
  const [tools, setTools] = useState<UpscaleTool[]>([]);
  const [tool, setTool] = useState("");
  const [factor, setFactorState] = useState(() => (readPick(media).factor === 4 ? 4 : 2));
  const chooseTool = (id: string) => { setTool(id); writePick(media, { ...readPick(media), tool: id }); };
  const setFactor = (n: number) => { setFactorState(n); writePick(media, { ...readPick(media), factor: n }); };
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState<UpscaleRun | null>(null);
  const [past, setPast] = useState<UpscaleRun[]>([]);
  const [err, setErr] = useState("");
  const load = () => api.upscale<{ runs: UpscaleRun[] }>(dir, "status", { shot: req.shot }).then((r) => setPast(r.runs.filter((x) => x.kind === req.kind && x.state === "ready"))).catch(() => {});
  useEffect(() => {
    api.upscale<{ tools: UpscaleTool[] }>(dir, "tools", { media }).then((r) => { setTools(r.tools);
      const last = readPick(media), id = (r.tools.find((x) => x.ready && x.id === last.tool) ?? r.tools.find((x) => x.ready) ?? r.tools[0])?.id ?? "";
      setTool(id);
    }).catch((e) => setErr(errorText(e)));
    load();
    const un = api.onEngine((e: EngineEvent) => { if (e.task === "upscale" && e.stage) setBusy(e.stage.charAt(0).toUpperCase() + e.stage.slice(1) + "…"); });
    return () => { un.then((f) => f()); };
  }, [dir, req.shot, req.job]);   // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = tools.find((x) => x.id === tool);
  const go = async () => {
    if (!chosen) return;
    const what = req.kind === "keyframe" ? `${req.shot}'s approved keyframe` : `this take of ${req.shot}`;
    if (!await ask(`Upscale ${what} ${factor}× with ${chosen.label}? ${chosen.provider === "kie" ? "Kie.ai bills it in credits" : "fal.ai bills it"}; the price is shown on your provider's dashboard, not here. The original is kept and you can undo it.`, { ok: tr("Upscale") })) return;
    setBusy(tr("Sending…")); setErr(""); setDone(null);
    try {
      const r = await api.upscale<UpscaleRun>(dir, "run", { tool, kind: req.kind, shot: req.shot, job: req.job, factor });
      if (r.state === "failed") setErr(r.error ?? tr("The upscale failed.")); else { setDone(r); onChanged(); }
      load();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const undo = async () => {
    setBusy(tr("Undoing…")); setErr("");
    try { await api.upscale(dir, "revert", { shot: req.shot, kind: req.kind }); setDone(null); onChanged(); await load(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  return (
    <Sheet label={tr("Upscale")} className="up-sheet" onDismiss={() => !busy && onClose()}>
        <div className="vs-head"><h2><I.Sparkle size={18} />{" "}{tr("Upscale")}{" "}{req.kind === "keyframe" ? tr("the keyframe") : tr("this take")}{" "}{tr("of")}{" "}{req.shot}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={tr("Close")} disabled={!!busy}><I.Close size={18} /></button></div>
        <p className="sub">{tr("Sharper and larger: Topaz and Recraft on Kie.ai, and more on fal.ai.")}{" "}{req.kind === "keyframe"
          ? tr("The upscaled picture becomes the keyframe for this shot (takes already made from it stay as they are).")
          : tr("The upscaled video is added as a new take of this shot and used in the film; the original take is kept.")}</p>
        {tools.length === 0 && !err ? <p className="dim">{tr("Looking for upscalers…")}</p> : <UpscaleChoices tools={tools} tool={tool} factor={factor} busy={!!busy} onTool={chooseTool} onFactor={setFactor} />}
        {tools.length > 0 && !tools.some((x) => x.ready) && <p className="mp-warn" role="note">{tr("No upscaler is ready: add your Kie.ai or fal.ai key in Settings.")}</p>}
        <div className="wiz-row" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={go} disabled={!!busy || !chosen?.ready}>{busy || tr("Upscale {factor}×", { factor: factor })}</button>
          {past.length > 0 && <button className="btn ghost" onClick={undo} disabled={!!busy} title={tr("Go back to the picture or take that was upscaled")}>{tr("Undo the last upscale")}</button>}
          <span className="dim" style={{ fontSize: 12 }}>{tr("Magnific has its own account and API and is not connected; Topaz and Clarity cover the same ground.")}</span>
        </div>
        {done && <div className="note ok" role="status"><I.Check size={14} />{" "}{tr("Done.")}{" "}{req.kind === "keyframe" ? tr("This is now the keyframe for the shot.") : tr("The upscaled take is now the one in the film.")}</div>}
        {err && <div className="error-text" role="alert" style={{ marginTop: 8 }}>{err}</div>}
    </Sheet>
  );
}
