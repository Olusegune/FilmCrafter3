import { useEffect, useState } from "react";
import { Sheet } from "./Sheet";

export type ViewPicture = { src: string; title: string; note?: string };

/** One picture, large and whole, on a neutral surround. Fit shows all of it; Actual size scrolls. Left and right arrows go through the others. Looking only: nothing is changed. */
export function PictureViewer({ pictures, at, onClose }: { pictures: ViewPicture[]; at: number; onClose: () => void }) {
  const [i, setI] = useState(at);
  const [full, setFull] = useState(false);
  const n = pictures.length;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + n) % n);
      else if (e.key === "ArrowRight") setI((x) => (x + 1) % n);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [n]);
  const p = pictures[Math.min(i, n - 1)];
  if (!p) return null;
  return (
    <Sheet label={p.title} className="pv-sheet" onDismiss={onClose}>
      <div className="pv-head">
        <h2>{p.title}</h2>{p.note && <span className="dim">{p.note}</span>}
        <div style={{ flex: 1 }} />
        {n > 1 && <><button className="btn sm" onClick={() => setI((i - 1 + n) % n)} aria-label="Previous picture">‹</button>
          <span className="dim num" aria-live="polite">{i + 1} of {n}</span>
          <button className="btn sm" onClick={() => setI((i + 1) % n)} aria-label="Next picture">›</button></>}
        <button className="btn sm" aria-pressed={full} onClick={() => setFull((f) => !f)}>{full ? "Fit" : "Actual size"}</button>
        <button className="btn sm" onClick={onClose}>Close</button>
      </div>
      <div className={`pv-stage${full ? " full" : ""}`}><img src={p.src} alt={p.title} /></div>
    </Sheet>
  );
}
