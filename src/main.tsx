import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./ErrorBoundary";
import { applyScale } from "./uiScale";
import { applyLightMode, detectMachine } from "./lightmode";
import "./focus.css";
import "./light.css";
import "./polish.css";             // the rhythm of every sheet: space, quiet status, one loud action
import "./film.css";               // the story-first Home, New film and the story workspace
import "./corners.css";
import "./ui-system.css";            // after everything: one set of controls, one focus ring            // last, so that it has the final word on corners
import "./refine.css";               // the refinement layer: depth, light and motion over the same look
import { applyContrast } from "./comfort";
import { watchProblems } from "./problemLog";
import { language } from "./i18n";
applyContrast();
watchProblems();
document.documentElement.lang = language();          // lets Windows pick the right letters for Korean and Chinese

applyLightMode();
void detectMachine();

async function boot() {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("mock")) {
    await (await import("./devmock")).installMock();
  }
  await applyScale();   // big screens and TVs: scale the interface before the first paint
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <ErrorBoundary><App /></ErrorBoundary>
    </React.StrictMode>,
  );
}
boot();
