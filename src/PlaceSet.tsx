import { t, pluralS } from "./i18n";
import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, errorText, type PlaceSetStatus } from "./api";
import { WorkspaceArtwork } from "./WorkspaceArtwork";

const MODE_LABEL = { pictures: "From pictures", model: "From a 3D model", blender: t("Made in Blender"), reconstructed: t("Draft from a picture (AI)") } as const;

/**
 * The set for one place, on the place's own page (Cast, Places). The golden path: a place is described, given pictures, and then (optionally) given a set the camera can move around in. Two ways in, both
 * plain: from the place's pictures (2D, nothing to learn), or from a 3D model or Blender file (for people who use them). The full set builder and DirectorCam open from here, on this place's set.
 */
export function PlaceSet({ dir, place, name, pictures, onOpenSet, onPlan, onCheck, onReconstruct, refresh }: { dir: string; place: string; name: string; pictures: number; onOpenSet: (set: string) => void; onPlan: (set: string) => void; onCheck?: (set: string) => void; onReconstruct?: () => void; refresh?: number }) {
  const [st, setSt] = useState<PlaceSetStatus | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [look, setLook] = useState<{ file: string; uncovered: number; warnings: string[] } | null>(null);
  const load = useCallback(() => api.placeSet("status", dir, { place }).then(setSt).catch((e) => setErr(errorText(e))), [dir, place]);
  useEffect(() => { setSt(null); setLook(null); setErr(""); void load(); }, [load, pictures, refresh]);
  const run = async (label: string, f: () => Promise<PlaceSetStatus | unknown>) => {
    setErr(""); setBusy(label);
    try { const r = await f(); if (r && typeof r === "object" && "place" in r) { setSt(r as PlaceSetStatus); setLook(null); } } catch (e) { setErr(errorText(e)); } finally { setBusy(""); }
  };
  const choose = async (kind: "model" | "blend") => {
    const f = await open({ multiple: false, filters: kind === "model" ? [{ name: "3D models", extensions: ["glb", "gltf"] }] : [{ name: t("Blender files"), extensions: ["blend"] }] });
    if (typeof f === "string") await run(kind === "model" ? "model" : "blend", () => api.placeSet(kind === "model" ? "from_model" : "from_blend", dir, { place, path: f }));
  };
  const s = st?.set ?? null;
  const blender = st?.blender.found;
  return (
    <section className="cw-set" aria-label={t("Set for this place")}>
      <h3>{t("Set")}{" "}<span className="dim">{t("optional: a version of this place the camera can move around in, so it looks the same from every shot")}</span></h3>
      {!st ? <p className="dim">{err || t("Looking…")}</p> : !s ? <>
        <div className="cw-set-intro"><WorkspaceArtwork id="fc-sets" size={96} /><p className="dim">{st.next}</p></div>
        <div className="cw-set-ways">
          <div className="cw-set-way" aria-label={t("From pictures")}>
            <b>{t("From this place's pictures")}</b><span className="dim">{t("The easy way. Your pictures stand in a set. No 3D needed.")}</span>
            <button className="btn sm" disabled={!!busy || pictures === 0} title={pictures === 0 ? t("Add a picture to this place first") : ""} onClick={() => void run("pictures", () => api.placeSet("from_pictures", dir, { place }))}>
              {busy === "pictures" ? t("Making…") : pictures ? t("Make a set from {pictures} picture{n}", { pictures: pictures, n: pictures === 1 ? "" : "s" }) : t("Add a picture first")}</button>
          </div>
          {onReconstruct && <div className="cw-set-way" aria-label={t("From a picture with AI")}>
            <b>{t("From a reference picture, with AI help")}</b><span className="dim">{t("The AI lists what it sees and guesses where things are. You correct it and approve. An estimate from one point of view.")}</span>
            <button className="btn sm" disabled={!!busy} onClick={onReconstruct}>{t("Start with the AI…")}</button></div>}
          <div className="cw-set-way" aria-label={t("From 3D")}>
            <b>{t("From a 3D model")}</b><span className="dim">{t("For power users: a model you already have (.glb or .gltf), or a Blender file.")}</span>
            <div className="sm-row">
              <button className="btn sm" disabled={!!busy} onClick={() => void choose("model")}>{busy === "model" ? t("Reading…") : t("Choose a model…")}</button>
              <button className="btn sm" disabled={!!busy || !blender} title={blender ? "" : t("Blender was not found")} onClick={() => void choose("blend")}>{busy === "blend" ? t("Blender is reading it…") : t("From a Blender file…")}</button>
              <button className="btn sm" disabled={!!busy || !blender} title={blender ? "" : t("Blender was not found")} onClick={() => void run("new", () => api.placeSet("blender_new", dir, { place }))}>{busy === "new" ? t("Opening Blender…") : t("Build it in Blender")}</button>
            </div>
            <span className="dim">{blender ? t("Blender {version} found on this computer.", { version: st.blender.version }) : t("Blender is optional and was not found. Models and pictures work without it.")}</span>
          </div>
        </div></> : <>
        <p><b>{MODE_LABEL[s.mode]}</b> <span className="dim">· {s.mode === "pictures" || s.mode === "reconstructed" && s.models === 0 ? t("{pictures} picture{n}", { pictures: s.pictures, n: s.pictures === 1 ? "" : "s" }) : t("{models} model{n}", { models: s.models, n: s.models === 1 ? "" : "s" })} · {s.cameras}{" "}{t("camera")}{s.cameras === 1 ? "" : pluralS}{s.locked ? t(" · locked") : ""}</span></p>
        <p className="dim" role="status">{st.next}</p>
        <div className="sm-row">
          <button className="btn sm" disabled={!!busy} onClick={() => void run("look", async () => { setLook(await api.placeSet<{ file: string; uncovered: number; warnings: string[] }>("preview", dir, { place })); return null; })}>{busy === "look" ? t("Drawing…") : t("Look from the camera")}</button>
          <button className="btn sm" onClick={() => onPlan(s.id)}>{t("Plan the shots")}</button>
          {onCheck && <button className="btn sm" onClick={() => onCheck(s.id)} title={t("What is where in every shot, and what a viewer might see go wrong")}>{t("Check continuity")}</button>}
          <button className="btn sm ghost" onClick={() => onOpenSet(s.id)} title={t("The full set builder: move things, add cameras, check collisions")}>{t("Edit the set")}</button>
          {s.mode === "blender" && <>
            <button className="btn sm" disabled={!!busy || !blender} onClick={() => void run("open", async () => { await api.placeSet("open_blender", dir, { place }); return null; })}>{t("Open in Blender")}</button>
            <button className="btn sm" disabled={!!busy || !blender} title={t("Save in Blender first, then press this")} onClick={() => void run("bring", () => api.placeSet("bring_back", dir, { place }))}>{busy === "bring" ? t("Bringing it back…") : t("Bring it back from Blender")}</button></>}
          <button className="link" disabled={!!busy} title={t("The set stays in the film; the place can be given another")} onClick={() => void run("unlink", () => api.placeSet("unlink", dir, { place }))}>{t("Take the link off")}</button>
        </div>
        {look && <figure className="cw-set-look" aria-label={t("The set from its camera")}><img alt={t("{name} from the set's camera", { name: name })} src={`${api.mediaUrl(`${dir}/${look.file}`)}?v=${look.file}`} style={{ maxWidth: 420, borderRadius: 6 }} />
          <figcaption className="dim">{look.uncovered > 0.02 ? t("{n}% of this view is empty: nothing in the set covers it. ", { n: Math.round(look.uncovered * 100) }) : ""}{look.warnings.join(" ")}</figcaption></figure>}
      </>}
      {err && st && <p className="ss-warn" role="alert">{err}</p>}
    </section>
  );
}
