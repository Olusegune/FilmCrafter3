import { t } from "./i18n";
import type { ReadinessGo, ReadinessItem } from "./api";

/** What the button says, by where it goes. */
export const goLabel = (go: ReadinessGo): string => ({
  story: t("Open the story"), cast: t("Open Cast & World"), portraits: t("Make their pictures…"), shots: t("Open the shots"), voice: t("Open the voices"), soundplan: t("Open the Sound plan"), make: t("Open Make"), export: t("Open Export"),
} as Record<ReadinessGo, string>)[go] ?? "Take me there";

export const levelWords = (l: ReadinessItem["level"]): string => ({ fix: "Fix", look: "Look", note: t("Note") } as Record<string, string>)[l] ?? l;

/** The bar's sentence: the one next thing, or that the film is ready. */
export const nextSentence = (n: ReadinessItem | null, ready: boolean): string =>
  ready ? "Everything is in place. The film is ready to export." : n ? n.what : "Nothing to do yet.";

/** "All 3 things" for the button beside it; nothing when there is only the next step itself. */
export const moreWords = (total: number): string => (total <= 1 ? "" : t("All {total} things", { total }));
