import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
const ITEM = "0123456789abcdef0123456789abcdef";

const layerRows = (page: Page) => page.locator(".layer-row");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function field(page: Page, label: string, value: string): Promise<void> {
  const input = page.getByRole("textbox", { name: label, exact: true }).first();
  await input.fill(value);
  await input.press("Tab");
}

/** Clicks a point given in thumbnail pixels. */
async function pointOnCanvas(page: Page, x: number, y: number) {
  const frame = page.locator(".canvas-frame");
  // The canvas starts small and grows to fit once the page is laid out.
  await expect.poll(async () => (await frame.boundingBox())?.width ?? 0).toBeGreaterThan(400);
  const box = await frame.boundingBox();
  if (!box) throw new Error("no canvas");
  return { x: box.x + (x / 600) * box.width, y: box.y + (y / 400) * box.height };
}

test.beforeEach(async ({ page }) => {
  await page.goto("/thumbnail-creator-agol/");
  await expect(page.locator(".canvas-frame canvas").first()).toBeVisible();
});

test("opens with a finished design and nothing to undo", async ({ page }) => {
  await expect(page).toHaveTitle("ArcGIS Thumbnail Maker");
  await expect(layerRows(page).first()).toBeVisible();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("title, layout and theme carry through to an exact-size PNG with alt text", async ({ page }) => {
  await field(page, "Title", "Trail conditions");
  await page.getByRole("button", { name: /^Side panel layout/ }).click();
  await button(page, "Slickrock theme").click();
  await expect(page.locator(".layer-name", { hasText: "Trail conditions" })).toBeVisible();

  await button(page, "Export").click();
  await expect(page.locator(".export-settings .check-list li")).toHaveCount(4);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("trail-conditions_600x400.png");
  const bytes = readFileSync(await download.path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([600, 400]);
  const text = bytes.toString("latin1");
  expect(text).toContain("Alt Text");
  expect(text).toContain('web map "Trail conditions"');
});

test("a layer can be dragged, typed into and undone one step at a time", async ({ page }) => {
  const from = await pointOnCanvas(page, 100, 305);
  await page.mouse.click(from.x, from.y);
  await expect(page.getByRole("heading", { name: "Title" })).toBeVisible();

  const x = page.getByRole("textbox", { name: "X", exact: true });
  const before = Number(await x.inputValue());
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 90, from.y - 70, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Number(await x.inputValue())).toBeGreaterThan(before + 20);
  await button(page, "Undo").click();
  await expect.poll(async () => Number(await x.inputValue())).toBe(before);
  await expect(button(page, "Undo")).toBeDisabled();

  await page.mouse.dblclick(from.x, from.y);
  const editor = page.locator(".inline-editor");
  await expect(editor).toBeFocused();
  await editor.fill("Snow plow routes");
  await editor.press("Enter");
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("Snow plow routes");
  await button(page, "Undo").click();
  await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("My thumbnail");
});

test("dragging a handle resizes the layer without stretching it", async ({ page }) => {
  await page.locator(".layer-name", { hasText: "My thumbnail" }).click();
  const read = async (name: string) =>
    Number(await page.getByRole("textbox", { name, exact: true }).inputValue());
  const [x, y, width, height] = [await read("X"), await read("Y"), await read("Width"), await read("Height")];
  const from = await pointOnCanvas(page, x + width, y + height / 2);
  const to = await pointOnCanvas(page, x + width - 150, y + height / 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => read("Width")).toBeLessThan(width - 140);
  expect(await read("Width")).toBeGreaterThan(width - 160);
  expect(await read("Height")).toBe(height);
});

test("shuffle changes the design and undo restores it", async ({ page }) => {
  const names = () => page.locator(".gallery-card.is-active").innerText();
  const before = await names();
  await button(page, "Shuffle").click();
  await expect.poll(names).not.toBe(before);
  await button(page, "Undo").click();
  await expect.poll(names).toBe(before);
});

test("a project saves with its pictures inside and opens again", async ({ page }) => {
  await page.getByRole("tab", { name: "Picture" }).click();
  await page
    .getByLabel("Upload a screenshot or photo")
    .first()
    .setInputFiles({ name: "trail.png", mimeType: "image/png", buffer: PIXEL });
  await expect(page.locator(".layer-name", { hasText: "Picture" })).toHaveCount(1);

  const downloading = page.waitForEvent("download");
  await button(page, "Save project").click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("my-thumbnail.thumbnail.json");
  const path = await download.path();
  const json = readFileSync(path, "utf8");
  const project = JSON.parse(json) as { version: number; layers: Array<{ src?: string }> };
  expect(project.version).toBe(2);
  expect(json).not.toContain("blob:");
  expect(project.layers[0].src).toMatch(/^data:image\/png;base64,/);

  await button(page, "Undo").click();
  await expect(page.locator(".layer-name", { hasText: "Picture" })).toHaveCount(0);
  await page.getByLabel("Open a saved project").setInputFiles({
    name: "my-thumbnail.thumbnail.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await expect(page.locator(".layer-name", { hasText: "Picture" })).toHaveCount(1);
});

test("several items become a zip, and a private one is explained", async ({ page }) => {
  await page.route("https://www.arcgis.com/**", (route) =>
    route.fulfill({
      json: route.request().url().includes(ITEM)
        ? { title: "City parks", type: "Web Map", tags: [] }
        : { error: { code: 403, message: "You do not have permissions to access this resource." } },
    }),
  );
  await button(page, "From ArcGIS").click();
  await page
    .getByRole("textbox", { name: "Item links, one per line" })
    .fill(`${ITEM}\n${ITEM.replace(/0/g, "f")}\nPlow routes | Winter | Dashboard`);
  await page.getByRole("button", { name: "Make 3 thumbnails" }).click();
  await expect(page.locator(".series-grid li")).toHaveCount(3);
  await expect(page.locator(".series-grid")).toContainText("do not have permissions");

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download all 2" }).click();
  const bytes = readFileSync(await (await downloading).path());
  const names = bytes.toString("latin1");
  expect(names).toContain("city-parks_600x400.png");
  expect(names).toContain("plow-routes_600x400.png");
  expect(names).toContain("alt-text.csv");
});

test("a map view becomes the picture", async ({ page }) => {
  await page.route("https://basemap.nationalmap.gov/**", (route) =>
    route.fulfill({
      body: PIXEL,
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await page.getByRole("tab", { name: "Picture" }).click();
  await page.getByRole("button", { name: "Take a picture from the map" }).click();
  await page.getByRole("textbox", { name: "Find a place in the United States" }).fill("40.7, -111.8");
  await page.getByRole("button", { name: "Find", exact: true }).click();
  await page.getByRole("button", { name: "Use this view" }).click();
  await expect(page.locator("calcite-dialog")).toHaveCount(0);
  await expect(page.locator(".layer-name", { hasText: "Picture" })).toHaveCount(1);

  // Tiles must not taint the canvas, or this export would fail.
  const downloading = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  expect((await downloading).suggestedFilename()).toMatch(/\.png$/);
});

test("keys meant for a control never touch the layer", async ({ page }) => {
  await page.locator(".layer-name", { hasText: "My thumbnail" }).click();
  const rows = await layerRows(page).count();
  await page.locator(".panel-right calcite-slider").first().click();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Delete");
  expect(await layerRows(page).count()).toBe(rows);
  await page.locator(".layer-name", { hasText: "My thumbnail" }).focus();
  await page.keyboard.press("Delete");
  await expect(layerRows(page)).toHaveCount(rows - 1);
});

test("the save shortcut works while typing on the canvas", async ({ page }) => {
  const at = await pointOnCanvas(page, 100, 305);
  await page.mouse.dblclick(at.x, at.y);
  await expect(page.locator(".inline-editor")).toBeFocused();
  const downloading = page.waitForEvent("download");
  await page.keyboard.press("ControlOrMeta+s");
  expect((await downloading).suggestedFilename()).toMatch(/\.png$/);
});

test("cancelling the map while it loads leaves the design alone", async ({ page }) => {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("https://basemap.nationalmap.gov/**", async (route) => {
    await held;
    await route.fulfill({ body: PIXEL, contentType: "image/png", headers: { "Access-Control-Allow-Origin": "*" } });
  });
  await page.getByRole("tab", { name: "Picture" }).click();
  await page.getByRole("button", { name: "Take a picture from the map" }).click();
  await page.getByRole("button", { name: "Use this view" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("calcite-dialog")).toHaveCount(0);
  const loaded = page.waitForResponse("https://basemap.nationalmap.gov/**");
  release();
  await loaded;
  await page.waitForTimeout(800);
  await expect(button(page, "Undo")).toBeDisabled();
});

test("a project with a damaged picture is refused", async ({ page }) => {
  await page.getByLabel("Open a saved project").setInputFiles({
    name: "bad.thumbnail.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "thumbnail-maker-design",
        version: 2,
        doc: { width: 600, height: 400, title: "Bad" },
        backgroundColor: "#000000",
        layers: [{ id: "a", name: "Logo", type: "logo", x: 0, y: 0, width: 9, height: 9, opacity: 1, visible: true, src: "data:image/png;base64,AAAA" }],
      }),
    ),
  });
  await expect(page.locator(".alert-stack")).toContainText("damaged");
  await expect(page.getByRole("textbox", { name: "Title", exact: true })).toHaveValue("My thumbnail");
});

for (const viewport of [
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 400, height: 800 },
]) {
  test(`every tab fits without sideways scrolling at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const tab of ["Design", "Picture", "Elements", "Brand"]) {
      await page.getByRole("tab", { name: tab }).click();
      const over = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll(".panel-scroll, .topbar")]
          .filter((el) => el.scrollWidth > el.clientWidth)
          .map((el) => el.className || el.tagName),
      );
      expect(over, tab).toEqual([]);
    }
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page.getByRole("button", { name: "Confirm?" })).toBeVisible();
  });
}
