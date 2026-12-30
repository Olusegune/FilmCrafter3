// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const settings = { python: "C:\\a b\\python.exe", engine: "C:\\a b\\engine", film: "C:\\My Films\\one", ready: true, desktop_config: "{ \"mcpServers\": {} }" };
const agentConnect = vi.fn(async () => settings);
vi.mock("../../api", () => ({ api: { agentConnect: (...a: unknown[]) => agentConnect(...(a as [])) }, errorText: String }));

import { AgentConnect, claudeCodeCommand, safeToPaste } from "../../AgentConnect";

afterEach(cleanup);
describe("connecting an AI program", () => {
  it("builds one command that starts the server on this film only, with the paths quoted", () => {
    const line = claudeCodeCommand(settings);
    expect(line).toContain('-- "C:\\a b\\python.exe" -m filmcrafter_engine.agenttools serve "C:\\My Films\\one"');
    expect(line).not.toContain("\n");
  });
  it("offers no shell line for a folder whose name could run something when pasted", () => {
    expect(safeToPaste(settings)).toBe(true);
    for (const film of ["/films/$(x)", "/films/`x`", '/films/a"b']) expect(safeToPaste({ ...settings, film })).toBe(false);
  });
  it("asks for the settings only when opened, then shows them", async () => {
    render(<AgentConnect dir="C:/films/one/render" />);
    expect(agentConnect).not.toHaveBeenCalled();
    const box = screen.getByText("Connect an AI program (Claude and others)").closest("details")!;
    box.open = true; fireEvent(box, new Event("toggle"));
    expect(await screen.findByText("Claude Code")).toBeTruthy();
    expect(agentConnect).toHaveBeenCalledWith("C:/films/one");
  });
});
