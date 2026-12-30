import { t } from "./i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { api, errorText, type VoiceImport, type VoiceMatch, type VoiceStatus } from "./api";
import { FILTERS, audioFiles, fill, MATCH_WORDS, nextUnvoiced, peopleOf, summary, usable } from "./voiceLogic";
import { notifyVoice, useCast, VOICE_EVENT } from "./voiceHooks";
import { Waveform } from "./Waveform";
import { VoiceRecorder } from "./VoiceRecorder";
import { CastVoices, speakLine } from "./CastVoices";
import { LineStudio } from "./LineStudio";
import * as I from "./icons";

export { MATCH_WORDS, audioFiles, fill, peopleOf, summary, usable } from "./voiceLogic";

/**
 * Your own recorded voices. Name each file for the person and the shot (CHLOE_S01-04.wav); add them all at once, check the matches, confirm. The video model then makes the
 * mouth follow your recording, and the finished film plays your recording. Shows every shot, or only `only`.
 */
export function VoiceoverPanel({ dir, only, onChanged, initialRows }: { dir: string; only?: string; onChanged?: () => void; initialRows?: VoiceMatch[] | null }) {
  const [st, setSt] = useState<VoiceStatus | null>(null);
  const [rows, setRows] = useState<VoiceMatch[] | null>(initialRows ?? null);
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState<{ shot: string; who?: string } | null>(null);
  const [direct, setDirect] = useState<{ shot: string; who: string } | null>(null);
  const { cast } = useCast(dir);
  const speak = async (shot: string, who: string) => { setErr(""); setBusy(true); try { await speakLine(dir, shot, who); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  const [err, setErr] = useState("");
  const [done, setDone] = useState<VoiceImport | null>(null);
  const load = useCallback(() => api.voice("status", dir).then(setSt).catch((e) => setErr(errorText(e))), [dir]);
  useEffect(() => { void load(); window.addEventListener(VOICE_EVENT, load); return () => window.removeEventListener(VOICE_EVENT, load); }, [load]);   // other screens change recordings too
  const shots = useMemo(() => (st?.shots ?? []).filter((s) => !only || s.id === only), [st, only]);
  const byId = useMemo(() => Object.fromEntries((st?.shots ?? []).map((s) => [s.id, s])), [st]);

  const pick = async (): Promise<string[]> => {
    const r = await open({ multiple: true, filters: FILTERS });
    return r == null ? [] : Array.isArray(r) ? r : [r];
  };
  const matchFiles = useCallback(async (files: string[]) => {
    setErr(""); setDone(null);
    try { if (files.length) setRows((await api.voice<{ rows: VoiceMatch[] }>("match", dir, { files, ...(only ? { shot: only } : {}) })).rows); } catch (e) { setErr(errorText(e)); }
  }, [dir, only]);
  const add = async () => { try { await matchFiles(await pick()); } catch (e) { setErr(errorText(e)); } };
  const [over, setOver] = useState(false);                                      // recordings are being dragged over the window
  useEffect(() => {
    let un: (() => void) | undefined;
    let live = true;
    getCurrentWebview().onDragDropEvent((e) => {
      const p = e.payload;
      if (p.type === "enter" || p.type === "over") setOver(true);
      else if (p.type === "leave") setOver(false);
      else if (p.type === "drop") {
        setOver(false);
        const files = audioFiles(p.paths);
        if (files.length) void matchFiles(files); else setErr(t("Drop audio files: WAV, MP3, M4A, FLAC, AAC or OGG."));
      }
    }).then((f) => { if (live) un = f; else f(); }).catch(() => {});
    return () => { live = false; un?.(); };
  }, [matchFiles]);
  const importRows = async (items: { file: string; shot: string; speaker: string }[]) => {
    setBusy(true); setErr("");
    try { const r = await api.voice<VoiceImport>("import", dir, { items }); setDone(r); setSt(r.status); setRows(null); notifyVoice(); onChanged?.(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const attachOne = async (shot: string, speaker: string) => {
    setErr(""); setDone(null);
    try { const r = await open({ multiple: false, filters: FILTERS }); const f = Array.isArray(r) ? r[0] : r; if (f) await importRows([{ file: f, shot, speaker }]); } catch (e) { setErr(errorText(e)); }
  };
  const remove = async (shot: string, speaker: string) => {
    setBusy(true); setErr(""); setDone(null);
    try { setSt(await api.voice("remove", dir, { shot, speaker })); notifyVoice(); onChanged?.(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const setRow = (i: number, patch: Partial<VoiceMatch>) => setRows((cur) => cur && cur.map((r, j) => {
    if (j !== i) return r;
    const n = { ...r, ...patch };
    const s = n.shot ? byId[n.shot] : undefined;
    if (patch.shot !== undefined && n.speaker && !peopleOf(s).includes(n.speaker)) n.speaker = null;          // the person must be one of this shot's
    n.status = !n.shot ? "no_shot" : !n.speaker ? "no_speaker" : n.status === "bad_file" ? "bad_file" : "ok";
    n.note = n.status === "ok" ? "" : n.note;
    return n;
  }));

  if (!st) return <p className="dim" aria-live="polite">{err || t("Loading the voices…")}</p>;
  const ready = rows?.filter(usable) ?? [];
  return (
    <section className={`vo ${over ? "over" : ""}`} aria-label={t("Voiceover")}>
      <div className="vo-head">
        <p className="vo-sum" aria-live="polite">{summary(st)}</p>
        <span className="vo-head-btns">
          {st.missing > 0 && <button className="btn sm" disabled={busy} onClick={() => { const n = nextUnvoiced(only ? st.shots.filter((x) => x.id === only) : st.shots); if (n) setRecord({ shot: n.id }); }}><I.Mic size={14} />{" "}{t("Record the missing voices")}</button>}
          <button className="btn primary sm" disabled={busy} onClick={add}><I.Upload size={14} />{" "}{t("Add recordings…")}</button>
        </span>
      </div>
      {record && <VoiceRecorder dir={dir} shotId={record.shot} speaker={record.who} onClose={() => setRecord(null)} />}
      {direct && <LineStudio dir={dir} shotId={direct.shot} who={direct.who} onClose={() => setDirect(null)} />}
      {over && <div className="vo-drop" aria-hidden="true">{t("Drop your recordings here")}</div>}
      <p className="dim vo-how">{t("Drag recordings onto this screen, or use the button. Name each file for the person and the shot, like")}{" "}<b className="num">{t("CHLOE_S01-04.wav")}</b>{t(". Your recording is what the mouth follows, and what the finished film plays. Your files are copied in, never changed.")}</p>
      <p className="dim vo-how">{t("If a mouth drifts in a finished take, open the shot in the Studio and press")}{" "}<b>{t("Lip-sync this take…")}</b>{t(": it re-times the mouth to your recording (the price is shown first).")}</p>
      {err && <p className="error-text" role="alert">{err}</p>}
      {!only && <CastVoices dir={dir} shots={st.shots} />}

      {rows && <div className="vo-match">
        <h3>{t("Check the matches")}</h3>
        <table><thead><tr><th>{t("File")}</th><th>{t("Shot")}</th><th>{t("Person")}</th><th>{t("Length")}</th><th></th></tr></thead><tbody>
          {rows.map((r, i) => {
            const s = r.shot ? byId[r.shot] : undefined;
            return (
              <tr key={r.file + i} className={`vo-r ${usable(r) ? "ok" : "no"}`}>
                <td className="vo-file" title={r.file}>{r.name}</td>
                <td>{r.status === "bad_file" ? "—" : <select aria-label={t("Shot for {name}", { name: r.name })} value={r.shot ?? ""} onChange={(e) => setRow(i, { shot: e.target.value || null })}>
                  <option value="">{t("Choose…")}</option>{(st.shots).map((x) => <option key={x.id} value={x.id}>{x.id}</option>)}</select>}</td>
                <td>{r.status === "bad_file" ? "—" : <select aria-label={t("Person for {name}", { name: r.name })} value={r.speaker ?? ""} disabled={!r.shot} onChange={(e) => setRow(i, { speaker: e.target.value || null })}>
                  <option value="">{t("Choose…")}</option>{peopleOf(s).map((n) => <option key={n} value={n}>{n}</option>)}</select>}</td>
                <td className="num">{r.seconds != null ? `${r.seconds.toFixed(1)}s` : ""}</td>
                <td className="vo-state"><b>{MATCH_WORDS[r.status]}</b>{r.note && <span className="dim"> {r.note}</span>}</td>
              </tr>);
          })}
        </tbody></table>
        <div className="film-actions">
          <button className="btn primary" disabled={busy || !ready.length} onClick={() => importRows(ready.map((r) => ({ file: r.file, shot: r.shot!, speaker: r.speaker! })))}>
            {busy ? t("Attaching…") : t("Attach {n} recording{n2}", { n: ready.length, n2: ready.length === 1 ? "" : "s" })}</button>
          <button className="btn ghost" disabled={busy} onClick={() => setRows(null)}>{t("Cancel")}</button>
          <span className="dim">{t("Nothing is attached until you press the button. A shot shorter than its recording is lengthened to hold it.")}</span>
        </div>
      </div>}

      {done && <div className="vo-done" role="status">
        <b>{t("{n} attached.", { n: done.attached.length })}</b>{done.attached.filter((a) => a.lengthened_to).map((a) => <span key={a.shot + a.speaker}>{t(" {shot} is now {lengthened_to}s.", { shot: a.shot, lengthened_to: a.lengthened_to })}</span>)}
        {done.failed.map((f, i) => <div key={i} className="error-text">{f.file}: {f.why}</div>)}
      </div>}

      {shots.length === 0 && <p className="dim">{t("No shot has anyone speaking yet.")}</p>}
      {shots.map((s) => (
        <article key={s.id} className="vo-shot">
          <h3><span className="num">{s.id}</span> <span className="dim">{t("Scene {scene} · {seconds}s", { scene: s.scene, seconds: s.seconds })}</span>
            {fill(s).total > 0 && <span className={`vo-meter ${fill(s).over ? "over" : ""}`} title={t("The recordings take {n} s of this {seconds} s shot", { n: fill(s).total.toFixed(1), seconds: s.seconds })}>
              <i style={{ width: `${fill(s).pct}%` }} /><span className="num">{fill(s).total.toFixed(1)} / {s.seconds}s</span></span>}</h3>
          {(s.notes ?? []).map((n) => <p key={n} className="vo-note"><I.Alert size={12} /> {n}</p>)}
          {(s.people ?? []).map((p) => (
            <div key={p.key} className="vo-person">
              <div className="vo-who"><b>{p.name}</b><button className="link" onClick={() => setDirect({ shot: s.id, who: p.name })} title={t("Direct this line: feeling, reactions, takes")}>{t("Direct…")}</button>{(p.lines ?? []).length > 0 && <q className="vo-line">{(p.lines ?? []).join(" ")}</q>}</div>
              {p.recording
                ? <div className="vo-rec"><Waveform src={api.mediaUrl(`${dir}/${p.recording.file}`)} />
                    <audio controls preload="none" src={api.mediaUrl(`${dir}/${p.recording.file}`)} aria-label={t("{name} in {id}", { name: p.name, id: s.id })} />
                    <span className="dim num">{p.recording.seconds.toFixed(1)}s · {p.recording.name}</span>
                    <button className="link" disabled={busy} onClick={() => attachOne(s.id, p.name)}>{t("Replace…")}</button>
                    <button className="link" disabled={busy} onClick={() => setRecord({ shot: s.id, who: p.name })}>{t("Re-record")}</button>
                    {p.recording.source === "elevenlabs" && <span className="vo-gen" title={t("Spoken by ElevenLabs. Record or attach your own to replace it.")}>{t("spoken by ElevenLabs")}</span>}
                    <button className="link" disabled={busy} onClick={() => remove(s.id, p.name)}>{t("Remove")}</button></div>
                : <div className="vo-rec"><span className="vo-none">{t("No recording")}</span>
                    <button className="btn sm" disabled={busy} onClick={() => attachOne(s.id, p.name)}>{t("Attach…")}</button>
                    <button className="btn sm" disabled={busy} onClick={() => setRecord({ shot: s.id, who: p.name })}><I.Mic size={12} />{" "}{t("Record")}</button>
                    {cast?.people[p.key] && p.lines.length > 0 && <button className="btn sm" disabled={busy} onClick={() => void speak(s.id, p.name)} title={t("Have the written line spoken in {name}’s ElevenLabs voice (the price is shown first)", { name: p.name })}><I.Sparkle size={12} />{" "}{t("Speak it")}</button>}</div>}
            </div>))}
          {(s.others ?? []).length > 0 && <p className="dim vo-others">{t("Also in the shot, with nothing to say:")}{" "}{(s.others ?? []).join(", ")}.</p>}
        </article>))}
    </section>
  );
}
