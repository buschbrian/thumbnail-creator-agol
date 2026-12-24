import { describe, expect, it } from "vitest";
import { itemExtent, plainText, serviceExtent, truncate } from "./fetchInfo";

describe("plainText", () => {
  it("strips HTML markup and decodes entities", () => {
    expect(plainText("<p>Trails &amp; Greenways<br>report 2026</p>")).toBe(
      "Trails & Greenways report 2026",
    );
  });
});

describe("truncate", () => {
  it("cuts on word boundaries with an ellipsis", () => {
    const result = truncate("one two three four five six seven eight", 14);
    expect(result.endsWith("…")).toBe(true);
    expect(result.length).toBeLessThanOrEqual(14);
    expect(result.startsWith("one two")).toBe(true);
  });
});

describe("extents", () => {
  it("reads item extents and rejects malformed ones", () => {
    expect(itemExtent([[-112, 40.6], [-111.8, 40.8]])).toEqual({
      west: -112,
      south: 40.6,
      east: -111.8,
      north: 40.8,
    });
    expect(itemExtent([])).toBeUndefined();
    expect(itemExtent([[10, 10], [10, 10]])).toBeUndefined();
    expect(itemExtent([["a", 1], [2, 3]])).toBeUndefined();
  });

  it("converts Web Mercator service extents and skips unknown systems", () => {
    const extent = serviceExtent({
      xmin: -12467782,
      ymin: 4957000,
      xmax: -12445518,
      ymax: 4987000,
      spatialReference: { wkid: 102100, latestWkid: 3857 },
    });
    expect(extent?.west).toBeCloseTo(-112, 1);
    expect(extent?.south).toBeCloseTo(40.6, 0);
    expect(
      serviceExtent({ xmin: 1, ymin: 1, xmax: 2, ymax: 2, spatialReference: { wkid: 26912 } }),
    ).toBeUndefined();
    expect(serviceExtent(null)).toBeUndefined();
  });
});
