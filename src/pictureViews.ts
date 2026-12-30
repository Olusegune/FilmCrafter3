import { t as tr } from "./i18n";
/** The kinds of picture that can be made for a character, a place or a prop. The same list as filmcrafter_engine/charpicture.py (a test keeps them the same). */
export type PictureKind = "character" | "environment" | "prop";
export type PictureView = {
  id: string; label: string;
  /** "list": one picture for each thing named. "optional": words may be added. */
  what?: "list" | "optional";
  ask?: string; example?: string; ideas?: string[];
};

export const PICTURE_VIEWS: Record<PictureKind, PictureView[]> = {
  character: [
    { id: "sheet", label: tr("Character sheet") },
    { id: "full", label: tr("Full body") },
    { id: "face", label: tr("Face close-up") },
    { id: "side", label: tr("Side view") },
    { id: "back", label: tr("Back view") },
    { id: "expression", label: tr("Expression"), what: "list", ask: tr("Which expression"), example: "worried, joyful", ideas: ["joyful", "worried", "angry", "sad", "surprised", "determined", "tender", "tired"] },
    { id: "expressions", label: tr("Expression sheet"), what: "optional", ask: tr("Which expressions (optional)"), example: "neutral, joyful, sad, angry, surprised and determined" },
    { id: "pose", label: tr("Pose"), what: "list", ask: tr("Which pose"), example: "running, sitting", ideas: ["standing", "walking", "running", "sitting", "reaching", "kneeling", "jumping", "embracing"] },
    { id: "poses", label: tr("Pose sheet"), what: "optional", ask: tr("Which poses (optional)"), example: "standing at ease, walking, running, sitting, reaching out and looking up" },
    { id: "outfit", label: tr("Outfit"), what: "list", ask: tr("Which outfit"), example: "red flight suit" },
  ],
  environment: [
    { id: "wide", label: tr("Wide view") },
    { id: "reverse", label: tr("Reverse angle") },
    { id: "left", label: tr("From the left") },
    { id: "right", label: tr("From the right") },
    { id: "high", label: tr("High angle") },
    { id: "detail", label: tr("Close detail"), what: "list", ask: tr("Which detail"), example: "the control panel" },
    { id: "variant", label: tr("Another time or state"), what: "list", ask: tr("Which time or state"), example: "at night, after the storm", ideas: ["at night", "at dawn", "in the rain", "abandoned"] },
    { id: "angles", label: tr("Angle sheet") },
    { id: "plan", label: tr("Floor plan") },
  ],
  prop: [
    { id: "single", label: tr("Main view") },
    { id: "front", label: tr("Front view") },
    { id: "side", label: tr("Side view") },
    { id: "back", label: tr("Back view") },
    { id: "detail", label: tr("Close detail"), what: "list", ask: tr("Which detail"), example: "the engraving" },
    { id: "variant", label: tr("Another state"), what: "list", ask: tr("Which state"), example: "broken, glowing", ideas: ["broken", "glowing", "open", "worn"] },
    { id: "turnaround", label: tr("Turnaround sheet") },
  ],
};

/** The picture that comes first: it becomes the master the others are made from. */
export const FIRST_VIEW: Record<PictureKind, string> = { character: "sheet", environment: "wide", prop: "single" };
/** The ones offered when making a picture for everything that has none. */
export const MISSING_VIEWS: Record<PictureKind, string[]> = { character: ["sheet", "full", "face"], environment: ["wide"], prop: ["single", "turnaround"] };

export const viewById = (kind: PictureKind, id: string) => PICTURE_VIEWS[kind].find((v) => v.id === id);
export const namedThings = (text: string) => [...new Set(text.split(",").map((t) => t.trim()).filter(Boolean))];
