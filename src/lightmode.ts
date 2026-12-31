// Light mode: calmer screens for modest computers. "auto" decides from the computer's memory and processor; the person can always choose.
import { invoke } from "@tauri-apps/api/core";

export type LightChoice = "auto" | "on" | "off";
export type Machine = { memoryGb: number; cores: number };

const CHOICE = "fc-light-mode", SEEN = "fc-machine";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* the choice lasts until the app closes */ } };

/** A laptop with 8 GB of memory (which reports a little under 8) or four or fewer processor threads. Unknown numbers never count against it. */
export const isModest = (m: Machine) => (m.memoryGb > 0 && m.memoryGb < 12) || (m.cores > 0 && m.cores <= 4);

export const lightChoice = (): LightChoice => { const v = get(CHOICE); return v === "on" || v === "off" ? v : "auto"; };

const remembered = (): Machine | null => { try { return JSON.parse(get(SEEN) ?? "null") as Machine | null; } catch { return null; } };

export const lightOn = (): boolean => {
  const c = lightChoice();
  if (c !== "auto") return c === "on";
  const m = remembered();
  return !!m && isModest(m);
};

const HW = "pf-hw-export";
export const hwChoice = (): LightChoice => { const v = get(HW); return v === "on" || v === "off" ? v : "auto"; };
export const setHwChoice = (c: LightChoice) => put(HW, c);
/** Export with the computer's video chip: by choice, and automatically whenever Light mode is on. The engine still checks that the chip works. */
export const hwExportOn = (): boolean => { const c = hwChoice(); return c === "auto" ? lightOn() : c === "on"; };

export const applyLightMode = () => {
  const on = lightOn();
  document.documentElement.dataset.light = on ? "on" : "off";
  // the engine also takes lighter settings (transcription); outside the app there is nobody to tell
  try { void Promise.resolve(invoke("set_light_mode", { on })).catch(() => {}); } catch { /* a browser */ }
};

export function setLightChoice(c: LightChoice): void { put(CHOICE, c); applyLightMode(); }

/** Ask the app what this computer has, remember it for the next start, and apply. Outside the app (a browser) nothing is known. */
export async function detectMachine(): Promise<Machine | null> {
  try {
    const m = await invoke<Machine>("machine_info");
    put(SEEN, JSON.stringify(m));
    applyLightMode();
    return m;
  } catch {
    return remembered();
  }
}
