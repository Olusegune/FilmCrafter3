import { useState, type ReactNode } from "react";

/** The sculptures that ship with the app (public/art). The names are the artwork package's own and stay as they are. */
export const ART_IDS = ["fc-story", "fc-visual-direction", "fc-shots", "fc-acting-performance", "fc-media-library", "fc-characters", "fc-places", "fc-props", "fc-sets", "fc-agent", "fc-studio", "fc-empty-review-clear", "fc-empty-no-shots", "fc-directorcam"] as const;
export type ArtId = (typeof ART_IDS)[number];

/**
 * A decorative sculpture beside a visible title: welcome cards and empty screens only, never toolbars, the rail, the timeline or a warning, and never where a project's own picture goes.
 * It says nothing to a screen reader (the words next to it do), takes no clicks and no focus, keeps its space while loading, and becomes a plain shape if it cannot be shown.
 */
export function WorkspaceArtwork({ id, size = 128 }: { id: ArtId; size?: number }) {
  const [bad, setBad] = useState(false);
  const box = { width: size, height: size };
  if (bad) return <span className="workspace-art gone" style={box} aria-hidden="true" />;
  return <img className="workspace-art" src={`/art/256/${id}.png`} srcSet={`/art/256/${id}.png ${256}w, /art/512/${id}.png ${512}w`} sizes={`${size}px`} width={size} height={size} style={box}
    alt="" aria-hidden="true" draggable={false} loading="lazy" onError={() => setBad(true)} />;
}

/** An empty screen: the sculpture over the words that say what to do next. */
export function EmptyArt({ id, size = 144, className = "", children }: { id: ArtId; size?: number; className?: string; children: ReactNode }) {
  return <div className={`art-empty ${className}`.trim()}><WorkspaceArtwork id={id} size={size} /><div>{children}</div></div>;
}
