import { t as tr } from "./i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, errorText, type FilmLook, type FilmStatus, type AssistKind, type BibleCharacter, type BibleEnvironment, type BibleProp, type BibleView } from "./api";
import { AssistSheet, askForHelp } from "./AssistSheet";
import { MANY, MissingPicturesSheet, PictureSheet } from "./CharacterPicture";
import { ask } from "./ask";
import { askText } from "./askText";
import { PrincipleIcon } from "./principleIcons";
import { draftOf, isUnsaved, keptDrafts, mergeDraft, type RulesDraft } from "./rulesDraft";
import { SoundMusic } from "./SoundMusic";
import * as I from "./icons";
import { LookThumb } from "./Looks";
import { ShapeSection } from "./shape/ShapeSection";
import { PlaceSet } from "./PlaceSet";
import { RefPackage } from "./RefPackage";
import { PictureViewer } from "./PictureViewer";
import { EmptyArt } from "./WorkspaceArtwork";
import { SetBuilder } from "./SetBuilder";
import { DirectorCam } from "./DirectorCam";
import { Reconstruct } from "./Reconstruct";

type Kind = "character" | "environment" | "prop";
type Entry = BibleCharacter | BibleEnvironment | BibleProp;
type Tab = "bible" | Kind | "sound";

const TABS: { id: Tab; label: string }[] = [{ id: "bible", label: tr("Rules & style") }, { id: "character", label: tr("Characters") }, { id: "environment", label: tr("Places") }, { id: "prop", label: tr("Props") }, { id: "sound", label: tr("Sound & Music") }];
const RULES: [string, string, string][] = [["world", tr("The world"), tr("What is always true here: the place, the era, how things work.")], ["tone", "Tone", tr("How it should feel to watch.")],
  ["rules", tr("Rules the film keeps"), tr("Anything that must never change (a character never takes off her ring).")], ["avoid", "Avoid", tr("What should never appear.")]];
const PHILOSOPHY: [string, string][] = [["visual", "Visual"], ["cinematography", tr("Cinematography")], ["lighting", "Lighting"], ["acting", "Acting"], ["colour", "Colour"], ["continuity", "Continuity"]];
const CHAR_FIELDS: [string, string, boolean][] = [["role", tr("Role in the story"), false], ["age", tr("Age"), false], ["physical", tr("Physical traits"), true], ["relationships", tr("Relationships"), true], ["arc", tr("Emotional arc"), true], ["voice", tr("Voice"), false], ["notes", tr("Notes"), true]];
const SPATIAL: [string, string][] = [["entrances", tr("Entrances")], ["exits", tr("Exits")], ["doors", tr("Doors")], ["windows", tr("Windows")], ["landmarks", tr("Landmarks")], ["furniture", tr("Furniture")],
  ["blocking", tr("Where actors can stand")], ["camera_zones", tr("Where the camera can go")], ["lighting", tr("Lighting")], ["day_night", tr("Day or night")]];

const label = (t: Tab) => TABS.find((x) => x.id === t)!.label;

/**
 * The Production Bible, Cast and World: the one source of truth the rest of the film is made from. Seeded from the story, then yours.
 * Characters, places and props are single entries with related states (Sarah at 8, at 28, at 70; the kitchen by day and by night).
 */
export function CastWorld({ dir, initialTab, makePictures, onPicturesAsked }: { dir: string; initialTab?: Tab; makePictures?: boolean; onPicturesAsked?: () => void }) {
  const [b, setB] = useState<BibleView | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab ?? "character");
  const [sel, setSel] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [find, setFind] = useState("");
  const [helping, setHelping] = useState("");
  const [setView, setSetView] = useState<{ kind: "set" | "plan" | "continuity"; id: string } | null>(null);
  const [recon, setRecon] = useState<{ id: string; name: string } | null>(null);
  const [placeTick, setPlaceTick] = useState(0);
  const [assist, setAssist] = useState<{ kind: AssistKind; id: string | null; name: string; proposal: Record<string, unknown> } | null>(null);
  /** Optional writing help: shows the price first, asks for a yes, then shows a suggestion to pick from. Never changes anything by itself. */
  const help = async (kind: AssistKind, id: string | null, name: string) => {
    setErr(""); setHelping(`${kind}:${id}`);
    try { const proposal = await askForHelp(dir, kind, id, name); if (proposal) setAssist({ kind, id, name, proposal }); } catch (e) { setErr(errorText(e)); } finally { setHelping(""); }
  };

  const apply = (v: BibleView) => setB(v);
  // Changes go to the engine one after another, in the order they were made, so an older answer never lands on top of a newer one.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const run = useCallback((fn: () => Promise<BibleView>) => {
    setErr("");
    const next = queue.current.then(async () => { try { const v = await fn(); setB(v); return v; } catch (e) { setErr(errorText(e)); return null; } });
    queue.current = next;
    return next;
  }, []);
  const [takenOut, setTakenOut] = useState<{ kind: Kind; id: string; name: string } | null>(null);
  const [batch, setBatch] = useState<{ kind: Kind; ids: string[] } | null>(null);       // what a "make them all" sheet was opened for
  const [wantPicture, setWantPicture] = useState<string | null>(null);        // one person whose picture sheet should open by itself
  const missing = b?.characters.filter((c) => !c.media.length).map((c) => c.id) ?? [];
  const lacking = (kind: Kind) => (b ? (kind === "character" ? b.characters : kind === "environment" ? b.environments : b.props) : []).filter((e) => !e.media.length).map((e) => e.id);
  const startMissing = () => {
    setTab("character"); setFind("");
    if (missing.length === 1) { setSel(missing[0]); setWantPicture(missing[0]); } else if (missing.length) setBatch({ kind: "character", ids: missing });
  };
  useEffect(() => { if (makePictures && b) { startMissing(); onPicturesAsked?.(); } }, [makePictures, !!b]);      // eslint-disable-line react-hooks/exhaustive-deps
  const putBack = async () => {
    const was = takenOut;
    if (!was) return;
    const v = await run(() => api.bible("put_back", dir, { kind: was.kind, id: was.id }));
    if (v) { setTakenOut(null); setTab(was.kind); setSel(was.id); }
  };
  useEffect(() => {
    // The first time, fill the Bible from the story. Seeding only adds, so doing it again is always safe.
    void run(async () => {
      const v = await api.bible("get", dir);
      if (v.counts.characters + v.counts.environments === 0) {
        const s = await api.bible("seed", dir);
        if (s.added && (s.added.characters || s.added.environments)) setNote(tr("Filled from your story: {characters} characters and {environments} places. Check them and add what the story doesn't say.", { characters: s.added.characters, environments: s.added.environments }));
        return s;
      }
      return v;
    });
  }, [dir, run]);

  if (!b) return <div className="cw"><div className="film-load dim">{err || tr("Opening the Bible…")}</div></div>;
  const list: Entry[] = tab === "character" ? b.characters : tab === "environment" ? b.environments : tab === "prop" ? b.props : [];
  const cur = list.find((x) => x.id === sel) ?? list[0] ?? null;
  const wanted = find.trim().toLowerCase();
  const found = wanted ? list.filter((x) => x.name.toLowerCase().includes(wanted)) : list;

  const refresh = async () => {
    const s = await run(() => api.bible("seed", dir));
    if (s?.added) setNote(s.added.characters || s.added.environments ? tr("Added {characters} characters and {environments} places from the story.", { characters: s.added.characters, environments: s.added.environments }) : tr("Everything in the story is already here."));
  };
  const add = async () => {
    const name = await askText(`Name the new ${tab === "environment" ? "place" : tab}`, tab === "character" ? "e.g. Sarah" : tab === "environment" ? "e.g. The kitchen" : "e.g. The letter");
    if (!name) return;
    const v = await run(() => api.bible("upsert", dir, { kind: tab, item: { name } }));
    if (v?.id) setSel(v.id);
  };

  return (
    <div className="cw">
      <div className="cw-frame">
      <div className="cw-head">
        <div className="cw-tabs" role="tablist">
          {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => { setTab(t.id); setSel(null); setFind(""); }}>
            {t.label}{t.id !== "bible" && t.id !== "sound" && <span className="dim"> {t.id === "character" ? b.counts.characters : t.id === "environment" ? b.counts.environments : b.counts.props}</span>}</button>)}
        </div>
        <div style={{ flex: 1 }} />
        {(tab === "character" || tab === "environment" || tab === "prop") && lacking(tab).length > 1 && <button className="btn sm" onClick={() => { setFind(""); setBatch({ kind: tab, ids: lacking(tab) }); }} title={tr("One price for every {n} with no picture yet", { n: MANY[tab][0] })}><I.Sparkle size={13} />{" "}{tr("Make")}{" "}{lacking(tab).length}{" "}{tr("missing pictures…")}</button>}
        <button className="btn ghost sm" onClick={refresh} title={tr("Add anything new from the story. Nothing you wrote is changed.")}>{tr("Add from the story")}</button>
      </div>
      {note && <p className="cw-note" role="status">{note} <button className="link" onClick={() => setNote("")}>{tr("OK")}</button></p>}
      {takenOut && <p className="cw-note" role="status">“{takenOut.name}{tr("” was taken out.")}{" "}<button className="link" onClick={() => void putBack()}>{tr("Put it back")}</button> <button className="link" onClick={() => setTakenOut(null)}>{tr("OK")}</button></p>}
      {b.need.length > 0 && tab === "bible" && <ul className="cw-need">{b.need.map((n) => <li key={n}>{n}</li>)}</ul>}
      {err && <p className="error-text" role="alert">{err}</p>}
      {batch && <MissingPicturesSheet dir={dir} kind={batch.kind} ids={batch.ids} rev={b.rev} onClose={() => setBatch(null)} onUsed={() => void run(() => api.bible("get", dir))} />}

      {tab === "sound" ? <SoundMusic dir={dir} b={b} run={run} /> : tab === "bible" ? <RulesStyle key={dir} dir={dir} b={b} onSave={(d) => run(() => api.bible("update_rules", dir, d))} helping={helping === "world:null"} onHelp={() => help("world", null, "your world and style")} /> : (
        <div className="cw-body">
          <div className="cw-column">
          {list.length > 4 && <input type="search" className="text-input cw-find" value={find} onChange={(e) => setFind(e.target.value)} placeholder={tr("Search {n}", { n: label(tab).toLowerCase() })} aria-label={tr("Search {n}", { n: label(tab).toLowerCase() })} />}
          <ul className="cw-list" aria-label={label(tab)}>
            {wanted && !found.length && <li className="dim cw-none">{tr("Nothing called “")}{find.trim()}”.</li>}
            {found.map((x) => {
              const pic = x.media[0]?.path;
              return <li key={x.id}><button className={cur?.id === x.id ? "on" : ""} onClick={() => setSel(x.id)}>
                <span className="thumb" style={pic ? { backgroundImage: `url("${api.mediaUrl(`${dir}/${pic}`)}")` } : undefined}>{!pic && <I.ImageIcon size={14} />}</span>
                <span className="nm">{x.name}</span>{tab === "character" && (x as BibleCharacter).shape && <span className="shaped">{tr("shaped")}</span>}{x.states.length > 1 && <span className="dim">{tr("{n} states", { n: x.states.length })}</span>}</button></li>;
            })}
            <li><button className="add" onClick={add}>{tr("+ Add")}{" "}{tab === "environment" ? tr("a place") : tab === "prop" ? tr("a prop") : tr("a character")}</button></li>
          </ul>
          </div>
          {cur ? <Editor key={cur.id} openMaker={wantPicture === cur.id} onMakerOpened={() => setWantPicture(null)} dir={dir} kind={tab as Kind} item={cur} media={b.media_kinds} run={run} apply={apply} rev={b.rev} helping={helping === `${tab}:${cur.id}`} onHelp={() => help(tab as AssistKind, cur.id, cur.name)} onOpenSet={(id) => setSetView({ kind: "set", id })} onPlan={(id) => setSetView({ kind: "plan", id })} onCheck={(id) => setSetView({ kind: "continuity", id })} onReconstruct={() => setRecon({ id: cur.id, name: cur.name })} tick={placeTick} onTakenOut={() => { setTakenOut({ kind: tab as Kind, id: cur.id, name: cur.name }); setSel(null); }} />
            : <EmptyArt key={tab} id={tab === "environment" ? "fc-places" : tab === "prop" ? "fc-props" : "fc-characters"} size={160} className="cw-empty"><p className="dim">{tab === "character" ? tr("No characters yet. They appear from the story, or add one.") : tab === "environment" ? tr("No places yet.") : tr("No props yet. Add anything that must look the same every time it appears.")}</p></EmptyArt>}
        </div>)}
      </div>
      {setView?.kind === "set" && <SetBuilder dir={dir} openSet={setView.id} onClose={() => setSetView(null)} />}
      {recon && <Reconstruct dir={dir} place={recon.id} name={recon.name} onClose={() => { setRecon(null); setPlaceTick((n) => n + 1); }} onDone={() => { setRecon(null); setPlaceTick((n) => n + 1); }} />}
      {setView?.kind === "continuity" && <SetBuilder dir={dir} openSet={setView.id} openTab="continuity" onClose={() => setSetView(null)} />}
      {setView?.kind === "plan" && <DirectorCam dir={dir} initialSet={setView.id} onClose={() => setSetView(null)} />}
      {assist && <AssistSheet dir={dir} kind={assist.kind} id={assist.id} name={assist.name} proposal={assist.proposal} bible={b} onClose={() => setAssist(null)} onApplied={(v) => { setB(v); setAssist(null); setNote(tr("Added what you chose. Everything else is as you had it.")); }} />}
    </div>
  );
}

/** The world's rules, the philosophy that guides every shot, and the visual style. */
function RulesStyle({ dir, b, onSave, onHelp, helping }: { dir: string; b: BibleView; onSave: (d: Record<string, unknown>) => Promise<BibleView | null>; onHelp: () => void; helping: boolean }) {
  const [d, setD] = useState<RulesDraft>(() => { const kept = keptDrafts.get(dir); return kept ? mergeDraft(kept.mine, kept.was, draftOf(b)) : draftOf(b); });
  const seen = useRef(b);
  useEffect(() => {
    if (seen.current === b) return;
    const was = draftOf(seen.current);
    seen.current = b;
    setD((m) => mergeDraft(m, was, draftOf(b)));
  }, [b]);
  const dirty = isUnsaved(d, b);
  useEffect(() => { if (dirty) keptDrafts.set(dir, { mine: d, was: draftOf(seen.current) }); else keptDrafts.delete(dir); });
  const [filmLook, setFilmLook] = useState<FilmLook | null>(null);          // set up as Anime or 2D Cartoon when the film was made (or in Story): this tab starts from it
  useEffect(() => { api.film<FilmStatus>("status", dir).then((st) => setFilmLook(st.film_look ?? null)).catch(() => setFilmLook(null)); }, [dir, b]);
  const { rules, phil, style, fam, look, genre, princ, custom } = d;                  // fam: the kind of film; look: the exact one; genre: an optional feel on top
  const put = <K extends keyof RulesDraft>(k: K) => (v: RulesDraft[K] | ((old: RulesDraft[K]) => RulesDraft[K])) => setD((m) => ({ ...m, [k]: typeof v === "function" ? (v as (old: RulesDraft[K]) => RulesDraft[K])(m[k]) : v }));
  const setRules = put("rules"), setPhil = put("phil"), setStyle = put("style"), setFam = put("fam"), setLook = put("look"), setGenre = put("genre"), setPrinc = put("princ"), setCustom = put("custom");
  const sending = custom ? princ : null;
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const v = await onSave({ rules, philosophy: phil, style: { ...style, look, genre, references: style.references.map((r) => r.trim()).filter(Boolean), principles: sending } });
    setSaving(false);
    if (v) { keptDrafts.delete(dir); seen.current = v; setD({ ...draftOf(v), fam }); }          // shown as it was saved (the engine trims blank space)
  };
  const looks = b.families.find((f) => f.id === fam)?.looks ?? [];
  const picked = b.families.flatMap((f) => f.looks).find((l) => l.id === look);
  const toggle = (id: string) => { setCustom(true); setPrinc((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  return (
    <div className="cw-rules">
      {filmLook?.look && <p className="cw-note" role="status">{tr("This film is set up as")}{" "}<b>{filmLook.name} · {filmLook.look}</b>{tr(", so the style below starts from it and Cast, World and every picture inherit it. Change it in Story, under Kind of film.")}</p>}
      <div className="cw-helprow"><span className="dim">{tr("Stuck? Optional: let the writing helper suggest a visual style, the rules of the world and how the film is made, from your story. You choose what to use.")}</span>
        <button className="btn ghost sm" onClick={onHelp} disabled={helping}><I.Sparkle size={13} /> {helping ? tr("Writing…") : tr("Help me write this")}</button></div>
      <section>
        <h2>{tr("Visual style")}</h2>
        <p className="dim">{tr("The look affects characters, places, materials, light, camera and movement together, not just a phrase added to a prompt.")}</p>
        <div className="cw-fams" role="radiogroup" aria-label={tr("Kind of film")}>
          {b.families.map((f) => <button key={f.id} role="radio" aria-checked={fam === f.id} className={`cw-fam fam-${f.id} ${fam === f.id ? "on" : ""}`} onClick={() => setFam(f.id)}><b>{f.name}</b><span>{f.blurb}</span></button>)}
        </div>
        {fam && <div className="cw-looks" role="radiogroup" aria-label={tr("Look")}>
          {looks.map((l) => <button key={l.id} role="radio" aria-checked={look === l.id} className={look === l.id ? "on" : ""} title={l.description} onClick={() => { setLook(l.id); if (!custom) setPrinc(b.principles.filter((p) => p.default).map((p) => p.id)); }}><LookThumb id={l.id} /><span>{l.name}</span></button>)}
        </div>}
        {picked && <div className="cw-picked"><LookThumb key={picked.id} id={picked.id} /><p><b>{picked.name}.</b> {picked.description} <span className="dim">{tr("Its look is written into every picture and video prompt, and kept strong against anything that pulls the other way. The picture is an example of the treatment, not of your film, and a still can't show movement.")}</span></p></div>}
        <div className="cw-genre"><span className="dim">{tr("Genre feel, optional, layered on top of the look")}</span>
          <div className="cw-looks genres" role="radiogroup" aria-label={tr("Genre feel")}>
            <button role="radio" aria-checked={!genre} className={!genre ? "on none" : "none"} onClick={() => setGenre("")}><span>{tr("None")}</span></button>
            {b.genres.map((g) => <button key={g.id} role="radio" aria-checked={genre === g.id} className={genre === g.id ? "on" : ""} title={g.description} onClick={() => setGenre(g.id)}><LookThumb id={g.id} /><span>{g.name}</span></button>)}
          </div></div>
        <details className="cw-principles" open={fam !== "photoreal" && !!fam}>
          <summary>{tr("Animation principles")}{" "}<span className="dim">{custom ? tr("{n} of 12 on", { n: princ.length }) : tr("the style's own choice")}</span></summary>
          <p className="dim">{tr("The twelve principles the great animation studios work by. For each shot, the few that fit what happens in it are added to the prompt, so a jump gets anticipation and a flowing coat gets follow-through. Photorealistic films use only the ones that are also good acting and camera craft.")}</p>
          <div className="cw-pr">{b.principles.map((p) => <button key={p.id} className={`cw-prc ${princ.includes(p.id) ? "on" : ""} ${p.fits ? "" : "off"}`} aria-pressed={princ.includes(p.id)} onClick={() => toggle(p.id)} title={p.plain}>
            <span className="cw-prc-top"><PrincipleIcon id={p.id} /><b>{p.name}</b></span><span>{p.plain}</span></button>)}</div>
          {custom && <button className="link" onClick={() => { setCustom(false); setPrinc(b.principles.filter((p) => p.default).map((p) => p.id)); }}>{tr("Use the style's own choice")}</button>}
        </details>
        <label className="field"><span>{tr("What defines this look")}</span><textarea className="text-input" rows={2} value={style.traits} onChange={(e) => setStyle({ ...style, traits: e.target.value })} placeholder={tr("Materials, textures, how things move")} /></label>
        <label className="field"><span>{tr("References (one per line: a film, a painter, a link)")}</span><textarea className="text-input" rows={3} value={style.references.join("\n")}
          onChange={(e) => setStyle({ ...style, references: e.target.value.split("\n") })} placeholder={tr("Describe the qualities you want, not a film to copy")} /></label>
      </section>
      <section>
        <h2>{tr("World rules")}</h2>
        {RULES.map(([k, name, hint]) => <label key={k} className="field"><span>{name}</span><textarea className="text-input" rows={2} value={rules[k] ?? ""} placeholder={hint} onChange={(e) => setRules({ ...rules, [k]: e.target.value })} /></label>)}
      </section>
      <section>
        <h2>{tr("How the film is made")}</h2>
        <div className="cw-grid2">{PHILOSOPHY.map(([k, name]) => <label key={k} className="field"><span>{name}</span><textarea className="text-input" rows={2} value={phil[k] ?? ""} onChange={(e) => setPhil({ ...phil, [k]: e.target.value })} /></label>)}</div>
      </section>
      <div className="cw-save"><span className="dim">{saving ? tr("Saving…") : dirty ? tr("Unsaved changes") : tr("Saved · revision {rev}", { rev: b.rev })}</span>
        {dirty && !saving && <button className="link" onClick={() => { keptDrafts.delete(dir); setD(draftOf(b)); }}>{tr("Discard changes")}</button>}
        <button className="btn primary" disabled={!dirty || saving} onClick={() => void save()}>{tr("Save")}</button></div>
    </div>
  );
}

/** One character, place or prop: its words, its related states, and its pictures. */
function Editor({ openMaker, onMakerOpened, dir, rev, kind, item, media, run, onHelp, helping, onOpenSet, onPlan, onCheck, onReconstruct, tick, onTakenOut }: { openMaker: boolean; onMakerOpened: () => void; onTakenOut: () => void; onOpenSet: (id: string) => void; onPlan: (id: string) => void; onCheck: (id: string) => void; onReconstruct: () => void; tick: number; dir: string; rev: number; kind: Kind; item: Entry; media: string[]; run: (fn: () => Promise<BibleView>) => Promise<BibleView | null>; apply: (v: BibleView) => void; onHelp: () => void; helping: boolean }) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [viewing, setViewing] = useState<number | null>(null);
  const [making, setMaking] = useState(false);
  const [packaging, setPackaging] = useState(false);
  useEffect(() => { if (openMaker) { setMaking(true); onMakerOpened(); } }, [openMaker]);     // eslint-disable-line react-hooks/exhaustive-deps
  const root = useRef<HTMLDivElement>(null);
  const jump = (part: string) => {
    const el = root.current?.querySelector<HTMLElement>(`.${part}`);
    if (el instanceof HTMLDetailsElement) el.open = true;
    el?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const [gone, setGone] = useState<string[]>([]);
  const [bad, setBad] = useState<string[]>([]);                                       // pictures that could not be added, each with why
  const val = (k: string) => draft[k] ?? ((item as unknown as Record<string, string>)[k] ?? "");
  const spatial = (k: string) => draft[`sp:${k}`] ?? ((item as BibleEnvironment).spatial?.[k] ?? "");
  const sent = useRef<Record<string, string>>({});
  const change = (key: string, value: string) => (key.startsWith("sp:") ? { spatial: { [key.slice(3)]: value } } : { [key]: value });
  /** Save one field. What was typed stays on screen until the engine says it has it: a save that fails loses nothing and is tried again on the next leave. */
  const commit = (key: string) => {
    const value = draft[key];
    if (value === undefined) return;
    const forget = () => setDraft((now) => { if (now[key] !== value) return now; const { [key]: _x, ...rest } = now; return rest; });
    if (key === "name" && !value.trim()) { forget(); return; }                        // an emptied name goes back to what it was
    sent.current[key] = value;
    void run(() => api.bible("upsert", dir, { kind, item: { id: item.id, ...change(key, value) } })).then((v) => { if (v) forget(); else delete sent.current[key]; });
  };
  const commitSpatial = (k: string) => commit(`sp:${k}`);
  // Leaving this entry without leaving the field first (a shortcut, another screen) still saves what was typed.
  const unsent = useRef(draft);
  unsent.current = draft;
  const leaving = useRef(() => {});
  leaving.current = () => {
    for (const [key, value] of Object.entries(unsent.current)) {
      if (sent.current[key] === value || (key === "name" && !value.trim())) continue;
      sent.current[key] = value;
      void run(() => api.bible("upsert", dir, { kind, item: { id: item.id, ...change(key, value) } }));
    }
  };
  useEffect(() => () => leaving.current(), []);
  const field = (k: string, name: string, multi: boolean) => (
    <label className="field" key={k}><span>{name}</span>
      {multi ? <textarea className="text-input" rows={2} value={val(k)} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} onBlur={() => commit(k)} />
        : <input className="text-input" value={val(k)} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} onBlur={() => commit(k)} />}</label>);

  const addPicture = async () => {
    const f = await open({ multiple: true, filters: [{ name: "Pictures", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    const files = typeof f === "string" ? [f] : Array.isArray(f) ? f : [];
    if (!files.length) return;
    let bad: string[] = [];
    await run(async () => {
      let view: BibleView | null = null;
      bad = [];
      let first = !item.media.length;                                                // only the first picture of an empty entry is its master
      for (const file of files) {
        try { view = await api.bible("add_media", dir, { kind, id: item.id, file, label: tr("Reference"), media_kind: first ? "master" : "reference" }); first = false; }
        catch (e) { bad.push(`${file.split(/[\\/]/).pop()}: ${errorText(e)}`); }
      }
      return view ?? (await api.bible("get", dir));
    });
    setBad(bad);
  };
  const replacePicture = async (path: string) => {
    const f = await open({ multiple: false, filters: [{ name: "Pictures", extensions: ["png", "jpg", "jpeg", "webp"] }] });
    if (typeof f === "string") { await run(() => api.bible("replace_media", dir, { kind, id: item.id, path, file: f })); setGone((g) => g.filter((x) => x !== path)); }
  };
  const addState = async () => {
    const name = await askText("Name the state", kind === "character" ? "e.g. Age 8, Injured, In the red coat" : kind === "environment" ? "e.g. Night, Wrecked" : "e.g. Broken");
    if (name) await run(() => api.bible("add_state", dir, { kind, id: item.id, label: name }));
  };
  const remove = async () => {
    if (!(await ask(tr("Take “{name}” out of the Bible?\n\nIts pictures stop being sent with your shots. They stay in the film folder, and you can put it back.", { name: item.name }), { ok: tr("Take out") }))) return;
    if (await run(() => api.bible("remove", dir, { kind, id: item.id }))) onTakenOut();
  };

  return (
    <div className="cw-edit" ref={root}>
      <div className="cw-title"><input className="cw-name" value={val("name")} aria-label={tr("Name")} onChange={(e) => setDraft({ ...draft, name: e.target.value })} onBlur={() => commit("name")} />
        <span className="dim">{item.scenes.length ? tr("In scene{n} {n2}", { n: item.scenes.length === 1 ? "" : "s", n2: item.scenes.join(", ") }) : item.source === "story" ? tr("From the story") : tr("Added by you")}</span>
        <div style={{ flex: 1 }} /><button className="btn ghost sm" onClick={onHelp} disabled={helping} title={tr("Optional: the writing helper suggests details from your story. You choose what to use.")}><I.Sparkle size={13} /> {helping ? tr("Writing…") : tr("Help me write")}</button>
        <button className="link" onClick={remove}>{tr("Take out")}</button></div>

      {kind === "character" && <nav className="cw-jump" aria-label={tr("Parts of {name}", { name: item.name })}>
        {([["cw-pics", "Pictures"], ["cw-fields", "Details"], ["sh", "Shape"], ["cw-wardrobe", "Wardrobe"], ["cw-states", "States"]] as const).map(([c, n]) => <button key={c} type="button" onClick={() => jump(c)}>{n}</button>)}
      </nav>}

      <section className="cw-pics">
        <div className="cw-picshead"><h3>{tr("Pictures")}</h3>
          <button type="button" className="btn sm cw-makepic" onClick={() => setMaking(true)}><I.Sparkle size={13} />{" "}{tr("Create a picture…")}</button>
          {kind === "character" && <button type="button" className="btn sm cw-makepic" disabled={!item.media.length} title={item.media.length ? tr("Approve a master picture, then make and approve turnaround, expression and pose panels") : tr("Add or make a picture first: the package is drawn from it")} onClick={() => setPackaging(true)}>{tr("Reference package…")}</button>}</div>
        <div className="cw-media">
          {item.media.map((m, i) => (
            <figure key={m.path}>{gone.includes(m.path)
              ? <div className="cw-gone" role="img" aria-label={tr("{label}: the picture can't be shown", { label: m.label })}><I.ImageIcon size={18} /><span>{tr("This picture can't be shown. Use replace to choose it again.")}</span></div>
              : <button type="button" className="cw-pic" onClick={() => setViewing(i)} title={tr("See the whole picture, large")}><img src={api.mediaUrl(`${dir}/${m.path}`)} alt={m.label} onError={() => setGone((g) => [...g, m.path])} /></button>}
              <figcaption><select className="cw-pickind" aria-label={tr("What this picture shows")} value={m.kind} onChange={(e) => void run(() => api.bible("update_media", dir, { kind, id: item.id, path: m.path, media_kind: e.target.value }))}>
                  {media.map((k) => <option key={k} value={k}>{k === "master" ? tr("Master sheet") : k}</option>)}</select>
                {(m.moment || m.board) && <span className="cw-picuse dim" title={m.board ? tr("Several views in one picture: shots are given it only when there is nothing else") : tr("Given only to the shots whose words name it")}>{m.board ? tr("to look at") : tr("shots that say “{n}”", { n: m.label.toLowerCase() })}</span>}
                <button className="link" onClick={() => void replacePicture(m.path)} title={tr("Choose another picture to take its place")}>{tr("replace")}</button>
                <button className="link" onClick={() => run(() => api.bible("remove_media", dir, { kind, id: item.id, path: m.path }))}>{tr("remove")}</button></figcaption></figure>))}
          <button className="cw-addpic" onClick={addPicture}>{tr("+ Add pictures…")}</button>
        </div>
        {packaging && <RefPackage dir={dir} entry={item} onClose={() => setPackaging(false)} onChanged={() => void run(() => api.bible("get", dir))} />}
        {making && <PictureSheet dir={dir} kind={kind} entry={item} rev={rev} onClose={() => setMaking(false)} onUsed={() => void run(() => api.bible("get", dir))} />}
        {viewing !== null && <PictureViewer at={viewing} onClose={() => setViewing(null)} pictures={item.media.map((m) => ({ src: api.mediaUrl(`${dir}/${m.path}`), title: `${item.name} · ${m.label}`, note: m.kind === "master" ? tr("Master sheet") : m.kind }))} />}
        {bad.length > 0 && <div className="error-text" role="alert">{bad.length === 1 ? tr("A picture wasn't added.") : tr("{n} pictures weren't added.", { n: bad.length })}<ul>{bad.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        {item.media.length === 0 && <p className="dim">{kind === "character" ? tr("Bring your own artwork or reference sheets (front, three-quarter, side, back, expressions; the first one is the master), or create a picture from their details and shape.") : tr(kind === "environment" ? "Create a picture from the place’s description, or bring your own, so every shot can match it." : "Create a picture from the prop’s description, or bring your own, so every shot can match it.")}</p>}
      </section>

      {kind === "environment" && <PlaceSet dir={dir} place={item.id} name={item.name} pictures={item.media.length} onOpenSet={onOpenSet} onPlan={onPlan} onCheck={onCheck} onReconstruct={onReconstruct} refresh={tick} />}
      {kind === "character" && <div className="cw-fields">{CHAR_FIELDS.map(([k, n, m]) => field(k, n, m))}</div>}
      {kind === "character" && <ShapeSection id={item.id} name={item.name} saved={(item as BibleCharacter).shape?.profile} onSave={(s) => void run(() => api.bible("set_shape", dir, { id: item.id, ...s }))} />}
      {kind === "environment" && <>
        {field("description", "What it is", true)}{field("notes", "Notes", true)}
        <details className="cw-spatial" open={SPATIAL.some(([k]) => spatial(k))}><summary>{tr("Layout, so the place doesn't change between shots")}</summary>
          <div className="cw-grid2">{SPATIAL.map(([k, n]) => <label className="field" key={k}><span>{n}</span>
            <textarea className="text-input" rows={2} value={spatial(k)} onChange={(e) => setDraft({ ...draft, [`sp:${k}`]: e.target.value })} onBlur={() => commitSpatial(k)} /></label>)}</div></details></>}
      {kind === "prop" && <><div className="cw-hinted">{field("description", "What it looks like", true)}<p className="dim">{tr("Written into the prompts of the shots that name this prop, so it looks the same each time.")}</p></div>{field("notes", "Notes", true)}</>}

      {kind === "character" && <section className="cw-wardrobe"><h3>{tr("Wardrobe")}</h3>
        {(item as BibleCharacter).wardrobe.length === 0 ? <p className="dim">{tr("No outfits yet.")}</p> : <ul>{(item as BibleCharacter).wardrobe.map((w, i) => <li key={w.id}><b>{w.name}</b> <span className="dim">{w.notes}</span>
          {i === 0 ? <span className="dim">{" "}{tr("· worn: written into prompts")}</span> : <button className="link" aria-label={tr("Wear {name}", { name: w.name })} onClick={() => void run(() => api.bible("wear", dir, { id: item.id, outfit: w.id }))}>{tr("wear this")}</button>}
          <button className="link" aria-label={tr("Remove the outfit {name}", { name: w.name })} onClick={() => void run(() => api.bible("remove_wardrobe", dir, { id: item.id, outfit: w.id }))}>{tr("remove")}</button></li>)}</ul>}
        <button className="btn ghost sm" onClick={async () => { const n = await askText("Name the outfit", "e.g. Red coat"); if (n) await run(() => api.bible("add_wardrobe", dir, { id: item.id, name: n })); }}>{tr("+ Add an outfit")}</button></section>}

      <section className="cw-states"><h3>{tr("States")}{" "}<span className="dim">{tr("the same")}{" "}{kind === "environment" ? tr("place") : kind}{" "}{tr("at another time or in another condition")}</span></h3>
        <ul>{item.states.map((s) => <li key={s.id}><b>{s.label}</b>{s.age && <span className="dim">{tr(" · age {age}", { age: s.age })}</span>}{s.notes && <span className="dim"> · {s.notes}</span>}
          {item.states.length > 1 && <button className="link" onClick={() => run(() => api.bible("remove_state", dir, { kind, id: item.id, state: s.id }))}>{tr("remove")}</button>}</li>)}</ul>
        <button className="btn ghost sm" onClick={addState}>{tr("+ Add a state")}</button></section>
    </div>
  );
}
