/** The last few things that went wrong in the window, kept on this computer only. Nothing is ever sent: the person can read the report and copy it if they want to share it. */
export type Problem = { at: number; what: string };
const KEY = "pf-problems", KEEP = 25;

export const problems = (): Problem[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export const clearProblems = () => { try { localStorage.removeItem(KEY); } catch { /* optional */ } };

/** Anything that looks like a key or token is blanked, and a person's folder name is removed from paths. Pure, so it can be tested. */
export function scrub(text: string): string {
  return text
    .replace(/\b(sk|key|token|bearer|AIza)[-_A-Za-z0-9.:= ]{12,}/gi, "$1…[removed]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[removed]")
    .replace(/([\\/](?:Users|home)[\\/])[^\\/\s"']+/g, "$1[you]")
    .slice(0, 1200);
}

export function noteProblem(what: string, at = Date.now()) {
  try { localStorage.setItem(KEY, JSON.stringify([...problems(), { at, what: scrub(what) }].slice(-KEEP))); } catch { /* storage can be blocked */ }
}

export function report(version: string, list = problems()): string {
  const lines = list.map((p) => `${new Date(p.at).toISOString()}  ${p.what}`);
  return [`FilmCrafter ${version}`, navigator.userAgent, "", lines.length ? lines.join("\n") : "No problems recorded."].join("\n");
}

export function watchProblems() {
  window.addEventListener("error", (e) => noteProblem(`${e.message} (${e.filename?.split("/").pop() ?? ""}:${e.lineno ?? 0})`));
  window.addEventListener("unhandledrejection", (e) => noteProblem(`Unhandled: ${String((e.reason as Error)?.stack ?? e.reason)}`));
}
