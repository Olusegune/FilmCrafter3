/**
 * Delivery choices: how good the file is, how its sound is kept, which place it is for, and how a take that is not the frame's shape fits it. Read from the engine's own file
 * (analysis/filmcrafter_engine/delivery_profiles.json), so the screen and the engine cannot disagree. The sums are the engine's (deliver.estimate, deliver.platform). Pure.
 */
import profiles from "../analysis/filmcrafter_engine/delivery_profiles.json";
import { EXPORT_FORMATS } from "./exportFormats";

export type Quality = "small" | "medium" | "large" | "master";
export type SoundId = "aac128" | "aac192" | "aac256" | "aac320" | "pcm24";
export type Fit = "fill" | "blur";
type QSpec = { label: string; use: string; container: string; video: { codec: string; crf?: number }; audio: string; bpp: number[] };
type ASpec = { label: string; codec: string; kbps: number; needs?: string };
type PSpec = { label: string; preset: string; quality: string; note: string };

const Q = profiles.qualities as Record<Quality, QSpec>;
const A = profiles.audio as Record<SoundId, ASpec>;
const P = profiles.platforms as Record<string, PSpec>;
const VIDEO: Record<string, string> = { h264: "H.264", copy: "H.264", prores: "ProRes 422 HQ" };

export const QUALITIES = (Object.keys(Q) as Quality[]).map((id) => ({ id, label: Q[id].label, use: Q[id].use, video: VIDEO[Q[id].video.codec], sameAsFilm: Q[id].video.codec === "copy", audio: Q[id].audio as SoundId }));
export const SOUNDS = (Object.keys(A) as SoundId[]).map((id) => ({ id, label: A[id].label, kbps: A[id].kbps, needsMov: A[id].needs === "mov" }));
export const PLATFORMS = Object.entries(P).map(([id, p]) => ({ id, label: p.label, preset: p.preset, quality: p.quality as Quality, note: p.note }));

const WIDE = new Set(["youtube", "widescreen", "cinema", "standard"]);
/** The frame a platform wants for a film whose own shape is `natural` (the same rule as deliver.platform in the engine). */
export function platformPreset(preset: string, natural: string): string {
  if (preset === "natural") return natural;
  if (preset === "natural16") return WIDE.has(natural) ? natural : "youtube";
  return preset;
}

/** The size of a frame shape, from its label ("16:9 · 1920×1080"). */
export function frameSize(preset: string): { w: number; h: number } {
  const m = /(\d+)×(\d+)/.exec(EXPORT_FORMATS.find((f) => f.id === preset)?.sub ?? "");
  return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 1920, h: 1080 };
}

/** What a delivery file will be and weigh, before it is made (the same sums as deliver.estimate). A range, and only a guess. */
export function deliveryEstimate(w: number, h: number, seconds: number, quality: Quality, sound?: SoundId | null) {
  const q = Q[quality], sid = (sound ?? q.audio) as SoundId, s = A[sid];
  const px = w * h * 24 * Math.max(0, seconds), snd = s.kbps * 1000 * Math.max(0, seconds);
  const mb = (b: number) => (px * b + snd) / 8 / 1e6;
  const container = q.container === "mov" || s.needs === "mov" ? "mov" : "mp4";
  return { low: mb(q.bpp[0]), high: mb(q.bpp[1]), container, video: VIDEO[q.video.codec], sound: s.label,
           sameAsFilm: q.video.codec === "copy" && container === "mp4" && sid === "aac320" };       // Large with its own sound: the film itself, no second file
}

/** Megabytes in words: "12 MB", "1.4 GB". */
export const sizeWords = (mb: number): string => (mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`);
export const bytesWords = (b: number): string => sizeWords(b / 1e6);
