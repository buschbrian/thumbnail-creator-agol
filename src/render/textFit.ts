import Konva from "konva";
import { getFontCss } from "../constants";
import type { TextLayer } from "../state/types";

const cache = new Map<string, number>();
const MIN_FONT_SIZE = 7;

export function displayText(layer: Pick<TextLayer, "text" | "uppercase">): string {
  return layer.uppercase ? layer.text.toUpperCase() : layer.text;
}

export function konvaFontStyle(layer: Pick<TextLayer, "italic" | "fontWeight">): string {
  return `${layer.italic ? "italic " : ""}${layer.fontWeight}`;
}

/**
 * Largest size, up to layer.fontSize, at which the text fits its box with no
 * word broken across lines. Text without a height keeps its own size.
 */
export function fittedFontSize(layer: TextLayer, fontReady: boolean): number {
  if (layer.height === undefined || layer.text.trim() === "") return layer.fontSize;
  const { text, fontId, fontSize, fontWeight, italic, width, height, lineHeight, letterSpacing, uppercase } = layer;
  const key = JSON.stringify([text, fontId, fontSize, fontWeight, italic, width, height, lineHeight, letterSpacing, uppercase, fontReady]);
  const known = cache.get(key);
  if (known !== undefined) return known;

  const shown = displayText(layer);
  const words = shown.split(/\s+/);
  const probe = new Konva.Text({
    fontFamily: fontReady ? getFontCss(fontId) : "sans-serif",
    fontStyle: konvaFontStyle(layer),
    lineHeight,
  });
  const fits = (size: number): boolean => {
    const spacing = letterSpacing * (size / fontSize);
    probe.setAttrs({ fontSize: size, letterSpacing: spacing });
    const widest = Math.max(
      ...words.map((word) => probe.measureSize(word).width + spacing * word.length),
    );
    if (widest > width - 0.5) return false;
    probe.setAttrs({ text: shown, width });
    // Konva drops lines that do not fit, so stay just inside the box.
    return probe.height() <= height - 0.5;
  };

  let low = MIN_FONT_SIZE;
  let high = fontSize;
  if (fits(high)) low = high;
  else {
    for (let i = 0; i < 9; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
  }
  probe.destroy();
  const size = Math.floor(low * 4) / 4;
  if (cache.size > 600) cache.clear();
  cache.set(key, size);
  return size;
}
