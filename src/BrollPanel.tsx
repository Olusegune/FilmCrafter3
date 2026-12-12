import { createPortal } from "react-dom";
import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { Sheet } from "./Sheet";
import * as I from "./icons";
import type { CutClip, CutFx, CutSource, CutState } from "./CutLane";
import { clockTime } from "./cutMath";

const MAX_TRACKS = 6;
const FX0: Required<CutFx> = { opacity: 100, x: 0, y: 0, scale: 100, fit: "cover", blend: "normal" };
const num = (v: string, d: number) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

/** One cutaway's numbers, changed together with Apply (so a half-typed number is never sent). */
function ClipRow({ c, track, src, s }: { c: CutClip; track: { id: string; locked: boolean }; src?: CutSource; s: CutState }) {
  const fx = { ...FX0, ...(c.fx ?? {}) };
  const [v, setV] = useState({ start: String(c.start_s), len: String(c.duration_s), inn: String(c.source_in_s), opacity: String(fx.opacity), scale: String(fx.scale), x: String(fx.x), y: String(fx.y), fit: fx.fit });
  const why = track.locked ? `Track ${track.id} is locked: unlock it to change this.` : s.busy ? "Working…" : "";
  const field = (label: string, key: keyof typeof v, step = "0.01", dis = false) => (
    <label className="br-field"><span>{label}</span><input type="number" step={step} value={v[key]} disabled={!!why || dis} onChange={(e) => setV({ ...v, [key]: e.target.value })} aria-label={`${label}, ${src?.name ?? c.source}`} /></label>);
  const apply = () => void s.edit("broll_set", { clip: c.id, start: num(v.start, c.start_s), duration: num(v.len, c.duration_s), ...(src?.kind === "video" ? { source_in: num(v.inn, c.source_in_s) } : {}),
    fx: { opacity: Math.round(num(v.opacity, 100)), scale: Math.round(num(v.scale, 100)), x: Math.round(num(v.x, 0)), y: Math.round(num(v.y, 0)), fit: v.fit } });
  return (
    <li className="br-clip">
      <div className="br-cliphead"><b>{src?.name ?? c.source}</b><span className="dim">{clockTime(c.start_s)} for {clockTime(c.duration_s)}</span>
        <button type="button" className="btn small ghost" onClick={() => void s.edit("broll_delete", { clip: c.id })} disabled={!!why} title={why || "Take this cutaway out of the film (the source stays in the library)"}>Take out</button></div>
      <div className="br-fields">
        {field("Starts at (s)", "start")}{field("Lasts (s)", "len")}{src?.kind === "video" && field("From inside the video (s)", "inn")}
        {field("Opacity (%)", "opacity", "1")}{field("Size (%)", "scale", "1")}{field("Across (%)", "x", "1")}{field("Down (%)", "y", "1")}
        <label className="br-field"><span>Fit</span><select value={v.fit} disabled={!!why} onChange={(e) => setV({ ...v, fit: e.target.value as "cover" | "contain" })} aria-label={`Fit, ${src?.name ?? c.source}`}>
          <option value="cover">Fill the frame</option><option value="contain">Show the whole picture</option></select></label>
        <button type="button" className="btn small" onClick={apply} disabled={!!why} title={why || "Change this cutaway"}>Apply</button>
      </div>
    </li>);
}

/**
 * B-roll: pictures and videos laid over the film on tracks of their own. They never lengthen the film, change a shot or a take, and have no sound of their own. The finished film and the rendered Preview show them; the main player does not.
 * Everything here is one named edit through the cut (so Undo covers it); the sources are copied into the film and the originals are never touched.
 */
export function BrollPanel({ s, time, onClose }: { s: CutState; time: number; onClose: () => void }) {
  const { cut } = s;
  const sources = cut?.sources ?? [];
  const tracks = (cut?.sequence.tracks ?? []).filter((t) => t.role === "broll");
  const [track, setTrack] = useState("");
  const [source, setSource] = useState("");
  const [start, setStart] = useState("");
  const [len, setLen] = useState("2");
  const tr = tracks.find((t) => t.id === track) ?? tracks[0];
  const src = sources.find((x) => x.id === source) ?? sources[0];
  const at = start === "" ? time : num(start, time);
  const reason = !src ? "Add a picture or a video to the library first." : !tr ? "Add a B-roll track first." : tr.locked ? `Track ${tr.id} is locked: unlock it to place a cutaway there.` : s.busy ? "Working…" : "";

  const add = async () => {
    const f = await open({ multiple: false, filters: [{ name: "Pictures and videos", extensions: ["png", "jpg", "jpeg", "webp", "mp4", "mov", "m4v", "webm"] }] });
    if (typeof f === "string") await s.run("source_add", { path: f });
  };
  const place = () => {
    if (!src || !tr) return;
    const want = num(len, 2);
    void s.edit("broll_place", { track: tr.id, source: src.id, start: at, duration: src.kind === "video" ? Math.min(want, src.seconds) : want });
  };

  return (
    createPortal(      // out of the timeline, whose playhead would otherwise draw over the panel
    <Sheet label="B-roll" className="library-sheet br-sheet" onDismiss={onClose}>
      <div className="vs-head"><h2>B-roll <span className="dim">cutaways laid over the film</span></h2><div style={{ flex: 1 }} />
        <button className="icon-btn" onClick={onClose} aria-label="Close"><I.Close size={18} /></button></div>
      <p className="sub">Pictures and videos shown over the film for a while. Free: nothing is made or sent. They never make the film longer, change a shot or a take, and have no sound of their own (a video's sound is not used). The finished film and the Preview button show them; the main player, which plays each shot's own file, does not. Undo takes any change back.</p>
      {s.err && <p className="error-text" role="alert">{s.err}</p>}

      <section aria-label="Library"><h3>Library</h3>
        <div className="sheet-actions"><button type="button" className="btn" onClick={() => void add()} disabled={s.busy}>Add a picture or video…</button>
          <span className="dim">It is copied into the film; the original is not touched.</span></div>
        {sources.length === 0 && <p className="dim">Nothing here yet.</p>}
        <ul className="br-list">{sources.map((x) => (
          <li key={x.id} className="br-source"><b>{x.name}</b><span className="dim">{x.kind === "video" ? `video, ${clockTime(x.seconds)}` : "picture"} · {x.w}×{x.h} · {size(x.bytes)} · {x.used.length ? `used by ${x.used.length} cutaway${x.used.length === 1 ? "" : "s"}` : "not used"}</span>
            <button type="button" className="btn small ghost" onClick={() => void s.run("source_remove", { source: x.id })} disabled={s.busy || x.used.length > 0}
                    title={x.used.length ? "A cutaway uses it: take those out first." : "Remove it from the library (the original file is not touched)"}>Remove</button></li>))}</ul>
      </section>

      <section aria-label="Tracks"><h3>Tracks</h3>
        <div className="sheet-actions"><button type="button" className="btn" onClick={() => void s.edit("broll_track_add")} disabled={s.busy || tracks.length >= MAX_TRACKS}
          title={tracks.length >= MAX_TRACKS ? `There can be at most ${MAX_TRACKS} B-roll tracks.` : "A new track over the film. A higher track is drawn over a lower one."}>Add a B-roll track</button>
          <span className="dim">A higher track is drawn over a lower one.</span></div>
        {tracks.length === 0 && <p className="dim">No B-roll track yet.</p>}
        {tracks.map((t) => (
          <div key={t.id} className="br-track" role="group" aria-label={`Track ${t.id}`}>
            <div className="br-trackhead"><b>{t.id}</b>
              <button type="button" className="btn small ghost" aria-pressed={t.hidden} onClick={() => void s.edit("track_set", { track: t.id, hidden: !t.hidden })} disabled={s.busy} title="A hidden track is not drawn in the film or in previews">{t.hidden ? "Show" : "Hide"}</button>
              <button type="button" className="btn small ghost" aria-pressed={t.locked} onClick={() => void s.edit("track_set", { track: t.id, locked: !t.locked })} disabled={s.busy}>{t.locked ? "Unlock" : "Lock"}</button>
              <button type="button" className="btn small ghost" onClick={() => void s.edit("broll_track_remove", { track: t.id })} disabled={s.busy || t.clips.length > 0} title={t.clips.length ? "It still has cutaways: take them out first." : "Remove this empty track"}>Remove track</button>
              {t.hidden && <span className="dim">Hidden: not drawn</span>}</div>
            {t.clips.length === 0 ? <p className="dim">Empty.</p> : <ul className="br-list">{t.clips.map((c) => <ClipRow key={`${c.id}:${c.start}:${c.duration}:${c.source_in}:${JSON.stringify(c.fx)}`} c={c} track={t} src={sources.find((x) => x.id === c.source)} s={s} />)}</ul>}
          </div>))}
      </section>

      <section aria-label="Place a cutaway"><h3>Place a cutaway</h3>
        <div className="br-fields">
          <label className="br-field"><span>On track</span><select value={tr?.id ?? ""} onChange={(e) => setTrack(e.target.value)} disabled={!tracks.length} aria-label="On track">{tracks.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select></label>
          <label className="br-field"><span>Showing</span><select value={src?.id ?? ""} onChange={(e) => setSource(e.target.value)} disabled={!sources.length} aria-label="Showing">{sources.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label className="br-field"><span>At (s)</span><input type="number" step="0.01" value={start === "" ? String(time) : start} onChange={(e) => setStart(e.target.value)} aria-label="At" /></label>
          <label className="br-field"><span>For (s)</span><input type="number" step="0.01" value={len} onChange={(e) => setLen(e.target.value)} aria-label="For" /></label>
          <button type="button" className="btn primary" onClick={place} disabled={!!reason} title={reason || "Lay it over the film"}>Place it</button>
        </div>
        {reason && <p className="dim" role="note">{reason}</p>}
        {!reason && src?.kind === "video" && <p className="dim">A video cutaway cannot be longer than the video ({clockTime(src.seconds)}).</p>}
        <p className="dim">“At” starts at the playhead. A cutaway cannot go past the end of the film or overlap another on its track.</p>
      </section>
    </Sheet>, document.body)
  );
}
