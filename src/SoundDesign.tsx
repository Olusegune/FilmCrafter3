import { t } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { api, errorText, type AudioAsset, type FoleyEvent, type FoleyProposal, type SoundDesignScene, type SoundProfile } from "./api";
import { ask } from "./ask";

/** Distance and side in plain words, as the mixer will treat them: a level and a stereo balance, nothing more. */
export const placementWords = (p: { gain_db: number; pan: number }): string => {
  const side = p.pan < -0.05 ? "to the left" : p.pan > 0.05 ? "to the right" : "in the centre";
  return `${p.gain_db > 0 ? "+" : ""}${p.gain_db} dB, ${side}`;
};

/** What is still missing in a scene, in one sentence. */
export const coverageWords = (c: SoundDesignScene["coverage"]): string => {
  const bits: string[] = [];
  if (!c.has_profile) bits.push(c.environment ? "this place has no soundscape yet" : "this scene has no place in the Bible");
  if (c.layers_without_sound.length) bits.push(`${c.layers_without_sound.length} ambience layer${c.layers_without_sound.length === 1 ? "" : "s"} still need a sound`);
  if (c.without_sound.length) bits.push(`${c.without_sound.length} sound${c.without_sound.length === 1 ? "" : "s"} still need a sound from the library`);
  return bits.length ? `Still to do: ${bits.join("; ")}.` : "Nothing is waiting for a sound.";
};

const csv = (s: string): string[] => s.split(",").map((x) => x.trim()).filter(Boolean);
const blank = (): SoundProfile => ({ interior: null, weather: "", time_of_day: "", room_size: "", materials: [], surfaces: [], reverb: "", layers: [], recurring: "", notes: "" });

/**
 * Sound design for one scene: the soundscape of the place (its ambience layers, each at a distance) and the few Foley sounds a shot's action really names. Both are plans; "Put into the film" turns
 * the approved ones that have a sound into ordinary cues, so the mixer, ducking and loudness work as for any cue. Distance and side become a level and a stereo balance, not a room simulation.
 */
export function SoundDesign({ dir, scene, assets, onChanged }: { dir: string; scene: number; assets: AudioAsset[]; onChanged: () => void }) {
  const [v, setV] = useState<SoundDesignScene | null>(null);
  const [p, setP] = useState<SoundProfile>(blank());
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [open, setOpen] = useState(false);
  const [props, setProps] = useState<{ shot: string; items: FoleyProposal[]; note: string } | null>(null);
  const [found, setFound] = useState<{ id: string; rows: { id: string; name: string; why: string[] }[] } | null>(null);
  const [said, setSaid] = useState("");

  const load = useCallback(() => api.soundDesign("scene", dir, { scene }).then((r) => { setV(r); setP(r.profile ?? blank()); }).catch((e) => setErr(errorText(e))), [dir, scene]);
  useEffect(() => { if (open) void load(); }, [open, load]);
  const go = async (label: string, f: () => Promise<void>) => { setErr(""); setBusy(label); try { await f(); } catch (e) { setErr(errorText(e)); } finally { setBusy(""); } };
  const after = (r: SoundDesignScene) => { setV(r); setP(r.profile ?? p); };

  if (!open) return <section aria-label={t("Sound design")}><h3>{t("Sound design")}{" "}<span className="dim">{t("the place's soundscape and the few sounds a shot names")}</span></h3>
    <p className="dim">{t("Describe how this place always sounds, and let FilmCrafter propose the sounds each shot's action really names. Free; nothing is heard until you put it into the film.")}</p>
    <button className="btn sm" onClick={() => setOpen(true)}>{t("Open sound design…")}</button></section>;
  if (!v) return <section aria-label={t("Sound design")}><h3>{t("Sound design")}</h3>{err ? <p className="error-text" role="alert">{err}</p> : <p className="dim">{t("Looking…")}</p>}</section>;

  const set = (patch: Partial<SoundProfile>) => setP({ ...p, ...patch });
  const setLayer = (i: number, patch: Partial<SoundProfile["layers"][number]>) => set({ layers: p.layers.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const dirty = JSON.stringify(p) !== JSON.stringify(v.profile ?? blank());
  const saveProfile = () => go("profile", async () => { if (!v.environment) return; after(await api.soundDesign("profile_set", dir, { environment: v.environment.id, profile: p })); });
  const suggest = (shot: string) => go("suggest", async () => { const r = await api.soundDesign<{ proposals: FoleyProposal[]; note: string }>("suggest", dir, { shot }); setProps({ shot, items: r.proposals, note: r.note }); });
  const addProposal = (shot: string, x: FoleyProposal) => go("add", async () => { after(await api.soundDesign("event_add", dir, { shot, ...x, source: "derived" })); setProps((q) => (q ? { ...q, items: q.items.filter((y) => y !== x) } : q)); });
  const addBlank = (shot: string) => go("add", async () => after(await api.soundDesign("event_add", dir, { shot, action: "sound", start: 0 })));
  const upd = (e: FoleyEvent, patch: Record<string, unknown>) => go("save", async () => after(await api.soundDesign("event_update", dir, { id: e.id, ...patch })));
  const remove = (e: FoleyEvent) => go("remove", async () => {
    if (!(await ask(t("Take “{action}{n}” out of the plan?\n\nIt is kept aside, and its cue is taken out of the plan. The sound stays in your library.", { action: e.action, n: e.source_object ? `: ${e.source_object}` : "" }), { ok: t("Take it out") }))) return;
    after(await api.soundDesign("event_remove", dir, { id: e.id }));
  });
  const find = (e: FoleyEvent) => go("find", async () => { const r = await api.soundDesign<{ candidates: { id: string; name: string; why: string[] }[] }>("candidates", dir, { id: e.id }); setFound({ id: e.id, rows: r.candidates }); });
  const toCues = () => go("cues", async () => {
    const r = await api.soundDesign("to_cues", dir, { scene });
    after(r); onChanged();
    setSaid(`${r.made?.length ?? 0} made, ${r.updated?.length ?? 0} brought up to date${r.waiting?.length ? `, ${r.waiting.length} waiting for a sound` : ""}.`);
  });

  return (
    <section aria-label={t("Sound design")} className="sd">
      <h3>{t("Sound design")}{" "}<span className="dim">{v.environment ? v.environment.name : t("no place in the Bible for this scene")}</span></h3>
      <p className="dim">{coverageWords(v.coverage)}</p>

      {v.environment && <>
        <h4>{t("How this place sounds")}</h4>
        <div className="cw-fields">
          <label className="field"><span>{t("Inside or outside")}</span><select value={p.interior === null ? "" : p.interior ? "in" : "out"} onChange={(e) => set({ interior: e.target.value === "" ? null : e.target.value === "in" })}>
            <option value="">{t("not said")}</option><option value="in">{t("inside")}</option><option value="out">{t("outside")}</option></select></label>
          <label className="field"><span>{t("Weather")}</span><input className="text-input" value={p.weather} maxLength={60} onChange={(e) => set({ weather: e.target.value })} placeholder={t("Heavy rain.")} /></label>
          <label className="field"><span>{t("Time of day")}</span><input className="text-input" value={p.time_of_day} maxLength={40} onChange={(e) => set({ time_of_day: e.target.value })} placeholder={t("Night.")} /></label>
          <label className="field"><span>{t("Room")}</span><select value={p.room_size} onChange={(e) => set({ room_size: e.target.value })}>{["", "small", "medium", "large", "open"].map((r) => <option key={r} value={r}>{r || t("not said")}</option>)}</select></label>
          <label className="field"><span>{t("Materials (commas)")}</span><input className="text-input" value={p.materials.join(", ")} onChange={(e) => set({ materials: csv(e.target.value) })} placeholder={t("tin, wood, stone")} /></label>
          <label className="field"><span>{t("Surfaces underfoot (commas)")}</span><input className="text-input" value={p.surfaces.join(", ")} onChange={(e) => set({ surfaces: csv(e.target.value) })} placeholder={t("wet pavement")} /></label>
          <label className="field"><span>{t("Reverb (a note)")}</span><select value={p.reverb} onChange={(e) => set({ reverb: e.target.value })}>{["", "dry", "room", "hall", "street", "outdoor"].map((r) => <option key={r} value={r}>{r || t("not said")}</option>)}</select></label>
          <label className="field"><span>{t("Sounds that come back")}</span><input className="text-input" value={p.recurring} maxLength={300} onChange={(e) => set({ recurring: e.target.value })} placeholder={t("The generator coughs now and then.")} /></label>
        </div>
        <p className="dim sm-note">{t("Reverb is a note for you and for making sounds; the mixer does not add reverb yet.")}</p>

        <h4>{t("Ambience layers")}{" "}<span className="dim">{t("the same in every shot of the scene")}</span></h4>
        {p.layers.map((l, i) => <div key={l.id} className="ls-btns pp-row">
          <label>{t("Layer")}{" "}<input className="text-input" value={l.name} maxLength={60} onChange={(e) => setLayer(i, { name: e.target.value })} aria-label={t("Layer {n} name", { n: i + 1 })} /></label>
          <label>{t("Distance")}{" "}<select value={l.distance} onChange={(e) => setLayer(i, { distance: e.target.value as "near" | "mid" | "far" })} aria-label={t("Layer {n} distance", { n: i + 1 })}><option value="near">{t("near")}</option><option value="mid">{t("middle")}</option><option value="far">{t("far")}</option></select></label>
          <label>{t("Level")}{" "}<input type="range" min={-30} max={0} step={1} value={l.level_db} onChange={(e) => setLayer(i, { level_db: Number(e.target.value) })} aria-label={t("Layer {n} level", { n: i + 1 })} /></label>
          <label>{t("Sound")}{" "}<select value={l.asset_id ?? ""} onChange={(e) => setLayer(i, { asset_id: e.target.value || null })} aria-label={t("Layer {n} sound", { n: i + 1 })}><option value="">{t("none yet")}</option>{assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <button className="link" onClick={() => set({ layers: p.layers.filter((_, j) => j !== i) })} aria-label={t("Remove layer {n}", { n: i + 1 })}>{t("Remove")}</button></div>)}
        <div className="ls-btns">
          <button className="btn sm ghost" disabled={p.layers.length >= 12} onClick={() => set({ layers: [...p.layers, { id: "", name: t("New layer"), distance: "mid", level_db: -6, asset_id: null, loop: true, description: "", cue_id: null }] })}>{t("Add a layer")}</button>
          <button className="btn sm" disabled={!!busy || !dirty} onClick={() => void saveProfile()}>{t("Save how this place sounds")}</button>
        </div>
      </>}

      <h4>{t("Foley")}{" "}<span className="dim">{t("only sounds a shot's action names")}</span></h4>
      {v.shots.map((s) => <div key={s.id} className="ls-btns">
        <span className="num">{s.id}</span>
        <button className="btn sm ghost" disabled={!!busy} onClick={() => void suggest(s.id)} aria-label={t("Suggest sounds for {id}", { id: s.id })}>{t("Suggest sounds")}</button>
        <button className="btn sm ghost" disabled={!!busy} onClick={() => void addBlank(s.id)} aria-label={t("Add a sound to {id}", { id: s.id })}>{t("Add one myself")}</button></div>)}
      {props && <div aria-label={t("Suggestions")}><p className="dim">{props.items.length ? t("For {shot}: ", { shot: props.shot }) : t("Nothing in {shot}'s action names a sound. ", { shot: props.shot })}{props.note}</p>
        <ul className="vid-rows">{props.items.map((x, i) => <li key={i}><b>{x.action}</b>: {x.source_object}{x.by ? ` (${x.by})` : ""} <span className="dim">{[x.material, x.surface].filter(Boolean).join(", ")}{" "}{t("· about")}{" "}{x.start}{" "}{t("s · because “…")}{x.motivated_by}…”</span>
          <button className="btn sm" disabled={!!busy} onClick={() => void addProposal(props.shot, x)}>{t("Add to the plan")}</button></li>)}</ul>
        <button className="link" onClick={() => setProps(null)}>{t("Close suggestions")}</button></div>}

      <ul className="vid-rows" aria-label={t("Foley sounds")}>{v.events.map((e) => <li key={e.id}>
        <div><b>{e.action}</b>{e.source_object ? `: ${e.source_object}` : ""} <span className="dim">{e.shot} · {placementWords(e.placement)}{e.cue ? t(" · in the film") : ""}</span></div>
        <div className="ls-btns pp-row">
          <label>{t("Action")}{" "}<input className="text-input" maxLength={60} onBlur={(ev) => { if (ev.target.value !== e.action) void upd(e, { action: ev.target.value }); }} onChange={() => {}} defaultValue={e.action} aria-label={t("Action of {id}", { id: e.id })} /></label>
          <label>{t("At (s)")}{" "}<input type="number" min={0} step={0.1} defaultValue={e.start} onBlur={(ev) => { if (Number(ev.target.value) !== e.start) void upd(e, { start: Number(ev.target.value) }); }} aria-label={t("Start of {id}", { id: e.id })} /></label>
          <label>{t("Distance")}{" "}<select value={e.distance} onChange={(ev) => void upd(e, { distance: ev.target.value })} aria-label={t("Distance of {id}", { id: e.id })}><option value="near">{t("near")}</option><option value="mid">{t("middle")}</option><option value="far">{t("far")}</option></select></label>
          <label>{t("Side")}{" "}<select value={e.side} onChange={(ev) => void upd(e, { side: ev.target.value })} aria-label={t("Side of {id}", { id: e.id })}><option value="left">{t("left")}</option><option value="centre">{t("centre")}</option><option value="right">{t("right")}</option></select></label>
          <label>{t("Sound")}{" "}<select value={e.asset_id ?? ""} onChange={(ev) => void upd(e, { asset_id: ev.target.value || null })} aria-label={t("Sound of {id}", { id: e.id })}><option value="">{t("none yet")}</option>{assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <button className="btn sm ghost" disabled={!!busy} onClick={() => void find(e)}>{t("Find in my library")}</button>
          <label className="ov-check"><input type="checkbox" checked={e.approval === "approved"} onChange={(ev) => void upd(e, { approval: ev.target.checked ? "approved" : "suggested" })} aria-label={t("Approve {id}", { id: e.id })} />{" "}{t("Approved")}</label>
          <button className="link" onClick={() => void remove(e)} aria-label={t("Remove {id}", { id: e.id })}>{t("Remove")}</button></div>
        {found?.id === e.id && <div className="dim">{found.rows.length ? <>{t("In your library:")}{" "}{found.rows.map((r) => <button key={r.id} className="ls-chip" onClick={() => { void upd(e, { asset_id: r.id }); setFound(null); }}>{r.name}</button>)}</> : t("Nothing in your library fits. Import or make one in Sound effects.")}</div>}
      </li>)}</ul>

      <div className="ls-btns">
        <button className="btn primary" disabled={!!busy} onClick={() => void toCues()}>{busy === "cues" ? t("Putting it in…") : t("Put into the film")}</button>
        <span className="dim">{t("Makes or updates ordinary cues for the approved layers and sounds that have a sound. {said}", { said: said })}</span>
      </div>
      {v.waiting?.length ? <p className="dim" aria-label={t("Waiting")}>{t("Waiting for a sound:")}{" "}{v.waiting.map((w) => w.name).join(", ")}.</p> : null}
      {err && <p className="error-text" role="alert">{err}</p>}
    </section>
  );
}
