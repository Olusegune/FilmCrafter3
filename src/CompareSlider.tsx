import { t } from "./i18n";
import { useId, useState } from "react";

/** Pure: the clip that shows the left `pos` percent of the top picture (the "after") and leaves the rest to the picture under it. */
export const clipFor = (pos: number) => `inset(0 ${100 - Math.min(100, Math.max(0, pos))}% 0 0)`;

/**
 * Before and after, one over the other, with a handle to drag. The slider under it is a real range input, so the keyboard
 * (arrows, Home, End), touch and screen readers all work. Nothing is changed or sent by looking.
 */
export function CompareSlider({ before, after, beforeLabel = "Before", afterLabel = "After", aspect = "16 / 9", alt }: {
  before: string; after: string; beforeLabel?: string; afterLabel?: string; aspect?: string; alt: string;
}) {
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <div className="cmp" style={{ aspectRatio: aspect }}>
      <img className="cmp-img" src={before} alt={`${alt}: ${beforeLabel}`} draggable={false} />
      <img className="cmp-img cmp-top" src={after} alt={`${alt}: ${afterLabel}`} draggable={false} style={{ clipPath: clipFor(pos) }} />
      <span className="cmp-tag cmp-l">{afterLabel}</span><span className="cmp-tag cmp-r">{beforeLabel}</span>
      <span className="cmp-bar" aria-hidden="true" style={{ left: `${pos}%` }}><span className="cmp-grip" /></span>
      <input id={id} className="cmp-range" type="range" min={0} max={100} step={1} value={pos}
             aria-label={t("Compare {afterLabel} and {beforeLabel}: move to reveal more of one or the other", { afterLabel: afterLabel, beforeLabel: beforeLabel })}
             aria-valuetext={`${pos} percent ${afterLabel}, ${100 - pos} percent ${beforeLabel}`}
             onChange={(e) => setPos(Number(e.target.value))} />
    </div>
  );
}
