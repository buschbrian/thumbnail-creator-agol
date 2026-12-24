import { describe, expect, it } from "vitest";
import { snapBox } from "./snapping";

const doc = { width: 600, height: 400 };

describe("snapBox", () => {
  it("snaps to the canvas centre and to other layers", () => {
    expect(snapBox({ x: 247, y: 90, width: 100, height: 40 }, doc, [], 6)).toMatchObject({
      dx: 3,
      vertical: 300,
      dy: 0,
      horizontal: null,
    });
    const other = { x: 40, y: 300, width: 100, height: 20 };
    expect(snapBox({ x: 43, y: 100, width: 77, height: 30 }, doc, [other], 6)).toMatchObject({
      dx: -3,
      vertical: 40,
    });
  });

  it("leaves a box alone when nothing is near", () => {
    expect(snapBox({ x: 110, y: 90, width: 70, height: 40 }, doc, [], 6)).toEqual({
      dx: 0,
      dy: 0,
      vertical: null,
      horizontal: null,
    });
  });
});
