import { getCurrentWindow, UserAttentionType } from "@tauri-apps/api/window";

/** Long work has ended while the person was elsewhere: flash the taskbar (Dock on a Mac) and say so in the window's title until they are back. Does nothing if they are looking. */
export function tellWhenAway(message: string) {
  if (typeof document === "undefined" || document.hasFocus()) return;
  const before = document.title.replace(/^● .*? · /, "");
  document.title = `● ${message} · ${before}`;
  const back = () => { document.title = before; window.removeEventListener("focus", back); };
  window.addEventListener("focus", back);
  try { void getCurrentWindow().requestUserAttention(UserAttentionType.Informational).catch(() => {}); } catch { /* not in the app */ }
}
