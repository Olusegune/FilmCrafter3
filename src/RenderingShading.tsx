import { t as tr } from "./i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { open as openFile, save as saveFile } from "@tauri-apps/plugin-dialog";
import { Sheet } from "./Sheet";
import { api, errorText, type RSControls, type RSLevelEntry, type RSPreset, type RSPreview, type RSRead, type RSRegistry, type RSState } from "./api";

export type RSLevel = { level: "film" } | { level: "scene"; key: number; label: string } | { level: "shot"; key: string; scene: number | null; label: string };

/** Pure: the band word for a 0-100 value, from the shared data's bands ("1-25": "subtle", ...). */
export function bandOf(v: number, bands?: Record<string, string>): string {
  if (v <= 0) return "off";
  for (const [range, word] of Object.entries(bands ?? { "1-25": "subtle", "26-55": "moderate", "56-80": "pronounced", "81-100": "strong" })) {
    const [lo, hi] = range.split("-").map(Number);
    if (hi !== undefined && v >= lo && v <= hi) return word;
  }
  return "strong";
}

/** Pure: the cards matching a search: by name, description or what inspired it (the inspiration is only for searching; it is never shown on a card or sent). */
export function matchPresets(presets: RSPreset[], q: string): RSPreset[] {
  const s = q.trim().toLowerCase();
  if (!s) return presets;
  return presets.filter((p) => `${p.name} ${p.description} ${p.inspiration}`.toLowerCase().includes(s));
}

/** Pure: a level's own stored setting (for the film: its own mode, look, strength and overrides). */
export function entryOf(st: RSState | undefined, at: RSLevel): RSLevelEntry | null {
  if (!st) return null;
  if (at.level === "film") return st.mode ? { mode: st.mode, preset: st.preset, strength: st.strength, overrides: st.overrides, colour_policy: st.colour_policy } : null;
  return (at.level === "scene" ? st.scenes : st.shots)?.[String(at.key)] ?? null;
}

/** Pure: what applies at a level, as rendering.resolve works it out (lock, then film, then scene, then shot), with each slider's value before strength. */
export function effectiveAt(st: RSState | undefined, presets: RSPreset[], at: RSLevel): { preset: RSPreset; strength: number; controls: RSControls; explicit: string[]; source: string } | null {
  if (!st) return null;
  type Cur = { on: boolean; preset?: string; strength: number; overrides: RSControls; source: string };
  const apply = (cur: Cur, lv: RSLevelEntry | null | undefined, source: string): Cur => {
    if (!lv || (lv.mode === "inherit" && !cur.on)) return cur;
    if (lv.mode === "off") return { on: false, strength: 100, overrides: {}, source };
    if (lv.mode === "on") return { on: true, preset: lv.preset, strength: lv.strength ?? 100, overrides: { ...(lv.overrides ?? {}) }, source };
    const own = lv.overrides ?? {};
    return { ...cur, overrides: { ...cur.overrides, ...own }, source: Object.keys(own).length ? source : cur.source };
  };
  const top = st.lock?.locked && st.lock.frozen ? st.lock.frozen : { mode: st.mode ?? "off", preset: st.preset, strength: st.strength, overrides: st.overrides } as RSLevelEntry;
  let cur = apply({ on: false, strength: 100, overrides: {}, source: "project" }, top, "project");
  if (at.level !== "film") {
    const scene = at.level === "scene" ? at.key : at.scene;
    if (scene != null) cur = apply(cur, st.scenes?.[String(scene)], "scene");
    if (at.level === "shot") cur = apply(cur, st.shots?.[at.key], "shot");
  }
  const preset = cur.on ? presets.find((p) => p.id === cur.preset) : undefined;
  if (!preset) return null;
  return { preset, strength: cur.strength, controls: { ...preset.controls, ...cur.overrides }, explicit: Object.keys(cur.overrides), source: cur.source };
}

/** Pure: where the next arrow key moves in a grid of `n` items with `cols` columns. */
export function gridStep(i: number, key: string, n: number, cols: number): number {
  const c = Math.max(1, cols);
  const next = key === "ArrowRight" ? i + 1 : key === "ArrowLeft" ? i - 1 : key === "ArrowDown" ? i + c : key === "ArrowUp" ? i - c : key === "Home" ? 0 : key === "End" ? n - 1 : i;
  return Math.min(n - 1, Math.max(0, next));
}

const largeUrl = (p: { id: string }) => `/rendering/large/${p.id}.webp`;
const SUBJECTS = [{ id: "shot", label: tr("A shot with people"), kind: "shot", text: tr("two people talking in a room"), performers: true },
                  { id: "prop", label: tr("A glass prop"), kind: "prop", text: tr("a glass jar of water on a table"), performers: false },
                  { id: "place", label: tr("A place"), kind: "set", text: tr("an empty stone courtyard"), performers: false }] as const;

type Tile = { id: string; kind: "off" | "inherit" | "preset" | "custom"; name: string; description: string; preset?: RSPreset };

/**
 * Rendering & Shading: how light and surfaces look in the pictures FilmCrafter makes (keyframes, cast, places and props). It is a description the picture model reads, not a
 * renderer: results vary by model. The art style, the people, the framing, the camera and the colour grade stay where they are. Choosing a card costs nothing; the next picture
 * you make shows its price first, as always. The card pictures are only for choosing: they are never sent to a model.
 */
export function RenderingShading({ dir, at: start, onClose }: { dir: string; at?: RSLevel; onClose: () => void }) {
  const [reg, setReg] = useState<RSRegistry | null>(null);
  const [read, setRead] = useState<RSRead | null>(null);
  const [at, setAt] = useState<RSLevel>(start ?? { level: "film" });
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(0);
  const [large, setLarge] = useState<RSPreset | null>(null);
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]["id"]>("shot");
  const [words, setWords] = useState<RSPreview | null>(null);
  const [draft, setDraft] = useState<{ strength?: number; overrides: RSControls } | null>(null);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [naming, setNaming] = useState<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  const load = useCallback(() => Promise.all([api.rendering<RSRegistry>(dir, "registry"), api.rendering(dir, "get")])
    .then(([g, r]) => { setReg(g); setRead(r); }).catch((e) => setErr(errorText(e))), [dir]);
  useEffect(() => { load(); }, [load]);
  const where = at.level === "film" ? {} : at.level === "scene" ? { scene: at.key } : { scene: at.scene, shot: at.key };
  // the words this gives for a sample subject (free; nothing is sent)
  useEffect(() => {
    if (!read) return;
    const s = SUBJECTS.find((x) => x.id === subject)!;
    let live = true;
    api.rendering<RSPreview>(dir, "preview", { ...where, kind: s.kind, text: s.text, performers: s.performers })
      .then((p) => { if (live) setWords(p); }).catch(() => { if (live) setWords(null); });
    return () => { live = false; };
  }, [dir, read, subject, JSON.stringify(where)]);   // eslint-disable-line react-hooks/exhaustive-deps

  const st = read?.state;
  const presets = reg?.presets ?? [];
  const own = entryOf(st, at);
  const eff = useMemo(() => effectiveAt(st, presets, at), [st, presets, at]);
  const locked = !!read?.locked;
  const lockedHere = locked && at.level === "film";               // a lock freezes the film's look; scene and shot exceptions still apply
  const tiles: Tile[] = useMemo(() => [
    ...(at.level === "film" ? [] : [{ id: "inherit", kind: "inherit" as const, name: tr("Same as the film"), description: tr("Use the film's treatment here.") }]),
    { id: "off", kind: "off" as const, name: tr("Off"), description: at.level === "film" ? tr("Nothing is added to picture requests: they are exactly as before.") : tr("No treatment here, whatever the film uses.") },
    ...matchPresets(presets, q).map((p) => ({ id: p.id, kind: p.custom ? "custom" as const : "preset" as const, name: p.name, description: p.description, preset: p })),
  ], [at.level, presets, q]);
  const selectedId = !own ? (at.level === "film" ? "off" : "inherit") : own.mode === "off" ? "off" : own.mode === "inherit" ? "inherit" : own.preset ?? "off";

  const act = async (action: Parameters<typeof api.rendering>[1], data: Record<string, unknown> = {}, done?: string) => {
    setErr(""); setInfo("");
    try { const r = await api.rendering(dir, action, data); if (r && (r as RSRead).state) setRead(r as RSRead); if (action === "save_custom" || action.startsWith("import") || action === "delete_custom") setReg(await api.rendering<RSRegistry>(dir, "registry")); if (done) setInfo(done); }
    catch (e) { setErr(errorText(e)); }
  };
  const setHere = (level: RSLevelEntry | null, done?: string) => at.level === "film" ? null : act("set_level", { scope: at.level, key: String(at.key), level }, done);
  const choose = (t: Tile) => {
    if (lockedHere) return;
    setDraft(null);
    if (at.level === "film") return t.kind === "off" ? act("set", { mode: "off" }) : act("set", { preset: t.id, mode: "on" });
    if (t.kind === "inherit") return setHere(null);
    if (t.kind === "off") return setHere({ mode: "off" });
    return setHere({ mode: "on", preset: t.id, strength: own?.mode === "on" ? own.strength ?? 100 : eff?.strength ?? 100 });
  };

  // sliders: shown at once, saved a moment after the last change (one undo step per pause)
  const strength = draft?.strength ?? eff?.strength ?? 100;
  const valueOf = (id: string) => draft?.overrides[id] ?? eff?.controls[id] ?? 0;
  useEffect(() => {
    if (!draft) return;
    const t = setTimeout(() => {
      const d = draft;
      setDraft(null);
      if (at.level === "film") { act("set", { ...(d.strength !== undefined ? { strength: d.strength } : {}), ...(Object.keys(d.overrides).length ? { overrides: d.overrides } : {}) }); return; }
      const base: RSLevelEntry = own && own.mode !== "off" ? { ...own } : { mode: "inherit" };
      if (d.strength !== undefined && base.mode !== "on" && eff) Object.assign(base, { mode: "on", preset: eff.preset.id });   // a strength of its own makes this level's look its own
      setHere({ ...base, ...(d.strength !== undefined ? { strength: d.strength } : {}), overrides: { ...(own?.overrides ?? {}), ...d.overrides } });
    }, 500);
    return () => clearTimeout(t);
  }, [draft]);   // eslint-disable-line react-hooks/exhaustive-deps
  const slide = (id: string | "strength", v: number) => setDraft((d) => id === "strength" ? { overrides: d?.overrides ?? {}, strength: v } : { strength: d?.strength, overrides: { ...(d?.overrides ?? {}), [id]: v } });
  const reset = () => at.level === "film" ? act("reset", {}, "Back to the treatment as it comes.")
    : setHere(own && own.mode !== "inherit" ? { mode: own.mode, preset: own.preset, strength: own.strength } : null, "Back to the treatment as it comes.");

  const onGridKey = (e: React.KeyboardEvent) => {
    const keys = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const items = Array.from(grid.current?.querySelectorAll<HTMLElement>("[role=radio]") ?? []);
    const top = items[0]?.offsetTop ?? 0;
    const cols = Math.max(1, items.filter((x) => x.offsetTop === top).length);
    const n = gridStep(focus, e.key, items.length, cols);
    setFocus(n);
    items[n]?.focus();
  };

  const exportCustom = async (id: string, name: string) => {
    const dest = await saveFile({ defaultPath: `${name.replace(/[^\w -]+/g, "").trim() || "look"}.json`, filters: [{ name: tr("Rendering & Shading look"), extensions: ["json"] }] }).catch(() => null);
    if (dest) await act("export_file", { id, dest }, "Exported. It opens in FilmCrafter and in PulseFrame.");
  };
  const importCustom = async () => {
    const src = await openFile({ multiple: false, filters: [{ name: tr("Rendering & Shading look"), extensions: ["json"] }] }).catch(() => null);
    if (typeof src === "string") await act("import_file", { src }, "Imported. Choose it below.");
  };

  const fine = (list: Record<string, { label: string; plain: string }>) => Object.entries(list).map(([id, c]) => {
    const v = valueOf(id);
    const explicit = !!eff?.explicit.includes(id) || draft?.overrides[id] !== undefined;
    return (
      <div key={id} className="rs-slide">
        <label htmlFor={`rs-${id}`}><b>{c.label}</b> <span className="num">{v}</span> <span className="dim">{bandOf(Math.round((v * strength) / 100), reg?.bands)}</span>
          {explicit && <span className="rs-mine" title={tr("Set here, not from the treatment")}>{tr("set here")}</span>}</label>
        <input id={`rs-${id}`} type="range" min={0} max={100} value={v} disabled={lockedHere || !eff} onChange={(e) => slide(id, Number(e.target.value))} aria-describedby={`rs-${id}-why`} />
        <p id={`rs-${id}-why`} className="dim">{c.plain}</p>
      </div>
    );
  });
  const labelOf = (id: string) => (reg?.controls[id] ?? reg?.advanced[id])?.label.toLowerCase() ?? id;
  const customs = read?.custom ?? [];

  return (
    <Sheet label={tr("Rendering & Shading")} className="rs-sheet" onDismiss={onClose}>
      <div className="rv-head"><div><h2>{tr("Rendering & Shading")}</h2>
        <p className="sub">{tr("How light and surfaces look in new pictures. This describes the look you want;")}{" "}<b>{tr("results vary by model")}</b>{tr(". Your art style, cast, framing, camera and colour grade stay as they are. Choosing costs nothing.")}</p></div>
        <div className="rs-tools">
          <button className="btn ghost small" disabled={!read?.can_undo} onClick={() => act("undo")}>{tr("Undo")}</button>
          <button className="btn ghost small" disabled={!read?.can_redo} onClick={() => act("redo")}>{tr("Redo")}</button>
          <button className={`btn small ${locked ? "primary" : "ghost"}`} aria-pressed={locked} disabled={!locked && st?.mode !== "on"}
                  onClick={() => act(locked ? "unlock" : "lock", {}, locked ? "Unlocked." : "Locked: every new picture uses this treatment until you unlock it.")}
                  title={st?.mode === "on" || locked ? tr("Keep the film's treatment for every batch and retry until you unlock it") : tr("Choose a treatment for the film first")}>{locked ? tr("Locked") : tr("Lock")}</button>
        </div>
      </div>
      {start && start.level !== "film" && <div className="rs-scope" role="tablist" aria-label={tr("Where it applies")}>
        <button role="tab" aria-selected={at.level === "film"} className={at.level === "film" ? "on" : ""} onClick={() => setAt({ level: "film" })}>{tr("Whole film")}</button>
        <button role="tab" aria-selected={at.level !== "film"} className={at.level !== "film" ? "on" : ""} onClick={() => setAt(start)}>{start.label}</button>
      </div>}
      {locked && <p className="rs-note" role="status">{tr("Locked to the approved treatment. New pictures, batches and retries all use it")}{at.level !== "film" ? tr("; an exception set here still applies") : ""}{tr(". Unlock to change it.")}</p>}
      {read?.warnings.map((w) => <p key={w} className="rs-note warn" role="alert">{w}</p>)}
      <div className="rs-search"><input className="text-input" type="search" placeholder={tr("Search treatments")} aria-label={tr("Search treatments")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="rs-grid" role="radiogroup" aria-label={tr("Treatments")} ref={grid} onKeyDown={onGridKey}>
        {tiles.map((t, i) => {
          const on = t.id === selectedId;
          return (
            <div key={t.id} className={`rs-card ${on ? "on" : ""} rs-k-${t.kind}`}>
              <button role="radio" aria-checked={on} tabIndex={i === focus ? 0 : -1} disabled={lockedHere && !on} onFocus={() => setFocus(i)}
                      onClick={() => choose(t)} title={t.description} aria-label={t.name} aria-describedby={`rs-d-${t.id}`}>
                <span className="rs-img">{t.preset?.card ? <img src={t.preset.card} alt="" loading="lazy" draggable={false} /> : <span className="rs-blank">{t.kind === "off" ? tr("Off") : t.kind === "inherit" ? tr("Film") : tr("Mine")}</span>}</span>
                <span className="rs-name">{t.name}</span>
                <span id={`rs-d-${t.id}`} className="sr-only">{t.description}</span>
              </button>
              {t.preset?.card && <button className="rs-zoom" aria-label={tr("Larger preview of {name}", { name: t.name })} title={tr("Larger preview")} onClick={() => setLarge(t.preset!)}>⤢</button>}
            </div>
          );
        })}
      </div>
      {eff ? <>
        <div className="rs-slide rs-strength">
          <label htmlFor="rs-strength"><b>{tr("Strength")}</b> <span className="num">{strength}</span> <span className="dim">{eff.preset.name}{eff.source !== (at.level === "film" ? "project" : at.level) ? tr(" · from the {n}", { n: eff.source === "project" ? tr("film") : eff.source }) : ""}</span></label>
          <input id="rs-strength" type="range" min={0} max={100} value={strength} disabled={lockedHere} onChange={(e) => slide("strength", Number(e.target.value))} />
          <p className="dim">{tr("0 adds nothing; 100 is the treatment as it comes.")}</p>
        </div>
        {eff.preset.drops_colour && at.level === "film" && <div className="rs-note" role="group" aria-label={tr("Colours")}>
          <p>{tr("{name} draws everything in one colour. When a shot's costume colours are to be kept:", { name: eff.preset.name })}</p>
          <label><input type="radio" name="rs-colour" checked={st?.colour_policy !== "drop"} disabled={lockedHere} onChange={() => act("set", { colour_policy: "keep" })} />{" "}{tr("Keep the colours, use only the sculpted matte shading")}</label>
          <label><input type="radio" name="rs-colour" checked={st?.colour_policy === "drop"} disabled={lockedHere} onChange={() => act("set", { colour_policy: "drop" })} />{" "}{tr("Let the colours go")}</label>
        </div>}
        <details className="rs-fine"><summary>{tr("Fine-tune the effects")}</summary>
          <div className="rs-fine-grid">{fine(reg?.controls ?? {})}</div>
          <details className="rs-fine"><summary>{tr("More effects")}</summary><div className="rs-fine-grid">{fine(reg?.advanced ?? {})}</div></details>
        </details>
        <div className="rs-row">
          <button className="btn ghost small" disabled={lockedHere} onClick={reset}>{tr("Reset to the treatment")}</button>
          {at.level === "film" && (naming === null ? <button className="btn ghost small" onClick={() => setNaming(`${eff.preset.name} (mine)`)}>{tr("Save as my own…")}</button>
            : <form className="rs-name-form" onSubmit={(e) => { e.preventDefault(); const n = naming; setNaming(null); if (n.trim()) act("save_custom", { name: n }, `Saved \u201c${n.trim()}\u201d with this film. Choose it below, or export it to use in another film.`); }}>
                <input className="text-input" aria-label={tr("Name of your treatment")} value={naming} maxLength={60} autoFocus onChange={(e) => setNaming(e.target.value)} />
                <button className="btn primary small" type="submit" disabled={!naming.trim()}>{tr("Save")}</button>
                <button className="btn ghost small" type="button" onClick={() => setNaming(null)}>{tr("Cancel")}</button></form>)}
        </div>
      </> : <p className="dim rs-off">{at.level === "film" ? tr("Off: picture requests are exactly as they were.") : tr("Nothing applies here.")}</p>}
      <section className="rs-words" aria-label={tr("What the picture model reads")}>
        <div className="rs-row"><b>{tr("What the picture model reads")}</b>
          <select aria-label={tr("Example subject")} value={subject} onChange={(e) => setSubject(e.target.value as typeof subject)}>{SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
        <p className="rs-text" aria-live="polite">{words?.added ? tr("Rendering and shading: {added}", { added: words.added }) : tr("Nothing is added.")}</p>
        {!!words?.skipped.length && <ul className="rs-skipped">{words.skipped.slice(0, 4).map((s) => <li key={s.control}><span className="dim">{tr("Left out:")}{" "}{labelOf(s.control)} ({s.why}).</span></li>)}</ul>}
        {!!words?.left_out.length && <p className="dim">{tr("Left out to keep it short:")}{" "}{words.left_out.join("; ")}.</p>}
        <p className="dim">{tr("The words are added after the story's own description, which always comes first. The card pictures are never sent.")}</p>
      </section>
      {customs.length > 0 && <details className="rs-fine"><summary>{tr("Your treatments")}</summary>
        <ul className="rs-customs">{customs.map((c) => <li key={c.id}><b>{c.name}</b>
          <button className="link" onClick={() => exportCustom(c.id, c.name)}>{tr("Export…")}</button>
          <button className="link" disabled={lockedHere} onClick={() => act("delete_custom", { id: c.id })}>{tr("Remove")}</button></li>)}</ul>
      </details>}
      <div className="rs-row"><button className="link" onClick={importCustom}>{tr("Import a treatment…")}</button><div style={{ flex: 1 }} /><button className="btn primary" onClick={onClose}>{tr("Done")}</button></div>
      {info && <p className="dim" role="status">{info}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
      {large && <Sheet label={tr("{name}, larger", { name: large.name })} className="rs-large" onDismiss={() => setLarge(null)}>
        <img src={largeUrl(large)} alt={tr("{name}: an example of this treatment", { name: large.name })} />
        <h3>{large.name}</h3><p>{large.description}</p><p className="dim">{tr("An example picture only: your own subjects stay your own.")}</p>
        <div className="rs-row"><div style={{ flex: 1 }} /><button className="btn ghost" onClick={() => setLarge(null)}>{tr("Close")}</button>
          <button className="btn primary" disabled={lockedHere} onClick={() => { const t = tiles.find((x) => x.id === large.id); if (t) choose(t); setLarge(null); }}>{tr("Choose {name}", { name: large.name })}</button></div>
      </Sheet>}
    </Sheet>
  );
}
