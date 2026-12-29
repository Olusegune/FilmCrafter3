import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { levelWords, rhythmHeight } from "../pacingWords";
import { plain } from "./unwrapped";

describe("the pacing screen", () => {
  it("names the levels plainly and sizes the bars by length", () => {
    expect([levelWords("fix"), levelWords("look"), levelWords("note")]).toEqual(["Fix", "Look", "Note"]);
    expect(rhythmHeight(6, 6)).toBe(100);
    expect(rhythmHeight(3, 6)).toBe(50);
    expect(rhythmHeight(0.1, 6)).toBe(8);                  // never so short it cannot be clicked
    expect(rhythmHeight(5, 0)).toBeGreaterThan(0);
  });
  const t = plain(readFileSync("src/PacingSheet.tsx", "utf8"));
  it("only reads: nothing paid, nothing sent, nothing changed", () => {
    expect(t).toMatch(/filmPacing/);
    expect(t).not.toMatch(/queueRender|\.generate\(|castVoice|audioGen|api\.shots\(|confirmed:\s*true|fetch\(/);
  });
  it("a finding takes you to its shot, and the screen is on the Shots screen", () => {
    expect(t).toMatch(/Go to \{shot\}/);
    expect(plain(readFileSync("src/ShotLab.tsx", "utf8"))).toMatch(/Pacing…/);
  });
});

describe("the composition guide", () => {
  const t = plain(readFileSync("src/CompositionGuide.tsx", "utf8"));
  it("draws the thirds and the points, and has a film-wide switch", () => {
    expect(t).toMatch(/divided into thirds/);
    expect(t).toMatch(/Ask for this composition when pictures and video are made/);
    expect(t).toMatch(/filmComposition\("set"/);
  });
  it("sits in the Camera tab and the pictures can show a thirds grid", () => {
    expect(plain(readFileSync("src/ShotLab.tsx", "utf8"))).toMatch(/<CompositionGuide /);
    expect(plain(readFileSync("src/MakeFilm.tsx", "utf8"))).toMatch(/Thirds grid/);
    expect(readFileSync("src/film.css", "utf8")).toMatch(/\.mk\.thirds \.mk-pic::after/);
  });
  it("never starts paid work", () => expect(t).not.toMatch(/queueRender|\.generate\(|castVoice|audioGen|confirmed:\s*true/));
});

describe("the sound plan", () => {
  const t = plain(readFileSync("src/SoundPlan.tsx", "utf8"));
  it("spends nothing: it reads, and changes only a shot's own setting when asked", () => {
    expect(t).toMatch(/filmAudioPlan/);
    expect(t).not.toMatch(/queueRender|\.generate\(|castVoice|audioGen|confirmed:\s*true|fetch\(/);
    expect(t).toMatch(/Mark \{toApply\} voice-over shot/);
  });
  it("is reached from the Shots screen and a row goes to its shot", () => {
    expect(plain(readFileSync("src/ShotLab.tsx", "utf8"))).toMatch(/Sound plan…/);
    expect(t).toMatch(/Go to \{shot\}/);
  });
});

describe("hiding the asset pictures", () => {
  it("is one remembered choice every panel follows, and it only changes what is drawn", () => {
    const p = plain(readFileSync("src/sheetsPref.ts", "utf8"));
    expect(p).toMatch(/pf-hide-sheets/);
    expect(p).toMatch(/addEventListener\(EVENT/);
    for (const f of ["src/GivenToModel.tsx", "src/ShotRefs.tsx"]) {
      const s = plain(readFileSync(f, "utf8"));
      expect(s).toMatch(/useSheetsShown\(\)/);
      expect(s).toMatch(/Hide pictures/);
    }
  });
});

describe("the next step and the readiness list", () => {
  const sheet = plain(readFileSync("src/ReadinessSheet.tsx", "utf8"));
  const bar = plain(readFileSync("src/NextStep.tsx", "utf8"));
  it("only reads, and the one thing it changes is a shot's length, which can be put back", () => {
    expect(sheet).toMatch(/filmReadiness/);
    expect(sheet).not.toMatch(/queueRender|\.generate\(|castVoice|audioGen|confirmed:\s*true|fetch\(/);
    expect(sheet).toMatch(/generation: \{ duration: seconds \}/);
    expect(sheet).toMatch(/Put it back to/);
  });
  it("is one slim line in the film's header area, with the whole list behind it", () => {
    expect(bar).toMatch(/aria-label="The next step"/);
    expect(bar).toMatch(/ReadinessSheet/);
    expect(plain(readFileSync("src/FilmView.tsx", "utf8"))).toMatch(/<NextStep dir=\{dir\}/);
  });
  it("a step that costs money goes to the place where the price is shown, never makes anything itself", () => {
    expect(bar).not.toMatch(/queueRender|\.generate\(|castVoice|audioGen|confirmed:\s*true/);
  });
});
