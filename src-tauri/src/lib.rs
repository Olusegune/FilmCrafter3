//! FilmCrafter desktop core: projects on disk, OS keychain, and the analysis/director engine.
//!
//! The engine (Python) runs as a hidden background process; its JSON-line progress is
//! forwarded to the UI as `engine-progress` events. Provider keys live only in the OS
//! credential store and are handed to an engine process through its environment.

use serde_json::{json, Value};
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use tauri::{AppHandle, Emitter, Manager};

const KEY_SERVICE: &str = "filmcrafter";

// ---- S-01: the spend confirmation -------------------------------------------------------------------------------------------------------
// Billable work is queued only with a token obtained after the confirmation sheet's Confirm button: `confirm_spend` for a render batch, `confirm_action` for the other paid
// queues (PAID_ACTIONS). A token is random, single-use, short-lived and bound to exactly what was confirmed (project folder, provider, kind, shots, model, settings, source take and
// fix notes; or the command, action and its data), so it cannot be reused for a different, bigger or dearer request. It does not prove a human clicked (the UI is trusted code), but a screen that forgets to ask is
// refused here instead of charging, and a stray `invoke("queue_render")` cannot spend.
const SPEND_TTL: std::time::Duration = std::time::Duration::from_secs(120);
const SPEND_MAX_OPEN: usize = 64;

#[derive(Default)]
struct SpendLedger {
    open: Vec<(String, String, std::time::Instant)>,   // (token, batch key, issued)
}

impl SpendLedger {
    fn prune(&mut self, now: std::time::Instant) {
        self.open.retain(|(_, _, at)| now.saturating_duration_since(*at) < SPEND_TTL);
        if self.open.len() > SPEND_MAX_OPEN {
            let extra = self.open.len() - SPEND_MAX_OPEN;
            self.open.drain(..extra);
        }
    }
    fn mint(&mut self, token: String, key: String, now: std::time::Instant) -> String {
        self.prune(now);
        self.open.push((token.clone(), key, now));
        token
    }
    /// Spends the token (it is gone whether or not the rest of the queueing succeeds) when it exists, is fresh and was issued for this exact batch.
    fn redeem(&mut self, token: &str, key: &str, now: std::time::Instant) -> bool {
        self.prune(now);
        match self.open.iter().position(|(t, _, _)| t == token) {
            Some(i) => self.open.remove(i).1 == key,
            None => false,
        }
    }
}

static SPEND: std::sync::Mutex<SpendLedger> = std::sync::Mutex::new(SpendLedger { open: Vec::new() });

/// The batch a token is bound to: everything that decides what is made and what it costs. The shots are sorted, so the order a screen lists them in does not matter.
#[allow(clippy::too_many_arguments)]
fn spend_key(dir: &str, provider: &str, kind: &str, shots: &[String], model: Option<&str>, overrides: &Value, fix_notes: &[String], source_job: Option<&str>) -> String {
    let mut s: Vec<&str> = shots.iter().map(String::as_str).collect();
    s.sort_unstable();
    json!(["render", dir, provider, kind, s, model.unwrap_or(""), overrides, fix_notes, source_job.unwrap_or("")]).to_string()
}

/// The paid queues that do not go through `queue_render`.
const PAID_ACTIONS: [(&str, &str); 12] = [("rerender", "queue"), ("compose", "queue_motion"), ("keyframe_set", "remake_run"), ("keyframe_set", "remodel_run"), ("retry_cheaper", "retry"),
                                         ("hand_fix", "queue"), ("refgen", "queue"), ("char_picture", "queue"), ("ref_package", "queue"),
                                             ("batches", "start"), ("agreements", "sign"), ("agreements", "resolve")];

fn action_key(dir: &str, command: &str, action: &str, data: &Value) -> String {
    json!(["action", dir, command, action, data]).to_string()
}

/// Local ComfyUI renders cost nothing, so they need no confirmation.
fn spend_free(provider: &str) -> bool {
    provider == "comfyui"
}

fn new_token() -> Result<String, String> {
    let mut b = [0u8; 16];
    getrandom::fill(&mut b).map_err(|_| "The computer could not make a safe random number, so nothing was queued.".to_string())?;
    Ok(b.iter().map(|x| format!("{x:02x}")).collect())
}

fn mint_spend(key: String) -> Result<String, String> {
    let token = new_token()?;
    let mut l = SPEND.lock().map_err(|_| "Could not record the confirmation.".to_string())?;
    Ok(l.mint(token, key, std::time::Instant::now()))
}

fn redeem_spend(token: Option<&str>, key: &str) -> Result<(), String> {
    let ok = token.map(|t| SPEND.lock().map(|mut l| l.redeem(t, key, std::time::Instant::now())).unwrap_or(false)).unwrap_or(false);
    if ok {
        Ok(())
    } else {
        Err("This render was not confirmed, or the confirmation ran out or was for something different. Nothing was queued: check the price and confirm again.".into())
    }
}

/// Refuses a paid action that was not confirmed. Anything not in PAID_ACTIONS passes, as does work sent to the local ComfyUI.
fn require_spend(token: Option<&str>, dir: &str, command: &str, action: &str, data: &Value) -> Result<(), String> {
    if !PAID_ACTIONS.contains(&(command, action)) || data["provider"].as_str().is_some_and(spend_free) {
        return Ok(());
    }
    redeem_spend(token, &action_key(dir, command, action, data))
}

/// Called by a confirmation sheet's Confirm button, just before it queues the batch it showed the price of. Returns a one-use token
/// (empty for free ComfyUI work) that `queue_render` (and applying an agent's render request) requires.
#[tauri::command]
#[allow(clippy::too_many_arguments)]         // everything the token is bound to
fn confirm_spend(dir: String, shots: Vec<String>, provider: String, kind: Option<String>, model: Option<String>, overrides: Value,
                 fix_notes: Option<Vec<String>>, source_job: Option<String>) -> Result<String, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    if spend_free(&provider) {
        return Ok(String::new());
    }
    mint_spend(spend_key(&dir, &provider, &kind.unwrap_or_else(|| "video".into()), &shots, model.as_deref(), &overrides,
                         &fix_notes.unwrap_or_default(), source_job.as_deref()))
}

/// The same for the other paid queues: a one-use token for exactly this command, action and data.
#[tauri::command]
fn confirm_action(dir: String, command: String, action: String, data: Value) -> Result<String, String> {
    if !PAID_ACTIONS.contains(&(command.as_str(), action.as_str())) {
        return Err("Unknown paid action.".into());
    }
    // a character's picture, a batch and the agreement are asked for from the film itself, which may have no render folder yet
    let dir = if ["char_picture", "ref_package", "batches", "agreements"].contains(&command.as_str()) { film_dir(&dir)? } else { project_dir(&dir)? }.to_string_lossy().to_string();
    if data["provider"].as_str().is_some_and(spend_free) {
        return Ok(String::new());
    }
    mint_spend(action_key(&dir, &command, &action, &data))
}

const PROVIDERS: [&str; 8] = ["openai", "anthropic", "fal", "kie", "google", "elevenlabs", "openrouter", "byteplus"];

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// A provider's name as the person knows it, for the message that asks for its key.
fn provider_name(provider: &str) -> &'static str {
    match provider {
        "fal" => "fal.ai",
        "kie" => "Kie.ai",
        "google" => "Google Gemini",
        "openai" => "OpenAI",
        "byteplus" => "BytePlus",
        _ => "provider",
    }
}

fn projects_root(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().document_dir().map_err(err)?.join("FilmCrafter");
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}

/// Where the engine lives.
/// - Development: the repo's `analysis/` folder with its `.venv`.
/// - Installed app: engine code ships as app resources (`engine/`), and a private Python environment is
///   set up once, on first launch, in the user's local app-data folder (see `setup_engine`).
static ENGINE: std::sync::OnceLock<(PathBuf, PathBuf)> = std::sync::OnceLock::new();

fn dev_engine() -> Option<(PathBuf, PathBuf)> {
    // Release builds always use their own engine (exactly what customers get); the source tree's engine is for
    // `tauri dev`, or a release build started with FILMCRAFTER_DEV_ENGINE=1.
    if !cfg!(debug_assertions) && std::env::var_os("FILMCRAFTER_DEV_ENGINE").is_none() {
        return None;
    }
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("analysis");
    let py = if cfg!(windows) { dir.join(".venv").join("Scripts").join("python.exe") } else { dir.join(".venv").join("bin").join("python") };
    (py.exists() && dir.join("filmcrafter_engine").exists()).then_some((dir, py))
}

fn installed_env(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_local_data_dir().ok().map(|d| d.join("engine-env"))
}

fn init_engine(app: &AppHandle) {
    let _ = ENGINE.get_or_init(|| {
        if let Some(dev) = dev_engine() {
            return dev;
        }
        let code = app.path().resource_dir().map(|r| r.join("engine")).unwrap_or_default();
        let env = installed_env(app).unwrap_or_default();
        let py = env_python(&env);
        link_engine_code(&env, &code);
        (code, py)
    });
}

/// The embedded interpreter ignores PYTHONPATH, so register the engine code with it via a .pth file.
/// Refreshed on every launch in case the app was moved or updated.
fn env_python(env: &Path) -> PathBuf {
    if cfg!(windows) { env.join("python.exe") } else { env.join("python").join("bin").join("python3") }
}

fn site_packages(env: &Path) -> PathBuf {
    if cfg!(windows) { env.join("Lib").join("site-packages") } else { env.join("python").join("lib").join("python3.11").join("site-packages") }
}

fn link_engine_code(env: &Path, code: &Path) {
    let sp = site_packages(env);
    if sp.exists() {
        let want = code.to_string_lossy().to_string();
        let pth = sp.join("filmcrafter_engine.pth");
        if fs::read_to_string(&pth).map(|c| c.trim() != want).unwrap_or(true) {
            let _ = fs::write(&pth, want);
        }
    }
}

fn engine_dir() -> PathBuf {
    ENGINE.get().map(|e| e.0.clone()).unwrap_or_default()
}

fn engine_python() -> PathBuf {
    ENGINE.get().map(|e| e.1.clone()).unwrap_or_default()
}

fn read_json(path: &Path) -> Option<Value> {
    fs::read_to_string(path).ok().and_then(|s| serde_json::from_str(&s).ok())
}

/// A picture of the film itself, for its card on Home: the first chosen keyframe (by shot id), read from the film's own files. None when there is none, or when what the file names is not a picture
/// that lies inside the film's render folder (a hand-edited file cannot point the card at anything else).
fn film_thumb(dir: &Path) -> Option<String> {
    let render = dir.join("render");
    let k = read_json(&render.join("keyframes.json"))?;
    let prod = k.get("production")?.as_object()?;
    let base = fs::canonicalize(&render).ok()?;
    let mut ids: Vec<&String> = prod.keys().collect();
    ids.sort();
    for id in ids {
        let Some(name) = prod[id].as_str() else { continue };
        let rel = name.strip_prefix("project:").unwrap_or(name);
        let rp = Path::new(rel);
        let plain = !rel.is_empty() && rp.components().all(|c| matches!(c, std::path::Component::Normal(_)));
        let pic = rp.extension().and_then(|e| e.to_str()).map(|e| matches!(e.to_ascii_lowercase().as_str(), "png" | "jpg" | "jpeg" | "webp")).unwrap_or(false);
        if !plain || !pic {
            continue;
        }
        let full = render.join(rp);
        if fs::canonicalize(&full).map(|c| c.starts_with(&base) && c.is_file()).unwrap_or(false) {
            return Some(full.to_string_lossy().to_string());
        }
    }
    None
}

fn write_json(path: &Path, v: &Value) -> Result<(), String> {
    // Write-then-rename so a crash never leaves a half-written project file.
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_string_pretty(v).map_err(err)?).map_err(err)?;
    fs::rename(&tmp, path).map_err(err)
}

/// Keep the exact bytes of a damaged record beside it as `<name>.corrupt-<time>` (as filmcrafter_engine/safeio.py does). An identical copy is not made twice, and none is ever overwritten.
fn preserve_copy(path: &Path, raw: &[u8]) -> Option<PathBuf> {
    let prefix = format!("{}.corrupt-", path.file_name()?.to_string_lossy());
    for e in fs::read_dir(path.parent()?).ok()?.flatten() {
        if e.file_name().to_string_lossy().starts_with(&prefix) && fs::read(e.path()).is_ok_and(|b| b == raw) {
            return Some(e.path());
        }
    }
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let copy = path.with_file_name(format!("{prefix}{stamp}"));
    let mut f = fs::OpenOptions::new().write(true).create_new(true).open(&copy).ok()?;
    std::io::Write::write_all(&mut f, raw).ok()?;
    Some(copy)
}

/// A record that is about to be changed. `None` only when the file does not exist. A file that cannot be read, or is not a JSON object, is an error: treating it as empty
/// would let the next save replace the filmmaker's work with almost nothing. The damaged file is left where it is, with a copy beside it.
fn read_record(path: &Path) -> Result<Option<Value>, String> {
    let name = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    let raw = match fs::read(path) {
        Ok(b) => b,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("{name} could not be read, so nothing was changed: {e}")),
    };
    match serde_json::from_slice::<Value>(&raw) {
        Ok(v) if v.is_object() => Ok(Some(v)),
        _ => {
            let kept = preserve_copy(path, &raw).and_then(|c| c.file_name().map(|n| format!(" A copy was kept as {}.", n.to_string_lossy()))).unwrap_or_default();
            Err(format!("{name} is damaged, so nothing was changed.{kept} Restore it from a backup, then try again."))
        }
    }
}

fn update_project(dir: &Path, patch: Value) -> Result<(), String> {
    let path = dir.join("project.json");
    let mut p = read_record(&path)?.ok_or("project.json is missing, so nothing was changed.")?;
    if let (Some(obj), Some(add)) = (p.as_object_mut(), patch.as_object()) {
        for (k, v) in add {
            obj.insert(k.clone(), v.clone());
        }
    }
    write_json(&path, &p)
}

/// Run one engine job, forwarding progress lines to the UI. Returns stderr tail on failure.
fn run_engine(app: &AppHandle, job: &str, args: &[String], envs: &[(&str, String)]) -> Result<(), String> {
    run_engine_result(app, job, args, envs).map(|_| ())
}

/// Windows refuses a command line over about 32,000 characters, and a screenplay is far longer. Above this size the engine's arguments travel in a file instead (read by
/// filmcrafter_engine/__init__.py). The limit is well under half of Windows' own, because quoting can double what is passed.
const ARGS_INLINE_MAX: usize = 8_000;
const ARGS_FILE_ENV: &str = "FILMCRAFTER_ARGS_FILE";

/// The temporary file holding long arguments; removed when the engine job is over (the engine also removes it as soon as it has read it).
struct ArgsFile(PathBuf);

impl Drop for ArgsFile {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

/// For `-m <module> <rest...>` with long `<rest>`: what to put on the command line, and the file that holds the rest. Short commands are passed as they are.
fn engine_args(args: &[String], dir: &Path) -> Result<(Vec<String>, Option<ArgsFile>), String> {
    if args.len() < 2 || args[0] != "-m" || args.iter().map(|a| a.len() + 1).sum::<usize>() <= ARGS_INLINE_MAX {
        return Ok((args.to_vec(), None));
    }
    let path = dir.join(format!("filmcrafter-args-{}.json", new_token()?));
    let file = ArgsFile(path.clone());
    fs::write(&path, serde_json::to_vec(&args[2..]).map_err(err)?).map_err(|e| format!("Could not hand the work to the engine: {e}"))?;
    Ok((args[..2].to_vec(), Some(file)))
}

/// Like run_engine, but returns the `data` of the engine's final `{"event":"result"}` line.
fn run_engine_result(app: &AppHandle, job: &str, args: &[String], envs: &[(&str, String)]) -> Result<Value, String> {
    init_engine(app);
    let (line_args, args_file) = engine_args(args, &std::env::temp_dir())?;
    let mut cmd = Command::new(engine_python());
    cmd.env_remove(ARGS_FILE_ENV);
    if let Some(f) = &args_file {
        cmd.env(ARGS_FILE_ENV, &f.0);
    }
    cmd.args(&line_args)
        .current_dir(engine_dir())
        .env("PYTHONPATH", engine_dir())
        .env("PYTHONIOENCODING", "utf-8")
        .env("PF_LIGHT", if LIGHT.load(std::sync::atomic::Ordering::Relaxed) { "1" } else { "0" })
        .env("FILMCRAFTER_APP_VERSION", env!("CARGO_PKG_VERSION"))   // the engine refuses model recommendations meant for a newer app
        .env("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    for (k, v) in envs {
        cmd.env(k, v);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW: never flash a console at the user
    }
    let mut child = cmd.spawn().map_err(|e| format!("Could not start the engine: {e}"))?;
    let mut stderr = child.stderr.take().unwrap();
    let err_thread = std::thread::spawn(move || {
        let mut s = String::new();
        let _ = stderr.read_to_string(&mut s);
        s
    });
    let mut engine_error: Option<String> = None;
    let mut result = Value::Null;
    for line in BufReader::new(child.stdout.take().unwrap()).lines().map_while(Result::ok) {
        if let Ok(mut v) = serde_json::from_str::<Value>(&line) {
            if v["event"] == "error" {
                engine_error = v["message"].as_str().map(String::from);
            }
            if v["event"] == "result" {
                result = v["data"].take();
                continue;
            }
            v["task"] = json!(job);
            let _ = app.emit("engine-progress", v);
        }
    }
    let status = child.wait().map_err(err)?;
    let stderr_text = err_thread.join().unwrap_or_default();
    if status.success() && engine_error.is_none() {
        return Ok(result);
    }
    let tail: String = stderr_text.lines().rev().take(6).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join("\n");
    Err(engine_error.unwrap_or(tail))
}

fn slug(title: &str) -> String {
    let s: String = title
        .chars()
        .map(|c| if c.is_alphanumeric() || c == ' ' || c == '-' { c } else { ' ' })
        .collect();
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ");
    if s.is_empty() { "Untitled".into() } else { s }
}

// ---------- splash ----------

static LAUNCHED: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
/// How long the splash stays at least: long enough to be seen (1.2 s was gone before anyone saw it, 4.5 s made people wait). It can be closed sooner with the X.
const SPLASH_MIN: std::time::Duration = std::time::Duration::from_millis(2200);
static SPLASH_SKIP: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
static OPEN_GUIDE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Called by the UI after its first paint: keep the splash for its minimum (or until the person closes it), then close it and reveal the fully drawn main window.
#[tauri::command]
async fn app_ready(app: AppHandle) {
    use std::sync::atomic::Ordering;
    let started = *LAUNCHED.get_or_init(std::time::Instant::now);
    while started.elapsed() < SPLASH_MIN && !SPLASH_SKIP.load(Ordering::Relaxed) {
        tokio_sleep(std::time::Duration::from_millis(80)).await;
    }
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
    if let Some(splash) = app.get_webview_window("splashscreen") {
        let _ = splash.close();
    }
    if OPEN_GUIDE.swap(false, Ordering::Relaxed) {
        tokio_sleep(std::time::Duration::from_millis(500)).await;     // the window listens for the menu a moment after it appears
        let _ = app.emit("menu", "help");
    }
}

/// The splash's own buttons: close it now (the X), or close it and open the documentation. If the main window is not drawn yet, `app_ready` finishes the job the moment it is.
#[tauri::command]
fn splash_close(app: AppHandle, guide: Option<bool>) {
    use std::sync::atomic::Ordering;
    SPLASH_SKIP.store(true, Ordering::Relaxed);
    if guide.unwrap_or(false) {
        OPEN_GUIDE.store(true, Ordering::Relaxed);
    }
    let main_shown = app.get_webview_window("main").and_then(|m| m.is_visible().ok()).unwrap_or(false);
    if main_shown {
        if let Some(splash) = app.get_webview_window("splashscreen") {
            let _ = splash.close();
        }
        if OPEN_GUIDE.swap(false, Ordering::Relaxed) {
            let _ = app.emit("menu", "help");
        }
    }
}

async fn tokio_sleep(d: std::time::Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(d)).await;
}

// ---------- engine setup (installed app, first launch) ----------

#[tauri::command]
fn engine_status(app: AppHandle) -> Value {
    init_engine(&app);
    let py = engine_python();
    let ready = py.exists() && engine_dir().join("filmcrafter_engine").exists()
        && (dev_engine().is_some() || installed_env(&app).is_some_and(|e| engine_current(&e, &engine_dir().join("requirements-engine.txt"))));
    // Installed once, but from another version's package list: setup runs again (what is already there is kept).
    let outdated = !ready && dev_engine().is_none() && installed_env(&app).is_some_and(|e| e.join(".ready").exists());
    json!({"ready": ready, "outdated": outdated, "dev": dev_engine().is_some(), "gpu": has_nvidia_gpu(), "python": py.to_string_lossy()})
}

/// What the engine's package list asks for, as one short mark (FNV-1a over its requirement lines; comments, blank lines and line endings do not count).
fn requirements_mark(text: &str) -> String {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    for line in text.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
        for b in line.bytes().chain(std::iter::once(b'\n')) {
            h = (h ^ u64::from(b)).wrapping_mul(0x0000_0100_0000_01b3);
        }
    }
    format!("req-{h:016x}")
}

/// The engine is ready only when it was installed from the package list this version ships. An older app wrote just "ok": that counts as out of date once.
fn engine_current(env: &Path, reqs: &Path) -> bool {
    match (fs::read_to_string(env.join(".ready")), fs::read_to_string(reqs)) {
        (Ok(have), Ok(want)) => have.trim() == requirements_mark(&want),
        _ => false,
    }
}

/// The SHA-256 or MD5 of a file, from the tool the operating system ships.
fn file_hash(path: &Path, md5: bool) -> Result<String, String> {
    let p = path.to_string_lossy().to_string();
    let mut cmd = if cfg!(windows) {
        let mut c = Command::new("certutil.exe");
        c.args(["-hashfile", &p, if md5 { "MD5" } else { "SHA256" }]);
        c
    } else if cfg!(target_os = "macos") {
        let mut c = Command::new(if md5 { "md5" } else { "shasum" });
        if md5 { c.args(["-q", &p]); } else { c.args(["-a", "256", &p]); }
        c
    } else {                                                          // Linux (used by the checks): there is no `md5` there
        let mut c = Command::new(if md5 { "md5sum" } else { "sha256sum" });
        c.arg(&p);
        c
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| format!("Couldn't check a download: {e}"))?;
    let want = if md5 { 32 } else { 64 };
    String::from_utf8_lossy(&out.stdout).lines()
        .map(|l| if cfg!(windows) { l.replace(' ', "") } else { l.split_whitespace().next().unwrap_or("").to_string() })
        .map(|l| l.trim().to_ascii_lowercase())
        .find(|l| l.len() == want && l.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or_else(|| "Couldn't check a download.".to_string())
}

/// A downloaded file is used only if it is exactly the published one. A file that is not is deleted.
fn verify_download(path: &Path, expect: &Download) -> Result<(), String> {
    let size_ok = expect.size.is_none_or(|n| fs::metadata(path).map(|m| m.len() == n).unwrap_or(false));
    if size_ok && file_hash(path, expect.md5)? == expect.hash {
        return Ok(());
    }
    let _ = fs::remove_file(path);
    Err(format!("The download of {} did not match the published file, so it was thrown away. Check your connection and try again.", expect.name))
}

fn fetch_verified(to: &Path, what: &Download) -> Result<(), String> {
    run_quiet(if cfg!(windows) { "curl.exe" } else { "curl" }, &["-L", "--fail", "--proto", "=https", "--proto-redir", "=https", "-o", &to.to_string_lossy(), what.url], None)?;
    verify_download(to, what)
}

fn has_nvidia_gpu() -> bool {
    let mut cmd = Command::new("nvidia-smi");
    cmd.arg("-L").stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    cmd.output().map(|o| o.status.success() && String::from_utf8_lossy(&o.stdout).contains("GPU")).unwrap_or(false)
}

fn setup_step(app: &AppHandle, step: u32, total: u32, label: &str) {
    let _ = app.emit("engine-setup", json!({"step": step, "total": total, "label": label}));
}

fn run_quiet(program: &str, args: &[&str], cwd: Option<&Path>) -> Result<(), String> {
    let mut cmd = Command::new(program);
    cmd.args(args).stdout(Stdio::null()).stderr(Stdio::piped());
    if let Some(c) = cwd {
        cmd.current_dir(c);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let out = cmd.output().map_err(|e| format!("Couldn't run {program}: {e}"))?;
    if out.status.success() {
        Ok(())
    } else {
        let e = String::from_utf8_lossy(&out.stderr);
        Err(e.lines().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect::<Vec<_>>().join("\n"))
    }
}

/// Every file the engine setup downloads is pinned to one published version and checked before it is used.
struct Download {
    name: &'static str,
    url: &'static str,
    hash: &'static str,
    md5: bool,
    size: Option<u64>,
}

/// Python for Windows. python.org publishes this release's size and MD5 (no SHA-256), so both are checked.
const PY_WINDOWS: Download = Download { name: "Python", url: "https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip",
    hash: "6d9aa08531d48fcc261ba667e2df17c4", md5: true, size: Some(11_249_023) };
/// Standalone CPython for macOS (python-build-standalone 20260924), with the SHA-256 its release publishes.
const PY_MAC_ARM: Download = Download { name: "Python", url: "https://github.com/astral-sh/python-build-standalone/releases/download/20260924/cpython-3.11.16+20260924-aarch64-apple-darwin-install_only.tar.gz",
    hash: "d718e3c5c6f4b225ed25f88bf65e4c5d314e0dea0d716ea50bc9d038630c502b", md5: false, size: None };
const PY_MAC_INTEL: Download = Download { name: "Python", url: "https://github.com/astral-sh/python-build-standalone/releases/download/20260924/cpython-3.11.16+20260924-x86_64-apple-darwin-install_only.tar.gz",
    hash: "a93ee2dd8f2dbddbd85a0c9f1739f98d6ead305cbf445918a2fe28deb77f2d4b", md5: false, size: None };
/// The package manager, as the wheel PyPI publishes (replaces the unversioned get-pip.py script).
const PIP_WHEEL: Download = Download { name: "the package manager", url: "https://files.pythonhosted.org/packages/07/25/ee8c38ae72d66b844ce8eb9711ba905dba21ca1a8a0c960057c41cd23337/pip-26.3-py3-none-any.whl",
    hash: "f3b60b20ffaadd4415ed7957212a38ac63fa4c5fa375bd0f4a797777940fad13", md5: false, size: None };

/// How much of the engine is on disk so far, for the first-launch progress line.
#[tauri::command]
async fn engine_setup_size(app: AppHandle) -> u64 {
    fn walk(p: &Path) -> u64 {
        fs::read_dir(p).map(|rd| rd.flatten().map(|e| match e.file_type() {
            Ok(t) if t.is_dir() => walk(&e.path()),
            _ => e.metadata().map(|m| m.len()).unwrap_or(0),
        }).sum()).unwrap_or(0)
    }
    let Some(env) = installed_env(&app) else { return 0 };
    tauri::async_runtime::spawn_blocking(move || walk(&env)).await.unwrap_or(0)
}

/// One-time engine install for the packaged app (Windows): private Python 3.11 + pinned engine packages
/// in local app data. GPU builds of PyTorch are used when an NVIDIA card is present. Resumable: each
/// step is skipped if already done.
#[tauri::command]
async fn setup_engine(app: AppHandle) -> Result<Value, String> {
    init_engine(&app);
    if dev_engine().is_some() {
        return Ok(json!({"ready": true, "dev": true}));
    }
    let env = installed_env(&app).ok_or("No app-data folder.")?;
    let reqs = engine_dir().join("requirements-engine.txt");
    let code = engine_dir();
    tauri::async_runtime::spawn_blocking(move || {
        install_engine(&env, &reqs, |step, total, label| setup_step(&app, step, total, label), |env| link_engine_code(env, &code))?;
        Ok(json!({"ready": true}))
    }).await.map_err(err)?
}

/// The install itself, apart from the window it reports to, so that it can be run for real in a test.
fn install_engine(env: &Path, reqs: &Path, step: impl Fn(u32, u32, &str), link: impl Fn(&Path)) -> Result<(), String> {
    let total = 4;
    fs::create_dir_all(env).map_err(err)?;
    let py = env_python(env);
    let s = |p: &Path| p.to_string_lossy().to_string();
    let _ = fs::remove_file(env.join(".ready"));   // not ready again until every step has passed
    if !cfg!(windows) && !py.exists() {
        step(1, total, "Downloading Python for your Mac (about 20 MB)");
        let tgz = env.join("python.tar.gz");
        fetch_verified(&tgz, if cfg!(target_arch = "aarch64") { &PY_MAC_ARM } else { &PY_MAC_INTEL })?;
        run_quiet("tar", &["-xzf", &s(&tgz)], Some(env))?; // creates env/python/...
        let _ = fs::remove_file(&tgz);
    }
    if cfg!(windows) && !py.exists() {
        step(1, total, "Downloading Python (about 11 MB)");
        let zip = env.join("python.zip");
        fetch_verified(&zip, &PY_WINDOWS)?;
        run_quiet("tar.exe", &["-xf", &s(&zip)], Some(env))?;
        let _ = fs::remove_file(&zip);
        // Embedded Python ignores site-packages until `import site` is enabled.
        if let Some(pth) = fs::read_dir(env).map_err(err)?.flatten().map(|e| e.path())
            .find(|p| p.extension().and_then(|x| x.to_str()) == Some("_pth")) {
            let body = fs::read_to_string(&pth).map_err(err)?.replace("#import site", "import site");
            fs::write(&pth, format!("{body}\nLib\\site-packages\n")).map_err(err)?;
        }
    }
    if cfg!(windows) && !env.join("Scripts").join("pip.exe").exists() {
        step(2, total, "Installing the package manager");
        let whl = env.join(PIP_WHEEL.url.rsplit('/').next().unwrap_or("pip.whl"));
        fetch_verified(&whl, &PIP_WHEEL)?;
        // A wheel is a zip: pip runs from inside it to install itself.
        run_quiet(&s(&py), &["-c", "import sys; w = sys.argv[1]; sys.path.insert(0, w); from pip._internal.cli.main import main; sys.exit(main(['install', '--no-warn-script-location', w]))", &s(&whl)], Some(env))?;
        let _ = fs::remove_file(&whl);
    }
    step(3, total, "Installing the film engine (about 150 MB)");
    run_quiet(&s(&py), &["-m", "pip", "install", "--no-warn-script-location", "-r", &s(reqs)], Some(env))?;
    link(env);
    step(4, total, "Checking everything works");
    run_quiet(&s(&py), &["-c", "import openai, fal_client, pypdf, imageio_ffmpeg, PIL, yaml, keyring, numpy, soundfile, requests, filmcrafter_engine.render, filmcrafter_engine.story, filmcrafter_engine.make"], Some(env))?;
    fs::write(env.join(".ready"), requirements_mark(&fs::read_to_string(reqs).map_err(err)?)).map_err(err)?;
    Ok(())
}

// ---------- keys ----------

#[tauri::command]
fn key_status() -> Value {
    let mut out = serde_json::Map::new();
    for p in PROVIDERS {
        let ok = keyring::Entry::new(KEY_SERVICE, p)
            .and_then(|e| e.get_password())
            .map(|k| !k.is_empty())
            .unwrap_or(false);
        out.insert(p.into(), json!(ok));
    }
    Value::Object(out)
}

#[tauri::command]
fn set_key(provider: String, key: String) -> Result<(), String> {
    if !PROVIDERS.contains(&provider.as_str()) {
        return Err("Unknown provider".into());
    }
    let key = key.trim();
    if key.is_empty() {
        return Err("Key is empty".into());
    }
    keyring::Entry::new(KEY_SERVICE, &provider).and_then(|e| e.set_password(key)).map_err(err)
}

#[tauri::command]
fn delete_key(provider: String) -> Result<(), String> {
    match keyring::Entry::new(KEY_SERVICE, &provider).and_then(|e| e.delete_credential()) {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(err(e)),
    }
}

// ---------- projects ----------
//
// A project is a folder holding project.json and its media, plus a small `<Title>.filmcrafter`
// document file. Double-clicking that file (or choosing it in Open) opens the folder.

const DOC_EXT: &str = "filmcrafter";

/// Accept either a project folder or its .filmcrafter document and return the folder.
fn project_dir(path: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(path);
    let dir = if p.is_file() { p.parent().map(Path::to_path_buf).unwrap_or(p) } else { p };
    if dir.join("project.json").exists() {
        Ok(dir)
    } else {
        Err("That isn't a FilmCrafter project.".into())
    }
}

/// Make sure the project has its double-clickable document file (older projects didn't).
fn ensure_doc(dir: &Path) -> Option<PathBuf> {
    if let Ok(rd) = fs::read_dir(dir) {
        for e in rd.flatten() {
            if e.path().extension().and_then(|x| x.to_str()) == Some(DOC_EXT) && e.path().is_file() {
                return Some(e.path());
            }
        }
    }
    let title = read_json(&dir.join("project.json"))
        .and_then(|p| p["title"].as_str().map(String::from))
        .unwrap_or_else(|| "Untitled".into());
    let doc = dir.join(format!("{}.{DOC_EXT}", slug(&title)));
    let body = json!({"format": "filmcrafter-project", "version": 1, "data": "project.json",
                      "note": "Open this file with FilmCrafter. The project's media lives in this folder."});
    fs::write(&doc, serde_json::to_string_pretty(&body).ok()?).ok()?;
    Some(doc)
}

fn recent_path(app: &AppHandle) -> Option<PathBuf> {
    let d = app.path().app_data_dir().ok()?;
    fs::create_dir_all(&d).ok()?;
    Some(d.join("recent.json"))
}

/// The webview may read pictures, video and audio only from the folders FilmCrafter is working in (the configured scope covers the projects folder and the app's own data). A film opened from
/// anywhere else (another drive, the Desktop) is added here, for this run, when it is opened; so is every film in the recent list at start-up. Files the person picks in a dialog are
/// allowed by the dialog plugin itself. A folder that does not exist (a disconnected drive) is simply not added.
fn allow_media(app: &AppHandle, dir: &Path) {
    if dir.is_dir() {
        let _ = app.asset_protocol_scope().allow_directory(dir, true);
    }
}

fn remember(app: &AppHandle, dir: &Path) {
    allow_media(app, dir);
    let Some(p) = recent_path(app) else { return };
    let mut list: Vec<String> = read_json(&p).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default();
    let s = dir.to_string_lossy().to_string();
    list.retain(|x| x != &s);
    list.insert(0, s.clone());
    list.truncate(20);
    let _ = write_json(&p, &json!(list));
    // opening a project brings it back to the Recent list if it was hidden
    if let Some(hp) = hidden_path(app) {
        let mut h = hidden(app);
        if h.iter().any(|x| x == &s) { h.retain(|x| x != &s); let _ = write_json(&hp, &json!(h)); }
    }
}


/// Projects taken off the Recent list (never deleted: the folders stay where they are).
fn hidden_path(app: &AppHandle) -> Option<PathBuf> {
    recent_path(app).map(|p| p.with_file_name("hidden.json"))
}

fn hidden(app: &AppHandle) -> Vec<String> {
    hidden_path(app).and_then(|p| read_json(&p)).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default()
}

/// Recent list housekeeping: "remove" one project from the list, "clear" them all, or "restore" everything hidden.
/// Only the list changes; project files are never touched.
#[tauri::command]
fn recents(app: AppHandle, action: String, dir: Option<String>) -> Result<Value, String> {
    let hp = hidden_path(&app).ok_or("No app data folder.")?;
    let rp = recent_path(&app).ok_or("No app data folder.")?;
    let mut h = hidden(&app);
    match action.as_str() {
        "remove" => {
            let d = dir.ok_or("Which project?")?;
            if !h.contains(&d) { h.push(d.clone()); }
            let mut r: Vec<String> = read_json(&rp).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default();
            r.retain(|x| x != &d);
            write_json(&rp, &json!(r))?;
        }
        "clear" => {
            for p in list_projects(app.clone())? {
                if let Some(d) = p["dir"].as_str() { if !h.iter().any(|x| x == d) { h.push(d.to_string()); } }
            }
            write_json(&rp, &json!([]))?;
        }
        "restore" => h.clear(),
        _ => return Err("Unknown action.".into()),
    }
    write_json(&hp, &json!(h))?;
    Ok(json!({"hidden": h.len()}))
}

#[tauri::command]
fn hidden_count(app: AppHandle) -> usize {
    hidden(&app).len()
}

#[tauri::command]
fn list_projects(app: AppHandle) -> Result<Vec<Value>, String> {
    let mut out = vec![];
    let mut dirs: Vec<PathBuf> = fs::read_dir(projects_root(&app)?).map_err(err)?.flatten().map(|e| e.path()).collect();
    if let Some(r) = recent_path(&app).and_then(|p| read_json(&p)) {
        for d in r.as_array().into_iter().flatten().filter_map(|v| v.as_str()) {
            let d = PathBuf::from(d);
            if !dirs.contains(&d) {
                dirs.push(d);
            }
        }
    }
    let hide = hidden(&app);
    for dir in dirs {
        if hide.iter().any(|h| Path::new(h) == dir.as_path()) { continue; }
        if let (Ok(meta), Some(f)) = (fs::metadata(dir.join("film.json")), read_json(&dir.join("film.json"))) {   // a film
            let modified = meta.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0);
            let locked = f["story"]["locked"].is_number();
            let kind = f["story"]["kind"].as_str().unwrap_or("idea");
            out.push(json!({"title": f["title"], "dir": dir.to_string_lossy(), "modified": modified, "kind": "film", "aspect": f["aspect_ratio"], "thumb": film_thumb(&dir), "state": if locked { "Story locked".to_string() } else if kind == "screenplay" { "Screenplay".to_string() } else { format!("Story: {kind}") }}));
            continue;
        }
        let Ok(meta) = fs::metadata(dir.join("project.json")) else { continue };
        if let Some(mut p) = read_json(&dir.join("project.json")) {
            let modified = meta.modified().ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_secs()).unwrap_or(0);
            p["dir"] = json!(dir.to_string_lossy());
            p["modified"] = json!(modified);
            out.push(p);
        }
    }
    out.sort_by(|a, b| b["modified"].as_u64().cmp(&a["modified"].as_u64()));
    Ok(out)
}


#[tauri::command]
fn load_project(app: AppHandle, dir: String) -> Result<Value, String> {
    let resolved = project_dir(&dir)?;
    let doc = ensure_doc(&resolved);
    remember(&app, &resolved);
    let dir = resolved.to_string_lossy().to_string();
    let d = resolved.as_path();
    let project = read_json(&d.join("project.json")).ok_or("This project could not be opened.")?;
    let song = project["song"].as_str().map(|s| d.join(s).to_string_lossy().to_string());
    Ok(json!({
        "dir": dir,
        "project": project,
        "song_path": song,
        "song_map": read_json(&d.join("songmap.json")),
        "production": read_json(&d.join("production.json")),
        "directed": read_json(&d.join("directed.json")),
        "jobs": read_json(&d.join("jobs.json")).map(|j| j["jobs"].clone()).unwrap_or(json!([])),
        "doc": doc.map(|p| p.to_string_lossy().to_string()),
        "keyframes": read_json(&d.join("keyframes.json")).unwrap_or(json!({})),
        "concepts": read_json(&d.join("concepts.json")),
        "treatment": read_json(&d.join("treatment.json")),
    }))
}

// ---------- rendering ----------

fn provider_env() -> Vec<(&'static str, String)> {
    let mut env = vec![];
    // OpenAI powers the visual review of finished takes.
    for (provider, var) in [("fal", "FAL_KEY"), ("kie", "KIE_KEY"), ("openai", "FILMCRAFTER_OPENAI_KEY"), ("anthropic", "ANTHROPIC_API_KEY"), ("google", "GEMINI_API_KEY"), ("elevenlabs", "ELEVENLABS_KEY"), ("byteplus", "BYTEPLUS_KEY")] {
        if let Ok(k) = keyring::Entry::new(KEY_SERVICE, provider).and_then(|e| e.get_password()) {
            env.push((var, k));
        }
    }
    env
}

fn render_args(sub: &str, rest: &[String]) -> Vec<String> {
    let mut a = vec!["-m".to_string(), "filmcrafter_engine.render".into(), sub.into()];
    a.extend_from_slice(rest);
    a
}

/// Project folders with a live background renderer, so we never start two for one project.
static RUNNERS: std::sync::Mutex<Vec<String>> = std::sync::Mutex::new(Vec::new());

/// Start (or keep) the background renderer for a project. It drives every queued/in-flight job,
/// including ones left running when the app was closed, then exits.
#[tauri::command]
fn ensure_renderer(app: AppHandle, dir: String) {
    let Ok(dir) = project_dir(&dir).map(|d| d.to_string_lossy().to_string()) else { return };     // only ever a real project
    {
        let mut r = RUNNERS.lock().unwrap();
        if r.contains(&dir) {
            // a renderer is running (maybe just finishing): make it look again before it stops,
            // so work queued in that moment is never left waiting
            let mut again = RERUN.lock().unwrap();
            if !again.contains(&dir) { again.push(dir); }
            return;
        }
        r.push(dir.clone());
    }
    std::thread::spawn(move || {
        loop {
            let res = run_engine(&app, "render", &render_args("run", std::slice::from_ref(&dir)), &provider_env());
            let mut runners = RUNNERS.lock().unwrap();
            let mut again = RERUN.lock().unwrap();
            if again.contains(&dir) {
                again.retain(|d| d != &dir);
                continue;   // new work arrived while it was running: go round once more
            }
            runners.retain(|d| d != &dir);
            let _ = app.emit("render-idle", json!({"dir": dir, "error": res.err()}));
            break;
        }
    });
}

/// Projects whose renderer should look for work once more before it stops.
static RERUN: std::sync::Mutex<Vec<String>> = std::sync::Mutex::new(Vec::new());

#[tauri::command]
async fn render_catalog(app: AppHandle, provider: String, kind: Option<String>, refresh: Option<bool>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut args: Vec<String> = vec!["--provider".into(), provider, "--kind".into(), kind.unwrap_or_else(|| "video".into())];
        if refresh.unwrap_or(false) {
            args.push("--refresh".into());   // ask the provider again instead of using today's saved list (to see a model added today)
        }
        run_engine_result(&app, "catalog", &render_args("catalog", &args), &provider_env())      // Google and OpenAI list the models your key can use
    }).await.map_err(err)?
}


fn shot_args(dir: String, shots: Vec<String>, provider: String, model: Option<String>, overrides: Value) -> Vec<String> {
    let mut a = vec![dir, "--shots".into(), shots.join(","), "--provider".into(), provider,
                     "--overrides".into(), overrides.to_string()];
    if let Some(m) = model.filter(|m| !m.is_empty()) {
        a.push("--model".into());
        a.push(m);
    }
    a
}

/// Exactly what would be sent for one shot. Uploads nothing and costs nothing.
#[tauri::command]
async fn render_preview(app: AppHandle, dir: String, shot: String, provider: String, model: Option<String>,
                        overrides: Value, kind: Option<String>) -> Result<Value, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let mut a = shot_args(dir, vec![shot], provider, model, overrides);
        a.extend(["--kind".into(), kind.unwrap_or_else(|| "video".into())]);
        run_engine_result(&app, "preview", &render_args("preview", &a), &[])
    }).await.map_err(err)?
}

/// Queue shots for rendering (billable once the renderer sends them) and start the renderer.
#[tauri::command]
#[allow(clippy::too_many_arguments)]         // the arguments are the command's public shape, named by the screen
async fn queue_render(app: AppHandle, dir: String, shots: Vec<String>, provider: String, model: Option<String>,
                      overrides: Value, fix_notes: Option<Vec<String>>, kind: Option<String>,
                      source_job: Option<String>, spend_token: Option<String>) -> Result<Value, String> {
    // ComfyUI runs locally with no key; the engine checks that it's reachable.
    let key_ok = provider == "comfyui" || keyring::Entry::new(KEY_SERVICE, &provider).and_then(|e| e.get_password()).is_ok();
    if !key_ok {
        return Err(format!("Add your {} key in Settings first.", provider_name(&provider)));
    }
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    if !spend_free(&provider) {
        let key = spend_key(&dir, &provider, kind.as_deref().unwrap_or("video"), &shots, model.as_deref(), &overrides,
                            fix_notes.as_deref().unwrap_or_default(), source_job.as_deref());
        redeem_spend(spend_token.as_deref(), &key)?;
    }
    let app2 = app.clone();
    let d2 = dir.clone();
    let made = tauri::async_runtime::spawn_blocking(move || {
        let mut args = shot_args(d2, shots, provider, model, overrides);
        args.push("--fix-notes".into());
        args.push(json!(fix_notes.unwrap_or_default()).to_string());
        args.extend(["--kind".into(), kind.unwrap_or_else(|| "video".into())]);
        if let Some(s) = source_job {
            args.extend(["--source-job".into(), s]);
        }
        run_engine_result(&app2, "enqueue", &render_args("enqueue", &args), &[])
    }).await.map_err(err)??;
    ensure_renderer(app, dir);
    Ok(made)
}

/// Cost estimate from live provider prices (free; fetches prices only).
#[tauri::command]
async fn render_estimate(app: AppHandle, dir: String, shots: Vec<String>, provider: String, model: Option<String>,
                         kind: Option<String>, overrides: Option<Value>) -> Result<Value, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let mut args = vec![dir, "--shots".into(), shots.join(","), "--provider".into(), provider,
                            "--kind".into(), kind.unwrap_or_else(|| "video".into())];
        if let Some(o) = overrides.filter(Value::is_object) {
            args.push("--overrides".into());
            args.push(o.to_string());
        }
        if let Some(m) = model.filter(|m| !m.is_empty()) {
            args.push("--model".into());
            args.push(m);
        }
        run_engine_result(&app, "estimate", &render_args("estimate", &args), &provider_env())
    }).await.map_err(err)?
}

#[tauri::command]
async fn resolve_job(app: AppHandle, dir: String, job: String, action: String) -> Result<Value, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    let app2 = app.clone();
    let d2 = dir.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app2, "resolve", &render_args("resolve", &[d2, "--job".into(), job, "--action".into(), action]), &[])
    }).await.map_err(err)??;
    ensure_renderer(app, dir);
    Ok(res)
}

/// Reference library, storyboard, versions and thumbnails (filmcrafter_engine.library). Nothing billable.
#[tauri::command]
async fn library(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    const ACTIONS: [&str; 17] = ["storyboard", "thumbs", "library", "upsert", "delete", "assign", "reset", "approve", "approve_latest", "lock",
                                 "shot_refs", "pending_keyframes", "approve_keyframes", "bible", "keyframe_options", "choose_keyframe", "reject_keyframe"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown library action.".into());
    }
    project_dir(&dir)?;
    tauri::async_runtime::spawn_blocking(move || {
        let args = vec!["-m".to_string(), "filmcrafter_engine.library".into(), action, dir,
                        "--data".into(), data.unwrap_or_else(|| json!({})).to_string()];
        run_engine_result(&app, "library", &args, &[])
    }).await.map_err(err)?
}

/// "Regenerate shot 12 using Kling" -> a proposed action (nothing is sent; the app confirms and prices it first).
#[tauri::command]
async fn parse_action(app: AppHandle, dir: String, note: String, selected: Option<String>, playhead: Option<f64>) -> Result<Value, String> {
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let mut a = vec!["-m".into(), "filmcrafter_engine.actions".into(), d, "--note".into(), note];
        if let Some(s) = selected { a.extend(["--selected".into(), s]); }
        if let Some(p) = playhead { a.extend(["--playhead".into(), format!("{p:.2}")]); }
        run_engine_result(&app, "actions", &a, &provider_env())
    }).await.map_err(err)?
}

/// Providers overview and ComfyUI setup (address, workflows). action: status | comfy_config | comfy_add | comfy_remove
#[tauri::command]
async fn providers(app: AppHandle, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["status", "comfy_config", "comfy_add", "comfy_remove"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "providers", &["-m".into(), "filmcrafter_engine.router".into(), action,
                                               data.unwrap_or_else(|| json!({})).to_string()], &provider_env())
    }).await.map_err(err)?
}

// ---------- setup wizard ----------





/// Where a project is in the setup wizard: {stage, done: [..], skipped: [..], concept, source_video, ...}.
#[tauri::command]
fn set_onboarding(dir: String, value: Value) -> Result<(), String> {
    let d = project_dir(&dir)?;
    if !value.is_object() {
        return Err("Invalid setup state.".into());
    }
    update_project(&d, json!({"onboarding": value}))
}

/// Studio: use a screenplay (a file, or pasted text) as the project's plan. The script only becomes the project's
/// script if its scenes import; the previous plan, takes and keyframes are archived by the engine, never deleted.
#[tauri::command]
async fn adopt_script(app: AppHandle, dir: String, path: Option<String>, text: Option<String>) -> Result<Value, String> {
    let d = project_dir(&dir)?;
    tauri::async_runtime::spawn_blocking(move || {
        let staging = d.join("cache");
        fs::create_dir_all(&staging).map_err(err)?;
        let (candidate, ext, source) = if let Some(t) = text.filter(|t| !t.trim().is_empty()) {
            let c = staging.join("script-candidate.txt");
            fs::write(&c, t).map_err(err)?;
            (c, "txt".to_string(), None)
        } else if let Some(pth) = path {
            let src = PathBuf::from(&pth);
            let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
            if !["pdf", "txt", "md", "fountain"].contains(&ext.as_str()) {
                return Err("Use a PDF, TXT or MD script.".into());
            }
            let c = staging.join(format!("script-candidate.{ext}"));
            fs::copy(&src, &c).map_err(|e| format!("Could not read the script: {e}"))?;
            (c, ext, Some(pth))
        } else {
            return Err("Paste a script or choose a file.".into());
        };
        let res = run_engine_result(&app, "script", &["-m".into(), "filmcrafter_engine.script_import".into(), "adopt".into(),
                                                     d.to_string_lossy().to_string(), candidate.to_string_lossy().to_string()], &[]);
        let res = match res { Ok(v) => v, Err(e) => { let _ = fs::remove_file(&candidate); return Err(e); } };
        let mut p = read_json(&d.join("project.json")).ok_or("Missing project file")?;
        let name = format!("script.{ext}");
        if let Some(old) = p["script"].as_str() {
            if d.join(old).exists() {
                let _ = fs::rename(d.join(old), d.join(format!("replaced {old}")));
            }
        }
        fs::rename(&candidate, d.join(&name)).map_err(err)?;
        p["script"] = json!(name);
        if let Some(src) = source { p["script_source"] = json!(src); }
        if let Some(o) = p.as_object_mut() { o.remove("script_note"); }
        write_json(&d.join("project.json"), &p)?;
        Ok(res)
    }).await.map_err(err)?
}


/// Budget guard: balances, project spend and whether a batch fits (status), or move unsent jobs (reroute).
#[tauri::command]
async fn budget(app: AppHandle, action: String, dir: Option<String>, need: Option<Value>, provider: Option<String>) -> Result<Value, String> {
    if !["status", "reroute"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let mut a = vec!["-m".to_string(), "filmcrafter_engine.budget".into(), action];
        if let Some(d) = dir { a.push(project_dir(&d)?.to_string_lossy().to_string()); }
        if let Some(n) = need { a.extend(["--need".into(), n.to_string()]); }
        if let Some(p) = provider { a.extend(["--provider".into(), p]); }
        run_engine_result(&app, "budget", &a, &provider_env())
    }).await.map_err(err)?
}

/// Bring Your Own Media (filmcrafter_engine.media): own images/clips as takes, moving stills, transitions,
/// a plan cut from the song. Free: nothing is sent to any provider.
#[tauri::command]
async fn media(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["import", "fill", "stills", "motion", "transition", "plan"].contains(&action.as_str()) {
        return Err("Unknown media action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "media", &["-m".into(), "filmcrafter_engine.media".into(), action, d,
                                           "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// Continuity Director (filmcrafter_engine.continuity). Only ai_check uses the AI brain (one look per scene).
#[tauri::command]
async fn continuity(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["get", "set", "shot", "chain", "check", "ai_check"].contains(&action.as_str()) {
        return Err("Unknown continuity action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let env = if action == "ai_check" { openai_env()? } else { vec![] };
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "continuity", &["-m".into(), "filmcrafter_engine.continuity".into(), action, d,
                                                "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &env)
    }).await.map_err(err)?
}

/// Performance profiles (filmcrafter_engine.performance). Free.
#[tauri::command]
async fn performance(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["get", "set"].contains(&action.as_str()) {
        return Err("Unknown performance action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "performance", &["-m".into(), "filmcrafter_engine.performance".into(), action, d,
                                                 "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// How each model has done in this project (filmcrafter_engine.track): takes, failures, cost, review verdicts and the free sound check on sung takes. Reads what the project recorded; sends nothing.
#[tauri::command]
async fn track(app: AppHandle, dir: String, action: String) -> Result<Value, String> {
    if action != "stats" {
        return Err("Unknown track action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "track", &["-m".into(), "filmcrafter_engine.track".into(), action, d], &[])
    }).await.map_err(err)?
}

/// Upscale a keyframe or a take (filmcrafter_engine.upscale): Topaz, Recraft and others through Kie.ai or fal.ai. "run" sends one picture or video to the provider, who bills it; the other
/// actions only read or undo. A run is written to the project the moment the provider accepts it, so closing the app does not lose it ("resume").
#[tauri::command]
async fn upscale(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    const ACTIONS: [&str; 5] = ["tools", "status", "resume", "revert", "run"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown upscale action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "upscale", &["-m".into(), "filmcrafter_engine.upscale".into(), action, d, "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &provider_env())
    }).await.map_err(err)?
}

/// Picture fidelity (filmcrafter_engine.fidelity): measure a keyframe and make a cleaned copy of it. Free and local: nothing is sent anywhere or billed, and the original is never changed.
#[tauri::command]
async fn fidelity(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["check", "enhance", "apply", "revert", "status", "upscale_status", "upscale", "master_set", "master_clear", "masters"].contains(&action.as_str()) {
        return Err("Unknown fidelity action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "fidelity", &["-m".into(), "filmcrafter_engine.fidelity".into(), action, d, "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// Video finishing (filmcrafter_engine.videofinish): flicker check, a calmer copy, and delivery copies. Free and local (ffmpeg); originals are never changed.
#[tauri::command]
async fn video_finish(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["flicker", "restore", "presets", "finish", "videos", "status"].contains(&action.as_str()) {
        return Err("Unknown finishing action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "video_finish", &["-m".into(), "filmcrafter_engine.videofinish".into(), action, d, "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// Routing modes and the project budget (filmcrafter_engine.routing).
#[tauri::command]
async fn routing(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["status", "set", "pick", "models"].contains(&action.as_str()) {
        return Err("Unknown routing action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "routing", &["-m".into(), "filmcrafter_engine.routing".into(), action, d,
                                             "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &provider_env())
    }).await.map_err(err)?
}

/// Local Model Manager (filmcrafter_engine.localmodels): Ollama / LM Studio / ComfyUI on this computer.
#[tauri::command]
async fn local_models(app: AppHandle, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["status", "pull", "delete", "use", "start", "lms_get", "unload", "test"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "localmodels", &["-m".into(), "filmcrafter_engine.localmodels".into(), action,
                                                 "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// Production Supervisor (filmcrafter_engine.supervisor): list findings, record decisions; Fix / Regenerate queue renders
/// (mode and budget apply in the engine) and start the renderer.
#[tauri::command]
async fn supervisor(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["list", "decide", "decide_many"].contains(&action.as_str()) {
        return Err("Unknown supervisor action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let data = data.unwrap_or_else(|| json!({}));
    let renders = matches!(data["action"].as_str(), Some("fix") | Some("regenerate") | Some("recheck"));
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app2, "supervisor", &["-m".into(), "filmcrafter_engine.supervisor".into(), action, d,
                                                 "--data".into(), data.to_string()], &provider_env())
    }).await.map_err(err)??;
    if renders {
        ensure_renderer(app, dir);
    }
    Ok(res)
}

/// Worldwide creative-direction library (filmcrafter_engine.directions_library). Free.
#[tauri::command]
async fn direction_library(app: AppHandle, action: String, dir: Option<String>, data: Option<Value>) -> Result<Value, String> {
    if !["list", "match", "apply", "save", "delete"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.directions_library".into(), action];
    if let Some(d) = dir { args.push(project_dir(&d)?.to_string_lossy().to_string()); }
    args.extend(["--data".into(), data.unwrap_or_else(|| json!({})).to_string()]);
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "directions", &args, &[])).await.map_err(err)?
}

/// Optional filmmaker craft traits. Names stay in the project/UI; render prompts receive only traits.
#[tauri::command]
async fn director_style(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    if !["list", "set", "clear"].contains(&action.as_str()) { return Err("Unknown director style action.".into()); }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args = vec!["-m".into(), "filmcrafter_engine.directorstyle".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "director_style", &args, &[])).await.map_err(err)?
}

/// Golden-path helpers (filmcrafter_engine.golden): take status per shot, free preview, Kie/fal split.
#[tauri::command]
async fn golden(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["status", "preview", "split", "changes"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let task = if action == "preview" { "export" } else { "golden" };
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, task, &["-m".into(), "filmcrafter_engine.golden".into(), action, d,
                                         "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &provider_env())
    }).await.map_err(err)?
}

/// Lip-sync check (filmcrafter_engine.lipsync_check): "count" is free; "run" uses the AI brain's vision model.
#[tauri::command]
async fn lipsync_check(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["count", "run", "timing"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let env = if action == "run" { openai_env()? } else { vec![] };
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "lipsync_check", &["-m".into(), "filmcrafter_engine.lipsync_check".into(), action, d,
                                                   "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &env)
    }).await.map_err(err)?
}

/// Takes never visually checked: count them (free), or check them now (run: one AI look each).
#[tauri::command]
async fn review_backlog(app: AppHandle, dir: String, run: bool) -> Result<Value, String> {
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let env = if run { provider_env() } else { vec![] };
    tauri::async_runtime::spawn_blocking(move || {
        let mut a = render_args("backlog", &[d]);
        if run { a.push("--run".into()); }
        run_engine_result(&app, "review", &a, &env)
    }).await.map_err(err)?
}

/// ComfyUI without the nodes (filmcrafter_engine.comfy_setup): detect | start | setup. Local only, free.
#[tauri::command]
async fn comfy_setup(app: AppHandle, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["detect", "start", "setup", "downloads", "download", "health", "test"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "comfy", &["-m".into(), "filmcrafter_engine.comfy_setup".into(), action,
                                           "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// Compose a shot (filmcrafter_engine.compose): state | set_motion | clear_motion | models | queue_motion. Everything except queue_motion is free and local; queue_motion adds a billable
/// take through the same path as every other render (key check, budget, price shown first by the screen) and starts the renderer.
#[tauri::command]
async fn compose(app: AppHandle, dir: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 20] = ["state", "set_motion", "clear_motion", "models", "motion_price", "queue_motion", "library_list", "library_add", "library_rename", "library_remove", "library_restore", "library_use", "library_tag", "library_export", "library_import","prompt_set", "prompt_write", "prompt_lint", "prompt_recipes", "prompt_preview"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    if action == "queue_motion" {
        let provider = data["provider"].as_str().unwrap_or("").to_string();
        if provider != "comfyui" && keyring::Entry::new(KEY_SERVICE, &provider).and_then(|e| e.get_password()).is_err() {
            let name = match provider.as_str() { "fal" => "fal.ai", "kie" => "Kie.ai", "google" => "Google Gemini", _ => "provider" };
            return Err(format!("Add your {name} key in Settings first."));
        }
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "compose", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.compose".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "compose", &args, &[])).await.map_err(err)??;
    if action == "queue_motion" {
        ensure_renderer(app, d);
    }
    Ok(res)
}

/// Fix only the bad hand (filmcrafter_engine.handfix): plan | queue | locate. `plan` is free; `locate` sends the keyframe to the AI brain's vision model (a few cents, shown first by the screen);
/// `queue` makes 1 to 3 versions of a crop of the marked part through the same path as every other render (key check, mode, budget) and starts the renderer. The result waits as a new keyframe: nothing
/// replaces the approved one until it is used (keyframe_set swap_apply, one undoable step).
#[tauri::command]
async fn hand_fix(app: AppHandle, dir: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    if !["plan", "queue", "locate"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "hand_fix", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.handfix".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "hand_fix", &args, &provider_env())).await.map_err(err)??;
    if action == "queue" {
        ensure_renderer(app, d);
    }
    Ok(res)
}

/// Work on the whole set of keyframes (filmcrafter_engine.keyframeset): check_plan | check_run | remake_plan | remake_run | remodel_plan | remodel_run | swap_status | swap_apply. The plans are free.
/// check_run sends each picture to the AI brain's vision model (a few cents each, shown first by the screen); remake_run and remodel_run queue new pictures through the same path as every other
/// render (key check, mode, budget) and start the renderer; nothing replaces an approved keyframe until swap_apply, which is one undoable step.
#[tauri::command]
async fn keyframe_set(app: AppHandle, dir: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 8] = ["check_plan", "check_run", "remake_plan", "remake_run", "remodel_plan", "remodel_run", "swap_status", "swap_apply"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "keyframe_set", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.keyframeset".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "keyframe_set", &args, &provider_env())).await.map_err(err)??;
    if action == "remake_run" || action == "remodel_run" {
        ensure_renderer(app, d);
    }
    Ok(res)
}

/// Retry a failed render on a cheaper, proven model (filmcrafter_engine.retrycheap): options | retry | alternatives (other models for a shot that rendered but looks wrong). `options` and
/// `alternatives` are free and send nothing; `retry` queues the shot again through the same path as
/// every other render (key check, mode, budget) and starts the renderer. The screen shows the price and asks first.
#[tauri::command]
async fn retry_cheaper(app: AppHandle, dir: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    if !["options", "retry", "alternatives"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    if action == "retry" {
        let provider = data["provider"].as_str().unwrap_or("").to_string();
        if provider != "comfyui" && keyring::Entry::new(KEY_SERVICE, &provider).and_then(|e| e.get_password()).is_err() {
            return Err(format!("Add your {} key in Settings first.", provider_name(&provider)));
        }
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "retry_cheaper", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.retrycheap".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "retry_cheaper", &args, &provider_env())).await.map_err(err)??;
    if action == "retry" {
        ensure_renderer(app, d);
    }
    Ok(res)
}

/// Undo and redo for the changes made to a shot (filmcrafter_engine.shothistory): list | undo | redo. Free and local; only small settings are put back, no picture or video is deleted.
#[tauri::command]
async fn shot_history(app: AppHandle, dir: String, action: String) -> Result<Value, String> {
    if !["list", "undo", "redo"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.shothistory".into(), action, d];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "shot_history", &args, &[])).await.map_err(err)?
}

/// Prove a video model with a take you already have (filmcrafter_engine.proof): check | record | forget | report. All free and local; `record` measures the take again before it remembers anything.
#[tauri::command]
async fn proof(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    if !["check", "record", "forget", "report"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.proof".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "proof", &args, &[])).await.map_err(err)?
}

/// One-click ComfyUI (filmcrafter_engine.comfy_install): plan | install. `plan` reads one web page and downloads nothing; `install` downloads ComfyUI's own official portable build from
/// its GitHub releases (checked against GitHub's checksum), unpacks it into a folder of its own and registers it so Find ComfyUI can start it. The user presses the button after reading
/// what, from where and how big.
#[tauri::command]
async fn comfy_install(app: AppHandle, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["plan", "install"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "comfy", &["-m".into(), "filmcrafter_engine.comfy_install".into(), action,
                                           "--data".into(), data.unwrap_or_else(|| json!({})).to_string()], &[])
    }).await.map_err(err)?
}

/// Start and end frames per shot (filmcrafter_engine.frames): get | set | start | chain | support | options | choose | use_image.
#[tauri::command]
async fn frames(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 10] = ["get", "set", "start", "chain", "support", "options", "choose", "use_image", "use_start", "extend_info"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown frames action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.frames".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "frames", &args, &provider_env())).await.map_err(err)?
}

fn film_dir(path: &str) -> Result<PathBuf, String> {
    let p = PathBuf::from(path);
    let dir = if p.is_file() { p.parent().map(Path::to_path_buf).unwrap_or(p) } else { p };
    if dir.join("film.json").exists() { return Ok(dir); }
    // The Studio holds the film's render project (the `render` folder inside the film); its screens pass that, so step up to the film.
    if dir.file_name().is_some_and(|n| n == "render") {
        if let Some(up) = dir.parent() { if up.join("film.json").exists() { return Ok(up.to_path_buf()); } }
    }
    Err("That isn't a FilmCrafter film.".into())
}

/// Films: a story-first project (filmcrafter_engine.story). `create` makes a new film in the projects folder and `preview` / `read_file` need no film
/// at all; every other action works on an existing film folder. Reading and advice are free and local; nothing here is sent anywhere.
#[tauri::command]
async fn film(app: AppHandle, action: String, target: Option<String>, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 14] = ["create", "status", "preview", "read_file", "add_version", "set_current", "lock", "as_is", "rec_set", "set_mode", "set_aspect", "reread", "set_film_look", "film_look_options"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown film action.".into());
    }
    let free = ["create", "preview", "read_file", "film_look_options"].contains(&action.as_str());
    let dir = if free { projects_root(&app)? } else { film_dir(target.as_deref().unwrap_or(""))? };
    if !free { remember(&app, &dir); }
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.story".into(), action.clone(), dir.to_string_lossy().into(),
                                 "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "story", &args, &[])).await.map_err(err)??;
    if action == "create" {
        if let Some(d) = res["dir"].as_str() { remember(&app, Path::new(d)); }
    }
    Ok(res)
}

/// The Production Bible, Cast and World of a film (filmcrafter_engine.bible). Free and local: nothing is sent anywhere. Pictures are copied into the film from files the person chose.
#[tauri::command]
async fn film_bible(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 18] = ["get", "seed", "update_rules", "update_sound_style", "set_voice_profile", "upsert", "set_shape", "remove", "add_state", "remove_state", "add_wardrobe", "remove_wardrobe", "wear", "put_back", "add_media", "replace_media", "update_media", "remove_media"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.bible".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "bible", &args, &[])).await.map_err(err)?
}

/// Scenes and shots of a film (filmcrafter_engine.shots): the breakdown, each Shot Contract, and editing them. Free and local; nothing is sent anywhere.
#[tauri::command]
async fn film_shots(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 14] = ["get", "breakdown", "shot", "set", "add", "duplicate", "delete", "move", "merge", "split", "suggest", "command", "principles", "blocking"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.shots".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "shots", &args, &[])).await.map_err(err)?
}

/// A take recorded in the app: the screen sends a 16-bit WAV as the raw request body and gets back the path of a file saved under ~/.filmcrafter/incoming, which the person's voice import then
/// copies into the film. Only a small, well-formed WAV is accepted; the name is made here (never taken from the screen), and old takes there are cleared after a day.
const MAX_TAKE_BYTES: usize = 64 * 1024 * 1024;

fn wav_ok(b: &[u8]) -> bool {
    b.len() > 44 && &b[0..4] == b"RIFF" && &b[8..12] == b"WAVE"
}

#[tauri::command]
fn save_voice_take(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("No recording was sent.".into()) };
    if bytes.len() > MAX_TAKE_BYTES {
        return Err("That recording is too long. Record a line or a scene at a time.".into());
    }
    if !wav_ok(bytes) {
        return Err("That recording is not a WAV file.".into());
    }
    let dir = dirs_home().ok_or("No home folder.")?.join(".filmcrafter").join("incoming");
    fs::create_dir_all(&dir).map_err(err)?;
    if let Ok(rd) = fs::read_dir(&dir) {
        for e in rd.flatten() {
            let old = e.file_name().to_string_lossy().starts_with("take-")
                && e.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).map(|a| a.as_secs() > 86_400).unwrap_or(false);
            if old {
                let _ = fs::remove_file(e.path());
            }
        }
    }
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let path = dir.join(format!("take-{stamp}-{}.wav", std::process::id()));
    fs::write(&path, bytes).map_err(err)?;
    Ok(path.to_string_lossy().into_owned())
}

/// The person's own recorded voices (filmcrafter_engine.voiceover): matching file names to shots and people, attaching, removing. Nothing here spends money or sends a file anywhere;
/// the recordings are copied into the film and only read by the render when a video is made, after the price has been shown and confirmed.
#[tauri::command]
async fn film_voice(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["status", "match", "import", "remove"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.voiceover".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "voice", &args, &[])).await.map_err(err)?
}

/// Custom voices with ElevenLabs (filmcrafter_engine.cast_voice): choose, design or clone a person's voice, and speak a written line in it. Only the ElevenLabs key is given to the engine here.
/// Looking things up is free; anything that uses the person's plan (speaking, previewing, designing a voice, keeping a designed voice, cloning) is refused by the engine itself unless the
/// call says `confirmed` (designing also needs `unknown_cost_accepted`, since its cost is not published), and cloning is refused without `consent` as well. Every such call is written to the
/// film's voice ledger; `ledger`, `ledger_resolve` and `set_limit` read and annotate that record.
#[tauri::command]
async fn film_cast_voice(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 16] = ["status", "library", "set", "clear", "design", "design_save", "clone", "estimate", "speak", "preview", "takes", "use_take", "sample", "ledger", "ledger_resolve", "set_limit"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.cast_voice".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    let envs: Vec<(&str, String)> = keyring::Entry::new(KEY_SERVICE, "elevenlabs").and_then(|e| e.get_password()).ok().map(|k| vec![("ELEVENLABS_KEY", k)]).unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "cast_voice", &args, &envs)).await.map_err(err)?
}

/// Perform a line yourself and hear it in a character's voice (filmcrafter_engine.revoice), all on this computer: no key is given to the engine, nothing is uploaded and nothing is paid for.
/// `install` downloads several gigabytes, so the engine refuses it without `confirmed`; `reference` refuses a real person's voice without `consent`; a conversion never runs without the install.
#[tauri::command]
async fn film_revoice(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 5] = ["status", "reference", "revoke", "convert", "install"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.revoice".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "revoice", &args, &[])).await.map_err(err)?
}

/// Professional audio export (filmcrafter_engine.proaudio): stems and mixes as Broadcast WAV with timecode, a cue sheet and an OpenTimelineIO timeline, written to `exports/audio/` in the film's folder.
/// `plan` writes nothing. Free and local: no key is given to the engine and nothing is sent anywhere; the film's own files are only read (copies of the sounds it uses go into the export folder).
#[tauri::command]
async fn film_proaudio(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["plan", "export"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.proaudio".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "proaudio", &args, &[])).await.map_err(err)?
}

/// Timing and ADR for a line (filmcrafter_engine.adrsync): move a line by whole frames, fit it to its shot with a pitch-preserving tempo change (a new take, never a replacement), suggest how to line it up
/// with the picture's own sound, mark lines for ADR and add retakes as new takes. Free and local; nothing is sent anywhere and no key is given to the engine. A recording is never changed.
#[tauri::command]
async fn film_adrsync(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 8] = ["get", "nudge", "fit_plan", "fit_make", "align", "adr_mark", "adr_list", "adr_take"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.adrsync".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "adrsync", &args, &[])).await.map_err(err)?
}

/// The audio quality inspector (filmcrafter_engine.audioqa): objective measurements of the film's sound (peaks, loudness, clipping, silences, noise, dropouts, clicks, mono fold-down, a line much louder
/// than the person's others, more than one voice behind one person's lines) reported as things to listen to. Free, local and read-only: it reads sound files and writes nothing; no key is given to it.
#[tauri::command]
async fn film_audioqa(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["film", "inspect"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.audioqa".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "audioqa", &args, &[])).await.map_err(err)?
}

/// Virtual production, the cutout studio (filmcrafter_engine.vpstudio): pictures brought into the film, a green or blue screen plate checked and keyed into an RGBA cutout, the cutout exported as a
/// PNG with transparency, and cutouts placed on a background and rendered. Free and local: nothing is sent anywhere, no key is given to the engine, and nothing is generated (`plate_prompt` only
/// writes words). Every picture the film keeps stays inside the film's own folder.
#[tauri::command]
async fn film_vp(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 10] = ["get", "import", "plate_check", "key", "cutout_remove", "export", "compose_set", "compose_remove", "render", "plate_prompt"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.vpstudio".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "vpstudio", &args, &[])).await.map_err(err)?
}

/// Animating a WorldLock set (filmcrafter_engine.worldanim): keyframes for the camera, models, lights and sky, rendered frame by frame into an MP4 with the set's own 3D renderer; `cancel` stops it at the next
/// frame. Free and local: nothing is sent anywhere and no key is given to the engine. Progress is reported as it goes.
#[tauri::command]
async fn film_worldanim(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["render", "cancel"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.worldanim".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "worldanim", &args, &[])).await.map_err(err)?
}

/// The optional Blender bridge (filmcrafter_engine.blenderbridge): `status` looks for Blender (nothing is installed or downloaded) and `export` writes a script that builds the set in Blender; with `run` it runs
/// that script in Blender in the background. Experimental: it has not been run in a real Blender by its authors. Free and local; no key is given to the engine.
#[tauri::command]
async fn film_blender(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["status", "export", "render"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.blenderbridge".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "blender", &args, &[])).await.map_err(err)?
}

/// The finishing pipeline for a clip made from a set (filmcrafter_engine.setpipeline): read and measure it, count the set's continuity findings, calm flicker, optionally enhance with the local Fidelity enhancer, finish
/// with a look and a delivery profile, and check the delivered file; resumable, every stage timed. Free and local: no key, nothing sent, the clip itself is never written.
#[tauri::command]
async fn film_setpipeline(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["plan", "start", "run", "get", "runs", "presets"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.setpipeline".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "setpipeline", &args, &[])).await.map_err(err)?
}

/// AI-assisted set reconstruction (filmcrafter_engine.reconstruct): reference pictures of a place, a proposed object inventory from the AI brain chosen in Settings (the one step that sends anything, behind an estimate
/// and an explicit confirmation), corrections by the person, a draft set (flat pictures or boxes), and approval that locks it. The engine gets the AI key the same way the writing helper does; nothing else leaves.
#[tauri::command]
async fn film_reconstruct(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 9] = ["status", "add_reference", "remove_reference", "estimate", "propose", "item_set", "accept_all", "build", "approve"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.reconstruct".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "reconstruct", &args, &provider_env())).await.map_err(err)?
}

/// The continuity inspector for a set (filmcrafter_engine.setcontinuity): what is where in every shot, findings worked out from the set's own data (changes off screen, things that arrive or leave unseen, reversed
/// screen direction, people out of frame, contradicting events), manual "deliberate" marks kept beside the set, and a side-by-side of the set's view with a picture. Free and local; nothing is sent.
#[tauri::command]
async fn film_setcontinuity(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["inspect", "override", "compare"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.setcontinuity".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "setcontinuity", &args, &[])).await.map_err(err)?
}

/// A set for a place (filmcrafter_engine.placeset): the guided way into WorldLock. A place in the Bible gets a set made from its pictures (2D), from a 3D model (.glb/.gltf) or a Blender file, or made in Blender and
/// brought back. Free and local; nothing is sent. Blender, when present, is run in the background with fixed arguments; it is never installed or changed.
#[tauri::command]
async fn film_placeset(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 9] = ["status", "from_pictures", "from_model", "from_blend", "blender_new", "open_blender", "bring_back", "preview", "unlink"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.placeset".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "placeset", &args, &[])).await.map_err(err)?
}

/// DirectorCam (filmcrafter_engine.directorcam): plan shots on a WorldLock set from a story beat (plain word rules, no model), place cameras by shot size, move them along real paths, get advice a director
/// can overrule (the line, the 30-degree guideline, eyelines, screen direction, objects in the way), and build shot packages (first and last frame, path strip, depth and object maps, motion in words) with an
/// honest list of what a chosen model can take. Free and local: nothing is sent anywhere, no key is given to the engine, nothing is generated, and nothing is deleted.
#[tauri::command]
async fn film_directorcam(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 16] = ["presets", "place_camera", "path", "plan_beat", "plan_save", "plans", "plan_get", "shot_set", "shot_remove", "checks", "preview", "package", "capabilities", "apply", "plan_remove", "clip"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.directorcam".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "directorcam", &args, &[])).await.map_err(err)?
}

/// WorldLock (filmcrafter_engine.worldlock): a set that exists on its own (flat pictures standing at world coordinates, characters, saved cameras, lights, events over the shots), seen from cameras
/// by projection, with undo, saved versions, a lock and continuity checks. Free and local, except `ask`: that sends one typed sentence and the set in words to the AI brain and gets back changes to look at. Nothing is generated; pictures are copied into the
/// film's own `worldlock` folder and never altered, and nothing is deleted.
#[tauri::command]
async fn film_worldlock(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 42] = ["arrange", "preview", "ask", "box_room", "list", "create", "get", "meta_set", "asset_add", "asset_set", "asset_remove", "cut_layer", "character_set", "character_remove", "camera_set", "camera_remove", "light_set", "light_remove", "event_set", "event_remove", "shot_camera", "render", "check", "check_move", "lock", "unlock", "undo", "redo", "version_save", "versions", "version_restore", "set_remove", "model_add", "model_set", "model_remove", "group_set", "group_remove", "ground_set", "collisions", "occupancy", "views3d", "sky_set"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let env = if action == "ask" { openai_env()? } else { vec![] };      // only a sentence goes to the AI brain; everything else is free and local
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.worldlock".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "worldlock", &args, &env)).await.map_err(err)?
}

/// Virtual production, video (filmcrafter_engine.vpvideo): bring a clip in, key every frame of it into transparent PNGs, export them with alpha (a PNG sequence, ProRes 4444 or VP9, each read back),
/// render a composition over time to an MP4, and ask a running job to stop (`cancel`). Free and local: nothing is sent anywhere and no key is given to the engine. Progress is reported as it goes.
#[tauri::command]
async fn film_vpvideo(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["capabilities", "import_clip", "key_clip", "export_clip", "render_video", "cancel"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.vpvideo".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "vpvideo", &args, &[])).await.map_err(err)?
}

/// The music director (filmcrafter_engine.musicdirector): motifs, spotting (score, source or silence per scene), the words to ask a music maker with, records of who approved which music, and the
/// approved spots turned into the film's ordinary music cues. `suggest` reads the written action with plain rules (no AI, nothing saved). Free and local: nothing is sent anywhere, no key is given
/// to the engine, and nothing is generated here (music is made in Sound & Music, where the price is shown first).
#[tauri::command]
async fn film_music(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 11] = ["get", "suggest", "motif_set", "motif_remove", "spot_set", "spot_remove", "prompt", "candidates", "record_set", "to_cues", "report"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.musicdirector".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "musicdirector", &args, &[])).await.map_err(err)?
}

/// Sound design for a scene (filmcrafter_engine.sounddesign): the soundscape profile of each place and the few Foley sounds a shot really needs, turned into the film's ordinary audio cues. `suggest`
/// reads a shot's written action with plain rules (no AI, nothing saved). Free and local: nothing is sent anywhere and no key is given to the engine.
#[tauri::command]
async fn film_sounddesign(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 8] = ["scene", "profile_set", "suggest", "event_add", "event_update", "event_remove", "candidates", "to_cues"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.sounddesign".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "sounddesign", &args, &[])).await.map_err(err)?
}

/// A vocal performance plan for one line (filmcrafter_engine.performplan): how the feeling changes inside the line, where the breaths, laughs and efforts fall, and how the body affects the voice. It is
/// compiled into the words a speaking model can read, for the line's own model. Applying it only sets the line's spoken version; nothing is spoken, sent or paid for here (no key is given to the engine).
#[tauri::command]
async fn film_performplan(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["get", "set", "apply", "clear"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.performplan".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "performplan", &args, &[])).await.map_err(err)?
}

/// A character's voice identity (filmcrafter_engine.voiceid): the lock that notices a changed voice, listening ratings, the casting comparison and the cast library kept on this computer. It chooses,
/// changes, sends and pays for nothing (no key is given to the engine); `library_use` goes through the engine's own approved-voice and cloned-voice guards.
#[tauri::command]
async fn film_voiceid(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 8] = ["overview", "lock", "unlock", "rate", "compare", "cast_library", "library_save", "library_use"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.voiceid".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "voiceid", &args, &[])).await.map_err(err)?
}

/// The film's sound effects and music libraries (filmcrafter_engine.audiolib): list, import (copies the chosen files into the film), describe and link, approve, remove (moves aside, never deletes) and
/// restore. Free and local: nothing is sent anywhere.
#[tauri::command]
async fn film_audio(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["list", "import", "update", "approve", "remove", "restore"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown audio action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.audiolib".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "audio", &args, &[])).await.map_err(err)?
}

/// Directing voices (filmcrafter_engine.voicedirect): the spoken version of a line, natural-delivery and voice suggestions (the writing AI is paid per call: the screen shows the estimate and asks
/// first), voicing a whole scene (the engine refuses without `confirmed` and a spending cap in credits) and the scene table read. Free actions never send anything.
#[tauri::command]
async fn film_voice_direct(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 11] = ["performance", "performance_set", "performance_clear", "natural_estimate", "natural_suggest", "voices_estimate", "voices_suggest", "voices_match", "scene_plan", "scene_voice", "table_read"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.voicedirect".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "voicedirect", &args, &provider_env())).await.map_err(err)?
}

/// Audio cues, the planned soundscape of a scene (filmcrafter_engine.audiocues): list, place, change, approve, remove and restore cues, free "quick ideas", and the sound director (the writing AI
/// proposes a soundscape; the screen shows the estimate and asks first). Nothing here makes sound or spends on sound; cues are plans.
#[tauri::command]
async fn film_cues(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 10] = ["list", "add", "update", "approve", "remove", "restore", "refresh", "quick", "director_estimate", "director_suggest"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown cue action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.audiocues".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "cues", &args, &provider_env())).await.map_err(err)?
}

/// Making sound effects and music with a provider (filmcrafter_engine.audiogen): `providers`, `estimate`, `pending` and `rights` are free and send nothing; `generate` is refused by the engine
/// unless the request is confirmed, the rights are acknowledged and (when the provider does not publish a price) the unknown cost is accepted; a finished-but-slow Kie.ai task is fetched
/// with `check` (already paid for). Only the keys of the providers are given to the engine.
#[tauri::command]
async fn film_audiogen(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["providers", "estimate", "generate", "pending", "check", "rights"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.audiogen".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "audiogen", &args, &provider_env())).await.map_err(err)?
}

/// The mix of the planned sound (filmcrafter_engine.audiomix): the settings (how far music dips under voices, a loudness target, the peak ceiling, muted lanes), and a preview of one scene's
/// mix. Free and local. The finished film's mix is made by the exporter.
#[tauri::command]
async fn film_mix(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 9] = ["settings", "set_settings", "preview", "automation_set", "group_set", "group_remove", "marker_add", "marker_remove", "crossfade"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown mix action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.audiomix".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "mix", &args, &[])).await.map_err(err)?
}

/// The filmmaker's own materials (filmcrafter_engine.materials): storyboards, asset sheets, shot lists and notes. `scan` and `review` only read and make a plan; `apply` copies the ticked items into the film
/// (after a snapshot of its records). Free and local: nothing is bought or sent anywhere.
#[tauri::command]
async fn film_materials(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["scan", "apply", "review", "history"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown materials action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.materials".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "materials", &args, &[])).await.map_err(err)?
}

/// Action choreography (filmcrafter_engine.choreography): a fight, chase or sports moment planned beat by beat as short shots. Free, local and deterministic: nothing is sent anywhere.
/// `apply` adds the beats as NEW shots and never changes an existing one.
#[tauri::command]
async fn film_choreography(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 11] = ["attach", "conform", "project_style", "boards", "types", "generate", "update", "apply", "list", "remove", "get"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action choreography action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.choreography".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "choreography", &args, &[])).await.map_err(err)?
}

/// Places nobody described (filmcrafter_engine.placecare): `status` lists them, `draft` fills in a first description from the story's own words (never over one that exists). Free and local.
#[tauri::command]
async fn film_placecare(app: AppHandle, action: String, target: String) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["status", "draft"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown place action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.placecare".into(), action, dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "placecare", &args, &[])).await.map_err(err)?
}

/// Sound plan (filmcrafter_engine.audioplan): how each shot's voice will be made and why, what it will take, and the shot's own on/off setting for who speaks on screen. Free and local; it makes and buys nothing.
#[tauri::command]
async fn film_audioplan(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["report", "apply", "set"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown sound plan action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.audioplan".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "audioplan", &args, &[])).await.map_err(err)?
}

/// Readiness (filmcrafter_engine.readiness): what is still open in the film, in the order a film is made, and the one next step. Free, local and read-only.
#[tauri::command]
async fn film_readiness(app: AppHandle, action: String, target: String) -> Result<Value, String> {
    const ACTIONS: [&str; 1] = ["report"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown readiness action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.readiness".into(), action, dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "readiness", &args, &[])).await.map_err(err)?
}

/// Pacing (filmcrafter_engine.pacing): the rhythm of the film's cuts and where it works against the story. Free, local and read-only.
#[tauri::command]
async fn film_pacing(app: AppHandle, action: String, target: String) -> Result<Value, String> {
    const ACTIONS: [&str; 1] = ["report"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown pacing action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.pacing".into(), action, dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "pacing", &args, &[])).await.map_err(err)?
}

/// AI governance (filmcrafter_engine.governance): what every AI part may do, where this film stands, and what was requested. Free, local and read-only: nothing is sent or changed.
#[tauri::command]
async fn film_governance(app: AppHandle, action: String, target: String) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["registry", "standing", "activity"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown governance action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.governance".into(), action, dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "governance", &args, &[])).await.map_err(err)?
}

/// Pose and stance pictures (filmcrafter_engine.poseref): a picture of the body position a beat should show, sent with that one shot. Nothing is sent or charged here. The file is checked by the engine.
#[tauri::command]
async fn film_pose_ref(app: AppHandle, action: String, target: String, data: Option<Value>) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["attach", "remove", "status"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown pose picture action.".into());
    }
    let dir = film_dir(&target)?;
    let raw = data.unwrap_or_else(|| json!({}));
    let id = raw.get("id").and_then(|v| v.as_str()).unwrap_or("");
    if id.len() > 80 || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("That is not a plan id.".into());
    }
    let clean = json!({ "id": id, "n": raw.get("n").cloned().unwrap_or(Value::Null), "file": raw.get("file").and_then(|v| v.as_str()).unwrap_or("") });
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.poseref".into(), action, dir.to_string_lossy().into(), "--data".into(), clean.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "poseref", &args, &[])).await.map_err(err)?
}

/// Walk-cycle library (filmcrafter_engine.walkcycles): a loop of drawings stored once and used on any beat. Free and local: nothing is rendered, sent or charged. The engine checks every picture.
#[tauri::command]
async fn film_walk_cycles(app: AppHandle, action: String, target: String, data: Option<Value>) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["list", "add", "remove", "use"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown walk cycle action.".into());
    }
    let dir = film_dir(&target)?;
    let raw = data.unwrap_or_else(|| json!({}));
    let safe = |k: &str| -> Result<String, String> {
        let v = raw.get(k).and_then(|v| v.as_str()).unwrap_or("");
        if v.len() > 80 || !v.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
            return Err(format!("That is not a valid {k}."));
        }
        Ok(v.to_string())
    };
    let files: Vec<String> = raw.get("files").and_then(|v| v.as_array()).map(|a| a.iter().filter_map(|f| f.as_str()).take(30).map(String::from).collect()).unwrap_or_default();
    let clean = json!({
        "id": safe("id")?, "plan": safe("plan")?, "revision": raw.get("revision").cloned().unwrap_or(Value::Null), "n": raw.get("n").cloned().unwrap_or(Value::Null),
        "name": raw.get("name").and_then(|v| v.as_str()).unwrap_or("").chars().take(60).collect::<String>(),
        "kind": raw.get("kind").and_then(|v| v.as_str()).unwrap_or("").chars().take(20).collect::<String>(), "files": files,
    });
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.walkcycles".into(), action, dir.to_string_lossy().into(), "--data".into(), clean.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "walkcycles", &args, &[])).await.map_err(err)?
}

/// Visual DNA (filmcrafter_engine.visualdna): the film's look in one place and where a shot may have drifted from it. Free, local and read-only.
#[tauri::command]
async fn film_visual_dna(app: AppHandle, action: String, target: String) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["profile", "findings"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown Visual DNA action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.visualdna".into(), action, dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "visualdna", &args, &[])).await.map_err(err)?
}

/// Video Director (filmcrafter_engine.videodirector): each shot judged against what its video models are documented to take. Free, local and read-only: it renders and changes nothing.
/// Only the shot id and the names of the providers that have a key are passed on, each checked here.
#[tauri::command]
async fn film_video_director(app: AppHandle, action: String, target: String, data: Option<Value>) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["direct", "shot"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown Video Director action.".into());
    }
    let dir = film_dir(&target)?;
    let raw = data.unwrap_or_else(|| json!({}));
    let shot = raw.get("shot").and_then(|v| v.as_str()).unwrap_or("");
    if shot.len() > 64 || !shot.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("That is not a shot id.".into());
    }
    let providers: Vec<&str> = raw.get("providers").and_then(|v| v.as_array()).map(|a| a.iter().filter_map(|p| p.as_str()).filter(|p| ["kie", "fal"].contains(p)).collect()).unwrap_or_default();
    let clean = json!({ "shot": shot, "providers": providers });
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.videodirector".into(), action, dir.to_string_lossy().into(), "--data".into(), clean.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "videodirector", &args, &[])).await.map_err(err)?
}

/// Enhancement advice (filmcrafter_engine.enhanceadvice): which takes are small, soft or grainy next to the rest of the film. Free and local: it measures three frames of each take and changes nothing.
#[tauri::command]
async fn film_enhance_advice(app: AppHandle, target: String, size: Option<String>) -> Result<Value, String> {
    let dir = film_dir(&target)?;
    let render = dir.join("render");
    let root = if render.is_dir() { render } else { dir };
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.enhanceadvice".into(), "advise".into(), root.to_string_lossy().into()];
    if let Some(s) = size.filter(|s| s.len() < 16 && s.chars().all(|c| c.is_ascii_digit() || c == 'x')) {
        args.push("--data".into());
        args.push(format!("{{\"size\":\"{s}\"}}"));
    }
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "enhanceadvice", &args, &[])).await.map_err(err)?
}

/// Composition (filmcrafter_engine.composition): `guide` says where the people sit in a shot's frame; `set` switches the wording in the requests on or off for the film. Free and local.
#[tauri::command]
async fn film_composition(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["guide", "set"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown composition action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.composition".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "composition", &args, &[])).await.map_err(err)?
}

/// What the film has cost so far (filmcrafter_engine.spending): by step and provider, reported amounts apart from estimates, units never added together. Free, local and read-only.
#[tauri::command]
async fn film_spending(app: AppHandle, action: String, target: String) -> Result<Value, String> {
    const ACTIONS: [&str; 1] = ["summary"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown spending action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.spending".into(), action, dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "spending", &args, &[])).await.map_err(err)?
}

/// What may be out of date because a voice or the planned sound changed after it was made (filmcrafter_engine.outdated). Free, local and read-only: it never changes, deletes or re-makes anything.
#[tauri::command]
async fn film_outdated(app: AppHandle, target: String) -> Result<Value, String> {
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.outdated".into(), "report".into(), dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "outdated", &args, &[])).await.map_err(err)?
}

/// The AI model registry (filmcrafter_engine.registry): `status`, `list` and `in_use` are free and read-only; `refresh` asks the providers' own model lists (free reads, the keys only reach their own
/// provider) and keeps the answer on this computer, apart from the app and from every film. It never changes a film.
#[tauri::command]
async fn model_registry(app: AppHandle, action: String, target: Option<String>, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["status", "list", "refresh", "in_use"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.registry".into(), action.clone()];
    if action == "in_use" {
        args.push(film_dir(target.as_deref().unwrap_or(""))?.to_string_lossy().into());
    }
    args.push("--data".into());
    args.push(data.to_string());
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "registry", &args, &provider_env())).await.map_err(err)?
}

/// Recommended models (filmcrafter_engine.recommend): a small signed list, read at most once a day, of which models Auto should use. Reads one public file; sends nothing about
/// the user and never changes a film.
#[tauri::command]
async fn recommendations(app: AppHandle, action: String, force: Option<bool>) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["status", "check", "follow", "unfollow"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.recommend".into(), action];
    if force.unwrap_or(false) { args.push("--force".into()); }
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "recommend", &args, &[])).await.map_err(err)?
}

/// Before the app is updated: keep a snapshot of every recent film's own records and a copy of the app's settings (filmcrafter_engine.preupdate). Free and local; it only adds copies and
/// never touches a film, a key or the program. To be called by the update flow before anything is installed.
#[tauri::command]
async fn prepare_update(app: AppHandle, version: String) -> Result<Value, String> {
    let films: Vec<String> = recent_path(&app).and_then(|p| read_json(&p)).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default();
    let mut settings: Vec<String> = vec![];
    if let Some(p) = recent_path(&app) {
        settings.push(p.to_string_lossy().to_string());
        settings.push(p.with_file_name("hidden.json").to_string_lossy().to_string());
    }
    let data = json!({"version": version, "films": films, "settings": settings});
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.preupdate".into(), "snapshot".into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "preupdate", &args, &[])).await.map_err(err)?
}

/// Making the film (filmcrafter_engine.make): builds the render project from the shots, tracks storyboard panels, keyframes and takes, locks and chooses. It never spends money:
/// pictures and video are queued with the render commands, after the app has shown the price and the person has confirmed it.
#[tauri::command]
async fn film_make(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 9] = ["sync", "status", "tag", "choose", "lock", "reference", "import", "soundtrack", "progress"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.make".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "make", &args, &[])).await.map_err(err)?
}

/// The Continuity Director for a film (filmcrafter_engine.filmcheck): advisory findings about drift between shots. Free and local; it never changes the film.
#[tauri::command]
async fn film_check(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["check", "decide", "apply"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.filmcheck".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "filmcheck", &args, &[])).await.map_err(err)?
}

/// Hand the film to an editor (filmcrafter_engine.interchange): an EDL, OpenTimelineIO, Final Cut Pro XML, a shot manifest, subtitles and copies of the takes and soundtrack. Free and local.
#[tauri::command]
async fn film_interchange(app: AppHandle, target: String) -> Result<Value, String> {
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.interchange".into(), "write".into(), dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "interchange", &args, &[])).await.map_err(err)?
}

/// Optional writing help for Cast & World (filmcrafter_engine.assist): `estimate` shows the price and sends nothing; `suggest` asks the configured writing brain (OpenAI, OpenRouter, Ollama or LM Studio)
/// for a suggestion and returns it. It never changes the Bible: the person chooses what to use.
#[tauri::command]
async fn film_assist(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["estimate", "suggest"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.assist".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "assist", &args, &provider_env())).await.map_err(err)?
}

#[tauri::command]
fn is_film(path: String) -> bool {
    let p = PathBuf::from(&path);
    p.join("film.json").exists() || p.parent().map(|d| d.join("film.json").exists() && p.extension().and_then(|x| x.to_str()) == Some(DOC_EXT)).unwrap_or(false)
}

/// Overnight on ComfyUI (filmcrafter_engine.overnight): start | stop | status. Free: ComfyUI only.
#[tauri::command]
async fn overnight(app: AppHandle, dir: String, action: String, confirmed: Option<bool>) -> Result<Value, String> {
    if !["start", "stop", "status"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let starts = action == "start";
    let app2 = app.clone();
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.overnight".into(), action, d];
    if confirmed.unwrap_or(false) { args.push("--confirmed".into()); }
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "overnight", &args, &provider_env())).await.map_err(err)??;
    if starts {
        ensure_renderer(app, dir);
    }
    Ok(res)
}


/// What the Director changed from the plan (filmcrafter_engine.director_audit): audit | split. Free and local; nothing is rendered.
#[tauri::command]
async fn director_audit(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["audit", "split"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.director_audit".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "director_audit", &args, &[])).await.map_err(err)?
}

/// Lyric captions on the exported film (filmcrafter_engine.captions): get | set | edit | preview. Free and local.
#[tauri::command]
async fn captions(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 5] = ["get", "set", "edit", "preview", "section"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.captions".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "captions", &args, &[])).await.map_err(err)?
}

/// On-screen text over the exported film (filmcrafter_engine.overlays): list | add | update | remove | preview | sync | reorder | duplicate | history | undo | redo. Free and local.
#[tauri::command]
async fn overlays(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 12] = ["list", "add", "update", "remove", "preview", "sync", "reorder", "duplicate", "history", "undo", "redo", "key_suggest"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.overlays".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "overlays", &args, &[])).await.map_err(err)?
}


/// The intro title card (filmcrafter_engine.titlecard): state | preview | make | remove | intro_shot. Free and local: it only writes on-screen text
/// settings (drawn at export) or adds an ordinary shot; a picture the user chose is copied into the project.
#[tauri::command]
async fn title_card(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 5] = ["state", "preview", "make", "remove", "intro_shot"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.titlecard".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "titlecard", &args, &[])).await.map_err(err)?
}

/// Colour match between shots (filmcrafter_engine.colormatch): state | analyze | set | clear. Free and local: it only reads the takes and writes a small
/// correction per shot that the export applies; the takes themselves are never changed.
#[tauri::command]
async fn colour_match(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["state", "analyze", "set", "clear"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.colormatch".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "colormatch", &args, &[])).await.map_err(err)?
}

/// Colour Studio (filmcrafter_engine.grading): a grade for a shot, a scene or the film, and .cube LUTs. Free and local: it writes small records in the film's edit folder and the export applies them;
/// the takes themselves are never changed and nothing is sent anywhere. `lut_import` reads one .cube file you picked (checked strictly, then copied in).
#[tauri::command]
async fn grading(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 12] = ["state", "set_grade", "clear_grade", "lut_import", "lut_remove", "lut_favorite", "preset_save", "preset_apply", "preset_delete", "undo", "redo", "preview"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.grading".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "grading", &args, &[])).await.map_err(err)?
}

/// Editing the film's cut (filmcrafter_engine.editing): read the sequence, make one named edit (cut, trim, delete, move, roll, markers...), snap, undo and redo. Free and local: it writes only the film's
/// edit record; takes, shot contracts and the screenplay are never touched, and nothing is sent anywhere.
#[tauri::command]
async fn editing(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 9] = ["sequence_get", "edit", "place_missing", "snap", "undo", "redo", "sources", "source_add", "source_remove"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.editing".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "editing", &args, &[])).await.map_err(err)?
}

/// Look at one finished keyframe again with the AI brain (filmcrafter_engine.stills): what is wrong with it, and whether it matches the shot's 3D set. Sends that picture to the brain; makes no new picture.
#[tauri::command]
async fn check_still(app: AppHandle, dir: String, job: String) -> Result<Value, String> {
    if job.is_empty() || job.len() > 64 || !job.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("Unknown picture.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let env = openai_env()?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.stills".into(), d, job];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "check_still", &args, &env)).await.map_err(err)?
}

/// A shot's set as its camera sees it (filmcrafter_engine.setview): status | use | camera | picture. Free and local: it draws the set into the render project's cache.
#[tauri::command]
async fn set_view(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    if !["status", "use", "camera", "picture"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.setview".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "set_view", &args, &[])).await.map_err(err)?
}

/// Preview copies of big clips (filmcrafter_engine.proxies): status | build | clear. Free and local: it makes small copies in the project's cache for the player to use; the export never reads them
/// and the takes are never changed.
#[tauri::command]
async fn proxies(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["status", "build", "clear"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.proxies".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "proxies", &args, &[])).await.map_err(err)?
}

/// The Smart Editor (filmcrafter_engine.smart_editor): suggestions for the cut that explain themselves, with a real before and after preview. Free and local: nothing is sent anywhere and nothing is
/// rendered by a provider; `accept` writes the film's cut as one change (one undo takes it back), everything else only reads.
#[tauri::command]
async fn smart_editor(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 7] = ["recipes", "suggest", "ask", "accept", "reject", "reset_rejected", "preview"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.smart_editor".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "smart_editor", &args, &[])).await.map_err(err)?
}

/// Creative presets (filmcrafter_engine.presets): a catalog of named settings that are previewed before they are applied, never overwrite your own choices, and can be undone, saved and shared as a file.
/// Free and local: only the film's own settings change; nothing is regenerated, no provider is called, nothing is sent anywhere.
#[tauri::command]
async fn presets(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 12] = ["catalog", "plan", "apply", "undo", "save_mine", "delete_mine", "favorite", "export", "import_file", "stack_get", "reframe_set", "set_pending"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.presets".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "presets", &args, &[])).await.map_err(err)?
}

/// A series plan for a micro-drama (filmcrafter_engine.series): an editable scaffold made from an idea. Free and local; it writes the plan in the film's presets folder and nothing else.
#[tauri::command]
async fn series(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 9] = ["get", "create", "set_season", "set_episode", "reset_field", "resize", "report", "export_markdown", "make_films"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.series".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "series", &args, &[])).await.map_err(err)?
}

/// Acting depth (filmcrafter_engine.acting): timed performance beats per shot, an emotional arc per character, signature gestures. Reading and editing are free and local;
/// `beats_write` and `arc_write` ask the Director (an AI call), and the screen shows their estimated price and asks first.
#[tauri::command]
async fn acting(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 11] = ["get", "beats_get", "beats_set", "beats_clear", "beats_estimate", "beats_write", "arc_set", "arc_clear", "arc_estimate", "arc_write", "business_set"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.acting".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "acting", &args, &[])).await.map_err(err)?
}

/// The Performance Director (filmcrafter_engine.performance_director): what a person wants and hides, the scene Performance Breakdown, suggested beats and nudges. Free and local: nothing is sent
/// anywhere and nothing is rendered or charged; the screenplay, the shots and the Bible are only read.
#[tauri::command]
async fn performance_director(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 15] = ["characters_get", "character_set", "character_clear", "breakdown_get", "breakdown_set", "breakdown_reset", "breakdown_accept", "beats_suggest", "nudges_get", "nudge_set",
        "kind_options", "continuity_get", "continuity_dismiss", "model_labels", "delivery_hint"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.performance_director".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "performance_director", &args, &[])).await.map_err(err)?
}

/// Sound layers for each shot (filmcrafter_engine.shotsound): get | set | delete | restore | reset | split | overview | levels. Free and local: a take's own sound is kept
/// apart from its picture and mixed at export; `split` separates voices from effects and music on this computer. The takes themselves are never changed.
#[tauri::command]
async fn shot_sound(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 8] = ["get", "set", "delete", "restore", "reset", "split", "overview", "levels"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.shotsound".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "shotsound", &args, &[])).await.map_err(err)?
}

/// Layer styles and lyric layers (filmcrafter_engine.layerkit): styles | save | apply | delete_style | lyrics | lyrics_remove. Free and local: styles are kept in
/// the user's own app folder, lyric layers are on-screen text settings drawn at export.
#[tauri::command]
async fn layer_kit(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 14] = ["styles", "save", "apply", "delete_style", "lyrics", "lyrics_remove", "templates", "template_save", "template_apply", "template_delete", "template_remove", "builtin_list", "builtin_preview", "builtin_apply"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.layerkit".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "layerkit", &args, &[])).await.map_err(err)?
}

/// Insert or remove a custom frame (filmcrafter_engine.customframe): state | insert | remove (only a frame you added). Adds an ordinary shot next to a shot you choose, using time the song already has;
/// a generated frame is priced and confirmed when you render it like any other shot, and a colour, picture or clip is free.
#[tauri::command]
async fn custom_frame(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["state", "insert", "remove"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.customframe".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "customframe", &args, &[])).await.map_err(err)?
}

/// Clean up unused videos and pictures (filmcrafter_engine.cleanup): scan | discard | restore | empty. Files only ever move to the project's own trash
/// folder (restorable); `empty` is the one step that deletes, and only touches that trash. The engine re-checks every path itself; the screen's list is not trusted.
#[tauri::command]
async fn cleanup(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["scan", "discard", "restore", "empty"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.cleanup".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "cleanup", &args, &[])).await.map_err(err)?
}

/// Camera and lighting choices for a shot (filmcrafter_engine.camera): vocab | get | set | reset. Free and local: it only changes the words
/// written into that shot's prompt; nothing is rendered or billed until you render the shot.
#[tauri::command]
async fn camera(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["vocab", "get", "set", "reset", "suggest", "suggest_apply"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.camera".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "camera", &args, &[])).await.map_err(err)?
}

/// The Lighting Designer (filmcrafter_engine.lighting): plan | apply | undo | moods. Free and local: it reads the mood of each shot and proposes light; applying writes
/// ordinary camera choices (never over one you made yourself unless asked) and Undo puts them back. Nothing is rendered or billed.
#[tauri::command]
async fn lighting(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["plan", "apply", "undo", "moods"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.lighting".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "lighting", &args, &[])).await.map_err(err)?
}

/// Send the exported film to Premiere Pro or DaVinci Resolve (filmcrafter_engine.editor_export): package. Writes one Final Cut Pro XML
/// import file (a bin with the finished film and the shots as timelines) into the project's exports folder. Free and local; it never
/// touches the editors themselves.
#[tauri::command]
async fn editor_export(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 1] = ["package"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.editor_export".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "editor_export", &args, &[])).await.map_err(err)?
}

/// Fonts for captions and on-screen text (filmcrafter_engine.fonts): list | add. Free and local; `add` copies a chosen .ttf/.otf into the project.
#[tauri::command]
async fn fonts(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 2] = ["list", "add"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.fonts".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "fonts", &args, &[])).await.map_err(err)?
}

/// Pictures made from the specs of references that have none (filmcrafter_engine.refgen): candidates | estimate | queue | use | discard |
/// status. `queue` needs the price confirmed on screen first; the render runner then sends the jobs like any other image job.
#[tauri::command]
async fn refgen(app: AppHandle, dir: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 8] = ["candidates", "estimate", "queue", "use", "discard", "status", "cards", "own"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "refgen", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.refgen".into(), action.clone(), d, "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "refgen", &args, &provider_env())).await.map_err(err)??;
    if action == "queue" {
        ensure_renderer(app, dir);
    }
    Ok(res)
}

/// A picture of a character from Cast & World (filmcrafter_engine.charpicture): estimate | queue | status | use | discard. `queue` needs the price confirmed on screen first; the picture
/// is sent by the render runner of the film's render folder, like every other reference picture, and changes nothing until the person chooses it.
#[tauri::command]
async fn char_picture(app: AppHandle, target: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 5] = ["estimate", "queue", "status", "use", "discard"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = film_dir(&target)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "char_picture", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.charpicture".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "charpicture", &args, &provider_env())).await.map_err(err)??;
    if action == "queue" || (action == "status" && res["working"] == true) {        // a picture already confirmed is carried on after the app was closed
        ensure_renderer(app, Path::new(&d).join("render").to_string_lossy().to_string());
    }
    Ok(res)
}

/// Supervised batches (filmcrafter_engine.batches). `start` (also resume) always needs the one-use token, whatever the data says; the rest only reads, stops, or queues what was approved.
#[tauri::command]
async fn batches(app: AppHandle, action: String, target: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["status", "create", "start", "step", "pause", "stop"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = film_dir(&target)?.to_string_lossy().to_string();
    if action == "start" {
        redeem_spend(spend_token.as_deref(), &action_key(&d, "batches", &action, &data))?;
    }
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.batches".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "batches", &args, &provider_env())).await.map_err(err)??;
    if action == "step" {
        ensure_renderer(app, Path::new(&d).join("render").to_string_lossy().to_string());
    }
    Ok(res)
}

/// The spending agreement (filmcrafter_engine.agreements), the filmmaker's side only. Signing, and settling money whose fate is unknown, need the one-use token.
#[tauri::command]
async fn agreements(app: AppHandle, action: String, target: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["status", "propose", "sign", "resolve"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = film_dir(&target)?.to_string_lossy().to_string();
    if action == "sign" || action == "resolve" {
        redeem_spend(spend_token.as_deref(), &action_key(&d, "agreements", &action, &data))?;
    }
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.agreements".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "agreements", &args, &[])).await.map_err(err)?
}

/// The filmmaker's side of the agent tools (filmcrafter_engine.agenttools): list | apply | reject. An agent can only file proposals; applying one needs the person's click. Free and local.
#[tauri::command]
async fn agent_proposals(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 3] = ["list", "apply", "reject"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.agenttools".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "agenttools", &args, &[])).await.map_err(err)?
}

/// What a person needs to connect an AI program to this film: the engine's Python, the film's folder and ready-made settings. Nothing is changed.
#[tauri::command]
fn agent_connect(target: String) -> Result<Value, String> {
    let film = film_dir(&target)?.to_string_lossy().to_string();
    let py = engine_python().to_string_lossy().to_string();
    let code = engine_dir().to_string_lossy().to_string();
    let server = json!({ "command": py, "args": ["-m", "filmcrafter_engine.agenttools", "serve", film, "--actor", "agent:claude"], "env": { "PYTHONPATH": code } });
    Ok(json!({
        "python": py, "engine": code, "film": film, "ready": !py.is_empty() && Path::new(&py).exists(),
        "desktop_config": serde_json::to_string_pretty(&json!({ "mcpServers": { "filmcrafter": server } })).map_err(err)?,
    }))
}

/// Coverage proposals (filmcrafter_engine.coverage): state | accept | dismiss | restore. Free and local: accepting adds one planned shot; nothing is generated, queued or paid for.
#[tauri::command]
async fn shot_coverage(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["state", "accept", "dismiss", "restore"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.coverage".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "coverage", &args, &[])).await.map_err(err)?
}

/// Incoming shot packages (filmcrafter_engine.shotpackage): check | import | state | review | impact | guidance. Free and local: a package is untrusted, is verified before anything is copied into the film,
/// and never queues a render, spends money or changes a take; a revision is only accepted by the person.
#[tauri::command]
async fn shot_package(app: AppHandle, action: String, target: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 6] = ["check", "import", "state", "review", "impact", "guidance"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let dir = film_dir(&target)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.shotpackage".into(), action, dir.to_string_lossy().into(), "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "shotpackage", &args, &[])).await.map_err(err)?
}

/// A character's reference package (filmcrafter_engine.refpackage): state | master | estimate | queue | adopt | approve | reject | route | sheet | impact. `queue` is the only paid action and
/// needs the price confirmed on screen first; a finished picture is only a proposal until the person approves it, and nothing reaches a shot until they send it there.
#[tauri::command]
async fn ref_package(app: AppHandle, target: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 10] = ["state", "master", "estimate", "queue", "adopt", "approve", "reject", "route", "sheet", "impact"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = film_dir(&target)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "ref_package", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.refpackage".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "refpackage", &args, &provider_env())).await.map_err(err)??;
    if action == "queue" || (action == "state" && res["sheets"].as_array().is_some_and(|s| s.iter().any(|x| x["panels"].as_array().is_some_and(|p| p.iter().any(|r| r["status"] == "generating"))))) {
        ensure_renderer(app, Path::new(&d).join("render").to_string_lossy().to_string());     // a picture already confirmed is carried on after the app was closed
    }
    Ok(res)
}

/// Agent Studio's workflow ledger. It may queue a bounded first-scene proof only
/// on free local ComfyUI. Paid execution remains behind queue_render's spend token.
#[tauri::command]
async fn agent_studio(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 16] = ["state", "update_brief", "analyze", "accept_analysis", "create_plan", "approve", "request_changes", "impact", "inbox", "orchestrate", "plan_first_scene", "start_first_scene", "prepare_first_scene_departments", "build_first_scene_preview", "pause", "resume"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown Agent Studio action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let renderer_dir = d.clone();
    let app2 = app.clone();
    let start_renderer = matches!(action.as_str(), "start_first_scene" | "orchestrate");
    let env = if action == "analyze" { openai_env()? } else { vec![] };
    let args = vec!["-m".into(), "filmcrafter_engine.agent_studio".into(), action, d, "--data".into(), data.to_string()];
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "agent_studio", &args, &env)).await.map_err(err)??;
    if start_renderer { ensure_renderer(app, renderer_dir); }
    Ok(res)
}


/// Is there a newer FilmCrafter? (filmcrafter_engine.updates) One read-only request to the project's public release list; sends nothing about the user.
#[tauri::command]
async fn check_update(app: AppHandle) -> Result<Value, String> {
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.updates".into(), "check".into(), "--current".into(), env!("CARGO_PKG_VERSION").into()];
    let own = can_self_update(app.config().plugins.0.get("updater"));
    let mut found = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "updates", &args, &[])).await.map_err(err)??;
    if let Some(map) = found.as_object_mut() {
        map.insert("self_install".into(), json!(own));
    }
    Ok(found)
}

/// A build can install updates itself only when it carries the public half of the update-signing key (scripts/make-update-key.ps1 puts it there).
fn can_self_update(updater: Option<&Value>) -> bool {
    updater.and_then(|u| u.get("pubkey")).and_then(Value::as_str).is_some_and(|k| !k.trim().is_empty())
}

/// Download the newest published release and install it, then reopen. Only ever called from the button that says so. The download is refused unless it was signed
/// with the key whose public half is built into this copy, so a changed or forged file is never run.
#[tauri::command]
async fn install_update(app: AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    if !can_self_update(app.config().plugins.0.get("updater")) {
        return Err("This copy cannot install updates itself. Use the download page.".into());
    }
    if !RUNNERS.lock().unwrap().is_empty() {
        return Err("Renders are still running. Let them finish, then update.".into());
    }
    let found = app.updater().map_err(err)?.check().await.map_err(|e| format!("Couldn't read the update: {e}"))?;
    let Some(update) = found else { return Err("There is nothing newer to install yet. Try the download page.".into()) };
    update.download_and_install(|_, _| {}, || {}).await.map_err(|e| format!("The update was not installed: {e}"))?;
    app.restart()
}

/// Provider diagnostics: free signed-in checks plus real job history. Never sends a render; never returns keys.
#[tauri::command]
async fn diagnostics(app: AppHandle) -> Result<Value, String> {
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.diagnostics".into(), "run".into(),
                                     projects_root(&app)?.to_string_lossy().to_string()];
    if let Some(r) = recent_path(&app).and_then(|p| read_json(&p)) {
        args.extend(r.as_array().into_iter().flatten().filter_map(|v| v.as_str().map(String::from)));
    }
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "diagnostics", &args, &provider_env())
    }).await.map_err(err)?
}

// ---------- save / save as / launch ----------

/// Everything is written to disk as you work; Save confirms that and stamps the project.
#[tauri::command]
fn save_project(dir: String) -> Result<Value, String> {
    let d = project_dir(&dir)?;
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    update_project(&d, json!({"saved": now}))?;
    Ok(json!({"saved": now}))
}

/// True when `inner` is `outer` or a folder somewhere inside it (both are made absolute first, so `..`, short names and links cannot hide it).
fn is_inside(inner: &Path, outer: &Path) -> bool {
    let a = fs::canonicalize(inner).unwrap_or_else(|_| inner.to_path_buf());
    let b = fs::canonicalize(outer).unwrap_or_else(|_| outer.to_path_buf());
    a.starts_with(&b)
}

/// Copy a folder. `avoid` is the folder being written to: it is never copied into itself, so saving a project to a folder inside the project cannot go round and round.
fn copy_tree(from: &Path, to: &Path, skip: &[&str], avoid: &Path) -> std::io::Result<()> {
    fs::create_dir_all(to)?;
    for e in fs::read_dir(from)?.flatten() {
        let name = e.file_name();
        let n = name.to_string_lossy();
        if skip.contains(&n.as_ref()) || n.ends_with(".tmp") {
            continue;
        }
        let (src, dst) = (e.path(), to.join(&name));
        if src.is_dir() {
            if is_inside(&src, avoid) { continue; }
            copy_tree(&src, &dst, &[], avoid)?
        } else {
            fs::copy(&src, &dst).map(|_| ())?
        }
    }
    Ok(())
}

/// Save a copy under a new name/location chosen in the standard Save dialog (`dest` = "…/Name.filmcrafter").
/// Media and takes come along; caches and old exports don't. Returns the new project folder.
#[tauri::command]
async fn save_project_as(app: AppHandle, dir: String, dest: String) -> Result<String, String> {
    let src = project_dir(&dir)?;
    let dest = PathBuf::from(dest);
    let title = dest.file_stem().and_then(|s| s.to_str()).map(String::from).ok_or("Choose a file name.")?;
    let parent = dest.parent().ok_or("Choose a folder.")?.to_path_buf();
    let new_dir = parent.join(slug(&title));
    if is_inside(&parent, &src) {
        return Err(format!("Choose a folder outside this project. \"{}\" is inside it, so a copy saved there would contain itself.", parent.display()));
    }
    if is_inside(&src, &new_dir) {
        return Err("Choose a different name: that folder is the project itself or holds it.".into());
    }
    if new_dir.exists() && fs::read_dir(&new_dir).map(|mut r| r.next().is_some()).unwrap_or(false) {
        return Err(format!("A folder named \"{}\" already exists there.", slug(&title)));
    }
    tauri::async_runtime::spawn_blocking(move || {
        copy_tree(&src, &new_dir, &["cache", "exports"], &new_dir).map_err(|e| format!("Couldn't copy the project: {e}"))?;
        fs::create_dir_all(new_dir.join("cache")).map_err(err)?;
        fs::create_dir_all(new_dir.join("exports")).map_err(err)?;
        for e in fs::read_dir(&new_dir).map_err(err)?.flatten() {
            if e.path().extension().and_then(|x| x.to_str()) == Some(DOC_EXT) {
                let _ = fs::remove_file(e.path());
            }
        }
        update_project(&new_dir, json!({"title": title}))?;
        ensure_doc(&new_dir);
        remember(&app, &new_dir);
        Ok(new_dir.to_string_lossy().to_string())
    }).await.map_err(err)?
}

/// A .filmcrafter or .filmpack file (or a .pulse from an earlier version) the app was launched with (double-click in Explorer), if any.
#[tauri::command]
fn launch_path() -> Option<String> {
    std::env::args().skip(1).find(|a| is_project_arg(a) || Path::new(a).join("project.json").exists())
}

fn is_project_arg(a: &str) -> bool {
    let l = a.to_lowercase();
    l.ends_with(&format!(".{DOC_EXT}")) || l.ends_with(".filmpack") || l.ends_with(".pulse")
}

/// Save a whole film as one .filmpack file (a zip of its folder: story, cast, shots, voices, pictures, videos, render project; without rebuildable caches).
#[tauri::command]
async fn pack_film(app: AppHandle, target: String, dest: String) -> Result<Value, String> {
    let d = film_dir(&target)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "pack", &["-m".into(), "filmcrafter_engine.packer".into(), "pack".into(), d, dest], &[])
    }).await.map_err(err)?
}

/// Save a render project on its own as one file (a zip of the folder, without rebuildable caches).
#[tauri::command]
async fn pack_project(app: AppHandle, dir: String, dest: String) -> Result<Value, String> {
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "pack", &["-m".into(), "filmcrafter_engine.packer".into(), "pack".into(), d, dest], &[])
    }).await.map_err(err)?
}

/// Automatic project snapshots (the decisions, not the media): "backup" (skipped if nothing changed), "backups", "restore".
#[tauri::command]
async fn backups(app: AppHandle, dir: String, action: String, name: Option<String>) -> Result<Value, String> {
    if !["backup", "backups", "restore"].contains(&action.as_str()) {
        return Err("Unknown backup action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.packer".into(), action, d];
    if let Some(n) = name { args.push(n); }
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "backup", &args, &[])).await.map_err(err)?
}

/// Backups of a film's own records (script versions, Bible, cast, voices, film.json), separate from the render project's snapshots above: "make" (skipped if nothing changed), "list",
/// "verify", "restore" (checks the snapshot first, snapshots the present state, never deletes, never puts back the voice ledger). Free and local.
#[tauri::command]
async fn film_backup(app: AppHandle, action: String, target: String, name: Option<String>) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["make", "list", "verify", "restore"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown backup action.".into());
    }
    let dir = film_dir(&target)?;
    let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.filmbackup".into(), action, dir.to_string_lossy().into()];
    if let Some(n) = name { args.push(n); }
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "film_backup", &args, &[])).await.map_err(err)?
}

/// The folder of a film that has lost its film.json but still has its backups folder. Only a folder or a `.filmcrafter` document is accepted.
fn film_to_recover(path: &str) -> Option<PathBuf> {
    let p = PathBuf::from(path);
    let dir = if p.is_file() {
        if !p.extension().and_then(|x| x.to_str()).is_some_and(|x| x.eq_ignore_ascii_case(DOC_EXT)) { return None; }
        p.parent()?.to_path_buf()
    } else {
        p
    };
    (dir.is_dir() && !dir.join("film.json").exists() && dir.join("backups").is_dir()).then_some(dir)
}

/// Check (`apply` false) or carry out (`apply` true) putting back a film's lost records from its own newest whole backup. Never overwrites a file; free and local.
#[tauri::command]
async fn recover_film(app: AppHandle, path: String, apply: bool) -> Result<Value, String> {
    let Some(dir) = film_to_recover(&path) else { return Ok(json!({"available": false})) };
    let action = if apply { "recover" } else { "missing" };
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.filmbackup".into(), action.into(), dir.to_string_lossy().into()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "film_backup", &args, &[])).await.map_err(err)?
}

/// Open a .filmpack file (or a .pulse from an earlier version): unpack it into the projects folder under a new name and return that folder.
#[tauri::command]
async fn open_pulse(app: AppHandle, path: String) -> Result<String, String> {
    let root = projects_root(&app)?.to_string_lossy().to_string();
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app2, "pack", &["-m".into(), "filmcrafter_engine.packer".into(), "unpack".into(), path, root], &[])
    }).await.map_err(err)??;
    let dir = res["dir"].as_str().ok_or("The project could not be unpacked.")?.to_string();
    remember(&app, Path::new(&dir));
    Ok(dir)
}

// ---------- project settings & reference media ----------

const ASPECTS: [&str; 9] = ["2.39:1", "21:9", "16:9", "4:3", "1:1", "4:5", "3:4", "9:16", "9:21"];

/// Project-wide render settings: aspect ratio, quality tier, lip-sync. Applies to every future render.
#[tauri::command]
fn set_project_settings(dir: String, settings: Value) -> Result<(), String> {
    let d = project_dir(&dir)?;
    let mut patch = serde_json::Map::new();
    if let Some(a) = settings["aspect_ratio"].as_str() {
        if !ASPECTS.contains(&a) {
            return Err("Unsupported aspect ratio.".into());
        }
        patch.insert("aspect_ratio".into(), json!(a));
    }
    if let Some(q) = settings["quality"].as_str() {
        if !["draft", "standard", "high", "max"].contains(&q) {
            return Err("Unknown quality.".into());
        }
        patch.insert("quality".into(), json!(q));
    }
    if let Some(t) = settings["title"].as_str() {
        let t = t.trim();
        if t.is_empty() || t.len() > 120 {
            return Err("Give the project a title (up to 120 characters).".into());
        }
        patch.insert("title".into(), json!(t));
    }
    if let Some(l) = settings["lip_sync"].as_str() {
        patch.insert("lip_sync".into(), json!(match l { "off" => "off", "closeups" => "closeups", _ => "auto" }));
    }
    // how a sung or spoken shot is made on a model that cannot take a first frame and the song's audio together: from the keyframe (the words only, the default) or from the audio
    if let Some(m) = settings["lip_sync_mode"].as_str() {
        patch.insert("lip_sync_mode".into(), json!(match m { "audio_first" => "audio_first", "auto" => "auto", _ => "first_frame" }));
    }
    // who is singing: a project whose vocal is a narrator or voice-over (nobody on screen sings it), and per-shot "this shot sings / does not sing" choices
    if let Some(v) = settings["vocalist"].as_str() {
        patch.insert("vocalist".into(), json!(if v == "offscreen" { "offscreen" } else { "onscreen" }));
    }
    if let Some(o) = settings["sing_shot"].as_object() {
        let id = o.get("id").and_then(|x| x.as_str()).unwrap_or("");
        let v = o.get("value").and_then(|x| x.as_str()).unwrap_or("auto");
        if id.is_empty() || id.len() > 40 || !["auto", "on", "off"].contains(&v) {
            return Err("Choose a shot and whether it sings.".into());
        }
        let mut map = read_json(&d.join("project.json")).and_then(|p| p.get("sing_shots").cloned()).and_then(|m| m.as_object().cloned()).unwrap_or_default();
        if v == "auto" { map.remove(id); } else { map.insert(id.to_string(), json!(v)); }
        patch.insert("sing_shots".into(), Value::Object(map));
    }
    update_project(&d, Value::Object(patch))
}

/// Copy a user-chosen image, video or audio file into the project so renders can use it.
/// Returns a `project:` reference that the renderer uploads to the provider when it's needed.
/// Byte for byte, read in blocks (references can be large videos). Anything that cannot be read counts as different.
fn same_contents(a: &Path, b: &Path) -> bool {
    use std::io::Read;
    let (Ok(ma), Ok(mb)) = (fs::metadata(a), fs::metadata(b)) else { return false };
    if ma.len() != mb.len() {
        return false;
    }
    let (Ok(fa), Ok(fb)) = (fs::File::open(a), fs::File::open(b)) else { return false };
    let (mut ra, mut rb) = (std::io::BufReader::new(fa), std::io::BufReader::new(fb));
    let (mut xa, mut xb) = (vec![0u8; 64 * 1024], vec![0u8; 64 * 1024]);
    let mut left = ma.len();
    while left > 0 {
        let n = left.min(xa.len() as u64) as usize;
        if ra.read_exact(&mut xa[..n]).is_err() || rb.read_exact(&mut xb[..n]).is_err() || xa[..n] != xb[..n] {
            return false;
        }
        left -= n as u64;
    }
    true
}

#[tauri::command]
fn import_reference(dir: String, path: String) -> Result<Value, String> {
    let d = project_dir(&dir)?;
    let src = PathBuf::from(&path);
    let meta = fs::metadata(&src).map_err(|_| "That file can't be read.".to_string())?;
    if meta.len() > 500 * 1024 * 1024 {
        return Err("That file is larger than 500 MB.".into());
    }
    let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
    let kind = match ext.as_str() {
        "png" | "jpg" | "jpeg" | "jfif" | "webp" | "gif" | "bmp" | "tif" | "tiff" => "image",
        "mp4" | "mov" | "webm" | "mkv" | "m4v" => "video",
        "mp3" | "wav" | "m4a" | "aac" | "flac" | "ogg" => "audio",
        _ => return Err("Use an image, video or audio file.".into()),
    };
    let refs = d.join("assets").join("refs");
    fs::create_dir_all(&refs).map_err(err)?;
    let stem = slug(src.file_stem().and_then(|s| s.to_str()).unwrap_or("reference"));
    let mut name = format!("{stem}.{ext}");
    let mut n = 2;
    while refs.join(&name).exists() {
        if same_contents(&src, &refs.join(&name)) {
            break; // this very file is already imported
        }
        name = format!("{stem} {n}.{ext}");
        n += 1;
    }
    if !refs.join(&name).exists() {
        fs::copy(&src, refs.join(&name)).map_err(|e| format!("Couldn't copy the file: {e}"))?;
    }
    Ok(json!({"ref": format!("project:assets/refs/{name}"), "kind": kind, "name": name,
              "path": refs.join(&name).to_string_lossy()}))
}

/// Approve (or clear) a keyframe image for a shot; video renders of that shot then start from it.
#[tauri::command]
fn set_keyframe(dir: String, plan: String, shot: String, image: Option<String>) -> Result<(), String> {
    let d = project_dir(&dir)?;
    let path = d.join("keyframes.json");
    let mut kf = read_record(&path)?.unwrap_or_else(|| json!({}));
    if !kf[&plan].is_object() {
        kf[&plan] = json!({});
    }
    match image {
        Some(i) if i.starts_with("project:") => { kf[&plan][&shot] = json!(i); }
        Some(_) => return Err("Keyframes must be project images.".into()),
        None => { if let Some(o) = kf[&plan].as_object_mut() { o.remove(&shot); } }
    }
    write_json(&path, &kf)
}



// ---------- looks ----------

#[tauri::command]
fn list_styles() -> Result<Value, String> {
    read_json(&engine_dir().join("filmcrafter_engine").join("styles.json"))
        .map(|v| v["styles"].clone())
        .ok_or_else(|| "The look library is missing.".into())
}

/// look: {"style": id, "notes"?: str, "prompt"?: str, "avoid"?: str}. Applies to every future render.
#[tauri::command]
fn set_look(dir: String, look: Value) -> Result<(), String> {
    if !look["style"].is_string() {
        return Err("Choose a look.".into());
    }
    let d = project_dir(&dir)?;
    let old = read_json(&d.join("project.json")).map(|p| p["look"].clone()).unwrap_or(Value::Null);
    update_project(&d, json!({ "look": keep_own_looks(&old, look) }))
}

/// Changing the film's look must not lose the scenes and shots played in a look of their own (stylebible): the picker only knows the film's look, so they are carried over.
fn keep_own_looks(old: &Value, mut new: Value) -> Value {
    if let (Some(o), Some(n)) = (old.as_object(), new.as_object_mut()) {
        for key in ["scenes", "shots"] {
            if !n.contains_key(key) {
                if let Some(v) = o.get(key).filter(|v| v.as_object().is_some_and(|m| !m.is_empty())) {
                    n.insert(key.to_string(), v.clone());
                }
            }
        }
    }
    new
}

/// A look for one scene or one shot (filmcrafter_engine.stylebible): read | set_scene | set_shot. Free and local. It writes only the look's rules in project.json; nothing is rendered,
/// charged or replaced, and a new take still shows its price first.
#[tauri::command]
async fn stylebible(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 4] = ["read", "set_scene", "set_shot", "set_shot_options"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.stylebible".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "stylebible", &args, &[])).await.map_err(err)?
}

/// Rendering & Shading (filmcrafter_engine.rendering, shared with PulseFrame): how light and surfaces look, as words added to picture requests. Free and local: it writes only the
/// "rendering" settings in project.json (and their undo history) or a saved look's file the person chose; nothing is sent, charged or replaced, and the next picture still shows its price first.
#[tauri::command]
async fn rendering(app: AppHandle, dir: String, action: String, data: Value) -> Result<Value, String> {
    const ACTIONS: [&str; 17] = ["registry", "get", "set", "set_level", "lock", "unlock", "undo", "redo", "reset", "save_custom", "delete_custom", "export_custom", "import_custom",
                                 "export_file", "import_file", "preview", "conflicts"];
    if !ACTIONS.contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.rendering".into(), action, d, "--data".into(), data.to_string()];
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "rendering", &args, &[])).await.map_err(err)?
}

/// Re-render Image (filmcrafter_engine.rerender): plan | queue | accept | revert | reject | variants. `plan` is free; `queue` sends the current keyframe to a picture model that can edit
/// it (the price was shown and confirmed: one-use token) and starts the renderer. The result waits beside the original; accept and revert are undoable steps in the shot history.
#[tauri::command]
async fn rerender(app: AppHandle, dir: String, action: String, data: Value, spend_token: Option<String>) -> Result<Value, String> {
    if !["plan", "queue", "accept", "revert", "reject", "variants"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    require_spend(spend_token.as_deref(), &d, "rerender", &action, &data)?;
    let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.rerender".into(), action.clone(), d.clone(), "--data".into(), data.to_string()];
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "rerender", &args, &provider_env())).await.map_err(err)??;
    if action == "queue" {
        ensure_renderer(app, d);
    }
    Ok(res)
}

// ---------- song-first creative development ----------

/// The AI brain's environment: the OpenAI key, or nothing when a local model (Ollama / LM Studio) is chosen.
fn openai_env() -> Result<Vec<(&'static str, String)>, String> {
    if brain_provider() == "anthropic" {
        let key = keyring::Entry::new(KEY_SERVICE, "anthropic").and_then(|e| e.get_password()).ok().filter(|k| !k.is_empty())
            .ok_or_else(|| "Add your Anthropic Claude API key in Settings, or choose another AI brain.".to_string())?;
        return Ok(vec![("ANTHROPIC_API_KEY", key)]);
    }
    if brain_provider() == "gemini" {
        let key = keyring::Entry::new(KEY_SERVICE, "google").and_then(|e| e.get_password()).ok().filter(|k| !k.is_empty())
            .ok_or_else(|| "Add your Google Gemini key in Settings, or choose another AI brain.".to_string())?;
        return Ok(vec![("GEMINI_API_KEY", key)]);
    }
    if brain_provider() == "openrouter" {
        // OpenRouter: one key, hundreds of cheaper models. The OpenAI key (if any) still goes along for the things that use OpenAI directly.
        let key = keyring::Entry::new(KEY_SERVICE, "openrouter").and_then(|e| e.get_password()).ok().filter(|k| !k.is_empty())
            .ok_or_else(|| "Add your OpenRouter key in Settings, or choose another AI brain.".to_string())?;
        let mut env = vec![("FILMCRAFTER_OPENROUTER_KEY", key)];
        if let Ok(k) = keyring::Entry::new(KEY_SERVICE, "openai").and_then(|e| e.get_password()) {
            env.push(("FILMCRAFTER_OPENAI_KEY", k));
        }
        return Ok(env);
    }
    let key = keyring::Entry::new(KEY_SERVICE, "openai").and_then(|e| e.get_password()).ok();
    if local_brain() {
        return Ok(key.map(|k| vec![("FILMCRAFTER_OPENAI_KEY", k)]).unwrap_or_default());
    }
    key.map(|k| vec![("FILMCRAFTER_OPENAI_KEY", k)])
        .ok_or_else(|| "Add your OpenAI key in Settings, or choose a local model (Ollama or LM Studio).".to_string())
}

/// Which AI brain ~/.filmcrafter/llm.json chose: "openai" (the default), "openrouter", "ollama" or "lmstudio".
fn brain_provider() -> String {
    dirs_home().map(|h| h.join(".filmcrafter").join("llm.json"))
        .and_then(|p| read_json(&p))
        .and_then(|v| v["provider"].as_str().map(String::from))
        .filter(|p| ["openai", "anthropic", "openrouter", "gemini", "ollama", "lmstudio"].contains(&p.as_str()))
        .unwrap_or_else(|| "openai".into())
}

/// A model on this computer (Ollama, LM Studio) serves the Director and friends: no key is needed.
fn local_brain() -> bool {
    matches!(brain_provider().as_str(), "ollama" | "lmstudio")
}

fn dirs_home() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")).map(PathBuf::from)
}

/// AI brain settings: get | set | models | test (see filmcrafter_engine.llm).
#[tauri::command]
async fn ai_brain(app: AppHandle, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["get", "set", "models", "test"].contains(&action.as_str()) {
        return Err("Unknown action.".into());
    }
    let env = if action == "models" { provider_env() } else if action == "test" { openai_env().unwrap_or_default() } else { vec![] };
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "brain", &["-m".into(), "filmcrafter_engine.llm".into(), action,
                                           data.unwrap_or_else(|| json!({})).to_string()], &env)
    }).await.map_err(err)?
}

/// Safe Agent Studio chat. The model may read project summaries and create suggestions;
/// paid work is never submitted here and writes remain reviewable unless explicitly enabled.
#[tauri::command]
async fn director_chat(app: AppHandle, dir: String, action: String, data: Option<Value>) -> Result<Value, String> {
    if !["turn", "proposals", "apply", "reject"].contains(&action.as_str()) { return Err("Unknown action.".into()); }
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    let env = if action == "turn" { openai_env()? } else { vec![] };
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "director-chat", &[
        "-m".into(), "filmcrafter_engine.directorchat".into(), action, d, "--data".into(), data.unwrap_or_else(|| json!({})).to_string()
    ], &env)).await.map_err(err)?
}

// ---------- director command ----------

/// A natural-language note re-directs the matching shots (never story, order or timing). Undoable.
#[tauri::command]
async fn director_command(app: AppHandle, dir: String, note: String, selected: Option<String>,
                          playhead: Option<f64>) -> Result<Value, String> {
    let env = openai_env()?;
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let mut a = vec!["-m".into(), "filmcrafter_engine.command".into(), "run".into(), d, "--note".into(), note];
        if let Some(s) = selected { a.extend(["--selected".into(), s]); }
        if let Some(p) = playhead { a.extend(["--playhead".into(), format!("{p:.2}")]); }
        run_engine_result(&app, "command", &a, &env)
    }).await.map_err(err)?
}

#[tauri::command]
async fn undo_command(app: AppHandle, dir: String, id: String) -> Result<Value, String> {
    let d = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || {
        run_engine_result(&app, "command", &["-m".into(), "filmcrafter_engine.command".into(), "undo".into(), d,
                                             "--id".into(), id], &[])
    }).await.map_err(err)?
}

// ---------- before rendering: the sample film, a review package and a cost forecast. All local: nothing is sent to a model or spent. ----------

#[tauri::command]
async fn sample_film(app: AppHandle) -> Result<Value, String> {
    let root = projects_root(&app)?.to_string_lossy().to_string();
    let app2 = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || run_engine_result(&app2, "sample", &["-m".into(), "filmcrafter_engine.sample".into(), root], &[])).await.map_err(err)??;
    if let Some(d) = res["dir"].as_str() { remember(&app, Path::new(d)); }
    Ok(res)
}

#[tauri::command]
async fn review_package(app: AppHandle, dir: String) -> Result<Value, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "review-package", &["-m".into(), "filmcrafter_engine.reviewpack".into(), dir], &[])).await.map_err(err)?
}

/// Reads published prices with the keys you have; asks no model to make anything.
#[tauri::command]
async fn cost_forecast(app: AppHandle, target: String) -> Result<Value, String> {
    let dir = film_dir(&target)?.to_string_lossy().to_string();
    tauri::async_runtime::spawn_blocking(move || run_engine_result(&app, "forecast", &["-m".into(), "filmcrafter_engine.forecast".into(), dir], &provider_env())).await.map_err(err)?
}

// ---------- export ----------

/// Asks the engine to export with the video chip; it still checks that the chip works.
fn hardware_env(on: Option<bool>) -> Vec<(&'static str, String)> {
    if on == Some(true) { vec![("PF_HW_ENCODE", "1".to_string())] } else { Vec::new() }
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]   // the command's arguments are the frontend's call signature
async fn export_project(app: AppHandle, dir: String, preset: String, window: Option<Vec<f64>>,
                        quality: Option<String>, audio: Option<String>, fit: Option<String>, focus: Option<f64>, clean: Option<bool>, hardware: Option<bool>) -> Result<Value, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    let delivery = delivery_args(quality.as_deref(), audio.as_deref(), fit.as_deref(), focus)?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.export".into(), dir, "--preset".into(), preset];
        args.extend(delivery);
        if clean.unwrap_or(false) {
            args.push("--clean".into());
        }
        if let Some(w) = window.filter(|w| w.len() == 2 && w.iter().all(|x| x.is_finite())) {   // a preview: only that part of the film
            args.push("--window".into());
            args.push(format!("{},{}", w[0], w[1]));
        }
        run_engine_result(&app, "export", &args, &hardware_env(hardware))
    }).await.map_err(err)?
}

/// The delivery choices of an export (quality, sound, how a take is fitted to the frame) as engine arguments. Each is checked against a fixed list here, so nothing but a known word reaches the engine.
fn delivery_args(quality: Option<&str>, audio: Option<&str>, fit: Option<&str>, focus: Option<f64>) -> Result<Vec<String>, String> {
    let mut out: Vec<String> = Vec::new();
    let mut pick = |flag: &str, v: Option<&str>, allowed: &[&str], what: &str| -> Result<(), String> {
        if let Some(v) = v.map(str::trim).filter(|v| !v.is_empty()) {
            if !allowed.contains(&v) {
                return Err(format!("Choose {what} from the list."));
            }
            out.push(flag.into());
            out.push(v.into());
        }
        Ok(())
    };
    pick("--quality", quality, &["small", "medium", "large", "master"], "a quality")?;
    pick("--audio", audio, &["aac128", "aac192", "aac256", "aac320", "pcm24"], "a sound quality")?;
    pick("--fit", fit, &["fill", "blur"], "how to fit the picture")?;
    if let Some(f) = focus {
        if !f.is_finite() || !(0.0..=1.0).contains(&f) {
            return Err("The crop position must be between 0 and 1.".into());
        }
        out.push("--focus".into());
        out.push(format!("{f:.3}"));
    }
    Ok(out)
}

/// The newest finished film of a render project, with the delivery files made beside it (reads only).
#[tauri::command]
async fn export_latest(app: AppHandle, dir: String) -> Result<Value, String> {
    let dir = project_dir(&dir)?.to_string_lossy().to_string();
    let data = serde_json::json!({ "project": dir }).to_string();
    tauri::async_runtime::spawn_blocking(move || {
        let args: Vec<String> = vec!["-m".into(), "filmcrafter_engine.deliver".into(), "latest".into(), "--data".into(), data];
        run_engine_result(&app, "deliver", &args, &[])
    }).await.map_err(err)?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    LAUNCHED.get_or_init(std::time::Instant::now);
    tauri::Builder::default()
        // Double-clicking a project while the app is open focuses it and opens the project there.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if let Some(main) = app.get_webview_window("main") {
                let _ = main.show();
                let _ = main.unminimize();
                let _ = main.set_focus();
            }
            if let Some(p) = args.iter().skip(1).find(|a| is_project_arg(a)) {
                let _ = app.emit("open-path", p.clone());
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .menu(|app| {
            use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
            let item = |id: &str, text: &str, accel: Option<&str>| {
                let mut b = MenuItemBuilder::with_id(id, text);
                if let Some(a) = accel {
                    b = b.accelerator(a);
                }
                b.build(app)
            };
            let file = SubmenuBuilder::new(app, "File")
                .item(&item("new", "New Film…", Some("CmdOrCtrl+N"))?)
                .item(&item("open", "Open Film…", Some("CmdOrCtrl+O"))?)
                .separator()
                .item(&item("save", "Save", Some("CmdOrCtrl+S"))?)
                .item(&item("save_pulse", "Save a Copy as One File (.filmpack)…", Some("CmdOrCtrl+Shift+S"))?)
                .item(&item("backups", "Restore from Backup…", None)?)
                .separator()
                .item(&item("export", "Export…", Some("CmdOrCtrl+E"))?)
                .item(&item("reveal", "Show in Explorer", None)?)
                .item(&item("close", "Close Film", Some("CmdOrCtrl+W"))?)
                .separator()
                .item(&item("settings", "Settings…", Some("CmdOrCtrl+,"))?)
                .item(&PredefinedMenuItem::quit(app, Some("Exit"))?)
                .build()?;
            let view = SubmenuBuilder::new(app, "View")
                .item(&item("mode_simple", "Simple Mode", Some("CmdOrCtrl+1"))?)
                .item(&item("mode_director", "Director Mode", Some("CmdOrCtrl+2"))?)
                .item(&item("inspector", "Toggle Inspector", Some("CmdOrCtrl+I"))?)
                .build()?;
            let direct = SubmenuBuilder::new(app, "Direct")
                .item(&item("command", "Director Command…", Some("CmdOrCtrl+K"))?)
                .build()?;
            let help = SubmenuBuilder::new(app, "Help")
                .item(&item("help", "Documentation", Some("F1"))?)
                .build()?;
            let mut bar = MenuBuilder::new(app);
            #[cfg(target_os = "macos")]
            {
                let app_menu = SubmenuBuilder::new(app, "FilmCrafter")
                    .item(&PredefinedMenuItem::about(app, Some("About FilmCrafter"), None)?)
                    .separator()
                    .item(&item("settings_mac", "Settings…", Some("CmdOrCtrl+,"))?)
                    .separator()
                    .item(&PredefinedMenuItem::hide(app, None)?)
                    .item(&PredefinedMenuItem::hide_others(app, None)?)
                    .item(&PredefinedMenuItem::show_all(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::quit(app, None)?)
                    .build()?;
                let edit = SubmenuBuilder::new(app, "Edit")
                    .item(&PredefinedMenuItem::undo(app, None)?)
                    .item(&PredefinedMenuItem::redo(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::cut(app, None)?)
                    .item(&PredefinedMenuItem::copy(app, None)?)
                    .item(&PredefinedMenuItem::paste(app, None)?)
                    .item(&PredefinedMenuItem::select_all(app, None)?)
                    .build()?;
                bar = bar.item(&app_menu).item(&file).item(&edit);
            }
            #[cfg(not(target_os = "macos"))]
            {
                bar = bar.item(&file);
            }
            bar.item(&view).item(&direct).item(&help).build()
        })
        .on_menu_event(|app, event| {
            let id = event.id().0.clone();
            let _ = app.emit("menu", if id == "settings_mac" { "settings".to_string() } else { id });
        })
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            init_engine(app.handle());
            if let Ok(root) = projects_root(app.handle()) { allow_media(app.handle(), &root); }
            if let Some(p) = recent_path(app.handle()) {
                for d in read_json(&p).and_then(|v| serde_json::from_value::<Vec<String>>(v).ok()).unwrap_or_default() { allow_media(app.handle(), Path::new(&d)); }
            }
            // Safety net: never leave the user staring at the splash if the UI fails to report ready.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(8));
                if let Some(main) = handle.get_webview_window("main") {
                    if !main.is_visible().unwrap_or(true) {
                        let _ = main.show();
                    }
                }
                if let Some(splash) = handle.get_webview_window("splashscreen") {
                    let _ = splash.close();
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            machine_info, set_light_mode,
            key_status, set_key, delete_key, splash_close, list_projects, load_project,
            ensure_renderer, render_catalog, render_preview,
            queue_render, confirm_spend, confirm_action, resolve_job, export_project, export_latest, sample_film, review_package, cost_forecast, list_styles, set_look, app_ready, render_estimate,
            save_project, save_project_as, pack_film, backups, film_backup, recover_film, film_governance, film_pose_ref, film_walk_cycles, film_visual_dna, film_video_director, film_enhance_advice, frames, film, film_bible, char_picture, ref_package, shot_package, shot_coverage, agent_proposals, agent_connect, batches, agreements, film_shots, film_make, film_voice, film_cast_voice, film_revoice, film_voiceid, film_performplan, film_sounddesign, film_music, film_vp, film_vpvideo, film_worldlock, film_worldanim, film_blender, film_placeset, film_setcontinuity, film_reconstruct, film_setpipeline, film_directorcam, film_audioqa, film_adrsync, film_proaudio, film_voice_direct, film_audio, film_cues, film_audiogen, film_mix, film_materials, film_choreography, film_placecare, film_audioplan, film_readiness, film_pacing, film_composition, film_spending, film_outdated, model_registry, prepare_update, save_voice_take, film_check, film_assist, film_interchange, is_film, launch_path, engine_status, setup_engine, engine_setup_size, set_project_settings, import_reference, set_keyframe, director_command, undo_command, library, parse_action, providers,
            set_onboarding, adopt_script, recommendations, lighting, ai_brain, director_chat, budget, rendering, rerender, diagnostics, media, continuity, performance, routing, local_models, supervisor, direction_library, director_style, recents, hidden_count, pack_project, open_pulse, golden, lipsync_check, review_backlog, comfy_setup, comfy_install, compose, overnight, refgen, agent_studio, fidelity, video_finish, overlays, captions, director_audit, fonts, editor_export, camera, check_update, install_update, stylebible, performance_director, title_card, cleanup, custom_frame, layer_kit, colour_match, grading, editing, proxies, set_view, check_still, smart_editor, presets, series, shot_sound, acting, track, upscale, proof, shot_history, retry_cheaper, keyframe_set, hand_fix
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
fn load_project_data(d: &Path) -> Option<Value> {
    Some(json!({
        "project": read_json(&d.join("project.json"))?,
        "song_map": read_json(&d.join("songmap.json")),
        "production": read_json(&d.join("production.json")),
        "song_path": d.join("song.wav").to_string_lossy(),
    }))
}

/// Whether the screens are in Light mode; engine jobs are then given lighter settings.
static LIGHT: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[tauri::command]
fn set_light_mode(on: bool) {
    LIGHT.store(on, std::sync::atomic::Ordering::Relaxed);
}

/// What this computer has, so the screens can suggest Light mode. Nothing leaves the computer.
#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Machine { memory_gb: f64, cores: usize }

#[tauri::command]
fn machine_info() -> Machine {
    let mut system = sysinfo::System::new();
    system.refresh_memory();
    let memory_gb = (system.total_memory() as f64 / 1_073_741_824.0 * 10.0).round() / 10.0;
    Machine { memory_gb, cores: std::thread::available_parallelism().map(|n| n.get()).unwrap_or(0) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn film_dir_takes_the_film_or_its_render_project() {
        let d = scratch("filmdir");
        assert!(film_dir(d.to_str().unwrap()).is_err());
        fs::write(d.join("film.json"), "{}").unwrap();
        assert_eq!(film_dir(d.to_str().unwrap()).unwrap(), d);
        assert_eq!(film_dir(d.join("render").to_str().unwrap()).unwrap(), d);
        assert!(film_dir(d.join("render").join("keyframes").to_str().unwrap()).is_err());
        let _ = fs::remove_dir_all(&d);
    }

    fn scratch(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("pf-thumb-{}-{}-{}", tag, std::process::id(), std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir_all(d.join("render").join("keyframes")).unwrap();
        d
    }

    #[test]
    fn a_film_card_shows_the_first_chosen_keyframe_and_nothing_a_hand_edited_file_points_elsewhere() {
        let d = scratch("ok");
        fs::write(d.join("render").join("keyframes").join("b.png"), b"x").unwrap();
        fs::write(d.join("render").join("keyframes").join("a.jpg"), b"x").unwrap();
        fs::write(d.join("render").join("notes.txt"), b"x").unwrap();
        fs::write(d.join("secret.png"), b"x").unwrap();
        let kf = |v: Value| fs::write(d.join("render").join("keyframes.json"), serde_json::to_string(&v).unwrap()).unwrap();
        assert!(film_thumb(&d).is_none(), "no record: no picture");
        kf(json!({"production": {"S01-02": "project:keyframes/b.png", "S01-01": "project:keyframes/a.jpg"}}));
        assert!(film_thumb(&d).unwrap().ends_with("a.jpg"), "the first shot by its id");
        kf(json!({"production": {"S01-01": "project:keyframes/missing.png", "S01-02": "project:keyframes/b.png"}}));
        assert!(film_thumb(&d).unwrap().ends_with("b.png"), "a missing file is skipped");
        for bad in ["project:../secret.png", "../secret.png", "project:/etc/passwd", "project:C:/Windows/win.png", "project:notes.txt", "project:", "project:keyframes/..\\..\\secret.png"] {
            kf(json!({"production": {"S01-01": bad}}));
            assert!(film_thumb(&d).is_none(), "refused: {bad}");
        }
        kf(json!({"production": {"S01-01": 5, "S01-02": null}}));
        assert!(film_thumb(&d).is_none(), "not text: skipped");
        fs::write(d.join("render").join("keyframes.json"), b"not json").unwrap();
        assert!(film_thumb(&d).is_none(), "damaged: no picture, no crash");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn changing_the_films_look_keeps_the_looks_of_scenes_and_shots() {
        let old = json!({"style": "claymation", "scenes": {"6": "live-action"}, "shots": {"S06-02": "anime"}, "notes": "n"});
        let kept = keep_own_looks(&old, json!({"style": "noir"}));
        assert_eq!(kept, json!({"style": "noir", "scenes": {"6": "live-action"}, "shots": {"S06-02": "anime"}}));
        // a key the new look already has is left as it is (the other is still carried over); an old look without any, or none at all, adds nothing
        assert_eq!(keep_own_looks(&old, json!({"style": "noir", "shots": {}})), json!({"style": "noir", "shots": {}, "scenes": {"6": "live-action"}}));
        assert_eq!(keep_own_looks(&old, json!({"style": "noir", "shots": {"S01-01": "noir"}, "scenes": {}})), json!({"style": "noir", "shots": {"S01-01": "noir"}, "scenes": {}}));
        assert_eq!(keep_own_looks(&json!({"style": "x"}), json!({"style": "noir"})), json!({"style": "noir"}));
        assert_eq!(keep_own_looks(&Value::Null, json!({"style": "noir"})), json!({"style": "noir"}));
    }

    #[test]
    fn a_spend_token_is_single_use_bound_to_its_batch_and_expires() {
        use std::time::{Duration, Instant};
        let t0 = Instant::now();
        let shots = vec!["s2".to_string(), "s1".to_string()];
        let k = |dir: &str, provider: &str, kind: &str, shots: &[String]| spend_key(dir, provider, kind, shots, Some("cheap"), &json!({"duration": 5}), &[], None);
        let key = k("D:/p", "fal", "video", &shots);
        assert_eq!(key, k("D:/p", "fal", "video", &["s1".to_string(), "s2".to_string()]), "order does not matter");
        let full = |model: Option<&str>, o: Value, notes: &[String], src: Option<&str>| spend_key("D:/p", "fal", "video", &shots, model, &o, notes, src);
        for other in [k("D:/q", "fal", "video", &shots), k("D:/p", "kie", "video", &shots), k("D:/p", "fal", "image", &shots),
                      k("D:/p", "fal", "video", &["s1".to_string()]), k("D:/p", "fal", "video", &["s1".to_string(), "s2".to_string(), "s3".to_string()]),
                      full(Some("dear"), json!({"duration": 5}), &[], None), full(None, json!({"duration": 5}), &[], None), full(Some("cheap"), json!({"duration": 15}), &[], None),
                      full(Some("cheap"), json!({"duration": 5}), &["again".to_string()], None), full(Some("cheap"), json!({"duration": 5}), &[], Some("job1"))] {
            let mut l = SpendLedger::default();
            l.mint("tok".into(), key.clone(), t0);
            assert!(!l.redeem("tok", &other, t0), "a token for one batch must not pay for another");
            assert!(!l.redeem("tok", &key, t0), "and a failed try spends it");
        }
        let mut l = SpendLedger::default();
        l.mint("tok".into(), key.clone(), t0);
        assert!(!l.redeem("nope", &key, t0));
        assert!(l.redeem("tok", &key, t0 + Duration::from_secs(5)));
        assert!(!l.redeem("tok", &key, t0 + Duration::from_secs(6)), "single use");
        l.mint("old".into(), key.clone(), t0);
        assert!(!l.redeem("old", &key, t0 + SPEND_TTL), "expired");
    }

    #[test]
    fn the_ledger_stays_small() {
        let t0 = std::time::Instant::now();
        let mut l = SpendLedger::default();
        for i in 0..(SPEND_MAX_OPEN + 20) {
            l.mint(format!("t{i}"), "k".into(), t0);
        }
        assert!(l.open.len() <= SPEND_MAX_OPEN + 1);
        assert!(!l.redeem("t0", "k", t0), "the oldest was dropped");
        assert!(l.redeem(&format!("t{}", SPEND_MAX_OPEN + 19), "k", t0));
    }

    #[test]
    fn byteplus_has_a_key_slot_a_name_and_no_free_pass() {
        assert!(PROVIDERS.contains(&"byteplus"));
        assert_eq!(provider_name("byteplus"), "BytePlus");
        assert_eq!(provider_name("kie"), "Kie.ai");
        assert_eq!(provider_name("something else"), "provider");
        assert!(!spend_free("byteplus"));
    }

    #[test]
    fn tokens_are_random_hex_and_only_comfyui_is_exempt() {
        let (a, b) = (new_token().unwrap(), new_token().unwrap());
        assert_eq!(a.len(), 32);
        assert!(a.chars().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(a, b);
        assert!(spend_free("comfyui"));
        for p in ["fal", "kie", "google", "openai", "byteplus", "own", ""] {
            assert!(!spend_free(p), "{p}");
        }
        assert!(redeem_spend(None, "k").is_err(), "no token, no spending");
        assert!(redeem_spend(Some("bogus"), "k").is_err());
        let good = mint_spend("k".into()).unwrap();
        assert!(redeem_spend(Some(&good), "k").is_ok());
        assert!(redeem_spend(Some(&good), "k").is_err(), "single use");
    }

    #[test]
    fn every_other_paid_queue_needs_its_own_confirmation() {
        for (command, action) in PAID_ACTIONS {
            let data = json!({"provider": "kie", "model": "cheap", "shot": "S01-01"});
            assert!(require_spend(None, "d", command, action, &data).is_err(), "{command} {action}: no token, nothing queued");
            let t = mint_spend(action_key("d", command, action, &data)).unwrap();
            let dearer = json!({"provider": "kie", "model": "dear", "shot": "S01-01"});
            assert!(require_spend(Some(&t), "d", command, action, &dearer).is_err(), "{command} {action}: a different request");
            let t = mint_spend(action_key("d", command, action, &data)).unwrap();
            assert!(require_spend(Some(&t), "d", command, action, &data).is_ok());
            assert!(require_spend(None, "d", command, action, &json!({"provider": "comfyui"})).is_ok(), "local work is free");
        }
        assert!(require_spend(None, "d", "refgen", "estimate", &json!({"provider": "kie"})).is_ok(), "looking is free");
    }

    #[test]
    fn only_a_film_folder_without_its_main_file_and_with_backups_is_offered_recovery() {
        let d = std::env::temp_dir().join(format!("fc-recover-{}", new_token().unwrap()));
        fs::create_dir_all(d.join("backups")).unwrap();
        let doc = d.join("My Film.filmcrafter");
        fs::write(&doc, "{}").unwrap();
        assert_eq!(film_to_recover(&d.to_string_lossy()), Some(d.clone()), "the folder");
        assert_eq!(film_to_recover(&doc.to_string_lossy()), Some(d.clone()), "its document");
        let other = d.join("notes.txt");
        fs::write(&other, "x").unwrap();
        assert_eq!(film_to_recover(&other.to_string_lossy()), None, "any other file is not a way in");
        fs::write(d.join("film.json"), "{}").unwrap();
        assert_eq!(film_to_recover(&d.to_string_lossy()), None, "a film that has its main file");
        fs::remove_file(d.join("film.json")).unwrap();
        fs::remove_dir_all(d.join("backups")).unwrap();
        assert_eq!(film_to_recover(&d.to_string_lossy()), None, "no backups folder");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn the_engine_is_ready_only_for_the_package_list_it_was_installed_from() {
        let d = std::env::temp_dir().join(format!("fc-ready-{}", new_token().unwrap()));
        fs::create_dir_all(&d).unwrap();
        let reqs = d.join("requirements-engine.txt");
        fs::write(&reqs, "# engine\nrequests==2.34.2\n").unwrap();
        assert!(!engine_current(&d, &reqs), "nothing installed");
        fs::write(d.join(".ready"), "ok").unwrap();
        assert!(!engine_current(&d, &reqs), "an older app's mark is checked again once");
        fs::write(d.join(".ready"), requirements_mark("requests==2.34.2\r\n\r\n# another comment\r\n")).unwrap();
        assert!(engine_current(&d, &reqs), "comments and line endings do not count");
        fs::write(&reqs, "requests==2.34.2\npillow==13.0.0\n").unwrap();
        assert!(!engine_current(&d, &reqs), "a new package means setup runs again");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_download_that_is_not_the_published_file_is_thrown_away() {
        let f = std::env::temp_dir().join(format!("fc-dl-{}", new_token().unwrap()));
        let abc = Download { name: "a test file", url: "https://example.invalid/", hash: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", md5: false, size: Some(3) };
        fs::write(&f, "abc").unwrap();
        assert!(verify_download(&f, &abc).is_ok());
        assert!(verify_download(&f, &Download { hash: "900150983cd24fb0d6963f7d28e17f72", md5: true, ..abc }).is_ok());
        fs::write(&f, "abd").unwrap();
        assert!(verify_download(&f, &abc).unwrap_err().contains("did not match"));
        assert!(!f.exists());
    }

    #[test]
    fn two_references_are_the_same_only_if_their_contents_are() {
        let d = std::env::temp_dir().join(format!("fc-same-{}", new_token().unwrap()));
        fs::create_dir_all(&d).unwrap();
        let (a, b) = (d.join("a"), d.join("b"));
        fs::write(&a, vec![7u8; 200_000]).unwrap();
        fs::write(&b, vec![7u8; 200_000]).unwrap();
        assert!(same_contents(&a, &b));
        let mut other = vec![7u8; 200_000];
        other[150_000] = 8;
        fs::write(&b, other).unwrap();
        assert!(!same_contents(&a, &b), "same size, different file");
        let _ = fs::remove_dir_all(&d);
    }

    /// The real first-run setup, downloads and all. Run on a clean build machine: cargo test -- --ignored
    #[test]
    #[ignore = "downloads Python and packages"]
    fn the_engine_installs_for_real() {
        let env = std::env::temp_dir().join(format!("fc-engine-{}", new_token().unwrap()));
        let code = Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("analysis");
        let reqs = code.join("requirements-engine.txt");
        install_engine(&env, &reqs, |n, of, label| println!("{n}/{of} {label}"), |e| link_engine_code(e, &code)).unwrap();
        assert!(engine_current(&env, &reqs));
        let _ = fs::remove_dir_all(&env);
    }

    #[test]
    fn long_arguments_travel_in_a_file_that_is_removed_afterwards() {
        let dir = std::env::temp_dir();
        let short: Vec<String> = ["-m", "filmcrafter_engine.story", "preview", "."].map(String::from).to_vec();
        let (line, file) = engine_args(&short, &dir).unwrap();
        assert!(line == short && file.is_none());
        let mut long = short.clone();
        long.extend(["--data".to_string(), "x".repeat(200_000)]);
        let (line, file) = engine_args(&long, &dir).unwrap();
        assert_eq!(line, long[..2].to_vec());
        let path = file.as_ref().unwrap().0.clone();
        assert_eq!(serde_json::from_slice::<Vec<String>>(&fs::read(&path).unwrap()).unwrap(), long[2..].to_vec());
        drop(file);
        assert!(!path.exists());
    }

    #[test]
    fn a_damaged_record_is_never_written_over() {
        let d = std::env::temp_dir().join(format!("fc-damaged-{}", new_token().unwrap()));
        fs::create_dir_all(&d).unwrap();
        let dir = d.to_string_lossy().to_string();
        assert!(update_project(&d, json!({"saved": 1})).is_err(), "a missing project file is not made up");
        for bad in ["{\"title\": \"Half a fi", "", "[1, 2]"] {
            fs::write(d.join("project.json"), bad).unwrap();
            let e = save_project(dir.clone()).unwrap_err();
            assert!(e.contains("damaged") && e.contains(".corrupt-"), "{e}");
            assert!(save_project(dir.clone()).is_err());
            assert_eq!(fs::read_to_string(d.join("project.json")).unwrap(), bad, "left exactly as it was");
        }
        let copies = fs::read_dir(&d).unwrap().flatten().filter(|e| e.file_name().to_string_lossy().starts_with("project.json.corrupt-")).count();
        assert_eq!(copies, 3, "one copy per different damage, none repeated");
        fs::write(d.join("project.json"), "{\"title\": \"Film\"}").unwrap();
        fs::write(d.join("keyframes.json"), "{oops").unwrap();
        assert!(set_keyframe(dir.clone(), "production".into(), "S1".into(), Some("project:a.png".into())).is_err());
        assert_eq!(fs::read_to_string(d.join("keyframes.json")).unwrap(), "{oops");
        fs::remove_file(d.join("keyframes.json")).unwrap();
        set_keyframe(dir.clone(), "production".into(), "S1".into(), Some("project:a.png".into())).unwrap();
        save_project(dir).unwrap();
        assert_eq!(read_json(&d.join("project.json")).unwrap()["title"], "Film");
        let _ = fs::remove_dir_all(&d);
    }

    #[test]
    fn a_recorded_take_must_be_a_wav() {
        let mut w = b"RIFF".to_vec();
        w.extend([0u8; 4]);
        w.extend(b"WAVE");
        w.extend([0u8; 40]);
        assert!(wav_ok(&w));
        assert!(!wav_ok(b"RIFF"));
        assert!(!wav_ok(&[0u8; 100]));
    }

    #[test]
    fn the_webview_may_read_only_the_projects_folder_and_the_apps_own_data_not_the_whole_home_folder() {
        let conf: Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let scope: Vec<String> = conf["app"]["security"]["assetProtocol"]["scope"].as_array().unwrap().iter().map(|v| v.as_str().unwrap().to_string()).collect();
        for s in &scope {
            assert!(!matches!(s.as_str(), "$HOME/**" | "$DOCUMENT/**" | "**" | "/**" | "$DESKTOP/**" | "$DOWNLOAD/**"), "too wide: {s}");
        }
        assert!(scope.iter().any(|s| s == "$DOCUMENT/FilmCrafter/**"), "the projects folder must stay readable");
    }

    #[test]
    fn keychain_round_trip() {
        // Uses a throwaway entry so a real provider key is never touched.
        let e = keyring::Entry::new("filmcrafter-selftest", "probe").unwrap();
        e.set_password("s3cret-value").unwrap();
        assert_eq!(e.get_password().unwrap(), "s3cret-value");
        e.delete_credential().unwrap();
        assert!(matches!(e.get_password(), Err(keyring::Error::NoEntry)));
    }

    #[test]
    fn a_folder_is_inside_itself_and_what_it_holds_and_nothing_else() {
        let base = std::env::temp_dir().join(format!("pf-inside-{}", std::process::id()));
        let (a, b) = (base.join("proj"), base.join("proj copy"));
        fs::create_dir_all(a.join("assets")).unwrap();
        fs::create_dir_all(&b).unwrap();
        assert!(is_inside(&a, &a) && is_inside(&a.join("assets"), &a));
        assert!(!is_inside(&b, &a), "a sibling whose name starts the same is not inside");
        assert!(!is_inside(&a, &a.join("assets")));
        assert!(is_inside(&a.join("assets").join("..").join("assets"), &a), "dots do not hide it");
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn copying_a_project_into_a_folder_inside_it_does_not_copy_it_into_itself_again_and_again() {
        let base = std::env::temp_dir().join(format!("pf-selfcopy-{}", std::process::id()));
        let src = base.join("proj");
        fs::create_dir_all(src.join("assets")).unwrap();
        fs::write(src.join("project.json"), "{}").unwrap();
        fs::write(src.join("assets").join("a.png"), "x").unwrap();
        let dst = src.join("copy");
        copy_tree(&src, &dst, &[], &dst).unwrap();
        assert!(dst.join("project.json").exists() && dst.join("assets").join("a.png").exists());
        assert!(!dst.join("copy").exists(), "the copy must not contain a copy of itself");
        let deepest = walk_depth(&base);
        assert!(deepest <= 4, "no runaway nesting, got {deepest}");
        let _ = fs::remove_dir_all(&base);
    }

    fn walk_depth(p: &Path) -> usize {
        fs::read_dir(p).map(|r| r.flatten().filter(|e| e.path().is_dir()).map(|e| 1 + walk_depth(&e.path())).max().unwrap_or(0)).unwrap_or(0)
    }

    #[test]
    fn slug_is_filesystem_safe() {
        assert_eq!(slug("Exit Plan: Remix/2"), "Exit Plan Remix 2");
        assert_eq!(slug("???"), "Untitled");
    }

    #[test]
    fn loads_a_real_project_when_present() {
        let Some(docs) = std::env::var_os("USERPROFILE").map(|h| PathBuf::from(h).join("Documents/FilmCrafter/Exit Plan.filmcrafter")) else { return };
        if !docs.exists() { return; }
        let v = load_project_data(&docs).unwrap();
        assert_eq!(v["project"]["title"], "Exit Plan");
        assert!(v["song_map"]["peaks"].as_array().unwrap().len() == 2000);
        let shots: usize = v["production"]["scenes"].as_array().unwrap().iter()
            .map(|s| s["shots"].as_array().unwrap().len()).sum();
        assert_eq!(shots, 70);
        assert!(Path::new(v["song_path"].as_str().unwrap()).exists());
    }

    #[test]
    fn only_a_real_project_folder_is_accepted() {
        let base = std::env::temp_dir().join(format!("pf-projdir-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        assert!(project_dir(base.to_str().unwrap()).is_err(), "a folder without project.json is not a project");
        assert!(project_dir(base.join("nowhere").to_str().unwrap()).is_err(), "a folder that does not exist is not a project");
        assert!(project_dir("C:/Windows").is_err() && project_dir("/etc").is_err(), "system folders are not projects");
        fs::write(base.join("project.json"), "{}").unwrap();
        assert_eq!(project_dir(base.to_str().unwrap()).unwrap(), base);
        assert_eq!(project_dir(base.join("project.json").to_str().unwrap()).unwrap(), base, "a file inside a project names the project");
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn engine_python_exists() {
        let Some((_, py)) = dev_engine() else { return }; // CI / installed layouts have no dev venv
        assert!(py.exists(), "engine venv missing at {:?}", py);
    }
}

#[cfg(test)]
mod delivery_args_tests {
    use super::delivery_args;

    #[test]
    fn known_words_pass_and_nothing_else() {
        let a = delivery_args(Some("master"), Some("pcm24"), Some("blur"), Some(0.25)).unwrap();
        assert_eq!(a, ["--quality", "master", "--audio", "pcm24", "--fit", "blur", "--focus", "0.250"]);
        assert!(delivery_args(None, None, None, None).unwrap().is_empty());
        assert!(delivery_args(Some(""), Some(" "), None, None).unwrap().is_empty());
        for bad in [Some("huge"), Some("--force"), Some("small; calc")] {
            assert!(delivery_args(bad, None, None, None).is_err());
        }
        assert!(delivery_args(None, Some("mp3"), None, None).is_err());
        assert!(delivery_args(None, None, Some("stretch"), None).is_err());
        assert!(delivery_args(None, None, None, Some(1.5)).is_err());
        assert!(delivery_args(None, None, None, Some(f64::NAN)).is_err());
    }
}
