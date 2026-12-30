import { t } from "./i18n";
import { useEffect, useState } from "react";
import { api, type FilmLookMode, type FilmLookOptions } from "./api";

export type FilmLookChoice = { mode: FilmLookMode; look: string | null };

const BLURB: Record<FilmLookMode, string> = {
  live: "Live action or any other look. Pick a photorealistic look now, or decide later in Rules & style.",
  anime: "Drawn Japanese-style animation. Cast, World, shots and pictures all start in the look you pick.",
  cartoon: "Classic and modern 2D cartoons, with comic timing. Cast, World, shots and pictures all start in the look you pick.",
  "3d": "Stylized 3D: clay, vinyl toy, papercraft, feature-film and more. Cast, World, shots and pictures start in the look you pick. The Action scene boards are for drawn animation only.",
};

/**
 * What kind of film is it? One choice, made once, that the rest of the film starts from: the look is written into the Bible style, so Cast, World, Shots and the pictures inherit it.
 * Choosing Anime or 2D Cartoon changes nothing that was already made. Used on the New film screen and, for an existing film, in Story.
 */
export function FilmLookPicker({ value, onChange, disabled }: { value: FilmLookChoice; onChange: (v: FilmLookChoice) => void; disabled?: boolean }) {
  const [opts, setOpts] = useState<FilmLookOptions | null>(null);
  useEffect(() => { api.film<FilmLookOptions>("film_look_options", null).then(setOpts).catch(() => setOpts(null)); }, []);
  useEffect(() => { if (opts?.modes && value.mode !== "live" && !value.look) onChange({ mode: value.mode, look: opts.looks[value.mode]?.[0]?.name ?? null }); }, [opts, value.mode, value.look]);        // eslint-disable-line react-hooks/exhaustive-deps
  if (!opts?.modes) return null;
  const looks = opts.looks[value.mode] ?? [];
  const current = looks.find((l) => l.name === value.look) ?? (value.mode === "live" ? undefined : looks[0]);          // live action can be left undecided
  return (
    <fieldset className="fl" disabled={disabled}>
      <legend>{t("What kind of film is it?")}</legend>
      <div className="fl-modes" role="radiogroup" aria-label={t("What kind of film is it?")}>
        {opts.modes.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={value.mode === m.id} className={`fl-mode ${value.mode === m.id ? "on" : ""}`}
            onClick={() => onChange({ mode: m.id, look: m.id === "live" ? null : (m.id === value.mode ? value.look : opts.looks[m.id][0]?.name ?? null) })}>
            <b>{t(m.name)}</b><span>{t(BLURB[m.id])}</span></button>))}
      </div>
      {looks.length > 0 && <div className="fl-look">
        {!current && <img src="/looks/live-action.webp" width={171} height={96} alt={t("Live action sample picture")} />}
        {current && (current.id ? <img src={`/looks/${current.id}.webp`} width={171} height={96} alt={t("{name} sample picture", { name: current.name })} />
          : <img src={`/animation/${value.mode}/${current.n}.webp`} width={96} height={96} alt={t("{name} sample drawing", { name: current.name })} />)}
        <div>
          <label className="field"><span>{t("Look")}</span>
            <select className="text-input" value={current?.name ?? ""} onChange={(e) => onChange({ mode: value.mode, look: e.target.value || null })}>
              {value.mode === "live" && <option value="">{t("Decide later")}</option>}
              {looks.map((l) => <option key={l.name} value={l.name}>{t(l.name)}</option>)}</select></label>
          {current && <p className="dim">{current.words}.</p>}
        </div>
      </div>}
    </fieldset>
  );
}
