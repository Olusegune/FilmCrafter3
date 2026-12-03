import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { api, AUTO_IMAGE_MODEL, errorText, type BibleCharacter, type CatalogItem, type CharPictures, type CharPictureEstimate, type KeyStatus } from "./api";
import { ModelPicker } from "./ModelPicker";
import { ask } from "./ask";
import * as I from "./icons";

const PROVIDERS = [["kie", "Kie.ai"], ["fal", "fal.ai"], ["google", "Google"], ["openai", "OpenAI"], ["byteplus", "BytePlus"]] as const;
const VIEWS = [["sheet", "Character sheet"], ["full", "Full body"], ["face", "Face close-up"]] as const;
const STATE: Record<string, string> = { queued: "Waiting", submitting: "Sending…", submitted: "Making…", ready: "Ready", failed: "Failed", uncertain: "Check provider" };
const ACTIVE = ["queued", "submitting", "submitted"];

const price = (e: CharPictureEstimate) => e.usd != null ? `about $${e.usd.toFixed(2)}${e.kie_credits_est ? ` (${e.kie_credits_est} Kie credits)` : ""}` : "a price this model doesn't publish";

/**
 * Make a picture of one character on any picture model, from their words, outfit, the film's look and their body and face shape. The price is shown and confirmed before anything is
 * sent, and a finished picture changes nothing until it is chosen. `rev` is the Bible's revision: a change saved while this is open is priced and described again.
 */
export function CharacterPictureSheet({ dir, character, rev, onClose, onUsed }: { dir: string; character: BibleCharacter; rev: number; onClose: () => void; onUsed: () => void }) {
  const [provider, setProvider] = useState<string>("kie");
  const [model, setModel] = useState(AUTO_IMAGE_MODEL.kie);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [keys, setKeys] = useState<KeyStatus | null>(null);
  const [view, setView] = useState<string>("sheet");
  const [keepFace, setKeepFace] = useState(true);
  const [note, setNote] = useState("");
  const [said, setSaid] = useState("");                  // the note as last left, so a price is not asked for on every key
  const [est, setEst] = useState<CharPictureEstimate | null>(null);
  const [st, setSt] = useState<CharPictures | null>(null);
  const [err, setErr] = useState("");
  const [priceErr, setPriceErr] = useState("");
  const [busy, setBusy] = useState(false);
  const id = character.id;

  const load = useCallback(async () => setSt(await api.charPicture<CharPictures>(dir, "status", { id })), [dir, id]);
  useEffect(() => { load().catch((e) => setErr(errorText(e))); api.keyStatus().then(setKeys).catch(() => {}); }, [load]);
  useEffect(() => {
    let alive = true;
    setCatalog([]);
    api.renderCatalog(provider, "image").then((c) => alive && setCatalog(c)).catch(() => {});
    return () => { alive = false; };
  }, [provider]);
  const working = st?.working ?? false;
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => { load().catch(() => {}); }, 3000);
    return () => clearInterval(t);
  }, [working, load]);

  const request = { id, view, keep_face: keepFace, note: said, provider, model };
  const asked = JSON.stringify([request, rev]);
  const latest = useRef(asked);
  latest.current = asked;
  useEffect(() => {
    setEst(null); setPriceErr("");
    if (!model) return;
    api.charPicture<CharPictureEstimate>(dir, "estimate", request)
      .then((e) => { if (latest.current === asked) setEst(e); })
      .catch((e) => { if (latest.current === asked) setPriceErr(errorText(e)); });
  }, [dir, asked]);                                                     // eslint-disable-line react-hooks/exhaustive-deps

  const noKey = !!(keys && !keys[provider as keyof KeyStatus]);
  const providerName = PROVIDERS.find((p) => p[0] === provider)?.[1];
  const make = async () => {
    if (!est) return;
    const ok = await ask(`Make a picture of ${character.name} with ${est.uses?.[0]?.title ?? est.title} on ${providerName}?\n\nPrice: ${price(est)}.${est.basis ? `\n${est.basis}.` : ""}\n\nNothing is sent until you press Make. You choose whether to use the result.`, { ok: "Make it" });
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

  const shape = character.shape?.words ?? "";
  return (
    <Sheet label={`Make a picture of ${character.name}`} className="library-sheet cp-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>Make a picture of {character.name}</h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
      <p className="sub">Made from their details, the outfit they wear, the film's look and their body and face shape. When you use it, it becomes their master picture, which keyframes and video are given.</p>
      <p className={shape ? "cp-shape" : "cp-shape dim"}>{shape ? <><b>Shape on:</b> {shape}</> : "Natural shape. Choose presets under Shape to lengthen, widen or exaggerate."}</p>

      <div className="seg" role="group" aria-label="Kind of picture">
        {VIEWS.map(([v, label]) => <button key={v} className={view === v ? "on" : ""} aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}
      </div>
      {character.media.length > 0 && <label className="cp-keep"><input type="checkbox" checked={keepFace} onChange={(e) => setKeepFace(e.target.checked)} /> Keep who they are from their current picture (face, hair, colours, outfit)</label>}
      <label className="field"><span>Anything to change this time (optional)</span>
        <input className="text-input" maxLength={300} value={note} placeholder="Warmer smile, hair tied back…" onChange={(e) => setNote(e.target.value)} onBlur={() => setSaid(note.trim())} onKeyDown={(e) => { if (e.key === "Enter") setSaid(note.trim()); }} /></label>

      <div className="seg" role="group" aria-label="Image provider">
        {PROVIDERS.map(([p, label]) => <button key={p} className={provider === p ? "on" : ""} aria-pressed={provider === p} onClick={() => { setProvider(p); setModel(AUTO_IMAGE_MODEL[p]); }}>
          {label}{keys && !keys[p as keyof KeyStatus] && <span className="dim"> · no key</span>}</button>)}
      </div>
      <ModelPicker catalog={catalog} value={model} onChange={setModel} label="Image model" onRefresh={async () => setCatalog(await api.renderCatalog(provider, "image", true))} />
      {est && <details className="cp-prompt"><summary>What the model is asked</summary><p>{est.prompt}</p></details>}
      {priceErr && <p className="error-text" role="alert">{priceErr}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
      <div className="sheet-actions">
        <span className="dim">{est ? `${price(est)}${est.uses?.[0] && est.uses[0].model !== model ? ` · uses ${est.uses[0].title}` : ""}` : priceErr ? "" : "Working out the price…"}</span>
        <div style={{ flex: 1 }} />
        <button className="btn primary" disabled={!est || busy || working || noKey || note.trim() !== said} onClick={() => void make()}>{busy ? "Sending…" : working ? "Making…" : "Make the picture…"}</button>
      </div>
      {noKey && <p className="dim">Add your {providerName} key in Settings to use it.</p>}

      {!!st?.pictures.length && <div className="lib-group"><h4>Pictures made</h4>
        <div className="rg-grid">{st.pictures.map((p) => <div key={p.job} className={`rg-card ${p.used ? "used" : ""}`}>
          {p.output ? <img src={api.mediaUrl(`${dir}/${p.output}`)} alt={`${character.name}, ${VIEWS.find((v) => v[0] === p.view)?.[1] ?? "picture"}`} loading="lazy" />
            : <div className="rg-wait">{ACTIVE.includes(p.state) ? <span className="spin" /> : <I.Alert size={16} />}</div>}
          <div className="rg-meta"><b>{VIEWS.find((v) => v[0] === p.view)?.[1] ?? "Picture"}</b>
            <span className="dim">{p.used ? "Added to their pictures" : STATE[p.state] ?? p.state}{p.cost ? ` · ${p.cost}${p.cost_unit === "credits" ? " credits" : ""}` : ""}</span>
            {p.old_shape && <span className="dim">Made with an earlier shape</span>}
            {p.error && <span className="error-text">{p.error}</span>}</div>
          <div className="rg-actions">
            {p.state === "ready" && !p.used && <button className="btn sm primary" onClick={() => void act("use", p.job)}>Use this</button>}
            {!ACTIVE.includes(p.state) && !p.used && <button className="btn sm ghost" onClick={() => void act("discard", p.job)}>Discard</button>}
          </div>
        </div>)}</div></div>}
      <p className="dim cp-foot">While a shape is on, shots are given the pictures made for that shape; your other pictures are kept. Keyframes and video already made don't change: make them again to see the new picture.</p>
    </Sheet>
  );
}
