import { describe, expect, it } from "vitest";
import { contrastRatio } from "../brand/colorMath";
import { findIcon } from "../icons/generated/iconData";
import { createDesignSnapshot, parseDesignSnapshot } from "../project/schema";
import type { DesignState } from "../state/types";
import { THEMES, THEME_TOKENS, retheme, themeFromBrand } from "../theme/themes";
import { buildDesign, carriedContent, DEFAULT_THEME } from "./design";
import { ITEM_TYPES, itemTypeFor, matchItemType } from "./itemTypes";
import { TEMPLATES } from "./templates";

const SIZES = [
  [600, 400],
  [400, 400],
  [1200, 630],
  [400, 900],
] as const;

const doc = { width: 600, height: 400, title: "Trail conditions", subtitle: "Updated daily" };
const photo = { src: "data:image/png;base64,AA==", fit: "cover" as const };
const logo = { src: "data:image/png;base64,BB==", width: 300, height: 100 };

const withoutIds = (design: DesignState): unknown =>
  design.layers.map(({ id: _id, ...rest }) => rest);

describe("templates", () => {
  it("have unique ids", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it.each(TEMPLATES.filter((t) => t.id !== "blank").map((t) => t.id))(
    "%s keeps its text on the canvas at every size and saves cleanly",
    (templateId) => {
      for (const [width, height] of SIZES) {
        const design = buildDesign({
          doc: { ...doc, width, height },
          templateId,
          theme: DEFAULT_THEME,
          photo,
          logo,
        });
        const title = design.layers.find((l) => l.role === "title");
        if (title?.type !== "text") throw new Error("no title");
        expect(title.text).toBe(doc.title);
        for (const layer of design.layers) {
          if (layer.type !== "text") continue;
          expect(layer.x).toBeGreaterThanOrEqual(0);
          expect(layer.y).toBeGreaterThanOrEqual(0);
          expect(layer.x + layer.width).toBeLessThanOrEqual(width + 0.5);
          expect(layer.y + (layer.height ?? 0)).toBeLessThanOrEqual(height + 0.5);
        }
        expect(() => parseDesignSnapshot(createDesignSnapshot(design))).not.toThrow();
      }
    },
  );

  it.each(SIZES)("carry the photo, logo and hand-made layers through every layout at %ix%i", (width, height) => {
    const start = { ...doc, width, height };
    let design = buildDesign({ doc: start, templateId: "side-panel", theme: DEFAULT_THEME, photo, logo });
    const own = { ...design.layers[1], id: "mine", role: undefined, name: "Mine" };
    design = { ...design, layers: [...design.layers, own] };
    for (const template of TEMPLATES) {
      design = buildDesign({
        ...carriedContent(design),
        doc: design.doc,
        templateId: template.id,
        theme: DEFAULT_THEME,
      });
      const kept = carriedContent(design);
      expect(kept.photo?.src, template.id).toBe(photo.src);
      expect(kept.logo?.src, template.id).toBe(logo.src);
      expect(kept.extras?.map((l) => l.id), template.id).toEqual(["mine"]);
    }
  });

  it("place a very wide logo at a size that can be saved", () => {
    const wide = { ...logo, width: 1000, height: 10 };
    const design = buildDesign({
      doc: { ...doc, width: 50, height: 50 },
      templateId: "blank",
      theme: DEFAULT_THEME,
      logo: wide,
    });
    expect(() => createDesignSnapshot(design)).not.toThrow();
  });

  it("keep a hidden part hidden", () => {
    const design = buildDesign({ doc, templateId: "horizon", theme: DEFAULT_THEME });
    const layers = design.layers.map((l) => (l.role === "title" ? { ...l, visible: false } : l));
    const change = (from: DesignState, templateId: string): DesignState =>
      buildDesign({ ...carriedContent(from), doc: from.doc, templateId, theme: DEFAULT_THEME });
    // Blank has no title, so it has to remember.
    const blank = change({ ...design, layers }, "blank");
    expect(parseDesignSnapshot(createDesignSnapshot(blank)).doc.hiddenRoles).toEqual(["title"]);
    const next = change(blank, "slant");
    expect(next.doc.hiddenRoles).toBeUndefined();
    expect(next.layers.find((l) => l.role === "title")?.visible).toBe(false);
    expect(next.layers.find((l) => l.role === "kicker")?.visible).toBe(true);
  });

  it("give the same layers for the same input", () => {
    const input = { doc, templateId: "poster", theme: DEFAULT_THEME };
    expect(withoutIds(buildDesign(input))).toEqual(withoutIds(buildDesign(input)));
  });
});

describe("themes", () => {
  it.each(THEMES)("$name has readable, distinct colors", (theme) => {
    expect(new Set(THEME_TOKENS.map((t) => theme[t])).size).toBe(THEME_TOKENS.length);
    expect(contrastRatio(theme.ink, theme.ground)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(theme.ink, theme.groundAlt)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.muted, theme.ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.onSurface, theme.surface)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(theme.onAccent, theme.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("can be switched and switched back without losing a color", () => {
    const [a, b] = THEMES;
    const design = buildDesign({ doc, templateId: "slant", theme: a });
    const there = retheme(design, a, b);
    expect(there.layers).not.toEqual(design.layers);
    expect(retheme(there, b, a).layers).toEqual(design.layers);
  });

  it("are readable when built from any brand palette", () => {
    expect(themeFromBrand([])).toBeNull();
    for (const hex of ["#ffffff", "#000000", "#ffee00", "#004da8", "#808080"]) {
      const theme = themeFromBrand([{ hex }]);
      if (!theme) throw new Error("no theme");
      expect(contrastRatio(theme.ink, theme.ground), hex).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(theme.accent, theme.ground), hex).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(theme.onAccent, theme.accent), hex).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("item types", () => {
  it.each([
    ["Web Map", "webmap"],
    ["Feature Service", "feature"],
    ["Vector Tile Service", "feature"],
    ["Dashboard", "dashboard"],
    ["StoryMap", "storymap"],
    ["Web Mapping Application", "app"],
    ["Web Experience", "app"],
    ["Web Scene", "scene"],
    ["Image Service", "imagery"],
    ["Hub Site Application", "site"],
    ["CSV", "dataset"],
    ["Form", "survey"],
  ])("reads %s", (name, id) => {
    expect(matchItemType(name)?.id).toBe(id);
  });

  it("use real icons and layouts, and fall back to a web map", () => {
    for (const type of ITEM_TYPES) {
      expect(findIcon(type.iconId), type.iconId).toBeDefined();
      expect(TEMPLATES.some((t) => t.id === type.templateId)).toBe(true);
      expect(itemTypeFor(type.label)).toBe(type);
    }
    expect(itemTypeFor(undefined).id).toBe("webmap");
  });
});
