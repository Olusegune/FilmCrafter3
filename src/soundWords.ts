import { t as tx } from "./i18n";
import type { AudioAsset } from "./api";

/** The same key the engine uses for a person (voiceover.key_of): 'Friend #1' -> 'friend-1'. */
export const voiceKey = (name: string) => String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** "rain, night ,, soft" -> ["rain", "night", "soft"] */
export const commaList = (text: string): string[] => String(text || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

/** A short line of facts about an asset: its length and approval, in words. */
export function audioFacts(a: Pick<AudioAsset, "seconds" | "approval">): string {
  const s = Math.max(0, Number(a.seconds) || 0);
  const len = s >= 60 ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : `${s < 10 ? s.toFixed(1) : Math.round(s)} s`;
  return a.approval === "approved" ? `${len} · approved` : a.approval === "rejected" ? `${len} · rejected` : len;
}

export const SOUND_FIELDS: [string, string, string][] = [
  ["philosophy", tx("The idea of the sound"), tx("Quiet and close, like being in the room. Or big and stylised.")],
  ["realism", tx("Real or stylised"), tx("Everyday sounds as they are, or exaggerated for the story.")],
  ["ambience", "Ambience", tx("How much of the world is always heard: a busy street, or nearly silence.")],
  ["dialogue", tx("Dialogue first"), tx("How clear the voices must stay above everything else.")],
  ["silence", tx("When to be silent"), tx("Moments where no sound at all is stronger.")],
];
export const MUSIC_FIELDS: [string, string, string][] = [
  ["genre", "Genre", "Chamber, folk, electronic, orchestral…"],
  ["instrumentation", tx("Instruments"), tx("Solo piano, strings, a music box…")],
  ["mood", "Mood", "Tender, uneasy, hopeful."],
  ["tempo", tx("Tempo"), tx("Slow and unhurried, or driving.")],
  ["influences", tx("Influences"), tx("Describe the qualities you want, not a piece to copy.")],
  ["palette", tx("Emotional palette"), tx("The feelings the music moves between.")],
  ["motifs", tx("Recurring motifs"), "A theme that returns, and who it belongs to."],
  ["intensity", "Intensity", tx("How loud and present the music is, scene by scene.")],
  ["silence", tx("Where music should stay out"), "Grief, quiet kitchens, the last shot."],
];
export const PROFILE_FIELDS: [string, string, string][] = [
  ["description", tx("In a sentence"), "Warm, a little tired, kind."],
  ["age_range", tx("Age and range"), "Thirties, low and steady."],
  ["accent", tx("Accent and language"), tx("Northern English.")],
  ["timbre", tx("Texture of the voice"), "Breathy, bright, gravelly."],
  ["pace", tx("Speaking pace"), "Slow, with pauses."],
  ["emotional_range", tx("Emotional range"), "Mostly restrained; breaks once."],
  ["delivery", tx("Usual delivery"), "Quiet, understated."],
  ["notes", tx("Notes for a performance"), "Never shouts; laughs when nervous."],
];

/** What a suggestion from the writing AI will cost, in words (free on a local model). */
export const aiPriceWords = (e: { usd: number; local: boolean }) => (e.local ? "free (your own model writes it)" : `about $${e.usd.toFixed(e.usd < 0.01 ? 4 : 3)}`);

/** The words of the question asked before anything is sent to the writing AI. */
export const aiAskWords = (action: string, sends: string, e: { usd: number; local: boolean }) =>
  `${action}\n\nProvider: your writing AI\nCost: ${aiPriceWords(e)}\nSends: ${sends}\nVoice slot: none is taken\n\nIt only suggests. Nothing is saved or changed until you choose.`;

/** Splits "scene voicing" credits into a calm suggestion for the cap: the price rounded up a little, never below it. */
export const suggestedCap = (credits: number) => (credits <= 0 ? 0 : Math.ceil((credits * 1.1) / 10) * 10);
