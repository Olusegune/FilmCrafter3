import { t } from "./i18n";
import "./acting.css";

export type Timing = { verdict: string; detail: string; lag_ms?: number; correlation?: number } | "none";
export type SingSetting = "auto" | "on" | "off";
export type LipMode = "first_frame" | "audio_first" | "auto";

const TIMING_TONE: Record<string, string> = { in_time: "ok", late: "warn", early: "warn", loose: "warn", own_audio: "warn", no_audio: "", no_vocal: "" };

/** The result of the free sound check, in words. */
export function TimingLine({ timing }: { timing: Timing }) {
  if (timing === "none") return <p className="dim ls-timing" role="status">{t("There is no take of this shot to check yet.")}</p>;
  return <p className={`ls-timing ${TIMING_TONE[timing.verdict] === "ok" ? "ls-ok" : TIMING_TONE[timing.verdict] === "warn" ? "ls-warn" : "dim"}`} role="status">
    <b>{t("Sound check:")}</b> {timing.detail}{timing.verdict === "own_audio" || timing.verdict === "loose" ? t(" Switch to following your recording, then render again.") : ""}
    {timing.verdict === "late" || timing.verdict === "early" ? t(" A small offset can be fixed when you export; a big one needs another take.") : ""}</p>;
}

/** Does someone on screen say this? The app guesses; this is where the person says. A narrator or a voice-over (a man remembering his childhood) is not spoken by the child shown. */
export function SingChoice({ performer, value, onChange }: { performer: string | null; value: SingSetting; onChange: (v: SingSetting) => void }) {
  const who = performer ?? "Someone on screen";
  const opt = (v: SingSetting, label: string, title: string) => <button key={v} className="btn small ghost ls-opt" aria-pressed={value === v} title={title} onClick={() => onChange(v)}>{label}</button>;
  return (
    <div className="ls-sing" role="group" aria-label={t("Does {who} say this on screen?", { who: who })}>
      <span className="dim">{t("Does {who} say this on screen?", { who: who })}</span>
      {opt("auto", "Let FilmCrafter decide", "A person in a medium shot or closer, or words in the shot that say someone speaks")}
      {opt("on", "Yes, sync the mouth", "Always sync a mouth to the voice in this shot")}
      {opt("off", "No: a narrator or voice-over", "Never sync a mouth in this shot: the voice belongs to someone else, or to a memory")}
    </div>);
}

/** What the Video tab says about the mouth of a speaking shot, and the one-click way to change how it is made. */
export function LipSyncNote({ performer, lyrics, lipSync, audioFirst, keyframeBlocksAudio, model, mode = "first_frame", timing = null, timingBusy = false, sing = "auto", vocalHeard = 0, onMode, onTiming, onSing }: {
  performer: string | null; lyrics: string[]; lipSync: boolean; audioFirst: boolean; keyframeBlocksAudio: boolean; model: string; mode?: LipMode;
  timing?: Timing | null; timingBusy?: boolean; sing?: SingSetting; vocalHeard?: number; onMode: (m: LipMode) => void; onTiming?: () => void; onSing?: (v: SingSetting) => void;
}) {
  const choice = onSing ? <SingChoice performer={performer} value={sing} onChange={onSing} /> : null;
  if (!performer) {
    // a voice is heard but nobody on screen is treated as speaking it: say so, and say how to change it
    return (
      <div className="note" role="note"><div className="ls-body">
        <p>{sing === "off" ? t("You marked this shot as not spoken on screen, so no mouth is synced.") : t("A voice is heard under this shot ({n} s), but nobody on screen is treated as speaking it, so no mouth is synced.", { n: vocalHeard.toFixed(1) })}{" "}{t("If it is a narrator, a voice-over or a memory, that is right.")}</p>
        {choice}
      </div></div>);
  }
  const check = onTiming && (
    <div className="ls-check">
      <button className="btn small ghost" disabled={timingBusy} onClick={onTiming} title={t("Compares the sound in the take with the recorded voice on this computer. No AI, nothing is sent anywhere.")}>{timingBusy ? t("Checking…") : t("Check this take's sound against the voice (free)")}</button>
      {timing && <TimingLine timing={timing} />}
    </div>);
  if (lipSync) {
    return (
      <div className="note" role="note"><div className="ls-body">
        <p>{t("Lip-sync:")}{" "}{performer}{" "}{t("says “")}{lyrics.join(" / ")}{t("” and the model is given your recording of this shot to follow.")}
          {audioFirst && <>{" "}{t("Your keyframe is a")}{" "}<b>{t("reference picture")}</b>{" "}{t("here, not the first frame, so the opening of the take may differ from it.")}</>}</p>
        {audioFirst && mode === "audio_first" && <div className="ls-choice"><button className="link" onClick={() => onMode("first_frame")}>{t("Use the keyframe as the first frame instead")}</button></div>}
        {audioFirst && mode === "auto" && <div className="ls-choice"><span className="dim">{t("Chosen automatically: this shot shows a mouth.")}{" "}</span><button className="link" onClick={() => onMode("first_frame")}>{t("Always use the keyframe as the first frame instead")}</button></div>}
        {check}
        {choice}
      </div></div>);
  }
  if (keyframeBlocksAudio) {
    const auto = mode === "auto";
    return (
      <div className="note warn" role="note"><div className="ls-body">
        <p>{performer}{" "}{t("speaks here.")}{" "}{model}{" "}{t("can follow your recording, but not together with a first frame, and your keyframe is the first frame.")}
          {auto ? <>{" "}{t("This shot is too wide for a mouth to be watched, so Auto keeps the keyframe and the mouth follows the")}{" "}<b>{t("words in the prompt only")}</b>.</>
                : <>{" "}{t("So the mouth follows the")}{" "}<b>{t("words in the prompt only")}</b>{t(": close, but not in time with your voice.")}</>}</p>
        <div className="ls-choice">
          <span className="dim">{auto ? t("Close-ups and medium shots with a recording already follow it. ")
                                      : t("The keyframe becomes a reference picture and your recording is sent, so the mouth follows your voice; the opening may differ from the keyframe. ")}
            {t("This applies to every shot with a recording, and you can switch back. Or keep the keyframe and run")}{" "}<i>{t("Lip-sync this take…")}</i>{" "}{t("afterwards (priced by the second).")}</span>
          <button className="btn small ls-gold" onClick={() => onMode("audio_first")}>{t("Follow my recording instead")}</button>
          {!auto && <button className="link" onClick={() => onMode("auto")}>{t("Or let FilmCrafter choose shot by shot (close-ups follow the recording)")}</button>}
        </div>
        {check}
        {choice}
      </div></div>);
  }
  return <div className="note" role="note"><div className="ls-body"><p>{t("{performer} speaks here, but this model can't take reference audio, so the mouth follows the words in the prompt only.", { performer: performer })}</p>{check}{choice}</div></div>;
}
