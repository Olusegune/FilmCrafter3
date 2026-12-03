import { expect, test } from "@playwright/test";

const open = async (page: import("@playwright/test").Page, width = 1440) => {
  await page.route(/\/(f1|render)\/s\d\.png$/, (r) => r.fulfill({ path: "src/docshots/img/s1.png" }));
  await page.setViewportSize({ width, height: 860 });
  await page.goto("/docshots.html?scene=cast&h=860");
  await page.evaluate(() => document.body.classList.remove("docshot"));
};

test.describe("a character's shape", () => {
  test("shows what is on, adds a feature, says what reaches the prompt, and takes it back", async ({ page }) => {
    await open(page);
    const shape = page.locator(".sh");
    await expect(shape.getByRole("region", { name: "On this character" })).toContainText("Long legs");
    const eyes = shape.getByRole("button", { name: "Huge eyes", exact: true });
    await eyes.click();
    await expect(eyes).toHaveAttribute("aria-pressed", "true");
    await shape.getByText("What gets added to prompts").click();
    await expect(shape.locator(".sh-words p")).toContainText("huge eyes");
    await shape.getByRole("button", { name: "Undo" }).click();
    await expect(eyes).toHaveAttribute("aria-pressed", "false");
  });

  test("every preset has its picture", async ({ page }) => {
    await open(page);
    const pictures = page.locator(".sh-card img");
    await expect(pictures).toHaveCount(52);
    for (const img of await pictures.all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0); }
  });

  test("jumping to a part of a character scrolls their card only, never the whole window", async ({ page }) => {
    await page.route(/\/(f1|render)\/s\d\.png$/, (r) => r.fulfill({ path: "src/docshots/img/s1.png" }));
    await page.setViewportSize({ width: 1440, height: 860 });
    await page.goto("/docshots.html?scene=film");                                     // the whole film window, top bar and rail included
    await page.evaluate(() => document.body.classList.remove("docshot"));
    await page.locator(".film-stages").getByText(/Cast/i).first().click();
    await page.locator(".cw-list li button").first().click();
    await page.getByRole("navigation", { name: /^Parts of/ }).getByRole("button", { name: "Shape" }).click();
    await expect.poll(() => page.locator(".cw-edit").evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, scrollY])).toEqual([0, 0]);
    await expect(page.locator(".film-top")).toBeInViewport();
  });

  test("pictures made for a character sit under their heading, large", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Create a picture…" }).click();
    const head = await page.getByRole("heading", { name: "Pictures made" }).boundingBox();
    const card = await page.locator(".cp-made .rg-card").first().boundingBox();
    expect(card!.y).toBeGreaterThan(head!.y + head!.height - 1);
    expect(card!.width).toBeGreaterThan(280);
  });

  test("in a narrow window the characters become a strip and nothing spills sideways", async ({ page }) => {
    await open(page, 700);
    await page.getByRole("navigation", { name: "Parts of Sarah" }).getByRole("button", { name: "Shape" }).click();
    await expect(page.locator(".sh-controls")).toBeVisible();
    const rows = await page.locator(".cw-list li").evaluateAll((l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(rows).toBe(1);
    expect(await page.locator(".cw").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(2);
  });
});
