import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_THEME } from "../templates/design";
import { buildSeriesItem, mapLimited, type SeriesOptions } from "./buildSeries";
import { parseSeries } from "./parseSeries";

const ID = "0123456789abcdef0123456789abcdef";
const options: SeriesOptions = { width: 600, height: 400, theme: DEFAULT_THEME, backdrop: "art" };

afterEach(() => vi.unstubAllGlobals());

const answer = (body: unknown): void => {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body)));
};

describe("parseSeries", () => {
  it("sorts lines into items, typed entries and mistakes", () => {
    const entries = parseSeries(
      `${ID}\n\nPlow routes | Winter | Dashboard\nhttps://example.com/x\n${ID}\nhttps://storymaps.arcgis.com/stories/${ID}`,
    );
    expect(entries.map((e) => e.kind)).toEqual(["arcgis", "manual", "unknown", "arcgis"]);
    expect(entries[1]).toMatchObject({ title: "Plow routes", subtitle: "Winter", itemType: "Dashboard" });
  });
});

describe("buildSeriesItem", () => {
  it("fills in a public item and repeats exactly", async () => {
    answer({ title: "Snow Plow Status", type: "Dashboard", tags: [] });
    const [entry] = parseSeries(ID);
    const first = await buildSeriesItem(entry, options);
    const second = await buildSeriesItem(entry, options);
    expect(first.design?.doc).toMatchObject({ title: "Snow Plow Status", itemType: "Dashboard", templateId: "browser" });
    const art = [first, second].map((r) => r.design?.layers.find((l) => l.type === "art"));
    expect({ ...art[0], id: "" }).toEqual({ ...art[1], id: "" });
  });

  it("explains a private item instead of throwing", async () => {
    answer({ error: { code: 403, message: "You do not have permissions" } });
    const [entry] = parseSeries(ID);
    const result = await buildSeriesItem(entry, options);
    expect(result.design).toBeUndefined();
    expect(result.note).toContain("permissions");
  });

  it("falls back to map art and says why when there is no usable extent", async () => {
    answer({ title: "Paris", type: "Web Map", extent: [[2.2, 48.8], [2.4, 48.9]] });
    const [entry] = parseSeries(ID);
    const result = await buildSeriesItem(entry, { ...options, backdrop: "imagery" });
    expect(result.note).toMatch(/USGS/);
    expect(result.design?.layers.some((l) => l.type === "art")).toBe(true);
  });
});

describe("mapLimited", () => {
  it("keeps order and never runs more than the limit", async () => {
    let running = 0;
    let most = 0;
    const out = await mapLimited([5, 1, 3, 2, 4], 2, async (n) => {
      most = Math.max(most, ++running);
      await new Promise((resolve) => setTimeout(resolve, n));
      running--;
      return n * 2;
    });
    expect(out).toEqual([10, 2, 6, 4, 8]);
    expect(most).toBe(2);
  });
});
