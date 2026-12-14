import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// Windows display scaling, and the keyboard in dialogs. The window sizes are in CSS pixels with the display's scale factor: 1280x720 and 1440x900 windows at 125% and 150%.
// The harness answers the engine with made-up data, so this tests layout and keyboard behaviour only, not the desktop app.
const names = [...readFileSync("src/docshots/main.tsx", "utf8").matchAll(/^  "?([a-z0-9-]+)"?: \(\) =>/gm)].map((m) => m[1]);
const SCREENS = ["home", "film", "studio"].filter((n) => names.includes(n));

async function open(page: Page, name: string) {
  await page.route(/\/(f1|render)\/s\d\.png$/, (r) => r.fulfill({ path: "src/docshots/img/s1.png" }));
  await page.goto(`/docshots.html?scene=${name}`);
  await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
  await page.waitForTimeout(700);
  await page.evaluate(() => document.body.classList.remove("docshot"));
}

for (const scale of [1.25, 1.5]) {
  for (const { width, height } of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
    test.describe(`${width}x${height} at ${scale * 100}%`, () => {
      test.use({ viewport: { width, height }, deviceScaleFactor: scale });
      for (const name of SCREENS) {
        test(`${name} draws with no script error and no sideways scroll`, async ({ page }) => {
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(e.message));
          await open(page, name);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
          expect(errors).toEqual([]);
        });
      }
    });
  }
}

// The smallest window the app allows (tauri.conf.json minWidth/minHeight): it must fit a 1366x768 laptop at 125%, which leaves about 1093x576 CSS pixels under the taskbar.
test.describe("the smallest window, 960x560", () => {
  test.use({ viewport: { width: 960, height: 560 }, deviceScaleFactor: 1.25 });
  for (const name of SCREENS) {
    test(`${name} draws with no script error and no sideways scroll`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await open(page, name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(2);
      expect(errors).toEqual([]);
    });
  }
});

test("every dialog keeps Tab inside it", async ({ page }) => {
  test.setTimeout(600_000);
  const escaped: string[] = [];
  let dialogs = 0;
  for (const name of names) {
    await open(page, name);
    if (!(await page.locator("[aria-modal=true]").count())) continue;
    dialogs++;
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => !!document.activeElement?.closest("[aria-modal=true]"));
      if (!inside) { escaped.push(`${name} after ${i + 1} Tabs`); break; }
    }
  }
  expect(dialogs).toBeGreaterThan(5);
  expect(escaped).toEqual([]);
});
