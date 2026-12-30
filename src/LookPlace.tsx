import { t } from "./i18n";
import type { ReactNode } from "react";
import { Sheet } from "./Sheet";
import * as I from "./icons";

/**
 * Look: one place for everything that decides how the film looks, instead of three buttons in three places. It only opens the sheets that already exist (the film's look,
 * ready-made looks and directions, the reference library, a director's style); it changes nothing by itself. Phase 4's Visual DNA and look lock will live here too.
 */
export function LookPlace({ lookLabel, shadingLabel, onLook, onShading, onLooks, onLibrary, onDirectorStyle, onClose }: {
  lookLabel?: string; shadingLabel?: string; onLook?: () => void; onShading?: () => void; onLooks: () => void; onLibrary: () => void; onDirectorStyle?: () => void; onClose: () => void;
}) {
  const go = (f: () => void) => () => { onClose(); f(); };
  const rows: { title: string; text: string; act: string; run?: () => void; icon: ReactNode }[] = [
    { title: t("The film's look"), text: lookLabel ? t("Now: {lookLabel}. The style every new picture and video follows.", { lookLabel: lookLabel }) : t("The style every new picture and video follows."), act: t("Change the look"), run: onLook, icon: <I.Sparkle /> },
    { title: t("Rendering & Shading"), text: t("Now: {n}. How light and surfaces look, beside the art style and separate from it. Results vary by model.", { n: shadingLabel || t("Off") }), act: t("Choose rendering"), run: onShading, icon: <I.Light /> },
    { title: t("Looks and directions"), text: t("Ready-made looks, camera moves and directions you can apply to shots."), act: t("Open Looks"), run: onLooks, icon: <I.Mountain /> },
    { title: t("Reference library"), text: t("Pictures of the people, places and things, which keep them the same from shot to shot."), act: t("Open the library"), run: onLibrary, icon: <I.Assets /> },
    { title: t("Director style"), text: t("Optional camera, lens, light, pace and performance traits from a filmmaker you choose."), act: t("Choose a style"), run: onDirectorStyle, icon: <I.Camera /> },
  ];
  return (
    <Sheet label={t("Look")} className="look-place" onDismiss={onClose}>
      <div className="vs-head"><h2>{t("Look")}</h2><div style={{ flex: 1 }} /><button className="btn ghost small" onClick={onClose} aria-label={t("Close")}>✕</button></div>
      <p className="dim lp-intro">{t("Everything that decides how your film looks, in one place.")}{" "}<span className="lp-moved">{t("New: Library and Looks moved here from the left rail, and Director style from the top bar.")}</span></p>
      <ul className="lp-list">
        {rows.filter((r) => r.run).map((r) => (
          <li key={r.title}>
            <span className="lp-ic">{r.icon}</span>
            <div className="lp-text"><b>{r.title}</b><span className="dim">{r.text}</span></div>
            <button className="btn small" onClick={go(r.run!)}>{r.act}</button>
          </li>))}
      </ul>

    </Sheet>
  );
}
