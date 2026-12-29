/** The small, testable parts of the story screens: what a start is called, how a file is read as a story, how a count is said. No screen code. */
import { t } from "./i18n";
import type { FilmAdvice, FilmScene, StoryKind, StoryPreview } from "./api";

export const STORY_KINDS: { id: StoryKind; label: string; blurb: string }[] = [
  { id: "screenplay", label: t("A screenplay"), blurb: t("A script with scenes and dialogue. It is kept exactly as written.") },
  { id: "idea", label: t("An idea or logline"), blurb: t("A spark: a sentence or two about who wants what.") },
  { id: "synopsis", label: t("A synopsis"), blurb: t("The story in a paragraph or a page.") },
  { id: "treatment", label: t("A treatment"), blurb: t("The story told in prose, scene by scene.") },
  { id: "outline", label: t("A scene outline"), blurb: t("A numbered list of the scenes.") },
];

export const STORY_EXT = ["txt", "md", "fountain", "text", "pdf", "docx"];
export const isStoryFile = (path: string) => STORY_EXT.includes(String(path).split(".").pop()!.toLowerCase());

/** The steps of a film, in the order it is made. Making the film (pictures, video, review) is one step: the Studio, seen as cards or as a timeline. */
export const STAGES: { id: string; label: string; ready: boolean }[] = [
  { id: "story", label: t("Story"), ready: true },
  { id: "cast", label: t("Cast & World"), ready: true },
  { id: "shots", label: t("Shots"), ready: true },
  { id: "make", label: t("Studio"), ready: true },
  { id: "export", label: t("Export"), ready: true },
];

const SLUG = /^\s*(?:\.[A-Za-z0-9]|(?:INT|EXT|EST|INT\.?\/EXT|EXT\.?\/INT|I\/E)[. ])/im;

/** Which kind of story a piece of text most likely is, so the person is not asked twice. Only a guess: they can change it. */
export function guessKind(fileName: string, text: string): StoryKind {
  if (/\.fountain$/i.test(fileName) || SLUG.test(text)) return "screenplay";
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (/^\s*(?:\d+[.)]|[-*•])\s+\S/m.test(text) && text.split("\n").filter((l) => /^\s*(?:\d+[.)]|[-*•])\s+\S/.test(l)).length >= 3) return "outline";
  if (words <= 60) return "idea";
  if (words <= 600) return "synopsis";
  return /\.(pdf|docx)$/i.test(fileName) ? "screenplay" : "treatment";
}

export function titleFromFile(name: string): string {
  const base = String(name || "").replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 80) : "";
}

export function minutes(seconds: number): string {
  if (!(seconds > 0)) return "";
  if (seconds < 90) return t("about {n} seconds", { n: Math.max(10, Math.round(seconds / 10) * 10) });
  const m = seconds / 60;
  return t("about {n} minutes", { n: m < 10 ? m.toFixed(1).replace(/\.0$/, "") : Math.round(m) });
}

const plural = (n: number, one: string, many = one + "s") => t(`{n} ${n === 1 ? one : many}`, { n });

/** The one line under the story box: what was found in it. */
export function previewLine(p: StoryPreview | null): string {
  if (!p) return "";
  if (p.kind === "screenplay") {
    if (!p.scenes) return `${plural(p.words, "word")}`;
    const parts = [plural(p.scenes, "scene"), plural(p.characters, "speaking character"), plural(p.locations, "place")];
    const len = minutes(p.seconds);
    return len ? `${parts.join(" · ")} · ${len}` : parts.join(" · ");
  }
  if (p.kind === "outline") return p.scenes ? t("{what} listed", { what: plural(p.scenes, "scene") }) : `${plural(p.words, "word")}`;
  return plural(p.words, "word");
}

/** The development ladder, from a spark to a script, with where this story is on it. */
export const LADDER = ["Logline", "Synopsis", "Treatment", "Beats", "Outline", "Screenplay"];
export function ladderAt(rung: string): number {
  const i = LADDER.findIndex((r) => r.toLowerCase() === rung.toLowerCase());
  return i < 0 ? 0 : i;
}

/** Advice not yet set aside, most useful first: structure, then pacing, then the rest. */
export function openAdvice(a: FilmAdvice[]): FilmAdvice[] {
  const order = ["structure", "pacing", "visual storytelling", "production"];
  return a.filter((x) => x.status === "open").sort((x, y) => (order.indexOf(x.topic) + 1 || 9) - (order.indexOf(y.topic) + 1 || 9));
}

/** Where a scene starts in the text, for scrolling the reader to it. */
export const sceneLine = (s: FilmScene): number => (typeof s.line === "number" ? s.line : 0);

/** A short plain description of where the story stands, for the Home card and the status line. */
export function storyState(s: { kind: StoryKind; locked: number | null; as_is: number | null; current: number }): string {
  if (s.locked !== null) return s.locked === s.current ? t("Story locked (version {n})", { n: s.locked }) : t("Version {n} is locked; version {n2} is a draft", { n: s.locked, n2: s.current });
  if (s.as_is === s.current && s.kind === "screenplay") return t("Using the story as it is");
  return s.kind === "screenplay" ? t("Screenplay, not locked yet") : t("Still a {kind}", { kind: s.kind === "idea" ? t("logline or idea") : t(s.kind) });
}

/** A small word under a step along the top: how far it is. Empty when there is nothing to say yet. */
export function stageBadge(id: string, p: import("./api").FilmProgress | null): string {
  if (!p || !p.story || !p.cast || !p.shots || !p.make) return "";                 // a reply with a part missing shows no badge instead of taking the screen down
  switch (id) {
    case "story": return p.story.locked ? t("locked") : "";
    case "cast": return p.cast.characters + p.cast.places > 0 ? `${p.cast.characters} \u00b7 ${p.cast.places}` : "";
    case "shots": return p.shots.count ? String(p.shots.count) : "";
    case "make": return !p.make.shots ? "" : p.make.video > 0 ? t("{n}/{n2} video", { n: p.make.video, n2: p.make.shots }) : p.make.keyframe > 0 ? t("{n}/{n2} frames", { n: p.make.keyframe, n2: p.make.shots }) : "";
    case "export": return p.make.video > 0 ? t("ready") : "";
    default: return "";
  }
}

/** Whether a step is finished: the badge turns green. */
export function stageDone(id: string, p: import("./api").FilmProgress | null): boolean {
  if (!p || !p.story || !p.cast || !p.shots || !p.make) return false;
  switch (id) {
    case "story": return p.story.locked;
    case "cast": return p.cast.characters > 0 && p.cast.style;
    case "shots": return p.shots.count > 0;
    case "make": return p.make.shots > 0 && p.make.video === p.make.shots;
    default: return false;
  }
}

const FLOW = ["story", "cast", "shots", "make", "export"];
const HINT: Record<string, string> = {
  story: t("Lock the story when it is final. Everything else is made from it."),
  cast: t("Add the people and places, and choose a visual style. Optional: the writing helper can suggest details."),
  shots: t("The story is broken into shots you can change."),
  make: t("Test one shot first, then make each picture, choose one, attach your voices (Voiceover), and bring it to life. Switch to Timeline for the full editing studio."),
  export: t("Your recordings are laid over their shots. Choose a soundtrack if you want one, then export the film or hand it to an editor."),
};
/** The step before and after this one (Simple mode skips Shots), with what to do here. */
export function neighbours(id: string, studio: boolean): { prev: string | null; next: string | null; hint: string } {
  const flow = FLOW.filter((s) => studio || s !== "shots");
  const i = flow.indexOf(id);
  return { prev: i > 0 ? flow[i - 1] : null, next: i >= 0 && i < flow.length - 1 ? flow[i + 1] : null, hint: HINT[id] ?? "" };
}
export const stageLabel = (id: string) => STAGES.find((s) => s.id === id)?.label ?? id;
