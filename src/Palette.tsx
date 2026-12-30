import { t } from "./i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import * as I from "./icons";
import "./palette.css";

export type Command = { id: string; label: string; hint?: string; keys?: string; group?: string; run: () => void };

/** The palette's groups, in the order they are shown when nothing is typed. A command names its group, or is placed by its id here; anything else goes under App. */
export const GROUPS = ["Ask and direct", "Make", "Check and review", "Story and cast", "Edit and finish", "View", "App"] as const;
const GROUP_OF: Record<string, (typeof GROUPS)[number]> = {
  director: "Ask and direct", "agent-studio": "Ask and direct", "director-style": "Ask and direct", directions: "Ask and direct", supervisor: "Ask and direct", acting: "Ask and direct",
  render: "Make", select: "Make", frame: "Make", "one-model": "Make", batches: "Make", coverage: "Make", "go-studio": "Make",
  review: "Check and review", continuity: "Check and review", "next-flag": "Check and review", "check-hands": "Check and review", preview: "Check and review",
  look: "Story and cast", "rendering-shading": "Story and cast", refpackages: "Story and cast", library: "Story and cast", project: "Story and cast", "go-story": "Story and cast", "go-cast": "Story and cast", "go-shots": "Story and cast",
  layers: "Edit and finish", motion: "Edit and finish", presets: "Edit and finish", smart: "Edit and finish", color: "Edit and finish", colour: "Edit and finish", clean: "Edit and finish",
  broll: "Edit and finish", lighting: "Edit and finish", export: "Edit and finish", "undo-shot": "Edit and finish", "redo-shot": "Edit and finish",
  play: "View", mute: "View", focus: "View", inspector: "View", timeline: "View", "timeline-compact": "View", simple: "View", "director-mode": "View",
};
export const groupOf = (c: Command): string => c.group ?? GROUP_OF[c.id] ?? "App";

/** The commands used most recently, newest first, remembered on this computer. Only the command's id is kept. */
const RECENT_KEY = "pf-palette-recent";
const RECENT_MAX = 5;
export function recentCommands(): string[] {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : []; } catch { return []; }
}
export function rememberCommand(id: string) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recentCommands().filter((x) => x !== id)].slice(0, RECENT_MAX))); } catch { /* remembering is a convenience only */ }
}

/** One line of the palette: a group's heading (not choosable), a command or a shot. */
export type PaletteRow = { kind: "head"; label: string } | { kind: "cmd"; c: Command } | { kind: "shot"; s: ShotRef };

/**
 * What the palette lists. Nothing typed: the recently used commands under Recent, then every other command under its group, groups in the fixed order.
 * Something typed: one ranked list without headings (a recently used command first among equally good matches), then the shots. Pure, so it can be tested.
 */
export function arrangePalette(query: string, commands: Command[], shots: ShotRef[], recent: string[] = []): PaletteRow[] {
  if (query.trim()) {
    const hit = filterPalette(query, commands, shots, recent);
    return [...hit.commands.map((c) => ({ kind: "cmd" as const, c })), ...hit.shots.map((s) => ({ kind: "shot" as const, s }))];
  }
  const rows: PaletteRow[] = [];
  const used = recent.map((id) => commands.find((c) => c.id === id)).filter((c): c is Command => !!c);
  if (used.length) rows.push({ kind: "head", label: t("Recent") }, ...used.map((c) => ({ kind: "cmd" as const, c })));
  const rest = commands.filter((c) => !used.includes(c));
  const names = [...GROUPS, ...new Set(rest.map(groupOf).filter((g) => !(GROUPS as readonly string[]).includes(g)))];
  for (const g of names) {
    const inG = rest.filter((c) => groupOf(c) === g);
    if (inG.length) rows.push({ kind: "head", label: t(g) }, ...inG.map((c) => ({ kind: "cmd" as const, c })));
  }
  return rows;
}
export type ShotRef = { id: string; start: number };

const MAX_SHOTS = 8;

/** The commands whose words contain every word typed, then the shots whose id contains it ("01-04", "s01", "shot 12"). Pure, so it can be tested. */
export function filterPalette(query: string, commands: Command[], shots: ShotRef[], recent: string[] = []): { commands: Command[]; shots: ShotRef[] } {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { commands, shots: [] };
  const hay = (c: Command) => `${c.label} ${c.hint ?? ""} ${c.keys ?? ""}`.toLowerCase();
  // best first: a word that starts the label, then a word inside the label, then a word only in the hint or the key (the list keeps its own order among equals)
  const rank = (c: Command) => { const k = recent.indexOf(c.id); return k < 0 ? recent.length : k; };
  const score = (c: Command) => words.reduce((n, w) => { const l = c.label.toLowerCase(); return n + (l.startsWith(w) || l.includes(` ${w}`) ? 0 : l.includes(w) ? 1 : 2); }, 0);
  const cmds = commands.map((c, i) => ({ c, i, s: score(c) })).filter(({ c }) => words.every((w) => hay(c).includes(w)))
    .sort((a, b) => a.s - b.s || rank(a.c) - rank(b.c) || a.i - b.i).map(({ c }) => c);
  const id = words.filter((w) => w !== "shot" && w !== "go" && w !== "to").join("");
  const found = id ? shots.filter((s) => s.id.toLowerCase().replace(/^s/, "").includes(id.replace(/^s/, ""))).slice(0, MAX_SHOTS) : [];
  return { commands: cmds, shots: found };
}

/** One search box for every action in the Studio and every shot (Ctrl+Shift+P). Up and down choose, Enter does it, Esc closes. */
export function Palette({ commands, shots, onShot, onClose }: { commands: Command[]; shots: ShotRef[]; onShot: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [recent] = useState(recentCommands);
  const lines = useMemo(() => arrangePalette(q, commands, shots, recent).map((r) => (
    r.kind === "head" ? { head: r.label, key: `head-${r.label}` }
    : r.kind === "cmd" ? { key: r.c.id, label: r.c.label, hint: r.c.hint, keys: r.c.keys, run: () => { rememberCommand(r.c.id); r.c.run(); } }
    : { key: `shot-${r.s.id}`, label: t("Go to shot {id}", { id: r.s.id }), hint: undefined, keys: undefined, run: () => onShot(r.s.id) })), [q, commands, shots, recent, onShot]);
  const rows = useMemo(() => lines.filter((l): l is Exclude<typeof l, { head: string }> => !("head" in l)), [lines]);
  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => { setAt(0); }, [q]);
  useEffect(() => {                                                       // the chosen line stays in view; back at the first, so does its group's heading
    if (at === 0 && list.current) list.current.scrollTop = 0;
    else if (rows[at]) document.getElementById(`pl-${rows[at].key}`)?.scrollIntoView({ block: "nearest" });
  }, [at, rows]);
  const go = (i: number) => { const r = rows[i]; if (!r) return; onClose(); window.setTimeout(r.run, 0); };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(rows.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); go(at); }
  };
  return (
    <div className="overlay palette-wrap" onClick={onClose}>
      <div className="palette glass" role="dialog" aria-label={t("Command palette")} onClick={(e) => e.stopPropagation()} onKeyDown={key}>
        <div className="pl-search"><I.Search size={16} />
          <input ref={box} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Type what you want to do, or a shot number")} aria-label={t("Search commands and shots")}
                 role="combobox" aria-expanded="true" aria-controls="pl-list" aria-activedescendant={rows[at] ? `pl-${rows[at].key}` : undefined} /></div>
        <ul id="pl-list" className="pl-list" role="listbox" ref={list}>
          {lines.map((r) => {
            if ("head" in r) return <li key={r.key} className="pl-group" role="presentation">{r.head}</li>;
            const i = rows.indexOf(r);
            return (
              <li key={r.key} id={`pl-${r.key}`} role="option" aria-selected={i === at} className={i === at ? "on" : ""} onMouseMove={() => setAt(i)} onClick={() => go(i)}>
                <span className="pl-label">{r.label}</span>
                {r.hint && <span className="pl-hint">{r.hint}</span>}
                {r.keys && <kbd>{r.keys}</kbd>}
              </li>);
          })}
          {!rows.length && <li className="pl-none" role="option" aria-selected="false">{t("Nothing matches “{q}”.", { q: q })}</li>}
        </ul>
        <div className="pl-foot"><kbd>↑</kbd><kbd>↓</kbd>{" "}{t("choose")}{" "}<kbd>Enter</kbd>{" "}{t("do it")}{" "}<kbd>Esc</kbd>{" "}{t("close")}</div>
      </div>
    </div>
  );
}
