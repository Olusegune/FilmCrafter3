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
    { id: "sheet", label: "Character sheet" },
    { id: "full", label: "Full body" },
    { id: "face", label: "Face close-up" },
    { id: "side", label: "Side view" },
    { id: "back", label: "Back view" },
    { id: "expression", label: "Expression", what: "list", ask: "Which expression", example: "worried, joyful", ideas: ["joyful", "worried", "angry", "sad", "surprised", "determined", "tender", "tired"] },
    { id: "expressions", label: "Expression sheet", what: "optional", ask: "Which expressions (optional)", example: "neutral, joyful, sad, angry, surprised and determined" },
    { id: "pose", label: "Pose", what: "list", ask: "Which pose", example: "running, sitting", ideas: ["standing", "walking", "running", "sitting", "reaching", "kneeling", "jumping", "embracing"] },
    { id: "poses", label: "Pose sheet", what: "optional", ask: "Which poses (optional)", example: "standing at ease, walking, running, sitting, reaching out and looking up" },
    { id: "outfit", label: "Outfit", what: "list", ask: "Which outfit", example: "red flight suit" },
  ],
  environment: [
    { id: "wide", label: "Wide view" },
    { id: "reverse", label: "Reverse angle" },
    { id: "left", label: "From the left" },
    { id: "right", label: "From the right" },
    { id: "high", label: "High angle" },
    { id: "detail", label: "Close detail", what: "list", ask: "Which detail", example: "the control panel" },
    { id: "variant", label: "Another time or state", what: "list", ask: "Which time or state", example: "at night, after the storm", ideas: ["at night", "at dawn", "in the rain", "abandoned"] },
    { id: "angles", label: "Angle sheet" },
    { id: "plan", label: "Floor plan" },
  ],
  prop: [
    { id: "single", label: "Main view" },
    { id: "front", label: "Front view" },
    { id: "side", label: "Side view" },
    { id: "back", label: "Back view" },
    { id: "detail", label: "Close detail", what: "list", ask: "Which detail", example: "the engraving" },
    { id: "variant", label: "Another state", what: "list", ask: "Which state", example: "broken, glowing", ideas: ["broken", "glowing", "open", "worn"] },
    { id: "turnaround", label: "Turnaround sheet" },
  ],
};

/** The picture that comes first: it becomes the master the others are made from. */
export const FIRST_VIEW: Record<PictureKind, string> = { character: "sheet", environment: "wide", prop: "single" };
/** The ones offered when making a picture for everything that has none. */
export const MISSING_VIEWS: Record<PictureKind, string[]> = { character: ["sheet", "full", "face"], environment: ["wide"], prop: ["single", "turnaround"] };

export const viewById = (kind: PictureKind, id: string) => PICTURE_VIEWS[kind].find((v) => v.id === id);
export const namedThings = (text: string) => [...new Set(text.split(",").map((t) => t.trim()).filter(Boolean))];
