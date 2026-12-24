import { describe, expect, it } from "vitest";
import { ART_IDS, ART_LABELS } from "./artIds";
import { createNoise, createRng, hashString } from "./noise";

describe("map art seeds", () => {
  it("repeat for the same seed and differ for others", () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      return [rng(), rng(), rng()];
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
    expect(createNoise(3)(1.5, 2.5)).toBe(createNoise(3)(1.5, 2.5));
    expect(hashString("a")).not.toBe(hashString("b"));
  });

  it("have a label for every style", () => {
    expect(ART_IDS.every((id) => ART_LABELS[id])).toBe(true);
  });
});
