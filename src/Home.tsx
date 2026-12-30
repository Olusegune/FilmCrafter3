import { t } from "./i18n";
import { LanguagePicker } from "./LanguagePicker";
import { useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import { api, errorText, type ProjectSummary } from "./api";
import { Gear, Mark, Sparkle } from "./icons";
import * as I from "./icons";
import { Cta } from "./Dock";
import { WorkspaceArtwork } from "./WorkspaceArtwork";
import { SetupList } from "./SetupList";

const SAMPLE_TITLE = "The Last Lamp (sample)";
import { ask } from "./ask";
import { UpdatePill } from "./Updates";
import { isStoryFile, STORY_EXT } from "./storyView";
import { lastFilm, relativeDay } from "./homeInfo";
import { FeaturedPresets, PresetDetailsSheet, PresetGallerySheet, WelcomeSheet } from "./HomePresets";
import { byId, cardMeta, RECENT_SHOWN, type HomePreset } from "./presetShelf";
import { markWelcomeSeen, shouldWelcome, welcomeSeen } from "./homePrefs";
import "./home.css";

/** A film's own picture on its card (its first chosen keyframe). A film with none, or one that cannot be shown, gets the plain strip: a card is never empty or broken. */
function CardPicture({ thumb }: { thumb?: string | null }) {
  const [bad, setBad] = useState(false);
  return thumb && !bad
    ? <img className="hm-cardpic" src={api.mediaUrl(thumb)} alt="" loading="lazy" onError={() => setBad(true)} />
    : <div className="mini-strip" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>;
}

/**
 * Home: three ways to begin (a story, a preset, or the film you were making), with the presets shown rather than hidden. A film still begins with its story: drop a screenplay anywhere on this screen,
 * or start from an idea. Choosing a preset only sets the new film up (look, acting, colour, editing, frame); nothing is made or charged. Projects made in earlier versions still open from Recent.
 */
export function Home({ onNewFilm, onOpen, onChooseProject, onSettings, onHelp }: {
  onNewFilm: (opts?: { file?: string; kind?: "idea"; preset?: string; look?: "anime" | "cartoon" }) => void; onOpen: (dir: string) => void; onChooseProject: () => void; onSettings: () => void; onHelp: () => void;
}) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [over, setOver] = useState(false);
  const [hint, setHint] = useState("");
  const [hiddenN, setHiddenN] = useState(0);
  const [all, setAll] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [pick, setPick] = useState<HomePreset | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [sampling, setSampling] = useState(false);
  const [sampleError, setSampleError] = useState("");
  const sample = projects.find((p) => p.title === SAMPLE_TITLE)?.dir ?? null;
  const openSample = async () => {                                   // a free film made on this computer, to try the screens with
    if (sample) return onOpen(sample);
    setSampling(true); setSampleError("");
    try { onOpen((await api.sampleFilm()).dir); } catch (e) { setSampleError(errorText(e)); } finally { setSampling(false); }
  };
  const reloadList = () => { api.listProjects().then((p) => { setProjects(p); setLoaded(true); }).catch(() => { setProjects([]); setLoaded(true); }); api.hiddenCount().then(setHiddenN).catch(() => {}); };
  useEffect(reloadList, []);
  const recent = async (action: "remove" | "clear" | "restore", dir: string | null = null) => { await api.recents(action, dir).catch(() => {}); reloadList(); };

  useEffect(() => {
    const un = getCurrentWebview().onDragDropEvent((e) => {
      const p = e.payload;
      if (p.type === "enter" || p.type === "over") setOver(true);
      else if (p.type === "leave") setOver(false);
      else if (p.type === "drop") {
        setOver(false);
        const proj = p.paths.find((f) => /\.(filmcrafter|pulse)$/i.test(f));
        const story = p.paths.find(isStoryFile);
        if (proj) onOpen(proj);
        else if (story) onNewFilm({ file: story });
        else setHint(t("Drop a screenplay (Fountain, text, Markdown, PDF or Word), or a FilmCrafter project."));
      }
    });
    return () => { un.then((f) => f()); };
  }, [onNewFilm, onOpen]);

  const choose = async () => {
    const f = await open({ multiple: false, filters: [{ name: "Story", extensions: STORY_EXT }] });
    if (typeof f === "string") onNewFilm({ file: f });
  };
  const start = (p: HomePreset) => { setPick(null); setGallery(false); onNewFilm({ preset: p.id }); };
  const last = lastFilm(projects);
  const films = projects.filter((p) => p.kind === "film");
  const shown = all ? films : films.slice(0, RECENT_SHOWN);
  useEffect(() => { if (shouldWelcome(films.length, loaded, welcomeSeen())) setWelcome(true); }, [loaded, films.length]);
  const answer = (go: () => void) => () => { markWelcomeSeen(); setWelcome(false); go(); };

  return (
    <div className="home hm">
      <div className="home-top">
        <div className="wordmark"><Mark size={24} />{" "}{t("FilmCrafter")}</div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <UpdatePill />
          <LanguagePicker />
          <button className="btn ghost" onClick={onHelp} title={t("The user guide (F1)")}>{t("Documentation")}</button>
          <button className="icon-btn" onClick={onSettings} title={t("Settings")} aria-label={t("Settings")}><Gear /></button>
        </div>
      </div>

      <main className="hm-main">
        <header className="hm-head">
          <p className="hm-eyebrow">{t("Your creative studio")}</p>
          <h1>{t("What will you create today?")}</h1>
          <p className="dim">{t("From first idea to finished film. Choose how you would like to begin.")} <button type="button" className="link" onClick={() => setWelcome(true)}>{t("Help me choose")}</button>{" · "}<button type="button" className="link" disabled={sampling} onClick={() => void openSample()}>{sampling ? t("Setting up the sample film…") : sample ? t("Open the sample film") : t("Try the sample film")}</button></p>
          {sampleError && <p className="error-text" role="alert">{sampleError}</p>}
        </header>

        <section className="hm-starts" aria-label={t("Start a film")}>
          <div className={`hm-start art ${over ? "over" : ""}`}>
            <WorkspaceArtwork id="fc-story" size={120} />
            <I.Script size={20} aria-hidden="true" />
            <h2>{t("Start from a story")}</h2>
            <p>{t("Drop a screenplay anywhere on this screen, write an idea, or choose a file. Your story is kept exactly as it is.")}</p>
            <div className="hm-row">
              <Cta icon={<Sparkle size={18} />} onClick={() => onNewFilm()} title={t("Start a film from a screenplay, a logline, a synopsis, a treatment or a scene outline")}>{t("New film")}</Cta>
              <button className="btn" onClick={() => onNewFilm({ kind: "idea" })}>{t("Start from an idea")}</button>
              <button className="btn" onClick={() => onNewFilm({ kind: "idea", look: "anime" })} title={t("A film drawn as anime: Cast, World, shots and pictures all start in the look you pick")}>{t("Anime film")}</button>
              <button className="btn" onClick={() => onNewFilm({ kind: "idea", look: "cartoon" })} title={t("A film drawn as a 2D cartoon: Cast, World, shots and pictures all start in the look you pick")}>{t("2D Cartoon film")}</button>
              <button className="link" onClick={choose}>{t("or choose a story file")}</button>
            </div>
            <p className="hint" role="status">{hint || t("Fountain, text, Markdown, PDF or Word")}</p>
          </div>
          <div className="hm-start art">
            <WorkspaceArtwork id="fc-visual-direction" size={120} />
            <I.Wand size={20} aria-hidden="true" />
            <h2>{t("Create from a preset")}</h2>
            <p>{t("Micro-dramas, shorts, animation, documentaries and storybook looks, set up for you. Nothing is made or charged until you choose.")}</p>
            <div className="hm-row"><button className="btn" onClick={() => setGallery(true)}>{t("Explore presets")}</button></div>
          </div>
        </section>

        <SetupList films={films.length} loaded={loaded} sample={sample} onSample={onOpen} onSettings={onSettings} onNewFilm={() => onNewFilm()} />

        <FeaturedPresets onPick={setPick} onAll={() => setGallery(true)} />

        <section className="hm-section" aria-labelledby="hm-recent-h">
          <div className="hm-shead">
            <h2 id="hm-recent-h">{t("Continue creating")}</h2>
            <div className="hm-links">
              <button className="link" onClick={onChooseProject}><I.Folder size={14} /> {t("Open project…")}</button>
              {films.length > 0 && <button className="link" onClick={async () => { if (await ask(t("Clear the Recent list? Your projects stay on disk; open them any time with Open project."), { ok: t("Clear"), danger: true })) recent("clear"); }}>{t("Clear list")}</button>}
              {hiddenN > 0 && <button className="link" onClick={() => recent("restore")}>{t("Show {n} hidden", { n: hiddenN })}</button>}
            </div>
          </div>
          {!loaded ? <p className="dim" role="status">{t("Loading your projects…")}</p>
            : films.length === 0 ? <p className="hm-empty">{t("No films yet. Your films appear here, ready to continue, as soon as you start one.")}</p>
            : <>
              <ul className="hm-recent">
                {shown.map((p) => (
                  <li key={p.dir} className={`project-card-wrap hm-rcard ${last?.dir === p.dir ? "latest" : ""}`}>
                    <button className="recent-x" title={t("Remove from Recent (the project stays on disk)")} aria-label={t("Remove {title} from Recent", { title: p.title })} onClick={() => recent("remove", p.dir)}>×</button>
                    <button className="project-card is-film" onClick={() => onOpen(p.dir)} aria-label={t("Continue {title}", { title: p.title })}>
                      <CardPicture thumb={p.thumb} />
                      <div className="t">{p.title}</div>
                      <div className="m">{cardMeta(p.state, p.aspect, relativeDay(p.modified))}</div>
                      <span className="hm-go">{last?.dir === p.dir ? t("Continue where you left off") : t("Continue")} →</span>
                    </button>
                  </li>))}
              </ul>
              {films.length > RECENT_SHOWN && <button className="link hm-more" onClick={() => setAll((v) => !v)}>{all ? t("Show fewer") : t("Show all {n} films", { n: films.length })}</button>}
            </>}
        </section>
      </main>

      {welcome && <WelcomeSheet onClose={answer(() => {})} onStory={answer(() => onNewFilm())} onPreset={answer(() => setGallery(true))} onAnimated={answer(() => setPick(byId("animated_short") ?? null))} onOpen={answer(onChooseProject)} />}
      {gallery && !pick && <PresetGallerySheet onPick={setPick} onClose={() => setGallery(false)} />}
      {pick && <PresetDetailsSheet p={pick} onStart={start} onClose={() => setPick(null)} />}
    </div>
  );
}
