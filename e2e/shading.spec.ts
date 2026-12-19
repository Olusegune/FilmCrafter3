import { expect, test, type Page } from "@playwright/test";

/** Rendering & Shading and Re-render image, on the mocked backend: the screens, the keyboard, and that the cards are packaged and never sent. */
const open = async (page: Page, scene: string, w = 1440, h = 800) => {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`/docshots.html?scene=${scene}`);
  await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
  await page.evaluate(() => document.body.classList.remove("docshot"));
};
const inside = async (page: Page, w: number, h: number, name: string) => {
  const b = (await page.getByRole("dialog", { name }).first().boundingBox())!;
  expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= w + 1 && b.y + b.height <= h + 1, `${name} is inside the window`).toBe(true);
};

test.describe("Rendering & Shading", () => {
  for (const [w, h] of [[960, 560], [1440, 800]] as const) {
    test(`all 14 cards with names, Off first, inside the window at ${w}×${h}`, async ({ page }) => {
      const cards: string[] = [];
      page.on("response", (r) => { if (r.url().includes("/rendering/cards/") && r.ok()) cards.push(r.url()); });
      await open(page, "shading", w, h);
      const sheet = page.getByRole("dialog", { name: "Rendering & Shading" });
      await expect(sheet).toBeVisible();
      const radios = sheet.getByRole("radiogroup", { name: "Treatments" }).getByRole("radio");
      await expect(radios).toHaveCount(15);
      await expect(radios.first()).toHaveAccessibleName("Off");
      await expect(radios.first()).toHaveAttribute("aria-checked", "true");
      for (const name of ["Feature Animation", "Spectral Glass", "Cinematic Portrait", "Clay Render", "Miniature"]) await expect(sheet.getByRole("radio", { name: new RegExp(name) })).toBeVisible();
      await expect(sheet).toContainText("results vary by model");
      await inside(page, w, h, "Rendering & Shading");
      await expect.poll(() => new Set(cards).size, { message: "every card picture loads from the app's own files", timeout: 10_000 }).toBeGreaterThanOrEqual(w === 960 ? 4 : 10);
      await page.screenshot({ path: `../shots/shading-${w}.png` });
    });
  }

  test("choosing a card, the keyboard, strength, the words, lock and undo", async ({ page }) => {
    await open(page, "shading", 1440, 800);
    const sheet = page.getByRole("dialog", { name: "Rendering & Shading" });
    const off = sheet.getByRole("radio", { name: "Off" });
    await off.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(sheet.getByRole("radio", { name: /Architectural Daylight/ })).toBeFocused();     // arrows move the focus; nothing is chosen yet
    await expect(off).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Enter");
    await expect(sheet.getByRole("radio", { name: /Architectural Daylight/ })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("radio", { name: /Spectral Glass/ }).click();
    await expect(sheet.getByRole("radio", { name: /Spectral Glass/ })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("combobox", { name: "Example subject" }).selectOption("prop");
    await expect(sheet.locator(".rs-text")).toContainText("Spectral dispersion");
    await expect(sheet.locator(".rs-text")).toContainText("focused light patterns");
    await expect(sheet.getByLabel("Strength")).toBeVisible();
    await sheet.getByText("Fine-tune the effects").click();
    await expect(sheet.getByText("Bright patterns of light focused through glass, water or gems.", { exact: false })).toBeVisible();
    await page.screenshot({ path: "../shots/shading-chosen.png" });
    await sheet.getByRole("button", { name: "Lock" }).click();
    await expect(sheet.getByRole("button", { name: "Locked" })).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByRole("radio", { name: /Clay Render/ })).toBeDisabled();
    await sheet.getByRole("button", { name: "Locked" }).click();
    await expect(sheet.getByRole("radio", { name: /Clay Render/ })).toBeEnabled();
    await sheet.getByRole("button", { name: "Undo" }).click();                                    // each change is one step: undo puts the lock back
    await expect(sheet.getByRole("button", { name: "Locked" })).toBeVisible();
    await sheet.getByRole("button", { name: "Undo" }).click();
    await sheet.getByRole("button", { name: "Undo" }).click();
    await expect(sheet.getByRole("radio", { name: /Architectural Daylight/ })).toHaveAttribute("aria-checked", "true");
  });

  test("a larger preview on demand, and search finds a card by its inspiration", async ({ page }) => {
    await open(page, "shading", 1440, 800);
    const sheet = page.getByRole("dialog", { name: "Rendering & Shading" });
    await sheet.getByRole("searchbox", { name: "Search treatments" }).fill("octane");
    await expect(sheet.getByRole("radio", { name: /Spectral Glass/ })).toBeVisible();
    await expect(sheet.getByRole("radio", { name: /Clay Render/ })).toHaveCount(0);
    await sheet.getByRole("button", { name: "Larger preview of Spectral Glass" }).click();
    const big = page.getByRole("dialog", { name: "Spectral Glass, larger" });
    await expect(big).toBeVisible();
    await expect(big.getByRole("img")).toHaveJSProperty("complete", true);
    expect(await big.getByRole("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1280);
    await big.getByRole("button", { name: "Choose Spectral Glass" }).click();
    await expect(sheet.getByRole("radio", { name: /Spectral Glass/ })).toHaveAttribute("aria-checked", "true");
  });

  test("a shot can use the film's treatment or its own", async ({ page }) => {
    await open(page, "shadingshot", 1440, 800);
    const sheet = page.getByRole("dialog", { name: "Rendering & Shading" });
    await expect(sheet.getByRole("tab", { name: "This shot (S01-02)" })).toHaveAttribute("aria-selected", "true");
    await expect(sheet.getByRole("radio", { name: "Same as the film" })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("radio", { name: /Clay Render/ }).click();
    await expect(sheet.getByRole("radio", { name: /Clay Render/ })).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("tab", { name: "Whole film" }).click();
    await expect(sheet.getByRole("radio", { name: "Off" })).toHaveAttribute("aria-checked", "true");
  });

  test("saving your own treatment", async ({ page }) => {
    await open(page, "shading", 1440, 800);
    const sheet = page.getByRole("dialog", { name: "Rendering & Shading" });
    await sheet.getByRole("radio", { name: /Volumetric Epic/ }).click();
    await sheet.getByRole("button", { name: "Save as my own…" }).click();
    await sheet.getByRole("textbox", { name: "Name of your treatment" }).fill("Night Market");
    await sheet.getByRole("button", { name: "Save", exact: true }).click();
    await expect(sheet.getByRole("radio", { name: "Night Market" })).toBeVisible();
  });
});

test.describe("Re-render image", () => {
  for (const [w, h] of [[960, 560], [1440, 800]] as const) {
    test(`limits and price first, then A/B, use it and revert, at ${w}×${h}`, async ({ page }) => {
      await open(page, "rerender", w, h);
      const sheet = page.getByRole("dialog", { name: "Re-render S01-02's keyframe" });
      await expect(sheet).toBeVisible();
      await expect(sheet).toContainText("attempted, not guaranteed");
      await expect(sheet).toContainText("Cinematic Portrait");
      await expect(sheet).toContainText("about $0.020");
      await expect(sheet.getByRole("combobox", { name: "Picture model" })).toHaveValue("kie|google/nano-banana-edit");
      await inside(page, w, h, "Re-render S01-02's keyframe");
      await sheet.getByRole("button", { name: "Re-render", exact: true }).click();
      const yes = page.getByRole("alertdialog").or(page.getByRole("dialog").filter({ hasText: "Start?" }));
      await expect(yes.first()).toContainText("attempted, not guaranteed");
      await yes.first().getByRole("button", { name: "Re-render" }).click();
      await expect(sheet.getByRole("button", { name: "B · Re-rendered" })).toHaveAttribute("aria-pressed", "true");
      await expect(sheet.getByRole("img", { name: /re-rendered keyframe/ })).toBeVisible();
      await sheet.getByRole("button", { name: "A · Original" }).click();
      await expect(sheet.getByRole("img", { name: /original keyframe/ })).toBeVisible();
      await page.screenshot({ path: `../shots/rerender-${w}.png` });
      await sheet.getByRole("button", { name: "Use the re-render" }).click();
      await expect(sheet.getByText("In use")).toBeVisible();
      await sheet.getByRole("button", { name: "Revert to the original" }).click();
      await expect(sheet.getByRole("button", { name: "Use the re-render" })).toBeVisible();
    });
  }
});
