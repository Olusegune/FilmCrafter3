import { useEffect, useRef, useState } from "react";
import * as I from "./icons";
import { MAX_SAVED, WORKSPACES, WORKSPACE_IDS, deleteLayout, readSaved, saveLayout, type Layout, type Saved, type WorkspaceId } from "./studioLayout";

/**
 * The workspace menu in the Studio's top bar: Studio, Cinema, Editing and Agent Studio, the person's own saved layouts (up to eight), and Save this layout.
 * Choosing one only opens and closes panels; the film is the same in every one.
 */
export function WorkspaceMenu({ active, current, onApply }: { active: WorkspaceId | null; current: Layout; onApply: (l: Layout) => void }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Saved[]>(() => readSaved());
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", away); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerdown", away); window.removeEventListener("keydown", esc); };
  }, [open]);
  const label = active ? WORKSPACES[active].label : "Custom";
  const full = saved.length >= MAX_SAVED;
  const save = () => { if (!name.trim()) return; setSaved(saveLayout(name, current)); setName(""); };
  const apply = (l: Layout) => { onApply(l); setOpen(false); };
  return (
    <div className="menu-wrap ws-wrap" ref={ref}>
      <button className="btn ghost ws-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" aria-label={`Workspace: ${label}`} title="Workspace: how the panels are arranged. The film is the same in every one.">
        <I.Panel size={14} /> {label} ▾</button>
      {open && <div className="menu glass ws-menu" role="menu" aria-label="Workspaces">
        {WORKSPACE_IDS.map((id) => <button key={id} role="menuitemradio" aria-checked={active === id} onClick={() => apply(WORKSPACES[id].layout)}>
          <b>{active === id ? "✓ " : ""}{WORKSPACES[id].label}</b><span>{WORKSPACES[id].note}</span></button>)}
        {saved.length > 0 && <div className="ws-h" role="presentation">Yours</div>}
        {saved.map((s) => <div key={s.id} className="ws-saved">
          <button role="menuitem" onClick={() => apply(s.layout)}><b>{s.name}</b></button>
          <button className="icon-btn" aria-label={`Delete the saved layout ${s.name}`} title="Delete this saved layout" onClick={() => setSaved(deleteLayout(s.id))}><I.Close size={13} /></button></div>)}
        <div className="ws-h" role="presentation">Save this layout</div>
        <div className="ws-save">
          <input className="text-input" aria-label="Name for this layout" placeholder={full ? "Delete one to save another" : "Name, e.g. Colour pass"} value={name} maxLength={40} disabled={full}
                 onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") save(); }} />
          <button className="btn small" onClick={save} disabled={!name.trim() || full}>Save</button></div>
        <p className="dim ws-note">A layout only opens and closes panels. {saved.length}/{MAX_SAVED} saved.</p>
      </div>}
    </div>
  );
}
