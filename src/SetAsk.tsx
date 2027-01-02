import { t as tr } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { api, errorText } from "./api";
import * as I from "./icons";

/* Say what you want changed in a set, look at it, then do it. The same file in FilmCrafter and PulseFrame. */

export type SetChange = { did: string; kind: string; id: string; name: string; shot?: string; state?: string };
export type SetPreview<S> = S & { version: number; steps: Record<string, unknown>[]; changes: SetChange[]; inside: { name: string; other: string }[]; not_done: string; view?: { file: string } };

/** What a change did, in a sentence made from what happened. */
export function changeWords(c: SetChange): string {
  const shot = c.shot ?? "", name = c.kind === "camera" && c.did !== "shot_camera" ? tr("Camera {name}", { name: c.name }) : c.name;
  switch (c.did) {
    case "added": return c.kind === "person" ? tr("{name} comes into the room", { name }) : tr("New: {name}", { name });
    case "removed": return tr("{name} is taken out", { name });
    case "moved": return tr("{name} moves", { name });
    case "turned": return tr("{name} turns", { name });
    case "shot_camera": return tr("{shot} is seen from {name}", { shot, name });
    case "story_move": return tr("After {shot}: {name} moves", { shot, name }) + (c.state ? ` (${c.state})` : "");
    default: return tr("{name} changes", { name });
  }
}

/** What an agent's suggestion would look like in the room, so the person answers what they see and not a sentence. Shows nothing if it can no longer be worked out: the words are still there. */
export function SuggestedSet({ dir, set, steps, preview }: { dir: string; set: string; steps: unknown; preview: (data: Record<string, unknown>) => Promise<{ view?: { file: string } }> }) {
  const [file, setFile] = useState("");
  const how = useRef(preview);
  const key = JSON.stringify(steps);
  useEffect(() => { let live = true; how.current({ set, steps: JSON.parse(key) as unknown, camera: "first" }).then((r) => { if (live) setFile(r?.view?.file ?? ""); }).catch(() => { if (live) setFile(""); }); return () => { live = false; }; }, [set, key]);
  return file ? <img className="sa-suggested" src={api.mediaUrl(`${dir}/${file}`)} alt={tr("How it would look")} /> : null;
}

export function SetAsk<S>({ dir, disabled, example, ask, onLook, onDo }: {
  dir: string; disabled: boolean; example: string; ask: (words: string) => Promise<SetPreview<S>>; onLook: (p: SetPreview<S> | null) => void; onDo: (p: SetPreview<S>) => Promise<unknown>;
}) {
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [plan, setPlan] = useState<SetPreview<S> | null>(null);
  const [done, setDone] = useState(false);
  const look = (p: SetPreview<S> | null) => { setPlan(p); onLook(p?.steps.length ? p : null); };
  const go = async (f: () => Promise<void>) => { setErr(""); setDone(false); setBusy(true); try { await f(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  const send = () => { if (words.trim() && !busy && !disabled) void go(async () => { look(null); look(await ask(words.trim())); }); };

  return <section className="set-ask" aria-label={tr("Say what you want")}>
    <div className="sa-row"><I.Wand size={18} />
      <input className="text-input" aria-label={tr("Say what you want")} placeholder={example} value={words} maxLength={500} disabled={disabled} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} />
      <button className="btn" disabled={disabled || busy || !words.trim()} onClick={send}>{busy && !plan ? tr("Thinking…") : tr("Show me")}</button></div>
    {!plan && !err && !done && <p className="dim">{tr("You see it first, and nothing changes until you say so. This uses the AI brain from Settings, which may cost a fraction of a cent.")}</p>}
    {err && <p className="error-text" role="alert">{err}</p>}
    {done && <p className="dim" role="status">{tr("Done. Undo takes it back.")}</p>}
    {plan && <div className="sa-look" role="group" aria-label={tr("What would change")}>
      {plan.view && plan.steps.length > 0 && <img src={api.mediaUrl(`${dir}/${plan.view.file}`)} alt={tr("How it would look")} />}
      <div>
        {plan.changes.length > 0 && <ul>{plan.changes.map((c, n) => <li key={n}>{changeWords(c)}</li>)}</ul>}
        {plan.steps.length > 0 && plan.changes.length === 0 && <p>{tr("It is already like that.")}</p>}
        {plan.inside.map((x) => <p key={`${x.name}-${x.other}`} className="sa-warn">{tr("{name} and {other} are in the same spot.", { name: x.name, other: x.other })}</p>)}
        {plan.not_done && <p className="sa-warn">{plan.not_done}</p>}
        <div className="sa-row">{plan.changes.length > 0 && <button className="btn primary" disabled={busy || disabled} onClick={() => void go(async () => { await onDo(plan); look(null); setWords(""); setDone(true); })}>{tr("Do it")}</button>}
          <button className="btn ghost" disabled={busy} onClick={() => look(null)}>{plan.changes.length > 0 ? tr("Not like that") : tr("OK")}</button></div>
      </div></div>}
  </section>;
}
