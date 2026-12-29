import { t as tr } from "./i18n";
import { t } from "./i18n";
import { useEffect, useState, type ReactNode, Fragment } from "react";
import { notify } from "./notices";
import * as I from "./icons";
import type { FilmProgress } from "./api";
import { STAGES, stageDone } from "./storyView";

export type ToolId = "project" | "library" | "looks" | "look" | "review" | "agent" | "supervisor" | "acting" | "continuity" | "layers" | "lighting" | "presets" | "color" | "colourmatch" | "clean" | "cutouts" | "worldlock" | "directorcam";
export type RailStep = { id: string; label: string; icon: ReactNode; active?: boolean; done?: boolean; next?: boolean; disabled?: boolean; title?: string; onClick?: () => void };

const NEEDS = "Needs a shot plan first: make the shots in the Shots or Studio step.";

/**
 * Every tool of the rail, in the order it is shown. The same list is used on every screen of a film, so the rail never changes as you move around. A tool that cannot act yet is greyed with the reason, never hidden.
 * The rail is for places: Review, Look and the AI Agent (always on the rail), then the specialist tools behind More. Project, Library and Looks left the rail in 0.65 (Library and Looks are in Look,
 * the Project page is the Studio's right-hand panel); their ids still open them, from the palette and from the guide.
 */
export const TOOLS: { id: ToolId; label: string; icon: ReactNode; more?: boolean; needsShots?: boolean; why?: string }[] = [
  { id: "review", label: tr("Review"), icon: <I.Review />, needsShots: true, why: NEEDS },
  { id: "look", label: tr("Look"), icon: <I.Mountain />, why: tr("Everything that decides how the film looks: the film's look, Looks and directions, the reference library and Director style.") },
  { id: "agent", label: tr("AI Agent"), icon: <I.Wand />, why: tr("Give FilmCrafter an instruction, review its plan and approve production milestones.") },
  { id: "supervisor", label: tr("Supervisor"), icon: <I.Wand />, more: true, needsShots: true, why: NEEDS },
  { id: "acting", label: tr("Acting"), icon: <I.User />, more: true, needsShots: true, why: NEEDS },
  { id: "continuity", label: tr("Continuity"), icon: <I.Film />, more: true, needsShots: true, why: NEEDS },
  { id: "layers", label: tr("Layers"), icon: <I.Layers />, more: true, needsShots: true, why: NEEDS },
  { id: "lighting", label: tr("Lighting"), icon: <I.Light />, more: true, needsShots: true, why: NEEDS },
  { id: "presets", label: tr("Presets"), icon: <I.Wand />, more: true, needsShots: true, why: NEEDS },
  { id: "color", label: tr("Color"), icon: <I.Sliders />, more: true, needsShots: true, why: NEEDS },
  { id: "colourmatch", label: tr("Colour match"), icon: <I.Lens />, more: true, needsShots: true, why: NEEDS },
  { id: "clean", label: tr("Clean up"), icon: <I.Trash />, more: true, needsShots: true, why: NEEDS },
  { id: "worldlock", label: tr("Sets"), icon: <I.Cube />, more: true, why: tr("All the sets of this film, for editing. To make one, open a place in Cast > Places and press Make a set.") },
  { id: "directorcam", label: "DirectorCam", icon: <I.Camera />, more: true, why: tr("Plan the shots of a story beat on a set: cameras, moves, blocking, advice, and shot packages.") },
  { id: "cutouts", label: tr("Cutouts"), icon: <I.Mask />, more: true, why: tr("Cut a subject out of a green or blue screen and put it on another picture.") },
];

/** Where each group of the extra tools begins. */
const GROUP_STARTS: Partial<Record<ToolId, string>> = { supervisor: "Direct", layers: "Picture", worldlock: "Sets" };

const moreStored = (): boolean => { try { return localStorage.getItem("pf-rail-more") === "1"; } catch { return false; } };

/**
 * The one left rail of a film, used by every screen of it (the story, cast, shots, studio and export steps, the timeline Studio and Agent Studio). Top to bottom: Home, the steps of the golden path in order
 * (a tick when a step is done, a dot on the one to do next), the tools, a More/Fewer switch for the less common tools, and Settings. What a tool does is decided by the screen it is pressed on:
 * the timeline Studio opens it in place, any other screen takes you to the Studio with it open.
 */
export function FilmRail({ steps, onHome, onSettings, onTool, hasShots, activeTool, badges, alwaysMore, bell }: {
  steps: RailStep[]; onHome: () => void; onSettings?: () => void; onTool: (id: ToolId) => void; hasShots: boolean; activeTool?: ToolId | null; badges?: Partial<Record<ToolId, number>>; alwaysMore?: boolean; bell?: ReactNode;
}) {
  const [more, setMore] = useState(moreStored);
  const toggle = () => setMore((v) => { try { localStorage.setItem("pf-rail-more", v ? "0" : "1"); } catch { /* remembering it is a convenience only */ } return !v; });
  useEffect(() => {                                                       // once, on the first film screen after the update: say where the buttons went, in Notices
    try { if (localStorage.getItem("pf-nav-moved") === "1") return; localStorage.setItem("pf-nav-moved", "1"); } catch { return; }
    notify({ title: tr("The left rail is simpler"), text: tr("It now holds the places of your film. Library and Looks are in Look, with Director style, and the Project page is the Studio's right-hand panel when no shot is chosen."),
      actions: [{ label: tr("Open Look"), run: () => onTool("look") }] });
  }, []);                                                                // eslint-disable-line react-hooks/exhaustive-deps
  const shownMore = more || !!alwaysMore || (!!activeTool && !!TOOLS.find((t) => t.id === activeTool)?.more);
  const tool = (x: (typeof TOOLS)[number]) => {
    const off = !!x.needsShots && !hasShots, n = badges?.[x.id];
    return (
      <button key={x.id} data-k={x.id} className={activeTool === x.id ? "active" : ""} disabled={off} onClick={() => onTool(x.id)} title={x.why ? `${t(x.label)}: ${t(x.why)}` : t(x.label)} aria-current={activeTool === x.id ? "true" : undefined}>
        {x.icon}<span>{t(x.label)}</span>{n ? <i className="rail-badge" aria-label={t("{n} need attention", { n })}>{n}</i> : null}
      </button>);
  };
  return (
    <nav className="rail film-rail" aria-label={tr("Main")}>
      <div className="logo"><I.Mark size={26} /></div>
      <button data-k="home" onClick={onHome} title={t("Home: all your films")}><I.Home /><span>{t("Home")}</span></button>
      {bell}                                                              {/* at the top, under Home: on a short window the rail scrolls, and what needs you must never be below the fold */}
      <div className="rail-sep" role="separator" />
      {steps.map((it) => (
        <button key={it.id} data-k={it.id} className={[it.active ? "active" : "", it.done ? "done" : "", it.next ? "next" : ""].filter(Boolean).join(" ")} disabled={it.disabled} onClick={it.onClick}
                title={it.title ?? t(it.label)} aria-current={it.active ? "step" : undefined}>
          {it.icon}<span>{t(it.label)}</span>
          {it.done ? <i className="rail-tick" aria-label={t("done")}><I.Check size={9} /></i> : it.next ? <i className="rail-next" aria-label={t("next step")} /> : null}
        </button>))}
      <div className="rail-sep" role="separator" />
      {TOOLS.filter((t) => !t.more).map(tool)}
      {!alwaysMore && <button data-k="more" className="rail-more" aria-expanded={shownMore} onClick={toggle} title={t("The tools a first film does not need: Supervisor, Acting, Continuity, Layers, Lighting, Presets, Color, Colour match, Clean up, Sets, DirectorCam and Cutouts.")}><I.Sliders /><span>{shownMore ? t("Fewer") : t("More")}</span></button>}
      {shownMore && TOOLS.filter((x) => x.more).map((x) => <Fragment key={x.id}>{GROUP_STARTS[x.id] && <p className="rail-group">{t(GROUP_STARTS[x.id]!)}</p>}{tool(x)}</Fragment>)}
      <div className="spacer" />
      {onSettings && <button data-k="settings" onClick={onSettings} title={t("Settings")}><I.Gear /><span>{t("Settings")}</span></button>}
    </nav>
  );
}

const STEP_ICON: Record<string, ReactNode> = { story: <I.Script />, cast: <I.User />, shots: <I.Film />, make: <I.Studio />, export: <I.Export /> };

/** The steps of the golden path for the rail: Story, Cast, Shots (Pro only), Studio, Export. `active` is the step the screen belongs to; the first step not done yet (before Export) carries the "next" dot. */
export function railSteps({ pro, progress, active, go, disabled }: { pro: boolean; progress: FilmProgress | null; active: string; go: (id: string) => void; disabled?: Partial<Record<string, string>> }): RailStep[] {
  const list = STAGES.filter((s) => s.ready && (pro || s.id !== "shots"));
  const done = list.filter((s) => stageDone(s.id, progress)).map((s) => s.id);
  const nextId = list.find((s) => !done.includes(s.id) && s.id !== "export")?.id;
  return list.map((s, i) => ({ id: s.id, label: s.id === "cast" ? tr("Cast") : s.label, icon: STEP_ICON[s.id], active: s.id === active, done: done.includes(s.id), next: s.id === nextId && s.id !== active, disabled: !!disabled?.[s.id],
    title: disabled?.[s.id] ?? `${t("Step {n}: {name}", { n: i + 1, name: t(s.label) })}${done.includes(s.id) ? ` ${t("(done)")}` : s.id === nextId ? ` ${t("(next)")}` : ""}`, onClick: () => go(s.id) }));
}
