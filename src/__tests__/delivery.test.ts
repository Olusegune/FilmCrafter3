import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PLATFORMS, QUALITIES, SOUNDS, deliveryEstimate, frameSize, platformPreset, sizeWords } from "../delivery";
import { EXPORT_FORMATS } from "../exportFormats";
import { platformNote } from "../Export";

const py = readFileSync("analysis/filmcrafter_engine/deliver.py", "utf8");
const rs = readFileSync("src-tauri/src/lib.rs", "utf8");

describe("delivery choices", () => {
  it("offers the four qualities and five sounds the engine knows, in order", () => {
    expect(QUALITIES.map((q) => q.id)).toEqual(["small", "medium", "large", "master"]);
    expect(SOUNDS.map((s) => s.id)).toEqual(["aac128", "aac192", "aac256", "aac320", "pcm24"]);
    expect(QUALITIES.find((q) => q.id === "large")!.sameAsFilm).toBe(true);
    expect(QUALITIES.find((q) => q.id === "master")!.video).toBe("ProRes 422 HQ");
  });

  it("lets the app pass only those words to the engine (the Rust side checks the same lists)", () => {
    expect(rs).toContain(`&["small", "medium", "large", "master"]`);
    expect(rs).toContain(`&["aac128", "aac192", "aac256", "aac320", "pcm24"]`);
    expect(rs).toContain(`&["fill", "blur"]`);
  });

  it("gives every place a shape the export has, and a note", () => {
    const ids = new Set(EXPORT_FORMATS.map((f) => f.id));
    expect(PLATFORMS.map((p) => p.id)).toEqual(expect.arrayContaining(["youtube", "youtube_shorts", "tiktok", "reels", "instagram_feed", "facebook", "cinematic", "presentation", "post"]));
    for (const p of PLATFORMS) {
      expect(ids.has(platformPreset(p.preset, "youtube")), p.id).toBe(true);
      expect(p.note.length, p.id).toBeGreaterThan(10);
    }
  });

  it("follows the film's shape the way the engine does", () => {
    expect(platformPreset("natural", "ultratall")).toBe("ultratall");
    expect(platformPreset("natural16", "vertical")).toBe("youtube");
    expect(platformPreset("natural16", "cinema")).toBe("cinema");
    expect(platformPreset("vertical", "cinema")).toBe("vertical");
    expect(py).toContain(`WIDE = ("youtube", "widescreen", "cinema", "standard")`);
  });

  it("always reminds you to check a site's rules, once", () => {
    for (const p of PLATFORMS) {
      const n = platformNote(p.id);
      expect(n.match(/check/gi)?.length, p.id).toBe(1);
    }
  });

  it("estimates a range that grows with quality, and puts lossless sound in a .mov", () => {
    const sizes = QUALITIES.map((q) => deliveryEstimate(1920, 1080, 180, q.id));
    expect(sizes.map((s) => s.high)).toEqual([...sizes.map((s) => s.high)].sort((a, b) => a - b));
    for (const s of sizes) expect(s.low).toBeLessThan(s.high);
    expect(sizes[3].container).toBe("mov");
    expect(deliveryEstimate(1920, 1080, 180, "small", "pcm24").container).toBe("mov");
    expect(deliveryEstimate(1920, 1080, 180, "large").sameAsFilm).toBe(true);
    expect(deliveryEstimate(1920, 1080, 180, "large", "aac128").sameAsFilm).toBe(false);   // another sound: a second file is made
    expect(deliveryEstimate(1920, 1080, 0, "medium").high).toBe(0);
  });

  it("matches the engine's sums (deliver.estimate) for one case worked by hand", () => {
    // 1920×1080×24×60 px × 0.12 bits + 192 kbps × 60 s, in megabytes
    const e = deliveryEstimate(1920, 1080, 60, "medium");
    expect(e.high).toBeCloseTo((1920 * 1080 * 24 * 60 * 0.12 + 192000 * 60) / 8 / 1e6, 6);
  });

  it("reads the frame sizes from the formats, and says sizes in words", () => {
    expect(frameSize("vertical")).toEqual({ w: 1080, h: 1920 });
    expect(frameSize("nope")).toEqual({ w: 1920, h: 1080 });
    expect(sizeWords(5.25)).toBe("5.3 MB");
    expect(sizeWords(186)).toBe("186 MB");
    expect(sizeWords(3600)).toBe("3.6 GB");
  });
});
