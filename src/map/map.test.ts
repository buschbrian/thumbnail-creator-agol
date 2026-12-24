import { describe, expect, it } from "vitest";
import { parseCoordinates, placesFromResponse } from "./places";
import { BASEMAPS, fitExtent, fromWorld, isCovered, tilesForView, tileUrl, toWorld } from "./tiles";

const MILLCREEK = { west: -111.92, south: 40.66, east: -111.78, north: 40.72 };

describe("map math", () => {
  it("converts to pixels and back", () => {
    const at = toWorld(-111.8755, 40.6869, 12);
    const back = fromWorld(at.x, at.y, 12);
    expect(back.lon).toBeCloseTo(-111.8755, 8);
    expect(back.lat).toBeCloseTo(40.6869, 8);
  });

  it("fits an extent inside the box", () => {
    const view = fitExtent(MILLCREEK, 600, 400);
    const nw = toWorld(MILLCREEK.west, MILLCREEK.north, view.zoom);
    const se = toWorld(MILLCREEK.east, MILLCREEK.south, view.zoom);
    expect(se.x - nw.x).toBeLessThanOrEqual(600);
    expect(se.y - nw.y).toBeLessThanOrEqual(400);
    expect(se.x - nw.x).toBeGreaterThan(450);
  });

  it("covers the whole box with tiles at any zoom", () => {
    for (const zoom of [3, 11.5, 12.2, 17]) {
      const tiles = tilesForView({ lon: -111.9, lat: 40.7, zoom }, 600, 400, BASEMAPS[0], 1);
      expect(Math.min(...tiles.map((t) => t.left))).toBeLessThanOrEqual(0);
      expect(Math.min(...tiles.map((t) => t.top))).toBeLessThanOrEqual(0);
      expect(Math.max(...tiles.map((t) => t.left + t.size))).toBeGreaterThanOrEqual(600);
      expect(Math.max(...tiles.map((t) => t.top + t.size))).toBeGreaterThanOrEqual(400);
      expect(tiles.every((t) => t.z <= BASEMAPS[0].maxZoom)).toBe(true);
    }
  });

  it("wraps tiles across the date line and orders the URL as z/y/x", () => {
    const tiles = tilesForView({ lon: 180, lat: 0, zoom: 3 }, 600, 400, BASEMAPS[0]);
    expect(tiles.every((t) => t.x >= 0 && t.x < 8)).toBe(true);
    expect(tileUrl(BASEMAPS[0], 5, 6, 12)).toMatch(/USGSImageryOnly\/MapServer\/tile\/5\/12\/6$/);
  });

  it("knows where USGS maps have detail", () => {
    expect(isCovered({ lon: -111.9, lat: 40.7 })).toBe(true);
    expect(isCovered({ lon: 2.35, lat: 48.85 })).toBe(false);
  });
});

describe("place search", () => {
  it("reads coordinates with latitude first", () => {
    expect(parseCoordinates("40.69, -111.88")).toEqual({ lat: 40.69, lon: -111.88 });
    expect(parseCoordinates("-111.88, 40.69")).toBeNull();
    expect(parseCoordinates("Millcreek")).toBeNull();
  });

  it("ranks exact names first and drops repeats and broken rows", () => {
    const row = (value: string, county: string, x: number) => ({
      value,
      attributes: { county_name: county, state_alpha: "UT" },
      geometry: { x, y: 40 },
    });
    const places = placesFromResponse(
      {
        results: [
          row("Millcreek Canyon", "Salt Lake", -111),
          row("Millcreek", "Salt Lake", -111.8),
          row("Millcreek", "Salt Lake", -111.8),
          { value: "No location", attributes: {} },
        ],
      },
      "millcreek",
    );
    expect(places.map((p) => p.name)).toEqual(["Millcreek", "Millcreek Canyon"]);
    expect(places[0].detail).toBe("Salt Lake, UT");
    expect(placesFromResponse(null, "x")).toEqual([]);
  });
});
