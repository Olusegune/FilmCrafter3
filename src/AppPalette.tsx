import { useEffect, useState } from "react";
import { Palette, type Command } from "./Palette";

/** Ctrl+K (Cmd+K on a Mac), or Ctrl+Shift+P, on Home and on a film's screens. The timeline Studio has its own, fuller palette on the same keys, so this one stays out of its way. */
export function AppPalette({ active, commands }: { active: boolean; commands: Command[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!active) { setOpen(false); return; }
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ((k === "k" && !e.shiftKey) || (k === "p" && e.shiftKey)) && !e.defaultPrevented) { e.preventDefault(); setOpen((v) => !v); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active]);
  return open && active ? <Palette commands={commands} shots={[]} onShot={() => {}} onClose={() => setOpen(false)} /> : null;
}
