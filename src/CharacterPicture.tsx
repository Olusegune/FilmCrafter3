import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { api, AUTO_IMAGE_MODEL, errorText, type BibleCharacter, type CatalogItem, type CharPictures, type CharPicturePeople, type CharPictureEstimate, type KeyStatus } from "./api";
import { ModelPicker } from "./ModelPicker";
import { PictureViewer, type ViewPicture } from "./PictureViewer";
import { levelLabel, presetById, readTraits } from "./shape/shapePresets";
import { ask } from "./ask";
import * as I from "./icons";

const PROVIDERS = [["kie", "Kie.ai"], ["fal", "fal.ai"], ["google", "Google"], ["openai", "OpenAI"], ["byteplus", "BytePlus"]] as const;
const VIEWS = [["sheet", "Character sheet"], ["full", "Full body"], ["face", "Face close-up"]] as const;
const STATE: Record<string, string> = { queued: "Waiting", submitting: "Sending…", submitted: "Making…", ready: "Ready", failed: "Failed", uncertain: "Check provider" };
const ACTIVE = ["queued", "submitting", "submitted"];

type Made = CharPictures["pictures"][number];

const price = (e: CharPictureEstimate) => e.usd != null ? `about $${e.usd.toFixed(2)}${e.kie_credits_est ? ` (${e.kie_credits_est} Kie credits)` : ""}` : "a price this model doesn't publish";
const viewName = (v: string) => VIEWS.find((x) => x[0] === v)?.[1] ?? "Picture";
const modelName = (e: CharPictureEstimate) => e.uses?.[0]?.title ?? e.title;

/** The shape in a few words: the presets that are on, each with its strength. The full wording is under "What the model is asked". */
export function shapeTags(ch: BibleCharacter): string[] {
  if (!ch.shape?.words) return [];
  const profile = (ch.shape.profile ?? {}) as { traits?: unknown; notes?: unknown };
  const tags = readTraits(profile.traits).flatMap((t) => { const p = presetById(t.id); return p ? [t.level === 2 ? p.label : `${p.label} · ${levelLabel[t.level].toLowerCase()}`] : []; });
  if (typeof profile.notes === "string" && profile.notes.trim()) tags.push("Your own direction");
  return tags.length ? tags : ["Custom proportions"];
}

/** Which provider and model to use, and what each provider offers. */
function usePictureModel() {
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
function ModelChoice({ m, est }: { m: ReturnType<typeof usePictureModel>; est: CharPictureEstimate | null }) {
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
      <div className="seg" role="group" aria-label="Image provider">
        {PROVIDERS.map(([p, label]) => <button key={p} className={m.provider === p ? "on" : ""} aria-pressed={m.provider === p} onClick={() => m.pick(p)}>
          {label}{m.keys && !m.keys[p as keyof KeyStatus] && <span className="dim"> · no key</span>}</button>)}
      </div>
      <ModelPicker catalog={catalog} value={shown} onChange={m.setModel} label="Image model" onRefresh={m.refresh} />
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

const viewable = (dir: string, who: string, p: Made): ViewPicture => ({ src: api.mediaUrl(`${dir}/${p.output}`), title: `${who} · ${viewName(p.view)}`, note: p.used ? "Added to their pictures" : "Not used yet" });

function PictureCard({ dir, who, p, onOpen, onUse, onDiscard }: { dir: string; who: string; p: Made; onOpen: () => void; onUse: () => void; onDiscard: () => void }) {
  return (
    <div className={`rg-card ${p.used ? "used" : ""}`}>
      {p.output ? <button type="button" className="cp-open" onClick={onOpen} title="See it large"><img src={api.mediaUrl(`${dir}/${p.output}`)} alt={`${who}, ${viewName(p.view)}`} loading="lazy" /></button>
        : <div className="rg-wait">{ACTIVE.includes(p.state) ? <span className="spin" /> : <I.Alert size={16} />}</div>}
      <div className="rg-meta"><b>{viewName(p.view)}</b>
        <span className="dim">{p.used ? "Added to their pictures" : STATE[p.state] ?? p.state}{p.cost ? ` · ${p.cost}${p.cost_unit === "credits" ? " credits" : ""}` : ""}</span>
        {p.old_shape && <span className="dim">Made with an earlier shape</span>}
        {p.error && <span className="error-text">{p.error}</span>}</div>
      <div className="rg-actions">
        {p.state === "ready" && !p.used && <button className="btn sm primary" onClick={onUse}>Use this</button>}
        {!ACTIVE.includes(p.state) && !p.used && <button className="btn sm ghost" onClick={onDiscard}>Discard</button>}
      </div>
    </div>
  );
}

const ViewSeg = ({ view, setView }: { view: string; setView: (v: string) => void }) => (
  <div className="seg" role="group" aria-label="Kind of picture">
    {VIEWS.map(([v, label]) => <button key={v} className={view === v ? "on" : ""} aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}
  </div>
);

/**
 * Make a picture of one character on any picture model, from their words, outfit, the film's look and their body and face shape. The price is shown and confirmed before anything is
 * sent, and a finished picture changes nothing until it is chosen. `rev` is the Bible's revision: a change saved while this is open is priced and described again.
 */
export function CharacterPictureSheet({ dir, character, rev, onClose, onUsed }: { dir: string; character: BibleCharacter; rev: number; onClose: () => void; onUsed: () => void }) {
  const m = usePictureModel();
  const [view, setView] = useState<string>("sheet");
  const [keepFace, setKeepFace] = useState(true);
  const [note, setNote] = useState("");
  const [said, setSaid] = useState("");                  // the note as last left, so a price is not asked for on every key
  const [st, setSt] = useState<CharPictures | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const [comparing, setComparing] = useState(false);
  const id = character.id;

  const load = useCallback(async () => setSt(await api.charPicture<CharPictures>(dir, "status", { id })), [dir, id]);
  useEffect(() => { load().catch((e) => setErr(errorText(e))); }, [load]);
  const working = st?.working ?? false;
  usePoll(working, load);

  const request = { id, view, keep_face: keepFace, note: said, provider: m.provider, model: m.model };
  const { est, priceErr } = useEstimate(dir, request, m.model, String(rev));

  const make = async () => {
    if (!est) return;
    const ok = await ask(`Make a picture of ${character.name} with ${modelName(est)} on ${m.providerName}?\n\nPrice: ${price(est)}.${est.basis ? `\n${est.basis}.` : ""}\n\nNothing is sent until you press Make. You choose whether to use the result.`, { ok: "Make it" });
    if (!ok) return;
    setBusy(true); setErr("");
    try { setSt(await api.charPicture<CharPictures>(dir, "queue", { ...request, confirmed: true })); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const act = async (action: "use" | "discard", job: string) => {
    setErr("");
    try { setSt(await api.charPicture<CharPictures>(dir, action, { id, job })); if (action === "use") onUsed(); }
    catch (e) { setErr(errorText(e)); }
  };

  const tags = shapeTags(character);
  const pictures = st?.pictures ?? [];
  const finished = pictures.filter((p) => p.output);
  const card = (p: Made) => <PictureCard key={p.job} dir={dir} who={character.name} p={p} onOpen={() => setViewing(finished.findIndex((x) => x.job === p.job))} onUse={() => void act("use", p.job)} onDiscard={() => void act("discard", p.job)} />;
  return (
    <>
      <Sheet label={`Make a picture of ${character.name}`} className="library-sheet cp-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>Make a picture of {character.name}</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
        <p className="sub">Made from their details, the outfit they wear, the film's look and their body and face shape. When you use it, it becomes their master picture, which keyframes and video are given.</p>
        {tags.length ? <div className="cp-tags" aria-label="Shape on"><b>Shape on</b>{tags.map((t) => <span key={t}>{t}</span>)}</div>
          : <p className="cp-shape dim">Natural shape. Choose presets under Shape to lengthen, widen or exaggerate.</p>}

        <ViewSeg view={view} setView={setView} />
        {character.media.length > 0 && <label className="cp-keep"><input type="checkbox" checked={keepFace} onChange={(e) => setKeepFace(e.target.checked)} /> Keep who they are from their current picture (face, hair, colours, outfit)</label>}
        <label className="field"><span>Anything to change this time (optional)</span>
          <input className="text-input" maxLength={300} value={note} placeholder="Warmer smile, hair tied back…" onChange={(e) => setNote(e.target.value)} onBlur={() => setSaid(note.trim())} onKeyDown={(e) => { if (e.key === "Enter") setSaid(note.trim()); }} /></label>

        <ModelChoice m={m} est={est} />
        {est && <details className="cp-prompt"><summary>What the model is asked</summary><p>{est.prompt}</p></details>}
        {priceErr && <p className="error-text" role="alert">{priceErr}</p>}
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="sheet-actions">
          <span className="dim">{est ? price(est) : priceErr ? "" : "Working out the price…"}</span>
          <div style={{ flex: 1 }} />
          <button className="btn primary" disabled={!est || busy || working || m.noKey || note.trim() !== said} onClick={() => void make()}>{busy ? "Sending…" : working ? "Making…" : "Make the picture…"}</button>
        </div>
        {m.noKey && <p className="dim">Add your {m.providerName} key in Settings to use it.</p>}

        {!!pictures.length && <div className="cp-made">
          <div className="cp-madehead"><h4>Pictures made</h4>{finished.length > 1 && <button type="button" className="btn sm" onClick={() => setComparing(true)}>Compare side by side</button>}</div>
          <div className="rg-grid cp-grid">{pictures.map(card)}</div></div>}
        <p className="dim cp-foot">While a shape is on, shots are given the pictures made for that shape; your other pictures are kept. Keyframes and video already made don't change: make them again to see the new picture.</p>
      </Sheet>
      {comparing && <Sheet label={`Compare pictures of ${character.name}`} className="pv-sheet cp-compare" onDismiss={() => setComparing(false)}>
        <div className="pv-head"><h2>Compare pictures of {character.name}</h2><div style={{ flex: 1 }} /><button className="btn sm" onClick={() => setComparing(false)}>Close</button></div>
        <div className="cp-side">{finished.map(card)}</div>
      </Sheet>}
      {viewing !== null && <PictureViewer at={viewing} onClose={() => setViewing(null)} pictures={finished.map((p) => viewable(dir, character.name, p))} />}
    </>
  );
}

/** Pictures for everyone who has none, under one price and one yes. Each result still changes nothing until it is chosen. */
export function MissingPicturesSheet({ dir, ids, rev, onClose, onUsed }: { dir: string; ids: string[]; rev: number; onClose: () => void; onUsed: () => void }) {
  const m = usePictureModel();
  const [view, setView] = useState<string>("sheet");
  const [st, setSt] = useState<CharPicturePeople | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<ViewPicture | null>(null);
  const [who] = useState(ids);                           // the people this was opened for stay listed, also after one of them gets a picture

  const load = useCallback(async () => setSt(await api.charPicture<CharPicturePeople>(dir, "status", { ids: who })), [dir, who]);
  useEffect(() => { load().catch((e) => setErr(errorText(e))); }, [load]);
  usePoll(st?.working ?? false, load);

  const request = { ids: who, view, provider: m.provider, model: m.model };
  const states = (st?.people ?? []).map((p) => p.pictures.map((x) => `${x.job}:${x.state}:${x.used}`).join()).join("|");
  const { est, priceErr } = useEstimate(dir, request, m.model, `${rev}|${states}`);
  const count = est?.count ?? 0;
  const many = `${count} picture${count === 1 ? "" : "s"}`;

  const make = async () => {
    if (!est || !count) return;
    const names = (est.people ?? []).map((p) => p.name).join(", ");
    const ok = await ask(`Make ${many} with ${modelName(est)} on ${m.providerName}?\n\nFor: ${names}.\nPrice for all: ${price(est)}.${est.basis ? `\n${est.basis}.` : ""}\n\nNothing is sent until you press Make. You choose which results to use.`, { ok: "Make them" });
    if (!ok) return;
    setBusy(true); setErr("");
    try { setSt(await api.charPicture<CharPicturePeople>(dir, "queue", { ...request, confirmed: true })); }
    catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const act = async (action: "use" | "discard", id: string, job: string) => {
    setErr("");
    try { await api.charPicture(dir, action, { id, job }); await load(); if (action === "use") onUsed(); }
    catch (e) { setErr(errorText(e)); }
  };

  return (
    <>
      <Sheet label="Make the missing pictures" className="library-sheet cp-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>Make the missing pictures</h2><div style={{ flex: 1 }} />
          <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
        <p className="sub">One picture for each person who has none, from their details, outfit, shape and the film's look. One price for all of them; each changes nothing until you choose it.</p>
        <ViewSeg view={view} setView={setView} />
        <ModelChoice m={m} est={est} />
        {priceErr && <p className="error-text" role="alert">{priceErr}</p>}
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="sheet-actions">
          <span className="dim">{est ? (count ? `${price(est)} for ${many}` : "Nothing left to make: choose from the pictures below.") : priceErr ? "" : "Working out the price…"}</span>
          <div style={{ flex: 1 }} />
          <button className="btn primary" disabled={!est || !count || busy || m.noKey} onClick={() => void make()}>{busy ? "Sending…" : count ? `Make ${many}…` : "Make pictures…"}</button>
        </div>
        {m.noKey && <p className="dim">Add your {m.providerName} key in Settings to use it.</p>}
        <div className="rg-grid cp-grid">{(st?.people ?? []).map((person) => {
          const p = person.pictures[0];
          return (
            <section key={person.id} className="cp-person" aria-label={person.name}><h4>{person.name}</h4>
              {p ? <PictureCard dir={dir} who={person.name} p={p} onOpen={() => setViewing(viewable(dir, person.name, p))} onUse={() => void act("use", person.id, p.job)} onDiscard={() => void act("discard", person.id, p.job)} />
                : <p className="dim">No picture yet.</p>}
            </section>);
        })}</div>
      </Sheet>
      {viewing && <PictureViewer at={0} onClose={() => setViewing(null)} pictures={[viewing]} />}
    </>
  );
}
