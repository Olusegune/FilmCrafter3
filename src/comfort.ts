/** Higher contrast: brighter secondary text, stronger lines and a clearer focus ring. Remembered on this computer; nothing about a film changes. */
const KEY = "pf-contrast";
export const highContrast = (): boolean => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export function applyContrast(on = highContrast()) { document.documentElement.classList.toggle("hc", on); }
export function setHighContrast(on: boolean) { try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* optional */ } applyContrast(on); }
