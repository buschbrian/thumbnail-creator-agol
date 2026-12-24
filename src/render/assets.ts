import { getFontCss } from "../constants";
import type { Layer, LayerDraft, TextLayer } from "../state/types";

const images = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement>>();
const MAX_CACHED_IMAGES = 80;

export function cachedImage(src: string): HTMLImageElement | undefined {
  return images.get(src);
}

/** Decodes an image once; the renderer can then use it synchronously. */
export function loadCachedImage(src: string): Promise<HTMLImageElement> {
  const ready = images.get(src);
  if (ready) return Promise.resolve(ready);
  const running = pending.get(src);
  if (running) return running;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => {
      if (images.size >= MAX_CACHED_IMAGES) {
        images.delete(images.keys().next().value as string);
      }
      images.set(src, element);
      resolve(element);
    };
    element.onerror = () => reject(new Error("The image could not be loaded or decoded."));
    element.src = src;
  }).finally(() => pending.delete(src));
  pending.set(src, promise);
  return promise;
}

export function fontShorthand(
  layer: Pick<TextLayer, "fontId" | "fontWeight" | "italic">,
): string {
  return `${layer.italic ? "italic " : ""}${layer.fontWeight} 32px ${getFontCss(layer.fontId)}`;
}

/** Loads the font files a text needs, including non-Latin subsets. */
export function loadFont(
  layer: Pick<TextLayer, "fontId" | "fontWeight" | "italic" | "text">,
): Promise<unknown> {
  return document.fonts.load(fontShorthand(layer), layer.text || "A");
}

export function isFontReady(
  layer: Pick<TextLayer, "fontId" | "fontWeight" | "italic" | "text">,
): boolean {
  return document.fonts.check(fontShorthand(layer), layer.text || "A");
}

/** Waits for everything a design draws with. Broken images are skipped. */
export async function preloadAssets(
  layers: ReadonlyArray<Layer | LayerDraft>,
): Promise<void> {
  await Promise.all(
    layers.map(async (layer) => {
      if ("src" in layer) await loadCachedImage(layer.src).catch(() => undefined);
      if (layer.type === "text") await loadFont(layer).catch(() => undefined);
    }),
  );
}
