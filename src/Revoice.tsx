import { t as tr } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, errorText, type CastTake, type RevoicePerson, type RevoiceResult, type RevoiceStatus } from "./api";
import { ask } from "./ask";
import { VoiceRecorder } from "./VoiceRecorder";
import { notifyVoice } from "./voiceHooks";
import { FILTERS } from "./voiceLogic";
import * as I from "./icons";

/** How a reference voice came to be, in plain words. */
export const referenceWords = (p: RevoicePerson): string => {
  if (p.revoked) return "Permission was taken back, so this voice can't be used.";
  if (p.source === "film_take") return "A take in this film's cast voice (no real person's voice is copied).";
  return `${p.holder}'s voice, for: ${p.scope}.`;
};

/** What the Install button tells the person before anything is downloaded. */
export const installWords = (m: RevoiceStatus["runtime"]["model"]): string =>
  `Install ${m.name}?\n\nBy ${m.by}, licence ${m.licence}. ${m.size_note}\n\n${m.needs}\n\nIt is downloaded once onto this computer, in one folder you can delete. It is marked ${m.status}: it has not been checked on every computer. Nothing is uploaded when you use it.`;

/**
 * Perform a line yourself, hear it in the character's voice. Local and free: your recording is changed into the voice, keeping your timing and feeling as far as the model can, and kept as a
 * new take beside the spoken ones. Nothing is attached to the shot until you choose it. A real person's voice as the reference needs their permission, which is recorded and can be taken back.
 */
export function Revoice({ dir, shotId, who, takes, onChanged }: { dir: string; shotId: string; who: string; takes: CastTake[]; onChanged: () => void }) {
  const [st, setSt] = useState<RevoiceStatus | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [perf, setPerf] = useState<{ path: string; name: string } | null>(null);
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState<RevoiceResult | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [holder, setHolder] = useState("");
  const [scope, setScope] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [used, setUsed] = useState(false);

  const load = useCallback(() => api.revoice("status", dir).then(setSt).catch((e) => setErr(errorText(e))), [dir]);
  useEffect(() => { void load(); }, [load]);

  const run = async (label: string, f: () => Promise<void>) => { setErr(""); setBusy(label); try { await f(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); } };

  const mine = st?.people.find((p) => p.person.toLowerCase() === who.toLowerCase() || p.key === who.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  const usable = !!mine && !mine.revoked && !!mine.file;
  const spoken = takes.filter((t) => t.kind !== "revoice");

  const install = () => run("install", async () => {
    if (!st || !(await ask(installWords(st.runtime.model), { ok: tr("Install") }))) return;
    await api.revoice("install", dir, { confirmed: true });
    await load();
  });
  const setRef = (file: string, consent: boolean) => run("reference", async () => {
    await api.revoice("reference", dir, { person: who, file, consent, holder, scope });
    setChoosing(false); setAgreed(false); setHolder(""); setScope("");
    await load();
  });
  const chooseVoiceFile = () => run("reference", async () => {
    const r = await open({ multiple: false, filters: FILTERS });
    const f = Array.isArray(r) ? r[0] : r;
    if (f) await setRef(f, agreed);
  });
  const takeBack = () => run("revoke", async () => {
    if (!(await ask(tr("Take back the permission for {who}'s reference voice?\n\nIt will not be used again. The record of it is kept.", { who: who }), { ok: tr("Take it back") }))) return;
    await api.revoice("revoke", dir, { person: who });
    await load();
  });
  const choosePerformance = () => run("file", async () => {
    const r = await open({ multiple: false, filters: FILTERS });
    const f = Array.isArray(r) ? r[0] : r;
    if (f) { setPerf({ path: f, name: f.split(/[\\/]/).pop() ?? f }); setResult(null); setUsed(false); }
  });
  const convert = () => run("convert", async () => {
    if (!perf) return;
    setResult(await api.revoice<RevoiceResult>("convert", dir, { shot: shotId, speaker: who, recording: perf.path }));
    setUsed(false);
    await load(); onChanged();
  });
  const useIt = () => run("use", async () => {
    if (!result) return;
    await api.castVoice("use_take", dir, { shot: shotId, speaker: who, file: result.take });
    setUsed(true); notifyVoice(); onChanged();
  });

  const url = (rel: string) => api.mediaUrl(`${dir}/${rel}`);
  if (!st) return <section className="ls-sec" aria-label={tr("Perform it yourself")}><h3>{tr("Perform it yourself")}</h3>{err ? <p className="error-text" role="alert">{err}</p> : <p className="dim">{tr("Looking…")}</p>}</section>;

  return (
    <section className="ls-sec" aria-label={tr("Perform it yourself")}>
      <h3>{tr("Perform it yourself")}</h3>
      <p className="dim ls-gap">{tr("Act the line in your own voice. FilmCrafter changes only the voice, on this computer, free; your timing and feeling are kept as far as the model can. It becomes a take you choose.")}</p>

      {!st.runtime.installed && <div className="ls-voice" aria-label={tr("Install voice conversion")}>
        <p><b>{st.runtime.model.name}</b>{" "}{tr("is not installed.")}{" "}{st.runtime.model.size_note} <span className="dim">{tr("Licence {licence}. Nothing is downloaded until you press Install.", { licence: st.runtime.model.licence })}</span></p>
        <div className="ls-btns"><button className="btn sm" disabled={!!busy} onClick={() => void install()}>{busy === "install" ? tr("Installing… this can take a long time") : tr("Install…")}</button></div>
      </div>}

      {st.runtime.installed && <>
        <div className="ls-voice" aria-label={tr("Reference voice")}>
          <I.Mic size={13} /> <b>{tr("Sound like")}</b>
          {usable && mine ? <span> {referenceWords(mine)} <button className="link" disabled={!!busy} onClick={() => setChoosing(true)}>{tr("Choose another…")}</button> {mine.source !== "film_take" && <button className="link" disabled={!!busy} onClick={() => void takeBack()}>{tr("Take permission back")}</button>}</span>
            : <span className="dim"> {mine?.revoked ? referenceWords(mine) : tr("Choose the voice {who} should sound like.", { who: who })} <button className="link" onClick={() => setChoosing(true)}>{tr("Choose…")}</button></span>}
        </div>
        {choosing && <div className="ls-dir" aria-label={tr("Choose a reference voice")}>
          <div><span className="dim">{tr("A take already in {who}'s voice (needs no permission)", { who: who })}</span>
            {spoken.length === 0 && <span className="dim">{" "}{tr("none yet in this shot: have it spoken first.")}</span>}
            {spoken.map((t) => <button key={t.file} className="ls-chip" disabled={!!busy} onClick={() => void setRef(t.file, false)}>{t.text.slice(0, 28) || tr("a take")}</button>)}</div>
          <div><span className="dim">{tr("Or a recording of a real voice (3 to 60 seconds)")}</span>
            <label className="cv-model">{tr("Whose voice")}{" "}<input value={holder} onChange={(e) => setHolder(e.target.value)} maxLength={80} placeholder={tr("me, or the person's name")} /></label>
            <label className="cv-model">{tr("What it may be used for")}{" "}<input value={scope} onChange={(e) => setScope(e.target.value)} maxLength={200} placeholder={tr("this film only")} /></label>
            <label className="cv-model"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{" "}{tr("The owner of this voice agrees to this use.")}</label>
            <button className="btn sm" disabled={!!busy || !agreed || !holder.trim() || !scope.trim()} onClick={() => void chooseVoiceFile()}>{tr("Choose the recording…")}</button>
            <button className="link" onClick={() => setChoosing(false)}>{tr("Cancel")}</button></div>
        </div>}

        <div className="ls-btns">
          <button className="btn sm" disabled={!!busy || !usable} onClick={() => setRecording(true)}><I.Mic size={13} />{" "}{tr("Record your performance")}</button>
          <button className="btn sm" disabled={!!busy || !usable} onClick={() => void choosePerformance()}><I.Upload size={13} />{" "}{tr("Choose a recording…")}</button>
          {perf && <span className="dim">{tr("Ready: {name}", { name: perf.name })}</span>}
        </div>
        <div className="ls-btns">
          <button className="btn primary" disabled={!!busy || !usable || !perf} onClick={() => void convert()}><I.Sparkle size={14} /> {busy === "convert" ? tr("Changing the voice… about a minute") : tr("Change it into {who}'s voice", { who: who })}</button>
          <span className="dim">{tr("Free. Nothing is uploaded.")}</span>
        </div>
        {result && <div className="ls-takes" aria-label={tr("Compare")}>
          <h4>{tr("Compare")}{" "}{result.cached ? <span className="dim">{tr("(made before; nothing was run again)")}</span> : null}</h4>
          <div className="ls-take"><span>{tr("Your performance")}</span><audio controls src={url(result.performance)} aria-label={tr("Your performance")} /></div>
          <div className="ls-take"><span>{tr("In {who}'s voice", { who: who })}</span><audio controls src={url(result.take)} aria-label={tr("In {who}'s voice", { who: who })} /></div>
          <div className="ls-btns">{used ? <span className="ls-cur">{tr("in the film")}</span> : <button className="btn sm" disabled={!!busy} onClick={() => void useIt()}>{tr("Use this take for {shotId}", { shotId: shotId })}</button>}
            <span className="dim">{tr("Marked as synthetic audio. Your recording is kept unchanged.")}</span></div>
        </div>}
      </>}
      {err && <p className="error-text" role="alert">{err}</p>}
      {recording && <VoiceRecorder dir={dir} shotId={shotId} speaker={who} onClose={() => setRecording(false)} onTake={(path) => { setPerf({ path, name: "your recording" }); setResult(null); setUsed(false); }} />}
    </section>);
}
