import { describe, expect, it } from "vitest";
import { keyText } from "../platform";

describe("shortcut wording", () => {
  it("is written the Mac way on a Mac and left alone elsewhere", () => {
    expect(keyText("Undo (Ctrl+Z, or Ctrl+Shift+Z)", true)).toBe("Undo (⌘Z, or ⌘⇧Z)");
    expect(keyText("Ctrl K", true)).toBe("⌘K");
    expect(keyText("Ctrl+K", false)).toBe("Ctrl+K");
  });
});
