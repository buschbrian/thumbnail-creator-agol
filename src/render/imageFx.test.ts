import { describe, expect, it } from "vitest";
import { pixelContrast } from "../quality/checks";
import { adjustPixels, blurPixels, isNeutral, NEUTRAL_ADJUST, placeImage } from "./imageFx";

const pixel = (r: number, g: number, b: number) => new Uint8ClampedArray([r, g, b, 255]);

describe("placeImage", () => {
  it("covers, contains and follows the focal point", () => {
    expect(placeImage(200, 100, 100, 100, "cover")).toEqual({ x: -50, y: 0, width: 200, height: 100 });
    expect(placeImage(200, 100, 100, 100, "contain")).toEqual({ x: 0, y: 25, width: 100, height: 50 });
    expect(placeImage(200, 100, 100, 100, "cover", { focalX: 1 }).x).toBe(-100);
  });
});

describe("adjustPixels", () => {
  it("leaves neutral settings alone", () => {
    const data = pixel(10, 120, 240);
    adjustPixels(data, NEUTRAL_ADJUST);
    expect([...data]).toEqual([10, 120, 240, 255]);
    expect(isNeutral(NEUTRAL_ADJUST)).toBe(true);
    expect(isNeutral({ ...NEUTRAL_ADJUST, blur: 2 })).toBe(false);
  });

  it("maps black and white to the duotone ends", () => {
    const duotone = { dark: "#102030", light: "#f0e0d0" };
    const black = pixel(0, 0, 0);
    const white = pixel(255, 255, 255);
    adjustPixels(black, { ...NEUTRAL_ADJUST, duotone });
    adjustPixels(white, { ...NEUTRAL_ADJUST, duotone });
    expect([...black]).toEqual([16, 32, 48, 255]);
    expect([...white]).toEqual([240, 224, 208, 255]);
  });
});

describe("blurPixels", () => {
  it("spreads a bright pixel and keeps flat areas flat", () => {
    const flat = new Uint8ClampedArray(7 * 7 * 4).fill(100);
    blurPixels(flat, 7, 7, 2);
    expect(flat.every((v) => Math.abs(v - 100) <= 1)).toBe(true);
    const spot = new Uint8ClampedArray(7 * 7 * 4);
    spot[(3 * 7 + 3) * 4] = 255;
    blurPixels(spot, 7, 7, 1);
    expect(spot[(3 * 7 + 3) * 4]).toBeLessThan(255);
    expect(spot[(3 * 7 + 2) * 4]).toBeGreaterThan(0);
  });
});

describe("pixelContrast", () => {
  it("reports the weak part of a mixed background, not the average", () => {
    const mixed = new Uint8ClampedArray(100 * 4).fill(255);
    for (let i = 0; i < 80 * 4; i++) if (i % 4 !== 3) mixed[i] = 0;
    expect(pixelContrast(mixed, "#ffffff")).toBeCloseTo(1, 5);
    expect(pixelContrast(pixel(0, 0, 0), "#ffffff")).toBeCloseTo(21, 5);
  });
});
