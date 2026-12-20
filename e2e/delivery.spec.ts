import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Phase 3, delivery, on the screenshot harness (a made-up film held in memory; the export is a stand-in that returns at once). Nothing is rendered, sent or charged.
const open = async (page: Page, scene = "exportsheet") => {
  await page.goto(`/docshots.html?scene=${scene}`);
  await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
  await page.evaluate(() => document.body.classList.remove("docshot"));       // the sheet as the app shows it: its own scroll, the Export bar fixed at the bottom
  await expect(page.getByRole("button", { name: "Export video" })).toBeVisible();
};
const sent = (page: Page) => page.evaluate(() => (window as unknown as { __lastExport?: Record<string, unknown> }).__lastExport);
const step = (page: Page, name: string) => page.getByRole("tab", { name: new RegExp(name) }).click();

test.describe("delivery in the Export sheet", () => {
  test("three steps, with the film's own shape and Large chosen, and the sheet says what the file will be before Export", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("tab")).toHaveText([/Shape/, /Quality and sound/, /Extras/]);
    await expect(page.getByRole("tab", { name: /Shape/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("radio", { name: /YouTube/ })).toHaveAttribute("aria-checked", "true");
    const will = page.getByRole("status", { name: "What the file will be" });
    await expect(will).toContainText("1920×1080, 24 fps, H.264, AAC 320 kbps, .mp4");
    await expect(will).toContainText(/about \d+ MB to \d+ MB/);
    await expect(will).toContainText("The film itself, as it is made.");
  });

  test("Made for TikTok sets the vertical shape and Medium, says to check the site's rules, and offers crop or blur", async ({ page }) => {
    await open(page);
    await page.getByRole("combobox", { name: "Made for" }).selectOption("tiktok");
    await expect(page.getByRole("radio", { name: /TikTok \/ Reels/ })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText(/Check TikTok's current length and size limits/)).toBeVisible();
    await expect(page.getByRole("status", { name: "What the file will be" })).toContainText("1080×1920, 24 fps, H.264, AAC 192 kbps");
    await expect(page.getByRole("status", { name: "What the file will be" })).toContainText("a Medium file is written beside it; nothing is replaced");
    const fit = page.getByRole("radiogroup", { name: "How the picture fits" });
    await expect(fit.getByRole("radio", { name: /Crop to fill/ })).toBeChecked();
    await expect(page.getByRole("slider", { name: "Where the crop sits, left to right" })).toBeVisible();
    await expect(page.getByText(/Presets › Vertical version keeps its own choice/)).toBeVisible();
    await fit.getByRole("radio", { name: /Keep the whole picture/ }).check();
    await expect(page.getByRole("slider", { name: "Where the crop sits, left to right" })).toHaveCount(0);
    await page.getByRole("button", { name: "Export video" }).click();
    await expect(page.getByRole("status", { name: "What was made" })).toBeVisible();
    expect(await sent(page)).toMatchObject({ preset: "vertical", quality: "medium", audio: null, fit: "blur" });
  });

  test("the crop's position is sent with the export", async ({ page }) => {
    await open(page);
    await page.getByRole("radio", { name: /Square/ }).click();
    await page.getByRole("slider", { name: "Where the crop sits, left to right" }).fill("0.2");
    await expect(page.locator(".exp-focus")).toContainText("left");
    await page.getByRole("button", { name: "Export video" }).click();
    await expect(page.locator(".export-ready")).toBeVisible();
    expect(await sent(page)).toMatchObject({ preset: "square", quality: "large", fit: "fill", focus: 0.2 });
  });

  test("Master with its own sound says ProRes and lossless in a .mov before, and what the file really holds after", async ({ page }) => {
    await open(page);
    await step(page, "Quality and sound");
    await page.getByRole("radio", { name: /^Master/ }).click();
    await expect(page.getByRole("combobox", { name: "Sound quality" })).toContainText("As the quality: Lossless (24-bit PCM)");
    await expect(page.getByRole("status", { name: "What the file will be" })).toContainText("ProRes 422 HQ, Lossless (24-bit PCM), .mov");
    await expect(page.getByText(/nothing here levels or squeezes the dialogue or music/)).toBeVisible();
    await page.getByRole("button", { name: "Export video" }).click();
    const made = page.getByRole("status", { name: "What was made" });
    await expect(made).toContainText("Master file made beside the film.");
    await expect(made).toContainText("Read back from the file: 1920×1080, prores, pcm_s24le 48 kHz, .mov");
    await expect(made).toContainText("sound from the film's sound mix");
    await expect(made.getByRole("button", { name: "Show the Master file in its folder" })).toBeVisible();
    expect(await sent(page)).toMatchObject({ quality: "master", audio: null });
  });

  test("the sound is its own choice: a smaller picture can keep lossless sound, which then goes in a .mov", async ({ page }) => {
    await open(page);
    await step(page, "Quality and sound");
    await page.getByRole("radio", { name: /^Small/ }).click();
    await page.getByRole("combobox", { name: "Sound quality" }).selectOption("pcm24");
    await expect(page.getByRole("status", { name: "What the file will be" })).toContainText("H.264, Lossless (24-bit PCM), .mov");
    await page.getByRole("button", { name: "Export video" }).click();
    await expect(page.locator(".export-ready")).toBeVisible();
    expect(await sent(page)).toMatchObject({ quality: "small", audio: "pcm24" });
  });

  test("your last film stays at the top with Show in folder and the editors, until a new one is made", async ({ page }) => {
    await open(page);
    const last = page.getByRole("group", { name: "Your last film" });
    await expect(last).toContainText("Last Train - YouTube - 2026-11-04 1740.mp4");
    await expect(last).toContainText("also Master.mov");
    for (const b of ["Show in folder", "Send to Premiere Pro", "Send to DaVinci Resolve"]) await expect(last.getByRole("button", { name: b })).toBeVisible();
    await page.getByRole("button", { name: "Export video" }).click();
    await expect(page.locator(".export-ready")).toBeVisible();
    await expect(last).toHaveCount(0);
    await open(page, "exportdraft");
    await expect(page.getByRole("group", { name: "Your last film" })).toHaveCount(0);          // a film with none made yet shows none
  });

  test("Extras holds captions, on-screen text and the phone copy, which is made after the film", async ({ page }) => {
    await open(page);
    await step(page, "Extras");
    const phone = page.getByRole("checkbox", { name: /Also make a vertical copy for phones/ });
    await phone.check();
    await page.getByRole("button", { name: "Export video" }).click();
    await expect(page.locator(".export-extra")).toContainText("The vertical version is ready — 1080×1920");
    expect(await sent(page)).toMatchObject({ preset: "vertical" });                             // the last call was the phone copy
  });

  for (const [w, h] of [[960, 560], [1440, 900]] as const) {
    test(`at ${w}x${h} the Export button and what the file will be stay in view on every step`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page);
      for (const s of ["Shape", "Quality and sound", "Extras"]) {
        await step(page, s);
        await page.locator(".sheet").evaluate((el) => { el.scrollTop = el.scrollHeight; });
        for (const loc of [page.getByRole("button", { name: "Export video" }), page.getByRole("status", { name: "What the file will be" })]) {
          const b = await loc.boundingBox();
          expect(b && b.y >= 0 && b.y + b.height <= h, `${s}`).toBe(true);
        }
      }
    });
  }

  test("each step has no accessibility violations", async ({ page }) => {
    await open(page);
    for (const s of ["Shape", "Quality and sound", "Extras"]) {
      await step(page, s);
      await page.waitForTimeout(200);
      const r = await new AxeBuilder({ page }).include(".sheet").withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${s} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    }
  });
});
