# PR 6b - Typed agent tools (read and propose only)

`analysis/filmcrafter_engine/agenttools.py`, `src/AgentProposals.tsx` (in Agent Studio), Tauri command `agent_proposals`. Tests: `test_agenttools.py` (29), `agentproposals.dom.test.tsx` (5).

## Design (adapted from Pulseframe `agentapi.py`, deliberately narrower)
- Tools: six read, four propose. **No** apply/write mode, render, spend, agreement, reservation, delete, export or path argument. Pulseframe has a `write`/apply mode, spend proposals and HTTP transport; none of those are ported.
- MCP over stdio only, fixed to one film at start. No network listener.
- Arguments checked against strict schemas; agent text is stored and shown, never executed.
- Proposals carry a basis hash; approval is refused as stale if it changed. Approval needs `confirmed: true` and is only reachable from the person's side (app button or CLI), not from any tool.
- Applied through existing `shots.set_fields`, `coverage.accept`, `editing.edit`.

## Limits
- The approval gate is an engine flag behind a Tauri command, not a spend token: a program that can already run the engine could call `apply`. An MCP client limited to the tools cannot.
- No spend proposals yet; supervised batches (6c) will add them on top of the agreement.
- Read tools expose the script, shots and spending figures to the agent's model. Using this is a privacy choice.
- Not tried with a real MCP client; the protocol is tested in-process. The installed app has no packaged command to start the server.
- Cut proposals are refused until the film has a synced render project.
- Panel refreshes on window focus, not live. Not seen in the running app.
