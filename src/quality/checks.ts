import { contrastFromLuminance, relativeLuminance } from "../brand/colorMath";
import { altTextHealth, resolveAltText } from "../export/altText";
import { fittedFontSize } from "../render/textFit";
import type { DesignState, TextLayer } from "../state/types";

export interface Check {
  id: "contrast" | "size" | "shape" | "alt";
  level: "good" | "warn";
  text: string;
}

/** Width of a thumbnail on an ArcGIS Online item card. */
export const CARD_WIDTH = 200;
const CARD_MIN_TEXT = 9;
/** WCAG 2.1 AA for large text. */
const MIN_CONTRAST = 3;

export function titleLayer(design: DesignState): TextLayer | undefined {
  const layer = design.layers.find((l) => l.role === "title" && l.visible);
  return layer?.type === "text" && layer.text.trim() !== "" ? layer : undefined;
}

function linear(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/**
 * Contrast between a text colour and the pixels behind it. Takes the weakest
 * tenth of the area, so a bright patch in a photo is not averaged away.
 */
export function pixelContrast(pixels: Uint8ClampedArray, color: string): number {
  const text = relativeLuminance(color.slice(0, 7));
  const ratios: number[] = [];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const luminance =
      0.2126 * linear(pixels[i]) + 0.7152 * linear(pixels[i + 1]) + 0.0722 * linear(pixels[i + 2]);
    ratios.push(contrastFromLuminance(text, luminance));
  }
  if (ratios.length === 0) return 21;
  ratios.sort((a, b) => a - b);
  return ratios[Math.floor(ratios.length * 0.1)];
}

/** The simple checks, plus title contrast once it has been measured. */
export function runChecks(design: DesignState, contrast: number | null): Check[] {
  const { doc, layers } = design;
  const checks: Check[] = [];
  const title = titleLayer(design);
  if (title && contrast !== null) {
    const ratio = `${contrast.toFixed(1)}:1`;
    checks.push(
      contrast >= MIN_CONTRAST
        ? { id: "contrast", level: "good", text: `Title contrast is ${ratio}` }
        : { id: "contrast", level: "warn", text: `Title contrast is low at ${ratio}. Aim for 3:1 or more.` },
    );
  }
  if (title) {
    const px = fittedFontSize(title, true) * (CARD_WIDTH / doc.width);
    checks.push(
      px >= CARD_MIN_TEXT
        ? { id: "size", level: "good", text: "Title is readable on an item card" }
        : { id: "size", level: "warn", text: `Title is only ${px.toFixed(0)} px tall on an item card. Shorten it or make it bigger.` },
    );
  }
  checks.push(
    Math.abs(doc.width / doc.height - 1.5) < 0.01
      ? { id: "shape", level: "good", text: "Fits ArcGIS Online item cards without cropping" }
      : { id: "shape", level: "warn", text: "Item cards are 3:2, so this shape will be cropped there" },
  );
  const alt = altTextHealth(resolveAltText(doc, layers));
  checks.push({ id: "alt", level: alt.level === "good" ? "good" : "warn", text: `Alt text: ${alt.hint}` });
  return checks;
}
