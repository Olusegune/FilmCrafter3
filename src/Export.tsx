import { useEffect, useState } from "react";
import { tellWhenAway } from "./attention";
import { Sheet } from "./Sheet";
import { FinishPanel } from "./FinishPanel";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { api, errorText, fmtTime, type EditorPackage, type ExportResult, type LatestFilm } from "./api";
import { CaptionsPanel } from "./Captions";
import { OverlaysPanel } from "./Overlays";
import * as I from "./icons";
import { EXPORT_FORMATS, formatFor } from "./exportFormats";
import { PLATFORMS, QUALITIES, SOUNDS, bytesWords, deliveryEstimate, frameSize, platformPreset, sizeWords, type Fit, type Quality, type SoundId } from "./delivery";

const PRESETS = EXPORT_FORMATS;
type Step = "shape" | "quality" | "extras";
const STEPS: { id: Step; label: string }[] = [{ id: "shape", label: "Shape" }, { id: "quality", label: "Quality and sound" }, { id: "extras", label: "Extras" }];

/**
 * Export, in three short steps (Shape, then Quality and sound, then Extras) with the Export button always in view. The film's timeline is the clock; every cut lands on its frame.
 * The sheet says what the file will be before Export, and what was really made after (read back from the file). Your last film stays at the top until you make a new one.
 */
export function ExportSheet({ dir, projectAspect, shots, rendered, seconds, onClose }: {
  dir: string; projectAspect?: string; shots: number; rendered: number; seconds?: number; onClose: () => void;
}) {
  const natural = formatFor(projectAspect);
  const [preset, setPreset] = useState(natural);
  const [step, setStep] = useState<Step>("shape");
  const [madeFor, setMadeFor] = useState("");
  const [quality, setQuality] = useState<Quality>("large");
  const [sound, setSound] = useState<SoundId | "">("");                           // "" = the quality's own sound
  const [fit, setFit] = useState<Fit>("fill");
  const [focus, setFocus] = useState(0.5);
  const [phone, setPhone] = useState(false);
  const [clean, setClean] = useState(false);                                     // no text on the picture; never remembered, so a later export is not bare by surprise
  const [last, setLast] = useState<LatestFilm | null>(null);
  useEffect(() => { api.exportLatest(dir).then(setLast).catch(() => setLast(null)); }, [dir]);
  const chooseFor = (id: string) => {                                              // a place sets the shape and the quality; both can still be changed
    setMadeFor(id);
    const p = PLATFORMS.find((x) => x.id === id);
    if (p) { setPreset(platformPreset(p.preset, natural)); setQuality(p.quality); setSound(""); }
  };
  const size = frameSize(preset);
  const est = deliveryEstimate(size.w, size.h, seconds ?? 0, quality, sound || null);
  const qLabel = QUALITIES.find((q) => q.id === quality)?.label ?? quality;
  const [progress, setProgress] = useState<{ stage: string; p: number; detail?: string } | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState("");
  const [pkg, setPkg] = useState<EditorPackage | null>(null);
  const [sending, setSending] = useState("");
  const [extra, setExtra] = useState<ExportResult | null>(null);                  // the vertical version, made from the ready screen
  const [extraBusy, setExtraBusy] = useState(false);
  const [ran, setRan] = useState("");                                              // which format the film on show was made in
  const [sum, setSum] = useState<null | { video: number; still: number; none: number; stale: number; major: number; minor: number }>(null);
  useEffect(() => {   // before exporting: what's in the cut, and what's still open
    Promise.all([api.golden<{ video: string[]; still: string[]; none: string[]; stale: string[] }>(dir, "status"),
                 api.supervisor<{ summary: { major: number; minor: number } }>(dir, "list").catch(() => null)])
      .then(([g, s]) => setSum({ video: g.video.length, still: g.still.length, none: g.none.length, stale: g.stale.length,
                                 major: s?.summary.major ?? 0, minor: s?.summary.minor ?? 0 })).catch(() => {});
  }, [dir]);

  useEffect(() => {
    const un = api.onEngine((e) => {
      if (e.task === "export" && e.stage) setProgress({ stage: e.stage, p: (e.progress as number) ?? 0, detail: e.detail as string });
    });
    return () => { un.then((f) => f()); };
  }, []);

  const toEditor = async (target: "premiere" | "resolve", film = result?.path) => {
    if (!film) return;
    setError(""); setSending(target);
    try { const r = await api.editorExport(dir, target, film); setPkg(r); await revealItemInDir(r.path).catch(() => {}); }
    catch (e) { setError(errorText(e)); } finally { setSending(""); }
  };
  const run = async () => {
    setPkg(null); setError(""); setResult(null); setExtra(null); setRan(preset); setProgress({ stage: "starting", p: 0 });
    let made: ExportResult | null = null;
    try { made = await api.exportProject(dir, preset, { quality, audio: sound || null, fit, focus, clean }); setResult(made); tellWhenAway("Export finished"); }
    catch (e) { setError(errorText(e)); tellWhenAway("Export stopped"); }
    finally { setProgress(null); }
    if (made && phone && preset !== "vertical" && !made.draft) await makeVertical();
    api.exportLatest(dir).then(setLast).catch(() => {});
  };

  const makeVertical = async () => {                       // a separate file, made here and free; the film just exported is not touched
    setError(""); setExtraBusy(true); setProgress({ stage: "starting", p: 0 });
    try { setExtra(await api.exportProject(dir, "vertical", { fit, focus, clean })); } catch (e) { setError(errorText(e)); } finally { setExtraBusy(false); setProgress(null); }
  };
  // `rendered` counts finished takes; the film's own check (`sum`) also looks for the files, so a take whose file has gone is not called ready.
  const cards = sum ? sum.none : 0;
  const have = Math.min(rendered, shots - cards);
  const draft = have < shots;
  return (
    <Sheet label="Export" onDismiss={progress ? undefined : onClose}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
          <div>
            <h2>Export</h2>
            <p className="sub">{have} of {shots} shots rendered.
              {draft ? " Shots without a take appear as storyboard cards, so this will be a draft cut." : " Ready for a final export."}</p>
          </div>
          {!progress && <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close /></button>}
        </div>

        {last && !result && !progress && <div className="exp-last" role="group" aria-label="Your last film">
          <div><span className="dim">Your last film</span> <b>{last.name}</b>{last.draft ? <span className="dim"> (draft)</span> : null}
            <span className="dim"> · {bytesWords(last.bytes)} · {new Date(last.modified * 1000).toLocaleString()}</span>
            {last.delivery.length > 0 && <span className="dim"> · also {last.delivery.map((p) => p.split(/[\\/]/).pop()!.replace(last.name.replace(/\.(mp4|mov)$/, "") + " - ", "")).join(", ")}</span>}</div>
          <div className="exp-last-row">
            <button className="btn sm" onClick={() => revealItemInDir(last.path)}>Show in folder</button>
            <button className="btn sm" disabled={!!sending} onClick={() => toEditor("premiere", last.path)}>{sending === "premiere" ? "Preparing…" : "Send to Premiere Pro"}</button>
            <button className="btn sm" disabled={!!sending} onClick={() => toEditor("resolve", last.path)}>{sending === "resolve" ? "Preparing…" : "Send to DaVinci Resolve"}</button></div>
        </div>}
        {sum && !result && <div className={`exp-sum ${sum.major || sum.none || sum.stale ? "warn" : "ok"}`}>
          <div className="exp-counts"><span><b>{sum.video}</b> video</span><span><b>{sum.still}</b> moving stills</span>
            <span><b>{sum.none}</b> storyboard cards</span></div>
          {(sum.major > 0 || sum.stale > 0) ? <div>{sum.major > 0 && <>{sum.major} serious finding{sum.major === 1 ? "" : "s"} still open. </>}
            {sum.stale > 0 && <>{sum.stale} video{sum.stale === 1 ? " was" : "s were"} made from an older keyframe. </>}
            <button className="link" onClick={() => { onClose(); window.dispatchEvent(new Event("pf-open-supervisor")); }}>Review in the Supervisor</button> or export as it is.</div>
            : <div>Nothing serious is open{sum.minor ? ` (${sum.minor} minor notes)` : ""}.</div>}
        </div>}
        {!progress && <div className="exp-steps" role="tablist" aria-label="Export steps">
          {STEPS.map((s, i) => <button key={s.id} role="tab" aria-selected={step === s.id} className={step === s.id ? "on" : ""} onClick={() => setStep(s.id)}>
            <span className="num">{i + 1}</span> {s.label}</button>)}
        </div>}

        {!progress && step === "shape" && <div role="tabpanel" aria-label="Shape">
          <label className="exp-for"><span>Made for</span>
            <select className="text-input" value={madeFor} onChange={(e) => chooseFor(e.target.value)} aria-label="Made for">
              <option value="">Choose the shape yourself</option>
              {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select></label>
          {madeFor && <p className="dim exp-note">{platformNote(madeFor)}</p>}
          <div className="preset-grid" role="radiogroup" aria-label="Format">
            {PRESETS.map((p) => (
              <button key={p.id} role="radio" aria-checked={preset === p.id} className={`preset ${preset === p.id ? "on" : ""}`}
                      onClick={() => { setPreset(p.id); setMadeFor(""); }} disabled={!!progress}>
                <span className="frame" style={{ aspectRatio: String(p.ar) }} />
                <span className="pl">{p.label}{p.id === natural && <span className="rec"> · project</span>}</span>
                <span className="ps">{p.sub}</span>
              </button>
            ))}
          </div>
          {preset !== natural && <div className="exp-fit" role="radiogroup" aria-label="How the picture fits">
            <p className="dim">Shots are framed for {projectAspect ?? "16:9"}. In this shape:</p>
            <label><input type="radio" name="fit" checked={fit === "fill"} onChange={() => setFit("fill")} /> <b>Crop to fill the frame</b></label>
            {fit === "fill" && <label className="exp-focus"><span className="dim">Keep the</span>
              <input type="range" min={0} max={1} step={0.05} value={focus} onChange={(e) => setFocus(Number(e.target.value))} aria-label="Where the crop sits, left to right"
                     style={{ ["--v" as string]: `${focus * 100}%` }} />
              <span className="dim num">{focus < 0.34 ? "left" : focus > 0.66 ? "right" : "middle"}</span></label>}
            {fit === "fill" && (PRESETS.find((p) => p.id === preset)?.ar ?? 1) < 1 && <p className="dim exp-note">A shot whose part to keep you chose in Presets › Vertical version keeps its own choice.</p>}
            <label><input type="radio" name="fit" checked={fit === "blur"} onChange={() => setFit("blur")} /> <b>Keep the whole picture</b> <span className="dim">over a blurred copy of itself, so nothing is cut off</span></label>
          </div>}
        </div>}

        {!progress && step === "quality" && <div role="tabpanel" aria-label="Quality and sound">
          <div className="exp-quality" role="radiogroup" aria-label="Quality">
            {QUALITIES.map((q) => <button key={q.id} role="radio" aria-checked={quality === q.id} className={`exp-q ${quality === q.id ? "on" : ""}`} onClick={() => { setQuality(q.id); setMadeFor(""); }}>
              <b>{q.label}</b><span className="dim">{q.use}</span></button>)}
          </div>
          <label className="exp-for"><span>Sound</span>
            <select className="text-input" value={sound} onChange={(e) => setSound(e.target.value as SoundId | "")} aria-label="Sound quality">
              <option value="">{`As the quality: ${SOUNDS.find((s) => s.id === QUALITIES.find((q) => q.id === quality)?.audio)?.label}`}</option>
              {SOUNDS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select></label>
          <p className="dim exp-note">The sound is its own choice, whatever the picture's size. A compressed copy is made from the film's sound mix itself, once; nothing here levels or squeezes the dialogue or music.</p>
        </div>}

        {!progress && step === "extras" && <div role="tabpanel" aria-label="Extras">
          <CaptionsPanel dir={dir} />
          <OverlaysPanel dir={dir} />
          <FinishPanel dir={dir} />
          <label className="exp-phone"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} />
            <span><b>No text on the picture</b> <span className="dim">Leaves out titles, on-screen text and captions, for editing or translating elsewhere. The captions file (.srt) is still written.</span></span></label>
          {preset !== "vertical" && <label className="exp-phone"><input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} />
            <span><b>Also make a vertical copy for phones</b> <span className="dim">A separate 9:16 file for TikTok, Reels and Shorts, made after the film (not for a draft). Free: made on this computer.</span></span></label>}
        </div>}


        {progress && (
          <div style={{ marginTop: 18 }}>
            <div className="dim">{progress.stage === "assembling" ? `Assembling ${progress.detail ?? ""}` : cap(progress.stage)}</div>
            <div className="progress"><i style={{ width: `${Math.round(progress.p * 100)}%` }} /></div>
          </div>
        )}
        {result && (
          <div className="export-done">
            <div className="status-ok"><I.Check size={16} /> Exported {result.draft ? "draft " : ""}— {result.width}×{result.height}, {result.fps} fps, {fmtTime(result.duration)}</div>
            <div className="dim" style={{ wordBreak: "break-all", marginTop: 6 }}>{result.path}</div>
            {!result.draft && (
              <div className="export-ready" role="status">
                <b>Your film is ready.</b> <span className="dim">{fmtTime(result.duration)} at {result.width}×{result.height}.</span>
                <div className="export-ready-row">
                  <button className="btn primary" onClick={() => revealItemInDir(result.path)}>Show the film in its folder</button>
                  {ran !== "vertical" && !extra && <button className="btn" disabled={extraBusy || !!progress} onClick={() => void makeVertical()}>{extraBusy ? "Making the vertical version…" : "Also make a vertical version for phones"}</button>}
                </div>
                {ran !== "vertical" && !extra && <p className="dim">A separate file for TikTok, Reels and Shorts, framed for a phone with captions kept clear of the bottom. The film above is not changed. Free: it is made on this computer.</p>}
                {extra && (
                  <div className="export-extra">
                    <div className="status-ok"><I.Check size={16} /> The vertical version is ready — {extra.width}×{extra.height}, {fmtTime(extra.duration)}</div>
                    <div className="dim" style={{ wordBreak: "break-all" }}>{extra.path}</div>
                    <button className="link" onClick={() => revealItemInDir(extra.path)}>Show the vertical version in its folder</button>
                  </div>)}
              </div>)}
            {result.delivery && <div className="exp-made" role="status" aria-label="What was made">
              <div className="status-ok"><I.Check size={14} /> {result.delivery.same_as_film ? `The ${result.delivery.quality} file is the film itself.` : `${result.delivery.quality} file made beside the film.`}</div>
              <div className="dim">Read back from the file: {result.delivery.info.w}×{result.delivery.info.h}, {result.delivery.info.video ?? "no picture"}, {result.delivery.info.audio ?? "no sound"}{result.delivery.info.audio_hz ? ` ${result.delivery.info.audio_hz / 1000} kHz` : ""}, .{result.delivery.container}, {bytesWords(result.delivery.info.bytes)}{result.delivery.audio_from ? `; sound from ${result.delivery.audio_from}` : ""}.</div>
              {!result.delivery.same_as_film && <><div className="dim" style={{ wordBreak: "break-all" }}>{result.delivery.path}</div>
                <button className="link" onClick={() => revealItemInDir(result.delivery!.path)}>Show the {result.delivery.quality} file in its folder</button></>}
            </div>}
            {result.delivery_error && <div className="error-text">{result.delivery_error}</div>}
            {result.loudness && <div className="dim" title="Integrated loudness of the whole film in LUFS, its loudness range in LU, and its highest peak">
              Loudness {result.loudness.lufs} LUFS{result.loudness.true_peak_db != null ? `, peak ${result.loudness.true_peak_db} dB` : ""}.
              {result.loudness.lufs > -11 ? " Louder than most streaming sites play (about -14 LUFS), so they will turn it down." : result.loudness.lufs < -20 ? " Quiet next to most films (streaming sites play at about -14 LUFS)." : " Close to what streaming sites play (about -14 LUFS)."}</div>}
            {result.check && <ExportChecked check={result.check} />}
            {!!result.captions && <div className="dim">Captions drawn{result.subtitles ? <>; subtitles file written: <span style={{ wordBreak: "break-all" }}>{result.subtitles}</span></> : "."}</div>}
            {!!result.overlays && <div className="dim">{result.overlays} on-screen text{result.overlays === 1 ? "" : "s"} drawn.</div>}
            {result.overlay_error && <div className="error-text">On-screen text wasn't added: {result.overlay_error} The film itself is fine.</div>}
            <div className="editor-send">
              <span className="dim">Edit it further:</span>
              <button className="btn sm" disabled={!!sending} onClick={() => toEditor("premiere")} title="Writes one import file: a bin with this film and its shots as timelines">
                {sending === "premiere" ? "Preparing…" : "Send to Premiere Pro"}</button>
              <button className="btn sm" disabled={!!sending} onClick={() => toEditor("resolve")} title="Writes one import file: a media pool with this film and its shots as timelines">
                {sending === "resolve" ? "Preparing…" : "Send to DaVinci Resolve"}</button>
            </div>
            {pkg && <div className="editor-done">
              <div className="status-ok"><I.Check size={16} /> Import file for {pkg.app} is ready</div>
              <div className="dim">{pkg.steps}</div>
              <div className="dim">{pkg.sequences === 2 ? `Two timelines: the finished film, and ${pkg.shot_clips} shot${pkg.shot_clips === 1 ? "" : "s"} laid out to re-edit` : "One timeline: the finished film"}.
                {pkg.missing.length > 0 ? ` ${pkg.missing.length} shot${pkg.missing.length === 1 ? " has" : "s have"} no take yet and ${pkg.missing.length === 1 ? "is" : "are"} left out of the shots timeline.` : ""}
                {" "}The files are used where they are: keep them in place, or relink in {pkg.app} if you move them.</div>
              <button className="link" onClick={() => revealItemInDir(pkg.path)}>Show the import file</button>
            </div>}
          </div>
        )}
        {error && <div className="error-text">{error}</div>}

        <div className="sheet-actions exp-actions">
          {!progress && !result && <div className="exp-will" role="status" aria-label="What the file will be">
          <b>Will be:</b> {size.w}×{size.h}, 24 fps, {est.video}, {est.sound}, .{est.container}
          {seconds ? <>, about {sizeWords(est.low)} to {sizeWords(est.high)}</> : null}.{" "}
          <span className="dim">{est.sameAsFilm ? "The film itself, as it is made." : `The film is made as usual, and a ${qLabel} file is written beside it; nothing is replaced.`}</span>
        </div>}
          {result && <button className="btn" onClick={() => revealItemInDir(result.path)}>Show in folder</button>}
          <button className="btn primary" onClick={run} disabled={!!progress}>{progress ? "Exporting…" : result ? "Export again" : "Export video"}</button>
        </div>
    </Sheet>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A place's note, always ending with the reminder that sites change their rules (once, not twice when the note already says to check). */
export const platformNote = (id: string): string => {
  const n = PLATFORMS.find((p) => p.id === id)?.note ?? "";
  return /check/i.test(n) ? n : `${n} Sites change their rules: check the site's current limits before uploading.`;
};

/** What reading the finished film back found. Faults first; a clean film says so in one line. */
function ExportChecked({ check }: { check: NonNullable<ExportResult["check"]> }) {
  const fix = check.findings.filter((f) => f.level === "fix"), look = check.findings.filter((f) => f.level === "look"), note = check.findings.filter((f) => f.level === "note");
  if (check.ok === null) return <div className="dim">{note[0]?.what ?? "The finished film could not be checked."}</div>;
  return (
    <div className="export-check" role={fix.length ? "alert" : "status"}>
      {!fix.length && !look.length ? <div className="status-ok"><I.Check size={14} /> Checked the finished film: the picture{check.has_sound ? " and sound are" : " is"} the length they should be{check.frames ? ` (${check.frames} frames)` : ""}, with nothing black or frozen.</div>
        : <div className={fix.length ? "error-text" : "dim"}><b>{fix.length ? "The finished film has a fault:" : "Worth a look in the finished film:"}</b></div>}
      {[...fix, ...look].map((f, i) => <div key={i} className={f.level === "fix" ? "error-text" : "dim"}>{f.what}</div>)}
      {note.map((f, i) => <div key={`n${i}`} className="dim">{f.what}</div>)}
    </div>
  );
}
