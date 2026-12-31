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

export const applyLightMode = () => { document.documentElement.dataset.light = lightOn() ? "on" : "off"; };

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
