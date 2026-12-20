import { expect, test, type Page } from "@playwright/test";

// Phase 2, part 4, on the screenshot harness (a made-up film held in memory): workspaces, the where-am-I line, the timeline's density, the picture shown while nothing plays and the
// one-line progress row. All of them only arrange the screen: nothing is rendered, sent or charged.
const open = async (page: Page) => {
  await page.goto("/docshots.html?scene=cutedit");
  await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; }" });
  await page.evaluate(() => document.body.classList.remove("docshot"));
  await expect(page.locator(".tl-inner")).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click({ timeout: 2500 }).catch(() => {});   // the harness has no soundtrack file, so the player says it cannot play it
};
const workspace = (page: Page) => page.getByRole("button", { name: /^Workspace: / });
const choose = async (page: Page, name: RegExp) => { await workspace(page).click(); await page.getByRole("menuitemradio", { name }).click(); };

test.describe("workspaces", () => {
  test("Cinema puts the side panel and the timeline away, Studio brings back the film strip, and the menu says which is on", async ({ page }) => {
    await open(page);
    await expect(workspace(page)).toHaveAccessibleName("Workspace: Custom");             // the harness opens with the shot panel and the Edit timeline: nobody's named arrangement
    await choose(page, /^Cinema/);
    await expect(workspace(page)).toHaveAccessibleName("Workspace: Cinema");
    await expect(page.locator(".inspector")).toHaveClass(/collapsed/);
    await expect(page.locator("section.timeline")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Show the timeline" }).first()).toBeVisible();
    await choose(page, /^Studio/);
    await expect(workspace(page)).toHaveAccessibleName("Workspace: Studio");
    await expect(page.locator(".inspector")).not.toHaveClass(/collapsed/);
    await expect(page.getByRole("button", { name: "Film strip" })).toHaveAttribute("aria-pressed", "true");
    await choose(page, /^Editing/);
    await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".inspector")).toHaveClass(/collapsed/);
  });

  test("a layout is saved under a name, comes back after a reload, and can be deleted", async ({ page }) => {
    await open(page);
    await choose(page, /^Cinema/);
    await workspace(page).click();
    await page.getByRole("textbox", { name: "Name for this layout" }).fill("Watching");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "Watching" })).toBeVisible();
    await page.keyboard.press("Escape");
    await choose(page, /^Studio/);
    await page.reload();
    await page.evaluate(() => document.body.classList.remove("docshot"));
    await workspace(page).click();
    await page.getByRole("menuitem", { name: "Watching" }).click();
    await expect(page.locator(".inspector")).toHaveClass(/collapsed/);
    await workspace(page).click();
    await page.getByRole("button", { name: "Delete the saved layout Watching" }).click();
    await expect(page.getByRole("menuitem", { name: "Watching" })).toHaveCount(0);
  });

  test("the palette offers the workspaces", async ({ page }) => {
    await open(page);
    await page.keyboard.press("Control+Shift+P");
    await page.keyboard.type("workspace cinema");
    await page.keyboard.press("Enter");
    await expect(workspace(page)).toHaveAccessibleName("Workspace: Cinema");
  });
});

test.describe("where am I", () => {
  test("says Film › Scene › Shot with its place, steps to the next and previous shot, and Film goes back to the film's page", async ({ page }) => {
    await open(page);
    await page.locator('.tl-shots [data-shot-id="S01-02"]').click();                       // the second shot of the film
    const where = page.getByRole("navigation", { name: "Where you are" });
    await expect(where).toContainText("Scene 1");
    await expect(where).toContainText("Shot S01-02");
    await expect(where.getByLabel("Shot 2 of 5")).toBeVisible();
    await where.getByRole("button", { name: "Next shot" }).click();
    await expect(where).toContainText("Shot S01-03");
    await where.getByRole("button", { name: "Next shot" }).click();
    await expect(where).toContainText("Scene 2");
    await expect(where.getByLabel("Shot 4 of 5")).toBeVisible();
    await expect(page.locator(".time")).not.toHaveText(/^0:00\.00/);                       // the playhead follows the shot
    await where.getByRole("button", { name: "Previous shot" }).click();
    await expect(where).toContainText("Shot S01-03");
    await where.getByRole("button", { name: "Film" }).click();
    await expect(page.locator(".inspector-head")).toContainText("Project");
  });
});

test.describe("timeline density", () => {
  test("Compact keeps the scenes and the shots, Ctrl+Shift+J brings the lanes back, and a lane can be hidden on its own", async ({ page }) => {
    await open(page);
    const density = page.getByRole("button", { name: /^Timeline lanes: / });
    await expect(density).toHaveText(/Full/);
    await expect(page.locator(".tl-lyrics")).toBeVisible();
    await density.click();
    await page.getByRole("menuitemradio", { name: /^Compact/ }).click();
    await expect(density).toHaveText(/Compact/);
    await expect(page.locator(".tl-lyrics")).toHaveCount(0);
    await expect(page.locator(".tl-wave")).toBeHidden();
    await expect(page.locator(".tl-sections")).toBeVisible();
    await expect(page.locator(".tl-shots")).toBeVisible();
    await page.locator(".viewer").click();
    await page.keyboard.press("Control+Shift+J");
    await expect(density).toHaveText(/Full/);
    await expect(page.locator(".tl-lyrics")).toBeVisible();
    await density.click();
    await page.getByRole("checkbox", { name: "Dialogue" }).uncheck();
    await expect(density).toHaveText(/Custom/);
    await expect(page.locator(".tl-lyrics")).toHaveCount(0);
    await page.reload();                                                                    // remembered for this film
    await expect(page.getByRole("button", { name: "Timeline lanes: Custom" })).toBeVisible();
  });
});

test.describe("the player while nothing plays", () => {
  test("past the last shot it shows a picture the film already has, labelled as a preview, not black", async ({ page }) => {
    await open(page);
    await page.locator(".viewer").click();
    await page.keyboard.press("End");
    await expect(page.getByRole("note").filter({ hasText: /^Preview: shot S01-01 keyframe, not playing$/ })).toBeVisible();
  });
});

test.describe("the progress row", () => {
  test("says the stage and the next step, and opens the whole list", async ({ page }) => {
    await open(page);
    const row = page.getByRole("status", { name: "The next step" });
    await expect(row).toContainText("Stage");
    await expect(row).toContainText("Studio");
    await row.getByRole("button", { name: /^All \d+ things$/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
