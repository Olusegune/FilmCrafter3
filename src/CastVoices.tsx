import { count, t as tr } from "./i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { open } from "@tauri-apps/plugin-dialog";
import { api, errorText, type CastEstimate, type CastPlan, type CastPreview, type CastVoice, type ElevenVoice, type VoiceShot } from "./api";
import { ask } from "./ask";
import { notifyVoice, useCast } from "./voiceHooks";
import { COST_UNKNOWN, confirmWords } from "./voiceUsage";
import { VoiceUsagePanel } from "./VoiceUsagePanel";
import { VoiceScene } from "./VoiceScene";
import { OutdatedPanel } from "./OutdatedPanel";
import * as I from "./icons";

const AUDIO = ["wav", "mp3", "m4a", "flac", "aac", "ogg"];
const EXAMPLE_NAMES = ["Older woman", "Curious child", "Calm man", "Nervous teenager"];
const EXAMPLES = [
  "A warm, tired woman in her sixties with a gentle northern accent, kind and unhurried.",
  "A bright, curious girl of about ten, quick and a little breathless, American.",
  "A low, calm man in his forties, dry humour, deliberate, slight Scottish accent.",
  "A nervous teenage boy whose voice cracks when he is excited.",
];

const plural = (n: number, w: string) => tr(`{n} ${n === 1 ? w : `${w}s`}`, { n: n.toLocaleString() });

/** What speaking some lines would use of the ElevenLabs plan, in words (characters and credits, never dollars: ElevenLabs bills the person's own plan). */
export const priceWords = (e: Pick<CastEstimate, "characters" | "credits">) =>
  e.characters === 0 ? tr("Already spoken in this voice, so it costs nothing.") : tr("{characters}, about {credits} of your ElevenLabs plan (billed by ElevenLabs, not in dollars here).", { characters: plural(e.characters, "character"), credits: plural(e.credits, "credit") });

/** Speak one written line in the person's voice for a shot: the price is shown and a yes is asked for first; a line already spoken in that voice is free and needs no yes. Returns false if the person said no. */
export async function speakLine(dir: string, shot: string, who: string): Promise<boolean> {
  const est = await api.castVoice<CastEstimate>("estimate", dir, { items: [{ shot, speaker: who }] });
  const row = est.rows[0];
  if (!row.ok) throw new Error(row.why);
  if (!row.cached && !(await ask(confirmWords({ action: tr("Speak {shot} as {speaker}?\n\n“{text}”", { shot: row.shot, speaker: row.speaker, text: row.text }), provider: "ElevenLabs", cost: priceWords(est) }), { ok: tr("Speak it") }))) return false;
  await api.castVoice("speak", dir, { shot, speaker: who, confirmed: true });
  notifyVoice();
  return true;
}

/**
 * Voices for your characters, made right here with ElevenLabs: choose one from your ElevenLabs library, design a new one from a description, or clone one from your own recording.
 * Then a written line can be spoken in it (the price is shown first), as a stand-in until your own recording replaces it.
 */
export function CastVoices({ dir, shots }: { dir: string; shots: VoiceShot[] }) {
  const { cast, reload } = useCast(dir);
  const [plan, setPlan] = useState<CastPlan | null>(null);
  const [planErr, setPlanErr] = useState("");
  const [making, setMaking] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [heard, setHeard] = useState<string | null>(null);
  const [sceneMode, setSceneMode] = useState<"voice" | "read" | null>(null);

  const people = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of shots) for (const p of s.people ?? []) if (!m.has(p.key)) m.set(p.key, p.name);
    return [...m.entries()].map(([key, name]) => ({ key, name }));
  }, [shots]);

  useEffect(() => {
    if (!cast?.key) return;
    api.castVoice("status", dir, { plan: true }).then((r) => { setPlan(r.plan); setPlanErr(r.plan_error); }).catch(() => {});
  }, [dir, cast?.key, cast?.people]);

  const todo = useMemo(() => shots.flatMap((s) => (s.people ?? []).filter((p) => !p.recording && p.lines.length && cast?.people[p.key]).map((p) => ({ shot: s.id, speaker: p.name }))), [shots, cast]);

  const run = async (label: string, f: () => Promise<void>) => { setErr(""); setBusy(label); try { await f(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); } };

  const hear = (name: string) => run("hear", async () => {
    const words = `Hello, I'm ${name}. This is how I sound.`;
    if (!(await ask(confirmWords({ action: tr("Hear {name}'s voice say a short sentence?\n\n“{words}”", { name, words }), provider: "ElevenLabs", cost: tr("{characters} of your plan (a sentence you have heard before is free).", { characters: plural(words.length, "character") }) }), { ok: tr("Hear it") }))) return;
    const r = await api.castVoice<{ file: string }>("preview", dir, { person: name, text: words, confirmed: true });
    setHeard(r.file);
    new Audio(api.mediaUrl(`${dir}/${r.file}`)).play().catch(() => {});
  });

  const speakAll = () => run("all", async () => {
    const est = await api.castVoice<CastEstimate>("estimate", dir, { items: todo });
    const good = est.rows.filter((r) => r.ok);
    if (!good.length) throw new Error("Nothing can be spoken yet: " + (est.rows.find((r) => !r.ok) as { why: string } | undefined)?.why);
    if (!(await ask(confirmWords({ action: tr("Speak {lines} with no recording yet, each in its person's voice?", { lines: plural(good.length, "line") }), provider: "ElevenLabs", cost: priceWords(est),
                                  note: tr("Your own recordings replace these any time (the spoken ones are kept in the film's voice/_removed folder).") }), { ok: tr("Speak them") }))) return;
    for (const r of good) { await api.castVoice("speak", dir, { shot: r.shot, speaker: r.speaker, confirmed: true }); notifyVoice(); }
  });

  if (!cast) return null;
  if (!cast.key) return (
    <section className="cv" aria-label={tr("Voices for your characters")}>
      <h3>{tr("Voices for your characters")}</h3>
      <p className="dim">{tr("Add your ElevenLabs key in")}{" "}<b>{tr("Settings")}</b>{" "}{tr("and you can choose, design or clone a voice for each character here, then have the written lines spoken in it.")}</p>
    </section>);

  return (
    <section className="cv" aria-label={tr("Voices for your characters")}>
      <div className="cv-head"><h3>{tr("Voices for your characters")}</h3>
        {plan && <span className="dim cv-plan">{plan.tier || tr("Your")}{" "}{tr("plan ·")}{" "}{plan.left.toLocaleString()}{" "}{tr("characters left")}{plan.can_clone ? tr(" · cloning on") : tr(" · cloning needs a higher plan")}{plan.slots ? tr(" · {slots_used}/{slots} voices", { slots_used: plan.slots_used, slots: plan.slots }) : ""}</span>}
        {!plan && planErr && <span className="error-text cv-plan">{planErr}</span>}</div>
      {people.length === 0 && <p className="dim">{tr("Nobody speaks in this film yet.")}</p>}
      {people.map((p) => {
        const v: CastVoice | undefined = cast.people[p.key];
        return (
          <div key={p.key} className="cv-row">
            <b>{p.name}</b>
            <span className={`cv-voice ${v ? "has" : ""}`}>{v ? <><I.Mic size={12} /> {v.voice_name || tr("A voice")} <em>{v.made === "design" ? tr("designed") : v.made === "clone" ? tr("cloned") : tr("from your library")}</em></> : tr("No voice yet")}</span>
            <span className="cv-btns">
              <button className="btn sm" disabled={!!busy} onClick={() => setMaking(p.name)}>{v ? tr("Change voice…") : tr("Give a voice…")}</button>
              {v && <button className="link" disabled={!!busy} onClick={() => void hear(p.name)}>{tr("Hear it")}</button>}
              {v && <button className="link" disabled={!!busy} onClick={() => run("clear", async () => { await api.castVoice("clear", dir, { person: p.name }); notifyVoice(); reload(); })}>{tr("Remove")}</button>}
            </span>
          </div>);
      })}
      <VoiceUsagePanel dir={dir} />
      <OutdatedPanel dir={dir} />
      {people.length > 0 && <div className="cv-all">
        <button className="btn sm" disabled={!!busy} onClick={() => setSceneMode("voice")}><I.Mic size={13} />{" "}{tr("Voice a scene…")}</button>
        <button className="btn sm ghost" onClick={() => setSceneMode("read")}><I.Play size={13} />{" "}{tr("Listen to a scene")}</button>
        <span className="dim">{tr("A whole scene in one go, with one price and a cap. Or hear it before any video is made.")}</span></div>}
      {sceneMode && <VoiceScene dir={dir} mode={sceneMode} onClose={() => setSceneMode(null)} />}
      {todo.length > 0 && <div className="cv-all"><button className="btn primary sm" disabled={!!busy} onClick={() => void speakAll()}><I.Sparkle size={14} /> {busy === "all" ? tr("Speaking…") : tr("Speak the {n} with no recording", { n: count(todo.length, "line") })}</button>
        <span className="dim">{tr("The price is shown first. Your own recording replaces a spoken line any time.")}</span></div>}
      {heard && <p className="dim cv-heard">{tr("Played a sample (")}{heard.split("/").pop()}).</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
      {making && <VoiceMaker dir={dir} person={making} cast={cast} plan={plan} onClose={() => setMaking(null)} onDone={() => { setMaking(null); notifyVoice(); reload(); }} />}
    </section>);
}

/** Plays a library voice's sample. The app only plays local audio, so the sample is fetched into the film first (free), then played from there. */
export function SamplePlayer({ dir, url, name }: { dir: string; url: string; name: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const el = useRef<HTMLAudioElement | null>(null);
  const load = async () => {
    setErr(""); setBusy(true);
    try {
      const r = await api.castVoice<{ file: string }>("sample", dir, { url });
      setSrc(api.mediaUrl(`${dir}/${r.file}`));
      setTimeout(() => void el.current?.play().catch(() => {}), 60);
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  if (!src) return (
    <span className="cv-sample">
      <button className="btn sm quiet" disabled={busy} onClick={() => void load()} aria-label={tr("Hear {name}", { name: name })} aria-busy={busy}>{busy ? <span className="spin sm" aria-hidden="true" /> : <I.Play size={12} />} {busy ? tr("Loading") : err ? tr("Try again") : tr("Hear")}</button>
      {err && <span className="cv-sample-err" role="alert" title={err}>{tr("Could not play it")}</span>}
    </span>);
  return <audio ref={el} controls src={src} aria-label={tr("Hear {name}", { name: name })} />;
}

/** The model's name without its long description ("Eleven v4 (most expressive: put [laughs]...)" -> "Eleven v4"). The description is shown under the tabs. */
export const modelName = (label: string) => label.split(" (")[0];
export const modelHint = (label: string) => { const t = label.includes(" (") ? label.slice(label.indexOf(" (") + 2).replace(/\)$/, "") : ""; return t ? t[0].toUpperCase() + t.slice(1) : ""; };

type Tab = "library" | "design" | "clone";

/** Choose, design or clone a voice for one person. */
export function VoiceMaker({ dir, person, cast, plan, onClose, onDone, replaceApproved = false }: { replaceApproved?: boolean; dir: string; person: string; cast: NonNullable<ReturnType<typeof useCast>["cast"]>; plan: CastPlan | null; onClose: () => void; onDone: () => void }) {
  const [tab, setTab] = useState<Tab>("library");
  const [model, setModel] = useState(cast.models[0]?.id ?? "eleven_multilingual_v2");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [voices, setVoices] = useState<ElevenVoice[] | null>(null);
  const [desc, setDesc] = useState("");
  const [previews, setPreviews] = useState<CastPreview[]>([]);
  const [name, setName] = useState(`${person}'s voice`);
  const [files, setFiles] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [noise, setNoise] = useState(false);

  const go = async (f: () => Promise<void>) => { setErr(""); setBusy(true); try { await f(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  const search = () => go(async () => setVoices((await api.castVoice<{ voices: ElevenVoice[] }>("library", dir, { query })).voices));
  useEffect(() => { void search(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);

  const use = (v: ElevenVoice) => go(async () => { await api.castVoice("set", dir, { person, voice: { voice_id: v.voice_id, voice_name: v.name, model }, ...(replaceApproved ? { replace_approved: true } : {}) }); onDone(); });
  const slotWords = plan?.slots ? tr("one of your {total} (you use {used} now)", { total: plan.slots, used: plan.slots_used }) : tr("one voice slot of your ElevenLabs plan");
  const hearOptions = () => go(async () => {
    if (!(await ask(confirmWords({ action: tr("Hear a few voices for {person}?", { person }), provider: "ElevenLabs", cost: tr(COST_UNKNOWN), slot: tr("none (nothing is kept as a voice until you choose one)") }), { ok: tr("I accept, hear options") }))) return;
    setPreviews((await api.castVoice<{ previews: CastPreview[] }>("design", dir, { description: desc, confirmed: true, unknown_cost_accepted: true })).previews);
  });
  const keep = (p: CastPreview) => go(async () => {
    if (!(await ask(confirmWords({ action: tr("Keep “{name}” as {person}'s voice?", { name, person }), provider: "ElevenLabs", cost: tr("no characters are used; the voice is saved in your ElevenLabs library"), slot: slotWords }), { ok: tr("Keep this voice") }))) return;
    await api.castVoice("design_save", dir, { person, generated_voice_id: p.id, name, description: desc, model, confirmed: true, ...(replaceApproved ? { replace_approved: true } : {}) });
    onDone();
  });
  const pickFiles = async () => { const r = await open({ multiple: true, filters: [{ name: tr("Recordings of the voice"), extensions: AUDIO }] }); if (r) setFiles(Array.isArray(r) ? r : [r]); };
  const makeClone = () => go(async () => {
    if (!(await ask(confirmWords({ action: tr("Create a voice called “{name}” from {recordings}, for {person}?", { name, recordings: plural(files.length, "recording"), person }), provider: "ElevenLabs", cost: tr("the recordings are sent to ElevenLabs to make the voice; the amount of plan used is not published"),
                                  slot: slotWords, note: tr("You confirmed this is your own voice, or that the speaker has agreed.") }), { ok: tr("Create the voice") }))) return;
    await api.castVoice("clone", dir, { person, name, files, consent, confirmed: true, remove_noise: noise, model, ...(replaceApproved ? { replace_approved: true } : {}) });
    onDone();
  });

  return (
    <Sheet label={tr("A voice for {person}", { person: person })} className="cv-sheet" onDismiss={onClose}>
        <div className="vs-head"><h2>{tr("A voice for {person}", { person: person })}</h2><div style={{ flex: 1 }} /><button className="icon-btn" onClick={onClose} aria-label={tr("Close")}><I.Close size={18} /></button></div>
        <div className="vr-who" role="tablist" aria-label={tr("Where the voice comes from")}>
          {([["library", tr("From your library")], ["design", tr("Design one")], ["clone", tr("Clone my own")]] as [Tab, string][]).map(([t, l]) =>
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{l}</button>)}
          <span style={{ flex: 1 }} />
          <label className="cv-model"><span>{tr("Model")}</span> <select value={model} onChange={(e) => setModel(e.target.value)} aria-describedby="cv-model-hint">{cast.models.map((m) => <option key={m.id} value={m.id} title={m.label}>{modelName(m.label)}</option>)}</select></label>
        </div>
        {modelHint(cast.models.find((m) => m.id === model)?.label ?? "") && <p id="cv-model-hint" className="dim cv-note">{modelHint(cast.models.find((m) => m.id === model)?.label ?? "")}</p>}

        {tab === "library" && <div className="cv-pane">
          <form className="cv-search" onSubmit={(e) => { e.preventDefault(); void search(); }}>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Search your ElevenLabs voices (a name, an accent, a mood)")} aria-label={tr("Search voices")} />
            <button className="btn sm" disabled={busy}><I.Search size={13} />{" "}{tr("Search")}</button></form>
          <div className="cv-list">
            {voices?.length === 0 && <p className="dim">{tr("No voices found. Design one, or clone your own.")}</p>}
            {(voices ?? []).map((v) => (
              <div key={v.voice_id} className="cv-item"><div className="cv-who"><div className="cv-nm"><b title={v.name}>{v.name}</b>{v.category && <span className="cv-pill">{v.category}</span>}</div>
                <div className="dim cv-tags">{Object.values(v.labels).slice(0, 4).join(" · ")}{v.description ? ` · ${v.description}` : ""}</div></div>
                <div className="cv-act">{v.preview_url ? <SamplePlayer dir={dir} url={v.preview_url} name={v.name} /> : <span />}
                  <button className="btn sm sel" disabled={busy} onClick={() => void use(v)} aria-label={tr("Use {name} for {person}", { name: v.name, person: person })}>{tr("Use this voice")}</button></div></div>))}
          </div>
        </div>}

        {tab === "design" && <div className="cv-pane">
          <p className="dim">{tr("Describe the voice: age, sound, accent, mood. ElevenLabs makes a few to listen to; you keep the one you like.")}</p>
          <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={tr("A warm, tired woman in her sixties with a gentle northern accent…")} aria-label={tr("Describe the voice")} />
          <div className="cv-ex">{EXAMPLES.map((x, i) => <button key={x} className="link" title={x} onClick={() => setDesc(x)}>{tr(EXAMPLE_NAMES[i])}</button>)}</div>
          <div className="cv-actions"><button className={`btn ${previews.length ? "" : "primary"}`} disabled={busy || desc.trim().length < 20} onClick={() => void hearOptions()}>{busy ? tr("Working…") : previews.length ? tr("Hear different options…") : tr("Hear a few options…")}</button>
            <span className="why">{desc.trim().length < 20 ? tr("Describe the voice in a sentence or two to continue ({n} of 20 characters).", { n: desc.trim().length }) : tr("Uses some of your ElevenLabs plan; you are asked first.")}</span></div>
          {previews.length > 0 && <section className="dlg-sec" aria-label={tr("The options")}>
            <h4>{tr("Pick the one you like")}</h4>
            <label className="cv-name"><span>{tr("Name it")}</span> <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></label>
            <div className="cv-list">{previews.map((p, i) => <div key={p.id} className="cv-item cv-opt"><b>{tr("Option")}{" "}{i + 1}</b><audio controls src={api.mediaUrl(`${dir}/${p.file}`)} aria-label={tr("Option {n}", { n: i + 1 })} />
              <button className="btn sm sel" disabled={busy} onClick={() => void keep(p)} aria-label={tr("Keep option {n} as {person}'s voice", { n: i + 1, person: person })}>{tr("Keep this one")}</button></div>)}</div>
            <p className="why">{tr("Keeping one saves it in your ElevenLabs library (it uses one of your plan's voice slots) and gives it to {person}. You are asked before it is saved.", { person: person })}</p></section>}
        </div>}

        {tab === "clone" && (() => {
          const nameOk = name.trim().length > 0;
          const noClone = !!plan && !plan.can_clone;
          const missing = [!files.length && "choose at least one recording", !nameOk && "name the voice", !consent && "tick the box that says the voice may be cloned", noClone && "use an ElevenLabs plan that includes cloning"].filter(Boolean) as string[];
          return <div className="cv-pane">
            <p className="dim cv-note">{tr("Make a voice from recordings of a real voice: yours, or someone who has agreed. A minute or two of clean, steady speech is plenty.")}</p>
            {noClone && <p className="error-text" role="alert">{tr("Your ElevenLabs plan does not include cloning.")}</p>}
            <section className="dlg-sec" aria-label={tr("Recordings")}>
              <h4>{tr("1 · The recordings")}</h4>
              <button type="button" className={`dropzone ${files.length ? "has" : ""}`} onClick={() => void pickFiles()} disabled={busy}>
                <span className="dz-main"><I.Upload size={15} /> {files.length ? tr("Choose different recordings…") : tr("Choose recordings…")}</span>
                <span className="dim dz-sub">{files.length ? tr("{n} chosen", { n: files.length }) : tr("Up to 5 files, 30 MB each (WAV, MP3, M4A, FLAC)")}</span>
              </button>
              {files.length > 0 && <ul className="dz-files">{files.map((f) => <li key={f} title={f}>{f.split(/[\\/]/).pop()}</li>)}</ul>}
            </section>
            <section className="dlg-sec" aria-label={tr("Voice details")}>
              <h4>{tr("2 · The voice")}</h4>
              <label className="cv-name"><span>{tr("Name")}</span> <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></label>
              <label className="cv-check"><input type="checkbox" checked={noise} onChange={(e) => setNoise(e.target.checked)} /> <span>{tr("Remove background noise")}{" "}<span className="dim">{tr("(only if the recording is noisy)")}</span></span></label>
            </section>
            <section className="dlg-sec" aria-label={tr("Consent")}>
              <h4>{tr("3 · Permission")}</h4>
              <label className="cv-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> <span>{tr("This is my own voice, or the speaker has agreed to it being cloned.")}</span></label>
            </section>
            <div className="cv-actions"><button className="btn primary" disabled={busy || missing.length > 0} onClick={() => void makeClone()} aria-describedby="cv-clone-why">{busy ? tr("Creating…") : tr("Create the voice…")}</button>
              <span id="cv-clone-why" className="why">{missing.length ? tr("To continue: {n}.", { n: missing.join(", ") }) : tr("Takes one of your plan's voice slots. You are asked once more before anything is sent.")}</span></div>
          </div>;
        })()}
        {err && <p className="error-text" role="alert">{err}</p>}
    </Sheet>);
}
