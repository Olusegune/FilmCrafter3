import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { PlaceNotice } from "./PlaceNotice";
import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { api, errorText, type ExportResult, type InterchangeResult, type MakeShot, type MakeStatus } from "./api";
import { ask } from "./ask";
import { FilmStrip } from "./FilmStrip";
import { Coverage } from "./Coverage";
import { Batches } from "./Batches";
import { EXPORT_FORMATS, formatFor } from "./exportFormats";
import { QUALITIES, SOUNDS, bytesWords, type Fit, type Quality, type SoundId } from "./delivery";
import { VoiceoverSheet } from "./VoiceoverSheet";
import { CostForecast } from "./CostForecast";
import { FirstLook } from "./FirstLook";
import { tellWhenAway } from "./attention";
import { batchPrice, providerName } from "./price";
import { VoiceChip } from "./VoiceChip";
import { useVoiceDrop } from "./VoiceDrop";
import type { VoiceStatus } from "./api";
import * as I from "./icons";
import { RoutingSheet } from "./Routing";
import { TryModelSheet } from "./TryModel";

export type MakeTab = "storyboard" | "keyframe" | "video" | "deliver";
const TABS: { id: MakeTab; label: string; blurb: string }[] = [
  { id: "keyframe", label: tr("Pictures"), blurb: tr("The picture each shot starts from. Make a few, choose one and lock it: it is where the video starts. Or use your own.") },
  { id: "video", label: tr("Video"), blurb: tr("Each shot brought to life from its locked picture. Compare takes and approve the one to use.") },
  { id: "storyboard", label: tr("Panels (optional)"), blurb: tr("A cheaper first pass: a quick picture of each shot's composition. Choose one and lock it, and the picture is then made from it. Skip this if you like.") },
  { id: "deliver", label: tr("Export"), blurb: tr("The soundtrack, then the finished film or a hand-off to an editor.") },
];
const NOUN = { storyboard: "storyboard panel", keyframe: "keyframe", video: "video" } as const;
const PRESETS: [string, string][] = [...EXPORT_FORMATS.map((f): [string, string] => [f.id, `${f.label} ${f.sub.split(" · ")[0]}`]), ["preview", tr("Quick preview")]];

type HandCheck = { flagged: { shot: string; state: "fail" | "look"; detail: string }[]; shots: string[]; usd_est: number; can_check: boolean; unavailable: string };
type CheckRun = { checked: number; passed: number; failed: { shot: string; detail: string }[]; look: { shot: string; detail: string }[]; errors: { shot: string; error: string }[] };
type Pick = { provider?: string; model?: string; label?: string; price_usd?: number | null; reason?: string; mode?: string };

/**
 * Making the film: storyboard, hero keyframes, video, then sound and export. Every step that costs money shows the price first and waits for a yes.
 * Chosen and locked work is never replaced by a new generation.
 */
export function MakeFilm({ dir, tab, onTab, autoBreakdown, openVoice, onVoiceAsked, onOpenPlaces, onProgress }: { dir: string; tab: MakeTab; onTab: (t: MakeTab) => void; autoBreakdown?: boolean; openVoice?: boolean; onVoiceAsked?: () => void; onOpenPlaces?: () => void; onProgress?: () => void }) {
  const [st, setSt] = useState<MakeStatus | null>(null);
  const [busy, setBusy] = useState("");
  const [coverage, setCoverage] = useState(false);
  const [batches, setBatches] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<ExportResult | null>(null);
  const [preset, setPreset] = useState("youtube");
  const [quality, setQuality] = useState<Quality>("large");                    // delivery: the same choices as the Studio's Export sheet, in short
  const [sound, setSound] = useState<SoundId | "">("");
  const [fit, setFit] = useState<Fit>("fill");
  const [voiceOpen, setVoiceOpen] = useState(!!openVoice);
  const [planOpen, setPlanOpen] = useState(false);
  const [trying, setTrying] = useState<string | null>(null);                  // the shot whose "Try another model" sheet is open
  useEffect(() => { if (openVoice) { setVoiceOpen(true); onVoiceAsked?.(); } }, [openVoice]);   // eslint-disable-line react-hooks/exhaustive-deps -- asked once: coming back to the Studio later does not open it again
  const [grid, setGrid] = useState(() => { try { return localStorage.getItem("pf-thirds") === "1"; } catch { return false; } });                      // the first-film guide can take you straight to the voices
  const dropped = useVoiceDrop(dir, !voiceOpen);                                  // drop a recording on a card
  const [voices, setVoices] = useState<VoiceStatus | null>(null);                 // how many of the film's voices are your own recordings
  useEffect(() => { if (!voiceOpen) api.voice("status", dir).then(setVoices).catch(() => {}); }, [dir, voiceOpen, tab]);
  const aspect = st?.aspect_ratio;
  const [presetTouched, setPresetTouched] = useState(false);
  useEffect(() => { if (aspect && !presetTouched) setPreset(formatFor(aspect)); }, [aspect, presetTouched]);   // the film's own shape, until you choose another
  const [handoff, setHandoff] = useState<InterchangeResult | null>(null);
  const [picked, setPicked] = useState<string | null>(null);                 // the shot chosen on the strip: its card is brought into view

  const load = useCallback(() => api.make("status", dir).then(setSt).catch((e) => setErr(errorText(e))), [dir]);
  const seen = st ? JSON.stringify(st) : "";
  useEffect(() => { if (seen) onProgress?.(); }, [seen]);   // eslint-disable-line react-hooks/exhaustive-deps -- shots made, pictures chosen or locked: the bar above looks again
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        try { await api.make("sync", dir); }
        catch (e) {                                          // Simple mode: no shots yet means the director's first pass is made now, then the film is ready
          if (autoBreakdown && /no shots yet/i.test(errorText(e))) { await api.shots("breakdown", dir); await api.make("sync", dir); } else throw e;
        }
        if (live) void load();
      } catch (e) { if (live) setErr(errorText(e) + (/no shots yet/i.test(errorText(e)) ? " " + tr("Open Shots (Pro mode) and break the story down.") : "")); }
    })();
    return () => { live = false; };
  }, [dir, load, autoBreakdown]);
  useEffect(() => {                                                       // while pictures or video are being made, look again
    if (!st || st.active === 0) return;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [st, load]);
  useEffect(() => { const un = api.onRenderIdle(() => void load()); return () => { un.then((f) => f()); }; }, [load]);
  const working = !!st?.active;                                           // work left from before the app was closed: the renderer is started here too, or it waits (paid for) until the timeline is opened
  useEffect(() => { if (working && st?.render_dir) void api.ensureRenderer(st.render_dir); }, [working, st?.render_dir]);   // eslint-disable-line react-hooks/exhaustive-deps

  const rd = st?.render_dir ?? "";
  const [hc, setHc] = useState<HandCheck | null>(null);                      // what the hands, bodies and faces check found, and what is still unchecked
  const loadChecks = useCallback(() => { if (rd) api.keyframeSet<HandCheck>(rd, "check_plan").then(setHc).catch(() => setHc(null)); }, [rd]);
  const chosenN = st?.counts.keyframe ?? 0;
  useEffect(() => { if (tab === "keyframe" || tab === "video") loadChecks(); }, [tab, loadChecks, chosenN]);
  const flagFor = (id: string) => hc?.flagged.find((f) => f.shot === id);
  const checkHands = async () => {
    if (!hc) return;
    if (!hc.can_check) { setErr(hc.unavailable); return; }
    if (!hc.shots.length) { setNote(tr("Every chosen picture has been checked already.")); return; }
    if (!await ask(tr("Look at the hands, bodies and faces in {n} chosen picture{n2}?\n\nAbout ${n3} (one AI look each). It only looks; nothing is changed or re-made.", { n: hc.shots.length, n2: hc.shots.length === 1 ? "" : "s", n3: hc.usd_est.toFixed(2) }), { ok: tr("Check") })) return;
    setBusy("check"); setErr(""); setNote("");
    try {
      const res = await api.keyframeSet<CheckRun>(rd, "check_run", { shots: hc.shots });
      const bits = [`${res.passed} fine`];
      if (res.failed.length) bits.push(`${res.failed.length} need a new picture (${res.failed.map((f) => f.shot).join(", ")})`);
      if (res.look.length) bits.push(`${res.look.length} worth a closer look (${res.look.map((f) => f.shot).join(", ")})`);
      setNote(tr("Checked {checked}: {n}.", { checked: res.checked, n: bits.join("; ") }));
      if (res.errors.length) setErr(res.errors.map((e) => `${e.shot}: ${e.error}`).join(" "));
      loadChecks();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const call = async (what: string, fn: () => Promise<MakeStatus>) => { setBusy(what); setErr(""); try { setSt(await fn()); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); } };

  /** Ask which model, show the price, and queue only after a yes. */
  const generate = async (stage: "storyboard" | "keyframe" | "video", ids: string[], variants = 2) => {
    if (!st || !ids.length) return;
    setErr(""); setNote("");
    try {
      const kind = stage === "video" ? "video" : "image";
      const pick = await api.routing<Pick>(rd, "pick", { kind });
      if (!pick?.provider || !pick.model) { setErr(pick?.reason || tr("Choose a model first: press Plan & budget, beside Make all.")); return; }
      const n = stage === "video" ? 1 : variants;
      const est = await api.renderEstimate(rd, ids, pick.provider, pick.model, kind).catch(() => null);
      const price = batchPrice(est, n);
      const who = providerName(pick.provider);
      const what = `${ids.length} ${NOUN[stage]}${ids.length === 1 ? "" : "s"}${stage === "video" ? "" : `, ${n} to choose from each`}`;
      const bad = stage === "video" ? ids.filter((id) => flagFor(id)?.state === "fail") : [];
      const warn = bad.length ? `\n\nHeads up: the picture for ${bad.join(", ")} was flagged for hands, body or face. The video will inherit it. Consider a new picture first.` : "";
      const again = stage !== "video" && pick.provider !== "comfyui" ? "\nIf the picture check is on and finds a serious fault in one, that picture is made once more and billed again." : "";
      if (!await ask(`Make ${what} with ${pick.label || pick.model} on ${who}?${warn}\n\nPrice: ${price}.${again}${pick.mode === "premium" ? "\nThe plan is Premium: the best and dearest models. Plan & budget, beside Make all, has cheaper ones and a spending limit." : ""}\n${pick.provider === "comfyui" ? "This runs on your computer." : `This is billed by ${who} and can't be undone.`} Nothing is made until you press Make.`, { ok: tr("Make") })) return;
      setBusy("make");
      const made = await api.queueRender(rd, ids, pick.provider, pick.model, stage === "video" ? {} : { _variants: n }, [], kind);
      if (stage !== "video") {
        await api.make("tag", dir, { jobs: made.map((j) => j.id), purpose: stage });
        if (stage === "keyframe") for (const id of ids) await api.make("reference", dir, { shot: id }).catch(() => {});
      }
      setNote(tr("Started {n} {n2}. They appear here as they finish.", { n: made.length, n2: made.length === 1 ? tr("job") : tr("jobs") }));
      await load();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };

  const bring = async (shot: string, stage: MakeTab) => {
    const video = stage === "video";
    const f = await open({ multiple: false, filters: [{ name: video ? "Video" : "Picture", extensions: video ? ["mp4", "mov", "webm", "m4v"] : ["png", "jpg", "jpeg", "webp"] }] });
    if (typeof f === "string") await call("import", () => api.make("import", dir, { shot, stage, file: f }));
  };
  const soundtrack = async () => {
    const f = await open({ multiple: false, filters: [{ name: tr("Audio"), extensions: ["wav", "mp3", "m4a", "flac", "aac", "ogg"] }] });
    if (typeof f === "string") await call("sound", () => api.make("soundtrack", dir, { file: f }));
  };
  const doExport = async () => {
    setBusy("export"); setErr(""); setResult(null);
    try { setResult(await api.exportProject(rd, preset, { quality, audio: sound || null, fit })); tellWhenAway("Export finished"); } catch (e) { setErr(errorText(e)); tellWhenAway("Export stopped"); } finally { setBusy(""); }
  };

  const doHandoff = async () => {
    setBusy("handoff"); setErr(""); setHandoff(null);
    try { const r = await api.interchange(dir); setHandoff(r); await revealItemInDir(r.dir).catch(() => {}); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };

  if (!st) return <div className="mk"><div className="film-load dim">{err || tr("Getting the film ready…")}</div></div>;
  const t = TABS.find((x) => x.id === tab)!;
  const stage = tab === "deliver" ? null : tab;

  return (
    <div className={`mk ${grid ? "thirds" : ""}`}>
      {voiceOpen && <VoiceoverSheet dir={dir} onClose={() => setVoiceOpen(false)} />}
      {planOpen && st && <RoutingSheet dir={st.render_dir} onClose={() => setPlanOpen(false)} />}
      {trying && (tab === "video" || tab === "keyframe") && st.shots.some((s) => s.id === trying) && <TryModelSheet dir={dir} rd={rd} stage={tab} s={st.shots.find((s) => s.id === trying)!}
        onClose={() => setTrying(null)} onChanged={load} />}
      {dropped}
      {coverage && <Coverage dir={dir} onClose={() => setCoverage(false)} onChanged={() => void load()} />}
      {batches && <Batches dir={dir} onClose={() => { setBatches(false); void load(); }} />}
      <div className="mk-head">
        {tab !== "deliver" ? <div className="cw-tabs" role="tablist">{TABS.filter((x) => x.id !== "deliver").map((x) => <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? "on" : ""} onClick={() => onTab(x.id)}>{x.label}
          <span className="dim"> {st.counts[x.id as "storyboard" | "keyframe" | "video"]}/{st.counts.shots}</span></button>)}</div> : <h2 className="mk-title">{tr("Export")}</h2>}
        <div style={{ flex: 1 }} />
        {tab !== "deliver" && <button className="btn small ghost" onClick={() => setCoverage(true)} title={tr("What each scene may be missing: suggestions you accept or dismiss. Nothing is made.")}>{tr("Coverage…")}</button>}
        {tab !== "deliver" && <button className="btn small ghost" onClick={() => setBatches(true)} title={tr("Make several shots one at a time, inside a spending limit you sign. You see the price first.")}>{tr("Batches…")}</button>}
        {st.active > 0 && <span className="mk-active" role="status">{tr("Making {active}…", { active: st.active })}</span>}
      </div>
      {tab !== "deliver" && <FilmStrip dir={dir} rd={rd} shots={st.shots} selected={picked} onChanged={() => void load()}
                 onSelect={(id) => { setPicked(id); document.getElementById(`mk-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }} />}
      <p className="dim mk-blurb">{t.blurb}</p>
      {stage && stage !== "video" && <PlaceNotice dir={dir} onOpenPlaces={onOpenPlaces} />}
      {stage && <GoldenNotes stage={stage} shots={st.shots} voices={voices} onVoices={() => setVoiceOpen(true)} />}
      {note && <p className="cw-note" role="status">{note} <button className="link" onClick={() => setNote("")}>{tr("OK")}</button></p>}
      {err && <p className="error-text" role="alert">{err}</p>}

      {stage && <>
        <div className="mk-bar">
          <button className={`btn ghost sm ${grid ? "on" : ""}`} aria-pressed={grid} onClick={() => setGrid((g) => { try { localStorage.setItem("pf-thirds", g ? "0" : "1"); } catch { /* a convenience only */ } return !g; })} title={tr("Draw the rule-of-thirds lines over the pictures, to judge where people sit in the frame")}>{tr("Thirds grid")}</button>
          <button className="btn primary" disabled={!!busy} onClick={() => generate(stage, st.shots.filter((s) => ready(s, stage) && (stage === "video" || !s[stage].locked) && !done(s, stage)).map((s) => s.id))}>
            {tr("Make all that are missing")}</button>
          <button className="btn ghost sm" onClick={() => setPlanOpen(true)} title={tr("Which models make this film, and the most it may spend")}>{tr("Plan & budget…")}</button>
          {stage === "keyframe" && <button className="btn" disabled={!!busy || !hc || st.counts.keyframe === 0} onClick={checkHands}
            title={tr("One AI look at each chosen picture for wrong hands, bodies and faces, before any video is made from it. About two cents each.")}>{busy === "check" ? tr("Checking…") : tr("Check hands & faces{n}", { n: hc?.shots.length ? ` (${hc.shots.length})` : "" })}</button>}
          <span className="mk-sum num">{st.counts[stage]}{" "}{tr("of")}{" "}{st.counts.shots}{" "}{tr("done")}</span><span className="dim">{tr("Each one shows its price first. Locked and chosen work is never replaced.")}</span>
        </div>
        <CostForecast dir={dir} />
        <div className="mk-grid">{st.shots.map((s) => <Card key={s.id} dir={dir} rd={rd} stage={stage} s={s} busy={!!busy}
          onMake={(n) => generate(stage, [s.id], n)} onBring={() => bring(s.id, stage)}
          onChoose={(job) => call("choose", () => api.make("choose", dir, { shot: s.id, stage, job }))}
          flag={flagFor(s.id)}
          onTry={() => setTrying(s.id)}
          onLock={async (on) => { const f = flagFor(s.id); if (on && stage === "keyframe" && f?.state === "fail" && !await ask(`The check found a problem in this picture: ${f.detail || "hands, body or face look wrong"}.\n\nLock it anyway?`, { ok: tr("Lock anyway") })) return; await call("lock", () => api.make("lock", dir, { shot: s.id, stage, on })); }} />)}</div></>}

      {tab === "deliver" && <div className="mk-deliver">
        <div className="mk-ready" role="status">
          <div><b className="num">{st.counts.video}</b><span>{tr("of {shots} shots have a take", { shots: st.counts.shots })}</span></div>
          <div className="mk-meter" aria-hidden="true"><i style={{ width: `${st.counts.shots ? Math.round((100 * st.counts.video) / st.counts.shots) : 0}%` }} /></div>
          <span className={st.counts.video === st.counts.shots && st.counts.shots > 0 ? "mk-flag ok" : "mk-flag"}>{st.counts.video === st.counts.shots && st.counts.shots > 0 ? tr("Complete") : tr("Draft: missing shots show as pictures")}</span>
        </div>
        <FirstLook dir={dir} rd={rd} pictures={st.counts.storyboard + st.counts.keyframe} disabled={!!busy} />
        <CostForecast dir={dir} />
        <div className="mk-panels">
          <section className="mk-panel"><span className="mk-n num">1</span><h3>{tr("Soundtrack")}</h3>
            <p className="mk-big">{st.soundtrack.kind === "file" ? <>{tr("Using")}{" "}<b>{st.soundtrack.name ?? st.soundtrack.file}</b></> : tr("Silence, the length of the film")}</p>
            <p className="dim">{tr("Music, a dialogue mix or an ADR track you made elsewhere. It is copied in untouched and laid under the film.")}</p>
            <p className="dim mk-voices">{voices ? (voices.people === 0 ? tr("Nobody speaks in this film yet.") : tr("Your own voices: {recorded} of {people} recorded.", { recorded: voices.recorded, people: voices.people })) : ""} <button className="link" onClick={() => setVoiceOpen(true)}>{tr("Voiceover…")}</button></p>
            <div className="film-actions"><button className="btn" disabled={!!busy} onClick={soundtrack}>{tr("Choose a soundtrack…")}</button>
              {st.soundtrack.kind === "file" && <button className="btn ghost" disabled={!!busy} onClick={() => call("sound", () => api.make("soundtrack", dir, { file: null }))}>{tr("Use silence")}</button>}</div></section>
          <section className="mk-panel"><span className="mk-n num">2</span><h3>{tr("Export the film")}</h3>
            <p className="mk-big">{tr("One video file")}</p>
            <p className="dim">{tr("Shots without a take appear as picture cards, so the film is marked as a draft until every shot has one.")}</p>
            <div className="film-actions"><select className="text-input" value={preset} onChange={(e) => { setPresetTouched(true); setPreset(e.target.value); }} aria-label={tr("Format")}>{PRESETS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
              <button className="btn primary" disabled={!!busy || st.counts.video === 0} onClick={doExport}>{busy === "export" ? tr("Exporting…") : tr("Export the film")}</button></div>
            <div className="mk-options">
              <select className="text-input" value={quality} onChange={(e) => setQuality(e.target.value as Quality)} aria-label={tr("Quality")} title={QUALITIES.find((q) => q.id === quality)?.use}>
                {QUALITIES.map((q) => <option key={q.id} value={q.id}>{q.label}{q.sameAsFilm ? tr(" (the film as made)") : q.id === "master" ? tr(" (ProRes, lossless sound)") : ""}</option>)}</select>
              <select className="text-input" value={sound} onChange={(e) => setSound(e.target.value as SoundId | "")} aria-label={tr("Sound quality")}>
                <option value="">{tr("Sound as the quality")}</option>{SOUNDS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
              {preset !== formatFor(aspect) && <select className="text-input" value={fit} onChange={(e) => setFit(e.target.value as Fit)} aria-label={tr("How the picture fits")}>
                <option value="fill">{tr("Crop to fill")}</option><option value="blur">{tr("Keep the whole picture, blurred behind")}</option></select>}</div>
            {st.counts.video === 0 && <p className="dim mk-gate">{tr("Make at least one video first.")}</p>}
            {result && <div className="mk-result"><b>{result.draft ? tr("Draft exported") : tr("Exported")}</b> · {result.width}×{result.height} · {result.duration.toFixed(1)}s<br />
              <span className="dim">{result.path}</span><br /><button className="link" onClick={() => revealItemInDir(result.path)}>{tr("Show in folder")}</button>
              {result.delivery && !result.delivery.same_as_film && <><br /><b>{result.delivery.quality}</b> · {result.delivery.info.video} · {result.delivery.info.audio} · {bytesWords(result.delivery.info.bytes)}<br />
                <button className="link" onClick={() => revealItemInDir(result.delivery!.path)}>{tr("Show the {quality} file", { quality: result.delivery.quality })}</button></>}
              {result.delivery_error && <><br /><span className="why" role="alert">{result.delivery_error}</span></>}</div>}</section>
          <section className="mk-panel"><span className="mk-n num">3</span><h3>{tr("Hand off to an editor")}</h3>
            <p className="mk-big">{tr("Your film is never trapped here")}</p>
            <p className="dim">{tr("One folder: the cut as an EDL (Premiere Pro, Resolve, Avid), OpenTimelineIO and Final Cut Pro XML, a shot manifest, subtitles, and copies of the takes and soundtrack.")}</p>
            <div className="film-actions"><button className="btn" disabled={!!busy || st.counts.video === 0} onClick={doHandoff}>{busy === "handoff" ? tr("Writing…") : tr("Write the hand-off folder")}</button></div>
            {handoff && <div className="mk-result"><b>{tr("Written")}</b> · {handoff.placed}{" "}{tr("of")}{" "}{handoff.shots}{" "}{tr("shots placed")}{handoff.missing.length ? tr("; no take yet: {n}", { n: handoff.missing.join(", ") }) : ""}<br />
              {(handoff.audio_tracks?.length ?? 0) > 0 && <>{tr("Sound on")}{" "}{handoff.audio_tracks!.length}{" "}{tr("tracks (")}{handoff.audio_tracks!.map((t) => t.name).join(", ")}){handoff.stems?.length ? tr(", and each as one file in audio/stems") : ""}.<br /></>}
              {handoff.problems?.length === 0 && <span className="ok">{tr("Read back as an editor would: nothing missing, nothing overlapping.")}<br /></span>}
              {handoff.problems?.map((p, i) => <span key={i} className="why" role="alert">{p}<br /></span>)}
              <span className="dim">{handoff.dir}</span></div>}</section>
        </div>
      </div>}
    </div>
  );
}

/** "Try another model" is for a shot that has been made (or tried and failed) and isn't what you wanted. */
export const canTry = (s: MakeShot, stage: "storyboard" | "keyframe" | "video"): boolean =>
  stage === "video" ? s.video.takes.some((t) => t.ok || t.state === "failed") : stage === "keyframe" && s.keyframe.options.some((o) => o.ok || o.state === "failed");

const done = (s: MakeShot, stage: "storyboard" | "keyframe" | "video") => stage === "video" ? !!s.video.takes.find((x) => x.ok) : !!s[stage].chosen || s[stage].options.some((o) => o.ok || ["queued", "submitting", "submitted"].includes(o.state));
/** Two nudges that keep the production in order: test one shot before making them all, and attach the voices before the video (the mouth follows a recording only if it is there when the video is made). */
export function goldenNotes(stage: "storyboard" | "keyframe" | "video", shots: MakeShot[], voices: VoiceStatus | null): { test: MakeShot | null; voices: boolean } {
  const made = shots.filter((s) => (stage === "video" ? s.video.takes.some((t) => t.ok) : s[stage].options.length > 0 || !!s[stage].chosen)).length;
  const ok = (s: MakeShot) => (stage === "video" ? !!s.keyframe.chosen : true);
  const talky = new Set((voices?.shots ?? []).filter((v) => v.people.some((p) => (p.lines ?? []).length > 0)).map((v) => v.id));
  const test = shots.length >= 4 && made === 0 ? shots.find((s) => ok(s) && talky.has(s.id)) ?? shots.find(ok) ?? null : null;
  return { test, voices: stage === "video" && !!voices && voices.people > 0 && voices.missing > 0 && shots.some((s) => talky.has(s.id)) };
}

function GoldenNotes({ stage, shots, voices, onVoices }: { stage: "storyboard" | "keyframe" | "video"; shots: MakeShot[]; voices: VoiceStatus | null; onVoices: () => void }) {
  const g = goldenNotes(stage, shots, voices);
  if (stage === "storyboard" || (!g.test && !g.voices)) return null;
  return (
    <div className="mk-golden">
      {g.voices && <p role="note"><I.Mic size={13} /> <b>{voices!.missing}{" "}{tr("of")}{" "}{voices!.people}{" "}{tr("voices have no recording yet.")}</b>{" "}{tr("Attach them before you make the video, so each mouth follows its voice.")}{" "}<button className="link" onClick={onVoices}>{tr("Voiceover…")}</button></p>}
      {g.test && <p role="note"><I.Clapper size={13} />{" "}{tr("Before you make all")}{" "}{shots.length}, <b>{tr("test one shot")}</b>: {g.test.id}{tr(". If it looks right, make the rest.")}{" "}<button className="link" onClick={() => document.getElementById(`mk-${g.test!.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" })}>{tr("Show {id}", { id: g.test.id })}</button></p>}
    </div>
  );
}

/** A stage is open for a shot once the one before it has a choice. */
const ready = (s: MakeShot, stage: "storyboard" | "keyframe" | "video") => stage === "video" ? !!s.keyframe.chosen : true;      // a video needs its picture; a picture needs nothing (panels are optional)

function Card({ dir, rd, stage, s, busy, flag, onMake, onBring, onChoose, onLock, onTry }: { dir: string; rd: string; stage: "storyboard" | "keyframe" | "video"; s: MakeShot; busy: boolean; flag?: { state: "fail" | "look"; detail: string };
  onMake: (variants: number) => void; onBring: () => void; onChoose: (job: string) => void; onLock: (on: boolean) => void; onTry: () => void }) {
  void dir;
  const url = (rel: string | null) => (rel ? api.mediaUrl(`${rd}/${rel}`) : "");
  const open_ = stage === "video" ? s.video.takes.some((t) => ["queued", "submitting", "submitted"].includes(t.state)) : s[stage].options.some((o) => ["queued", "submitting", "submitted"].includes(o.state));
  const gate = !ready(s, stage) ? "Choose a picture first." : "";
  const locked = stage !== "video" && s[stage].locked;
  const chosenVideo = s.video.takes.find((t) => t.approved && t.ok) ?? s.video.takes.find((t) => t.ok);
  const preview = stage === "video" ? chosenVideo?.video ?? null : s[stage].chosen;
  const options = stage === "video" ? [] : s[stage].options.filter((o) => o.ok);
  const waiting = !preview && options.length > 0;                       // pictures are there and none has been chosen yet
  return (
    <article id={`mk-${s.id}`} data-shot-id={s.id} className={`mk-card ${locked ? "locked" : ""}`}>
      <div className="mk-pic">
        {preview ? (stage === "video" ? <video src={url(preview)} controls preload="metadata" /> : <img src={url(preview)} alt={`${s.id}`} />) : <span className="dim">{open_ ? tr("Making…") : waiting ? tr("Pick one below") : tr("Nothing yet")}</span>}
        <span className="mk-id num">{s.id}</span>{flag && stage !== "storyboard" && <span className={`mk-check ${flag.state}`} title={flag.detail}>{flag.state === "fail" ? tr("hands or face?") : tr("look closely")}</span>}{open_ && <span className="mk-busy">{tr("making")}</span>}{locked && <span className="mk-lock">{tr("locked")}</span>}
      </div>
      <div className="mk-meta"><b>{s.title || s.id}</b><span className="dim">{s.framing || "—"} · {s.duration}s</span></div>
      <VoiceChip dir={dir} shotId={s.id} compact />
      {stage === "video" && s.video.takes.length > 1 && <div className="mk-opts">{s.video.takes.filter((t) => t.ok).reverse().map((t, i) => (      /* the list arrives newest first; Take 1 stays the first one made, so a new take never renumbers the others */
        <button key={t.job} className={t.approved ? "on" : ""} onClick={() => onChoose(t.job)} title={`${t.model}${t.approved ? " (approved)" : ""}`}>{tr("Take")}{" "}{i + 1}{t.approved ? " ✓" : ""}</button>))}</div>}
      {options.length > 0 && <div className="mk-opts">{options.map((o) => (
        <button key={o.job} className={s[stage as "storyboard" | "keyframe"].chosen === o.image ? "on" : ""} disabled={locked} onClick={() => onChoose(o.job)} title={o.model}>
          <img src={url(o.image)} alt={tr("option")} /></button>))}</div>}
      {s[stage === "video" ? "keyframe" : stage].options.some((o) => o.state === "failed") && <p className="error-text mk-fail">{tr("One failed:")}{" "}{s[stage === "video" ? "keyframe" : stage].options.find((o) => o.state === "failed")?.error ?? tr("try again")}</p>}
      {flag && stage === "keyframe" && flag.detail && <p className={`mk-flagtext ${flag.state}`}>{flag.detail} <span className="dim">{tr("Make more, or fix the hand in the Timeline view.")}</span></p>}
      {gate && <p className="dim mk-gate">{gate}</p>}
      <div className="mk-actions">
        <button className="btn primary sm" disabled={busy || !!gate || locked || open_} onClick={() => onMake(2)}>{preview ? tr("Make more") : tr("Make")}</button>
        {stage !== "video" && <button className="btn ghost sm" disabled={busy || locked} onClick={onBring}>{tr("Use mine…")}</button>}
        {stage === "video" && <button className="btn ghost sm" disabled={busy} onClick={onBring}>{tr("Use my video…")}</button>}
        {stage !== "video" && (locked ? <button className="link" disabled={busy} onClick={() => onLock(false)}>{tr("Unlock")}</button>
          : <button className="link" disabled={busy || !s[stage].chosen} onClick={() => onLock(true)}>{tr("Lock")}</button>)}
      </div>
      {canTry(s, stage) && <button className="link mk-try" onClick={onTry} title={tr("Not what you wanted? Make this one shot on another model and compare the two")}>{tr("Try another model…")}</button>}
    </article>
  );
}
