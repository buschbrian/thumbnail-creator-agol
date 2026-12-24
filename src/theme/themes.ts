import type { BrandColor } from "../brand/types";
import {
  contrastRatio,
  ensureContrast,
  hexToRgb,
  mix,
  relativeLuminance,
  rgbToHex,
  saturation,
} from "../brand/colorMath";
import type { DesignState, Layer } from "../state/types";

export interface Theme {
  id: string;
  name: string;
  /** Main background and its gradient partner. */
  ground: string;
  groundAlt: string;
  /** Text on the background. */
  ink: string;
  muted: string;
  /** Contrasting panel and the text on it. */
  surface: string;
  onSurface: string;
  accent: string;
  onAccent: string;
  accent2: string;
}

export const THEME_TOKENS = [
  "ground",
  "groundAlt",
  "ink",
  "muted",
  "surface",
  "onSurface",
  "accent",
  "onAccent",
  "accent2",
] as const satisfies ReadonlyArray<keyof Theme>;

/**
 * Recolouring works by matching colours back to tokens, so no two tokens in a
 * theme may be identical. Repeats are moved by a step nobody can see.
 */
function distinct(theme: Theme): Theme {
  const out = { ...theme };
  const seen = new Set<string>();
  for (const token of THEME_TOKENS) {
    let hex = out[token].toLowerCase();
    while (seen.has(hex)) {
      const [r, g, b] = hexToRgb(hex);
      hex = rgbToHex(r, g, b > 128 ? b - 1 : b + 1);
    }
    seen.add(hex);
    out[token] = hex;
  }
  return out;
}

export const THEMES: readonly Theme[] = (
  [
    { id: "basin", name: "Great Basin", ground: "#0a2036", groundAlt: "#154468", ink: "#ffffff", muted: "#b3cbe0", surface: "#f4f7fa", onSurface: "#0f2438", accent: "#7cc0f2", onAccent: "#081a2c", accent2: "#f4b942" },
    { id: "quad", name: "Topo quad", ground: "#e6eed9", groundAlt: "#cddfb6", ink: "#1c2b23", muted: "#46574b", surface: "#1f4231", onSurface: "#f3f8ec", accent: "#9c4a1f", onAccent: "#fffaf5", accent2: "#2c7bb0" },
    { id: "slickrock", name: "Slickrock", ground: "#5e2015", groundAlt: "#9a4023", ink: "#fff4ea", muted: "#f2cfb8", surface: "#2a120d", onSurface: "#ffe9d8", accent: "#ffb066", onAccent: "#35130a", accent2: "#5ec8c2" },
    { id: "bathymetry", name: "Bathymetry", ground: "#042c38", groundAlt: "#0a5864", ink: "#effdfb", muted: "#a6d8d8", surface: "#e8f7f4", onSurface: "#05313d", accent: "#5de2c8", onAccent: "#03262f", accent2: "#ffd25f" },
    { id: "night", name: "Night lights", ground: "#0c0e13", groundAlt: "#1f2635", ink: "#f7f8fb", muted: "#abb3c4", surface: "#f3f4f7", onSurface: "#11141b", accent: "#ffc043", onAccent: "#161005", accent2: "#ff7242" },
    { id: "snowpack", name: "Snowpack", ground: "#edf4fa", groundAlt: "#cfe1f1", ink: "#10243a", muted: "#43586f", surface: "#11253b", onSurface: "#f1f7fd", accent: "#1360b8", onAccent: "#fefeff", accent2: "#d9446f" },
    { id: "parks", name: "Open space", ground: "#10342a", groundAlt: "#1d5a40", ink: "#f3fcf5", muted: "#b5d5be", surface: "#f0f6ed", onSurface: "#113529", accent: "#c9e465", onAccent: "#15331a", accent2: "#f5a35a" },
    { id: "zoning", name: "Zoning", ground: "#ffffff", groundAlt: "#e6ebf1", ink: "#13171d", muted: "#4f5865", surface: "#14181e", onSurface: "#fefefe", accent: "#d32436", onAccent: "#fffdfd", accent2: "#ffb400" },
    { id: "alpenglow", name: "Alpenglow", ground: "#281b3c", groundAlt: "#8c3259", ink: "#fff4f1", muted: "#ecc9d1", surface: "#fff2ed", onSurface: "#2a1c3d", accent: "#ffa684", onAccent: "#291a39", accent2: "#ffd876" },
    { id: "blueprint", name: "Blueprint", ground: "#10388c", groundAlt: "#0a2466", ink: "#fdfeff", muted: "#bfd1f7", surface: "#f8faff", onSurface: "#0e2c70", accent: "#8ed2ff", onAccent: "#0a2257", accent2: "#ffe45a" },
    { id: "roadcut", name: "Roadcut", ground: "#2b3237", groundAlt: "#46525b", ink: "#fcfdfd", muted: "#c5cfd6", surface: "#f1f4f5", onSurface: "#232a2f", accent: "#ff7152", onAccent: "#1f0f0b", accent2: "#7fcadb" },
    { id: "guide-sign", name: "Guide sign", ground: "#00573a", groundAlt: "#003d29", ink: "#fbfffd", muted: "#bfe0d2", surface: "#fafcfb", onSurface: "#013a27", accent: "#ffd23c", onAccent: "#1d1a02", accent2: "#6fc3ff" },
  ] as Theme[]
).map(distinct);

export const BRAND_THEME_ID = "brand";

/** Builds a readable theme from a brand palette, or null with no colours. */
export function themeFromBrand(
  colors: ReadonlyArray<BrandColor>,
  name = "",
): Theme | null {
  if (colors.length === 0) return null;
  const hexes = colors.map((c) => c.hex.slice(0, 7).toLowerCase());
  const byLight = [...hexes].sort(
    (a, b) => relativeLuminance(a) - relativeLuminance(b),
  );
  const byVivid = [...hexes].sort((a, b) => saturation(b) - saturation(a));

  let ground = byLight[0];
  for (let i = 0; i < 20 && contrastRatio("#ffffff", ground) < 9; i++) {
    ground = mix(ground, "#000000", 0.12);
  }
  let groundAlt = mix(ground, byVivid[0], 0.4);
  for (let i = 0; i < 20 && contrastRatio("#ffffff", groundAlt) < 5.5; i++) {
    groundAlt = mix(groundAlt, ground, 0.2);
  }

  const candidates = byVivid.filter((hex) => contrastRatio(hex, ground) > 2);
  const accent = ensureContrast(candidates[0] ?? byVivid[0], ground, 4.5);
  const accent2 = ensureContrast(
    candidates.find((hex) => hex !== candidates[0]) ?? mix(accent, "#ffffff", 0.45),
    ground,
    3,
  );
  return distinct({
    id: BRAND_THEME_ID,
    name: name || "Your brand",
    ground,
    groundAlt,
    ink: "#ffffff",
    muted: ensureContrast(mix(groundAlt, "#ffffff", 0.7), groundAlt, 4.5),
    surface: "#f7f8f9",
    onSurface: mix(ground, "#000000", 0.15),
    accent,
    onAccent:
      contrastRatio(ground, accent) >= 4.5
        ? mix(ground, "#000000", 0.2)
        : ensureContrast("#ffffff", accent, 4.5),
    accent2,
  });
}

export function findTheme(id: string | undefined): Theme | undefined {
  return THEMES.find((t) => t.id === id);
}

function recolor(value: unknown, map: ReadonlyMap<string, string>): unknown {
  if (typeof value === "string") {
    if (!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value)) return value;
    const next = map.get(value.slice(0, 7).toLowerCase());
    return next ? next + value.slice(7) : value;
  }
  if (Array.isArray(value)) return value.map((v) => recolor(v, map));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [
        key,
        key === "text" || key === "src" || key === "name" ? v : recolor(v, map),
      ]),
    );
  }
  return value;
}

/** Swaps every colour that came from one theme for its match in another. */
export function retheme(design: DesignState, from: Theme, to: Theme): DesignState {
  const map = new Map(THEME_TOKENS.map((t) => [from[t].toLowerCase(), to[t]]));
  return {
    doc: { ...design.doc, theme: to },
    backgroundColor: recolor(design.backgroundColor, map) as string,
    layers: recolor(design.layers, map) as Layer[],
  };
}

/** Dark-to-light colours for tinting a photo or map so text still reads. */
export function themeDuotone(theme: Theme): { dark: string; light: string } {
  return relativeLuminance(theme.ground) < 0.4
    ? { dark: theme.ground, light: theme.accent }
    : { dark: theme.surface, light: theme.ground };
}
