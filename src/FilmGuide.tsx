import { t } from "./i18n";
import { useEffect, useState } from "react";
import { api, type AgentStudioState, type LoadedProject } from "./api";
import "./film-guide.css";

export function FilmGuide({ project, onOpen }: { project: LoadedProject; onOpen: () => void }) {
  const key = `fc-guide:${project.dir}`;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) !== "hidden"; } catch { return true; } });
  const [expanded, setExpanded] = useState(false);
  const [state, setState] = useState<AgentStudioState | null>(null);
  useEffect(() => { api.agentStudio(project.dir, "state").then(setState).catch(() => {}); }, [project.dir]);
  const hide = () => { setOpen(false); setExpanded(false); try { localStorage.setItem(key, "hidden"); } catch { /* optional */ } };
  const show = () => { setOpen(true); try { localStorage.setItem(key, "shown"); } catch { /* optional */ } };
  const current = state?.stages.find((s) => s.id === state.current);
  const ready = state?.stages.filter((s) => s.state === "complete").length ?? 0;
  if (!open) return <button className="film-guide-restore" onClick={show} aria-label={t("Show Film Guide")} title={t("Show Film Guide")}><GuideOrb /></button>;
  return <aside className={`film-guide ${expanded ? "expanded" : ""}`} aria-label={t("Film Guide")}>
    <button className="film-guide-orb" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} aria-label={expanded ? t("Minimize Film Guide") : t("Open Film Guide")}><GuideOrb /></button>
    {expanded && <div className="film-guide-panel"><header><div><b>{t("Film Guide")}</b><span>{state?.paused ? t("Paused") : current?.label ?? t("Ready to help")}</span></div><button onClick={hide} aria-label={t("Hide Film Guide")}>×</button></header>
      <div className="guide-progress"><span style={{ width: `${Math.max(6, ready / 8 * 100)}%` }} /></div>
      <p>{!state || state.stages.every((s) => s.state === "not_started") ? t("Give me your story. I’ll analyse it, suggest a visual direction, and wait for your decisions before building the film.") : current?.state === "needs_approval" ? t("Your {n} is ready for review.", { n: current.label.toLowerCase() }) : t("I’m tracking {stage}. Approved work stays protected.", { stage: current?.label.toLowerCase() ?? t("your production") })}</p>
      <button className="btn hero" onClick={onOpen}>{t("Open Agent Studio")}</button><small>{t("You can hide me at any time. AI and generation costs are never approved silently.")}</small>
    </div>}
  </aside>;
}

function GuideOrb() { return <span className="guide-aperture" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>; }
