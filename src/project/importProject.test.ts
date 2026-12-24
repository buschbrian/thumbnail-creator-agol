import { describe, expect, it } from "vitest";
import { buildDesign, DEFAULT_THEME } from "../templates/design";
import { parseProject } from "./importProject";
import { createDesignSnapshot } from "./schema";

const design = buildDesign({
  doc: { width: 600, height: 400, title: "Trails" },
  templateId: "browser",
  theme: DEFAULT_THEME,
});

describe("parseProject", () => {
  it("opens what the app saves", () => {
    expect(parseProject(JSON.stringify(createDesignSnapshot(design)))).toEqual(design);
  });

  it("opens files from before the redesign", () => {
    const old = {
      format: "thumbnail-maker-design",
      version: 1,
      doc: { width: 600, height: 400, title: "Old" },
      backgroundColor: "#efece7",
      layers: [
        { id: "t", name: "Text", type: "text", x: 1, y: 2, opacity: 1, visible: true, text: "Hi", fontId: "avenir", fontSize: 30, fontWeight: 700, italic: false, color: "#000000", align: "left", width: 200, lineHeight: 1.1, letterSpacing: 0 },
      ],
    };
    expect(parseProject(JSON.stringify(old)).layers).toHaveLength(1);
  });

  it.each([
    ["not json", /not valid JSON/],
    ["{}", /not a Thumbnail Maker project/],
    ['{"format":"thumbnail-maker-design","version":9}', /damaged|newer/],
  ])("explains bad input %s", (text, message) => {
    expect(() => parseProject(text)).toThrow(message);
  });

  it("refuses remote images", () => {
    const snapshot = JSON.parse(JSON.stringify(createDesignSnapshot(design)));
    snapshot.layers.push({ id: "x", name: "x", type: "logo", x: 0, y: 0, width: 9, height: 9, opacity: 1, visible: true, src: "https://example.com/track.png" });
    expect(() => parseProject(JSON.stringify(snapshot))).toThrow();
  });
});
