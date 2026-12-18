import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { ask } from "../ask";
import { offerRecovery } from "../recover";

vi.mock("../ask", () => ({ ask: vi.fn() }));
vi.mock("../api", () => ({ api: { recoverFilm: vi.fn() } }));

const recover = vi.mocked(api.recoverFilm);

describe("offering to put back a film that lost its main file", () => {
  beforeEach(() => { vi.mocked(ask).mockReset(); recover.mockReset(); });

  it("says nothing when there is no whole backup", async () => {
    recover.mockResolvedValue({ available: false });
    expect(await offerRecovery("C:/x/My Film.filmcrafter")).toBe(false);
    expect(ask).not.toHaveBeenCalled();
  });

  it("says nothing when the check itself fails", async () => {
    recover.mockRejectedValue(new Error("engine not ready"));
    expect(await offerRecovery("C:/x")).toBe(false);
    expect(ask).not.toHaveBeenCalled();
  });

  it("asks in plain words and changes nothing unless the person says yes", async () => {
    recover.mockResolvedValue({ available: true, at: 1797111000, files: 3 });
    vi.mocked(ask).mockResolvedValue(false);
    expect(await offerRecovery("C:/x/My Film.filmcrafter")).toBe(false);
    const [message, opts] = vi.mocked(ask).mock.calls[0];
    expect(message).toMatch(/^Put this film back from its backup\?/);
    expect(message).toContain("3 missing files");
    expect(message).toContain("Nothing that is in the folder now is overwritten");
    expect(message).toContain("not sent");
    expect(opts).toEqual({ ok: "Put it back" });
    expect(recover).toHaveBeenCalledTimes(1);
    expect(recover).toHaveBeenCalledWith("C:/x/My Film.filmcrafter", false);
  });

  it("puts it back after a yes", async () => {
    recover.mockResolvedValue({ available: true, at: 1797111000, files: 1 });
    vi.mocked(ask).mockResolvedValue(true);
    expect(await offerRecovery("C:/x")).toBe(true);
    expect(vi.mocked(ask).mock.calls[0][0]).toContain("1 missing file.");
    expect(recover).toHaveBeenLastCalledWith("C:/x", true);
  });
});
