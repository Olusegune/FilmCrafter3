import { t as tr } from "./i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { api, AUTO_IMAGE_MODEL, errorText, type BibleCharacter, type BibleMedia, type CatalogItem, type CharPictures, type CharPicturePeople, type CharPictureEstimate, type KeyStatus } from "./api";
import { ModelPicker } from "./ModelPicker";
import { PictureViewer, type ViewPicture } from "./PictureViewer";
import { levelLabel, presetById, readTraits } from "./shape/shapePresets";
import { ask } from "./ask";
import * as I from "./icons";
import { FIRST_VIEW, MISSING_VIEWS, namedThings, PICTURE_VIEWS, viewById, type PictureKind } from "./pictureViews";

const PROVIDERS = [["kie", "Kie.ai"], ["fal", "fal.ai"], ["google", "Google"], ["openai", "OpenAI"], ["byteplus", "BytePlus"]] as const;
const STATE: Record<string, string> = { queued: "Waiting", submitting: "Sending…", submitted: "Making…", ready: "Ready", failed: "Failed", uncertain: tr("Check provider") };
const ACTIVE = ["queued", "submitting", "submitted"];

type Made = CharPictures["pictures"][number];

const price = (e: CharPictureEstimate) => e.usd != null ? `about $${e.usd.toFixed(2)}${e.kie_credits_est ? ` (${e.kie_credits_est} Kie credits)` : ""}` : "a price this model doesn't publish";
const viewName = (p: Made) => p.label ?? viewById("character", p.view)?.label ?? "Picture";
const modelName = (e: CharPictureEstimate) => e.uses?.[0]?.title ?? e.title;

/** The shape in a few words: the presets that are on, each with its strength. The full wording is under "What the model is asked". */
export function shapeTags(ch: BibleCharacter): string[] {
  if (!ch.shape?.words) return [];
  const profile = (ch.shape.profile ?? {}) as { traits?: unknown; notes?: unknown };
  const tags = readTraits(profile.traits).flatMap((t) => { const p = presetById(t.id); return p ? [t.level === 2 ? p.label : `${p.label} · ${levelLabel[t.level].toLowerCase()}`] : []; });
  if (typeof profile.notes === "string" && profile.notes.trim()) tags.push("Your own direction");
  return tags.length ? tags : [tr("Custom proportions")];
}

/** Which provider and model to use, and what each provider offers. */
export function usePictureModel() {
  const [provider, setProvider] = useState<string>("kie");
  const [model, setModel] = useState(AUTO_IMAGE_MODEL.kie);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [keys, setKeys] = useState<KeyStatus | null>(null);
  useEffect(() => { api.keyStatus().then(setKeys).catch(() => {}); }, []);
  useEffect(() => {
    let alive = true;
    setCatalog([]);
    api.renderCatalog(provider, "image").then((c) => alive && setCatalog(c)).catch(() => {});
    return () => { alive = false; };
  }, [provider]);
  const noKey = !!(keys && !keys[provider as keyof KeyStatus]);
  const providerName = PROVIDERS.find((p) => p[0] === provider)?.[1];
  return { provider, model, setModel, catalog, keys, noKey, providerName,
    pick: (p: string) => { setProvider(p); setModel(AUTO_IMAGE_MODEL[p]); },
    refresh: async () => setCatalog(await api.renderCatalog(provider, "image", true)) };
}

/** The provider buttons and the model list. What is marked as chosen is the model that will really make the picture: an editing model with no picture to edit gives way to its text-to-image version. */
export function ModelChoice({ m, est }: { m: ReturnType<typeof usePictureModel>; est: { uses?: { model: string; title: string }[] } | null }) {
  const runs = est?.uses?.length === 1 ? est.uses[0] : null;
  const shown = runs?.model ?? m.model;
  let catalog = m.catalog;
  if (runs && runs.model !== m.model && catalog.length) {
    const found = catalog.find((c) => c.model === runs.model);
    const first: CatalogItem = { ...(found ?? { provider: m.provider, model: runs.model, category: "image", title: runs.title }), sees: undefined, rec: -1 };
    catalog = [first, ...catalog.filter((c) => c.model !== runs.model)];
  }
  return (
    <>
      <div className="seg" role="group" aria-label={tr("Image provider")}>
        {PROVIDERS.map(([p, label]) => <button key={p} className={m.provider === p ? "on" : ""} aria-pressed={m.provider === p} onClick={() => m.pick(p)}>
          {label}{m.keys && !m.keys[p as keyof KeyStatus] && <span className="dim">{" "}{tr("· no key")}</span>}</button>)}
      </div>
      <ModelPicker catalog={catalog} value={shown} onChange={m.setModel} label={tr("Image model")} onRefresh={m.refresh} />
    </>
  );
}

/** The price of exactly what is on screen, asked again whenever the request changes (`also` is anything else that changes what would be made). */
function useEstimate(dir: string, request: Record<string, unknown>, model: string, also: string) {
  const [est, setEst] = useState<CharPictureEstimate | null>(null);
  const [priceErr, setPriceErr] = useState("");
  const asked = JSON.stringify([request, also]);
  const latest = useRef(asked);
  latest.current = asked;
  useEffect(() => {
    setEst(null); setPriceErr("");
    if (!model) return;
    api.charPicture<CharPictureEstimate>(dir, "estimate", request)
      .then((e) => { if (latest.current === asked) setEst(e); })
      .catch((e) => { if (latest.current === asked) setPriceErr(errorText(e)); });
  }, [dir, asked]);                                                     // eslint-disable-line react-hooks/exhaustive-deps
  return { est, priceErr };
}

/** While something is being made, look again every few seconds. */
function usePoll(working: boolean, load: () => Promise<void>) {
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => { load().catch(() => {}); }, 3000);
    return () => clearInterval(t);
  }, [working, load]);
}

const viewable = (dir: string, who: string, p: Made): ViewPicture => ({ src: api.mediaUrl(`${dir}/${p.output}`), title: `${who} · ${viewName(p)}`, note: p.used ? tr("Added to the pictures") : tr("Not used yet") });

function PictureCard({ dir, who, p, onOpen, onUse, onDiscard }: { dir: string; who: string; p: Made; onOpen: () => void; onUse: () => void; onDiscard: () => void }) {
  return (
    <div className={`rg-card ${p.used ? "used" : ""}`}>
      {p.output ? <button type="button" className="cp-open" onClick={onOpen} title={tr("See it large")}><img src={api.mediaUrl(`${dir}/${p.output}`)} alt={`${who}, ${viewName(p)}`} loading="lazy" /></button>
        : <div className="rg-wait">{ACTIVE.includes(p.state) ? <span className="spin" /> : <I.Alert size={16} />}</div>}
      <div className="rg-meta"><b>{viewName(p)}</b>
        <span className="dim">{p.used ? tr("Added to the pictures") : STATE[p.state] ?? p.state}{p.cost ? ` · ${p.cost}${p.cost_unit === "credits" ? tr(" credits") : ""}` : ""}</span>
        {p.old_shape && <span className="dim">{tr("Made with an earlier shape")}</span>}
        {p.error && <span className="error-text">{p.error}</span>}</div>
      <div className="rg-actions">
        {p.state === "ready" && !p.used && <button className="btn sm primary" onClick={onUse}>{tr("Use this")}</button>}
        {!ACTIVE.includes(p.state) && !p.used && <button className="btn sm ghost" onClick={onDiscard}>{tr("Discard")}</button>}
      </div>
    </div>
  );
}

const ViewSeg = ({ kind, ids, on, toggle }: { kind: PictureKind; ids: string[]; on: string[]; toggle: (v: string) => void }) => (
  <div className="seg" role="group" aria-label={tr("Kind of picture")}>
    {ids.map((v) => <button key={v} type="button" className={on.includes(v) ? "on" : ""} aria-pressed={on.includes(v)} onClick={() => toggle(v)}>{viewById(kind, v)?.label}</button>)}
  </div>
);

export type PictureEntry = { id: string; name: string; media: BibleMedia[]; shape?: BibleCharacter["shape"]; wardrobe?: BibleCharacter["wardrobe"] };

const WORDS: Record<PictureKind, { sub: string; keep: string; note: string; none: string }> = {
  character: { sub: tr("Made from their details, the outfit they wear, the film's look and their body and face shape."), keep: tr("Keep who they are from their current picture (face, hair, colours, outfit)"), note: tr("Warmer smile, hair tied back…"),
    none: tr("Make and use a character sheet first: poses, expressions and other views are then made from it, so they are the same person.") },
  environment: { sub: tr("Made from what the place is, its layout and the film's look."), keep: tr("Keep it the same place as its current picture (architecture, materials, colours)"), note: tr("Warmer light, more plants…"),
    none: tr("Make and use the wide view first: the other angles are then made from it, so they show the same place.") },
  prop: { sub: tr("Made from what the object looks like and the film's look."), keep: tr("Keep it the same object as its current picture"), note: tr("More worn, brass instead of steel…"),
    none: tr("Make and use the main view first: the other views are then made from it, so they show the same object.") },
};

/**
 * Make pictures of one character, place or prop on any picture model. The price is shown and confirmed before anything is sent, and a finished picture changes nothing until it is
 * chosen. `rev` is the Bible's revision: a change saved while this is open is priced and described again.
 */
export function PictureSheet({ dir, kind, entry, rev, onClose, onUsed }: { dir: string; kind: PictureKind; entry: PictureEntry; rev: number; onClose: () => void; onUsed: () => void }) {
  const m = usePictureModel();
  const [views, setViews] = useState<string[]>([entry.media.length ? (kind === "character" ? "sheet" : "reverse") : FIRST_VIEW[kind]]);
  const [several, setSeveral] = useState(false);
  const [keep, setKeep] = useState(true);
  const [note, setNote] = useState("");
  const [said, setSaid] = useState("");                  // the note as last left, so a price is not asked for on every key
  const [what, setWhat] = useState<Record<string, string>>({});
  const [whatSaid, setWhatSaid] = useState<Record<string, string>>({});
  const [st, setSt] = useState<CharPictures | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [comparing, setComparing] = useState(false);
  const id = entry.id;
  const base: Record<string, unknown> = kind === "character" ? { id } : { kind, id };
  const key = JSON.stringify(base);

  const load = useCallback(async () => setSt(await api.charPicture<CharPictures>(dir, "status", JSON.parse(key))), [dir, key]);
  useEffect(() => { load().catch((e) => setErr(errorText(e))); }, [load]);
  const working = st?.working ?? false;
  usePoll(working, load);

  const chosen = PICTURE_VIEWS[kind].filter((v) => views.includes(v.id));
  const asking = chosen.filter((v) => v.what);
  const unsaid = chosen.find((v) => v.what === "list" && !namedThings(whatSaid[v.id] ?? "").length);
  const typing = note.trim() !== said || asking.some((v) => (what[v.id] ?? "").trim() !== (whatSaid[v.id] ?? ""));
  const words = Object.fromEntries(asking.map((v) => [v.id, whatSaid[v.id] ?? ""]));
  const request = { ...base, ...(views.length === 1 ? { view: views[0] } : { views: chosen.map((v) => v.id) }), ...(asking.length ? { what: words } : {}), keep_face: keep, note: said, provider: m.provider, model: m.model };
  const { est, priceErr } = useEstimate(dir, request, unsaid ? "" : m.model, String(rev));
  const count = est?.count ?? 1;

  const toggle = (v: string) => setViews((now) => !several ? [v] : now.includes(v) ? (now.length > 1 ? now.filter((x) => x !== v) : now) : [...now, v]);
  const sayWhat = (v: string, value: string) => { setWhat((w) => ({ ...w, [v]: value })); setWhatSaid((w) => ({ ...w, [v]: value.trim() })); };
  const addIdea = (v: string, idea: string) => sayWhat(v, namedThings(`${what[v] ?? ""},${idea}`).join(", "));

  const make = async () => {
    if (!est) return;
    const title = count === 1 ? `Make a picture of ${entry.name}` : `Make ${count} pictures of ${entry.name}`;
    const list = count > 1 && est.pictures ? `\n\n${est.pictures.join("\n")}` : "";
    const ok = await ask(`${title} with ${modelName(est)} on ${m.providerName}?${list}\n\nPrice${count > 1 ? " for all" : ""}: ${price(est)}.${est.basis ? `\n${est.basis}.` : ""}\n\nNothing is sent until you press Make. You choose whether to use the result.`, { ok: count === 1 ? tr("Make it") : tr("Make them") });
    if (!ok) return;
    setBusy(true); setErr("");
    try { setSt(await api.charPicture<CharPictures>(dir, "queue", { ...request, confirmed: true })); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const act = async (action: "use" | "discard", job: string) => {
    setErr("");
    try { setSt(await api.charPicture<CharPictures>(dir, action, { ...base, job })); if (action === "use") onUsed(); }
    catch (e) { setErr(errorText(e)); }
  };

  const tags = kind === "character" ? shapeTags(entry as unknown as BibleCharacter) : [];
  const pictures = st?.pictures ?? [];
  const finished = pictures.filter((p) => p.output);
  const card = (p: Made) => <PictureCard key={p.job} dir={dir} who={entry.name} p={p} onOpen={() => setViewing(finished.findIndex((x) => x.job === p.job))} onUse={() => void act("use", p.job)} onDiscard={() => void act("discard", p.job)} />;
  return (
    <>
      <Sheet label={tr("Make a picture of {name}", { name: entry.name })} className="library-sheet cp-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>{tr("Make a picture of {name}", { name: entry.name })}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
        <p className="sub">{WORDS[kind].sub}{" "}{tr("A main view becomes the master picture; the others are added beside it.")}</p>
        {kind === "character" && (tags.length ? <div className="cp-tags" aria-label={tr("Shape on")}><b>{tr("Shape on")}</b>{tags.map((t) => <span key={t}>{t}</span>)}</div>
          : <p className="cp-shape dim">{tr("Natural shape. Choose presets under Shape to lengthen, widen or exaggerate.")}</p>)}

        <ViewSeg kind={kind} ids={PICTURE_VIEWS[kind].map((v) => v.id)} on={views} toggle={toggle} />
        <label className="cp-keep"><input type="checkbox" checked={several} onChange={(e) => { setSeveral(e.target.checked); if (!e.target.checked) setViews((v) => v.slice(0, 1)); }} />{" "}{tr("Choose several kinds at once, under one price")}</label>
        {!entry.media.length && views.some((v) => v !== FIRST_VIEW[kind]) && <p className="cp-hint" role="note">{WORDS[kind].none}</p>}
        {kind === "environment" && !!entry.media.length && views.some((v) => ["reverse", "left", "right", "high"].includes(v)) && <p className="dim cp-angles">{tr("New camera positions are hard for picture models. If a view barely moves, try a stronger model such as Nano Banana Pro or GPT Image.")}</p>}
        {asking.map((v) => {
          const ideas = v.id === "outfit" ? (entry.wardrobe ?? []).map((w) => w.name) : v.ideas ?? [];
          return (
            <div key={v.id} className="cp-what">
              <label className="field"><span>{v.ask}{v.what === "list" ? tr(" (separate several with commas: one picture each)") : ""}</span>
                <input className="text-input" maxLength={320} value={what[v.id] ?? ""} placeholder={v.example} onChange={(e) => setWhat({ ...what, [v.id]: e.target.value })}
                  onBlur={() => setWhatSaid((w) => ({ ...w, [v.id]: (what[v.id] ?? "").trim() }))} onKeyDown={(e) => { if (e.key === "Enter") setWhatSaid((w) => ({ ...w, [v.id]: (what[v.id] ?? "").trim() })); }} /></label>
              {!!ideas.length && <div className="cp-ideas">{ideas.map((x) => <button key={x} type="button" className="btn sm ghost" onClick={() => addIdea(v.id, x)}>+ {x}</button>)}</div>}
            </div>);
        })}
        {entry.media.length > 0 && <label className="cp-keep"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> {WORDS[kind].keep}</label>}
        <label className="field"><span>{tr("Anything to change this time (optional)")}</span>
          <input className="text-input" maxLength={300} value={note} placeholder={WORDS[kind].note} onChange={(e) => setNote(e.target.value)} onBlur={() => setSaid(note.trim())} onKeyDown={(e) => { if (e.key === "Enter") setSaid(note.trim()); }} /></label>

        <ModelChoice m={m} est={est} />
        {est && <details className="cp-prompt"><summary>{tr("What the model is asked")}{count > 1 ? tr(" (the first of them)") : ""}</summary><p>{est.prompt}</p></details>}
        {priceErr && <p className="error-text" role="alert">{priceErr}</p>}
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="sheet-actions">
          <span className="dim">{unsaid ? tr("Say {n} to see the price.", { n: (unsaid.ask ?? "what").toLowerCase() }) : est ? `${price(est)}${count > 1 ? tr(" for {count} pictures", { count }) : ""}` : priceErr ? "" : tr("Working out the price…")}</span>
          <div style={{ flex: 1 }} />
          <button className="btn primary" disabled={!est || !!unsaid || busy || working || m.noKey || typing} onClick={() => void make()}>{busy ? tr("Sending…") : working ? tr("Making…") : count > 1 ? tr("Make {count} pictures…", { count: count }) : tr("Make the picture…")}</button>
        </div>
        {m.noKey && <p className="dim">{tr("Add your {providerName} key in Settings to use it.", { providerName: m.providerName })}</p>}

        {!!pictures.length && <div className="cp-made">
          <div className="cp-madehead"><h4>{tr("Pictures made")}</h4>{finished.length > 1 && <button type="button" className="btn sm" onClick={() => setComparing(true)}>{tr("Compare side by side")}</button>}</div>
          <div className="rg-grid cp-grid">{pictures.map(card)}</div></div>}
        <p className="dim cp-foot">{kind === "character" ? tr("While a shape is on, shots are given the pictures made for that shape; expressions, poses and outfits go to the shots whose words fit their names.") : tr("Views go to every shot that uses it. A close detail or another time or state goes only to the shots whose words name it. Sheets of several views are for you to look at.")}{" "}{tr("Your other pictures are kept. Keyframes and video already made don't change: make them again to see a new picture.")}</p>
      </Sheet>
      {comparing && <Sheet label={tr("Compare pictures of {name}", { name: entry.name })} className="pv-sheet cp-compare" onDismiss={() => setComparing(false)}>
        <div className="pv-head"><h2>{tr("Compare pictures of {name}", { name: entry.name })}</h2><div style={{ flex: 1 }} /><button className="btn sm" onClick={() => setComparing(false)}>{tr("Close")}</button></div>
        <div className="cp-side">{finished.map(card)}</div>
      </Sheet>}
      {viewing !== null && <PictureViewer at={viewing} onClose={() => setViewing(null)} pictures={finished.map((p) => viewable(dir, entry.name, p))} />}
    </>
  );
}

/** The same, for a character. */
export function CharacterPictureSheet({ character, ...rest }: { dir: string; character: BibleCharacter; rev: number; onClose: () => void; onUsed: () => void }) {
  return <PictureSheet {...rest} kind="character" entry={character} />;
}

export const MANY: Record<PictureKind, [string, string]> = { character: ["person", "people"], environment: ["place", "places"], prop: ["prop", "props"] };

/** Pictures for every character, place or prop that has none, under one price and one yes. Each result still changes nothing until it is chosen. */
export function MissingPicturesSheet({ dir, kind = "character", ids, rev, onClose, onUsed }: { dir: string; kind?: PictureKind; ids: string[]; rev: number; onClose: () => void; onUsed: () => void }) {
  const m = usePictureModel();
  const [view, setView] = useState<string>(FIRST_VIEW[kind]);
  const [st, setSt] = useState<CharPicturePeople | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<ViewPicture | null>(null);
  const [who] = useState(ids);                           // the ones this was opened for stay listed, also after one of them gets a picture
  const base: Record<string, unknown> = kind === "character" ? {} : { kind };

  const load = useCallback(async () => setSt(await api.charPicture<CharPicturePeople>(dir, "status", { ...(kind === "character" ? {} : { kind }), ids: who })), [dir, kind, who]);
  useEffect(() => { load().catch((e) => setErr(errorText(e))); }, [load]);
  usePoll(st?.working ?? false, load);

  const request = { ...base, ids: who, view, provider: m.provider, model: m.model };
  const states = (st?.people ?? []).map((p) => p.pictures.map((x) => `${x.job}:${x.state}:${x.used}`).join()).join("|");
  const { est, priceErr } = useEstimate(dir, request, m.model, `${rev}|${states}`);
  const count = est?.count ?? 0;
  const many = `${count} picture${count === 1 ? "" : "s"}`;

  const make = async () => {
    if (!est || !count) return;
    const names = (est.people ?? []).map((p) => p.name).join(", ");
    const ok = await ask(tr("Make {many} with {n} on {providerName}?\n\nFor: {names}.\nPrice for all: {n2}.{n3}\n\nNothing is sent until you press Make. You choose which results to use.", { many: many, n: modelName(est), providerName: m.providerName, names: names, n2: price(est), n3: est.basis ? `\n${est.basis}.` : "" }), { ok: tr("Make them") });
    if (!ok) return;
    setBusy(true); setErr("");
    try { setSt(await api.charPicture<CharPicturePeople>(dir, "queue", { ...request, confirmed: true })); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const act = async (action: "use" | "discard", id: string, job: string) => {
    setErr("");
    try { await api.charPicture(dir, action, { ...base, id, job }); await load(); if (action === "use") onUsed(); }
    catch (e) { setErr(errorText(e)); }
  };

  return (
    <>
      <Sheet label={tr("Make the missing pictures")} className="library-sheet cp-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>{tr("Make the missing pictures")}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
        <p className="sub">{tr("One picture for each")}{" "}{MANY[kind][0]}{" "}{tr("without one, from what is written about")}{" "}{kind === "character" ? tr("them") : tr("it")}{" "}{tr("and the film's look. One price for all of them; each changes nothing until you choose it.")}</p>
        {MISSING_VIEWS[kind].length > 1 && <ViewSeg kind={kind} ids={MISSING_VIEWS[kind]} on={[view]} toggle={setView} />}
        <ModelChoice m={m} est={est} />
        {priceErr && <p className="error-text" role="alert">{priceErr}</p>}
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="sheet-actions">
          <span className="dim">{est ? (count ? tr("{n} for {many}", { n: price(est), many: many }) : tr("Nothing left to make: choose from the pictures below.")) : priceErr ? "" : tr("Working out the price…")}</span>
          <div style={{ flex: 1 }} />
          <button className="btn primary" disabled={!est || !count || busy || m.noKey} onClick={() => void make()}>{busy ? tr("Sending…") : count ? tr("Make {many}…", { many: many }) : tr("Make pictures…")}</button>
        </div>
        {m.noKey && <p className="dim">{tr("Add your {providerName} key in Settings to use it.", { providerName: m.providerName })}</p>}
        <div className="rg-grid cp-grid">{(st?.people ?? []).map((person) => {
          const p = person.pictures[0];
          return (
            <section key={person.id} className="cp-person" aria-label={person.name}><h4>{person.name}</h4>
              {p ? <PictureCard dir={dir} who={person.name} p={p} onOpen={() => setViewing(viewable(dir, person.name, p))} onUse={() => void act("use", person.id, p.job)} onDiscard={() => void act("discard", person.id, p.job)} />
                : <p className="dim">{tr("No picture yet.")}</p>}
            </section>);
        })}</div>
      </Sheet>
      {viewing && <PictureViewer at={0} onClose={() => setViewing(null)} pictures={[viewing]} />}
    </>
  );
}
