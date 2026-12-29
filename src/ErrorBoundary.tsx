import { t } from "./i18n";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { noteProblem } from "./problemLog";

/** A screen that crashes never leaves a blank window: the project on disk is untouched (every change is saved as it happens,
 *  and backups exist), so offer to reload or go back Home, and show the details for a bug report. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("FilmCrafter crashed:", error, info.componentStack); noteProblem(`A screen crashed: ${error.name}: ${error.message}\n${error.stack ?? ""}`); }
  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <div className="crash" role="alert">
        <h1>{t("Something went wrong on this screen")}</h1>
        <p>{t("Your project is safe: everything is saved on disk as you work, and FilmCrafter keeps backups (File → Restore from Backup…). Reload to carry on where you were.")}</p>
        <div className="crash-actions">
          <button className="btn primary" onClick={() => location.reload()}>{t("Reload FilmCrafter")}</button>
          <button className="btn ghost" onClick={() => navigator.clipboard.writeText(`${e.name}: ${e.message}\n${e.stack ?? ""}`)}>{t("Copy error details")}</button>
        </div>
        <details><summary>{t("Details")}</summary><pre>{e.name}: {e.message}</pre></details>
      </div>
    );
  }
}
