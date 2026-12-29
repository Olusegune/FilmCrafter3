import { t as tr } from "./i18n";
import type { Job } from "./api";
import { needsAttention } from "./Review";

/** One thing in a film's shots that waits for the person, in the order a director would deal with it: what failed, then what Review flagged, then keyframes that failed their check. */
export type ShotNeed = { id: string; kind: "failed" | "review" | "keyframe"; shot: string; title: string; text: string };

const first = (s?: string | null) => (s ?? "").split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? "";

/** Built only from what the Studio already holds: the newest attempt of each shot, the newest finished take, and the board's keyframe check. Nothing is asked of the engine or a provider. */
export function shotNeeds(shots: { id: string }[], latest: Map<string, Job>, takes: Map<string, Job>, keyframeCheck: (id: string) => string | null | undefined): ShotNeed[] {
  const out: ShotNeed[] = [];
  shots.forEach((s, i) => {
    const n = `Shot ${i + 1}`, j = latest.get(s.id), t = takes.get(s.id);
    if (j?.state === "failed") out.push({ id: `failed:${s.id}`, kind: "failed", shot: s.id, title: tr("{n} did not render", { n: n }), text: first(j.error) || "No reason was given." });
    if (needsAttention(t)) out.push({ id: `review:${s.id}`, kind: "review", shot: s.id, title: tr("{n}: Review asks you to look", { n: n }), text: first(t?.review?.issues?.[0]?.detail) || "Something in this take may be wrong." });
    if (keyframeCheck(s.id) === "fail") out.push({ id: `keyframe:${s.id}`, kind: "keyframe", shot: s.id, title: tr("{n}: the keyframe failed its check", { n: n }), text: tr("Look at it before you make the video from it.") });
  });
  const order = { failed: 0, review: 1, keyframe: 2 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}
