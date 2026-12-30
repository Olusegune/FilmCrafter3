import { t } from "./i18n";
import { useState } from "react";
import { api, errorText, type AgentConnect as Settings } from "./api";
import { filmDirOfRender, isRenderDir } from "./filmPaths";

/** The shell command that adds this film to Claude Code (one line, quoted for the person's shell). */
export const claudeCodeCommand = (c: Settings) =>
  `claude mcp add filmcrafter --env PYTHONPATH="${c.engine}" -- "${c.python}" -m filmcrafter_engine.agenttools serve "${c.film}" --actor agent:claude`;

/** A folder name holding a quote, $ or backtick could run something when the line is pasted into a shell: no one-line command is offered for it. */
export const safeToPaste = (c: Settings) => ![c.python, c.engine, c.film].some((p) => /["$`]/.test(p));

/** How to let an AI program (anything that speaks MCP) work on this film. Nothing here changes the film: the program can only look and suggest. */
export function AgentConnect({ dir }: { dir: string }) {
  const film = isRenderDir(dir) ? filmDirOfRender(dir) : "";
  const [c, setC] = useState<Settings | null>(null);
  const [note, setNote] = useState("");
  if (!film) return null;
  const load = () => { if (!c) api.agentConnect(film).then(setC).catch((e) => setNote(errorText(e))); };
  const copy = (text: string) => { navigator.clipboard?.writeText(text).then(() => setNote(t("Copied.")), () => setNote(t("Copy failed; select the text and copy it."))); };
  return (
    <details className="agent-connect" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
      <summary>{t("Connect an AI program (Claude and others)")}</summary>
      <p className="dim">{t("A program connected here can read this film's story, shots, cut and spending limits, and suggest changes. It cannot change the film, render or spend money: every suggestion waits here for your Approve.")}</p>
      {c && !c.ready && <p className="error-text">{t("The engine was not found on this computer, so nothing can be connected yet.")}</p>}
      {c?.ready && <>
        <h4>Claude Desktop</h4>
        <p className="dim">{t("Settings → Developer → Edit Config. Add this inside mcpServers (or use the whole block if there is none), save, and restart Claude.")}</p>
        <pre tabIndex={0}>{c.desktop_config}</pre>
        <button type="button" className="btn small" onClick={() => copy(c.desktop_config)}>{t("Copy the settings")}</button>
        {safeToPaste(c) && <>
          <h4>Claude Code</h4>
          <pre tabIndex={0}>{claudeCodeCommand(c)}</pre>
          <button type="button" className="btn small" onClick={() => copy(claudeCodeCommand(c))}>{t("Copy the command")}</button>
        </>}
        <p className="dim">{t("Connect only a program you trust with your script: whatever it reads goes to that program's AI model.")}</p>
      </>}
      {note && <p className="dim" role="status">{note}</p>}
    </details>
  );
}
