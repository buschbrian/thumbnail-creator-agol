import { useEffect, useMemo, useReducer } from "react";
import type { ArtLayer, FitMode, ImageAdjust, TextLayer } from "../state/types";
import { drawArt } from "../art/generators";
import { cachedImage, isFontReady, loadCachedImage, loadFont } from "./assets";
import { renderPicture } from "./imageFx";

const MAX_CANVAS_EDGE = 3200;

function pixelScale(width: number, height: number, quality: number): number {
  return Math.min(quality, MAX_CANVAS_EDGE / Math.max(width, height, 1));
}

export function useCachedImage(src: string): HTMLImageElement | undefined {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const image = cachedImage(src);
  useEffect(() => {
    if (cachedImage(src)) return;
    let alive = true;
    loadCachedImage(src).then(
      () => alive && refresh(),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [src]);
  return image;
}

export function useFontReady(layer: TextLayer): boolean {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const ready = isFontReady(layer);
  const { fontId, fontWeight, italic, text } = layer;
  useEffect(() => {
    if (ready) return;
    let alive = true;
    loadFont({ fontId, fontWeight, italic, text }).then(
      () => alive && refresh(),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [ready, fontId, fontWeight, italic, text]);
  return ready;
}

export interface PictureSource {
  src: string;
  fit: FitMode;
  zoom?: number;
  focalX?: number;
  focalY?: number;
  adjust?: ImageAdjust;
}

export function usePicture(
  source: PictureSource,
  width: number,
  height: number,
  quality: number,
): HTMLCanvasElement | undefined {
  const image = useCachedImage(source.src);
  const { fit, zoom, focalX, focalY, adjust } = source;
  return useMemo(
    () =>
      image
        ? renderPicture(
            image,
            width,
            height,
            fit,
            { zoom, focalX, focalY, adjust },
            pixelScale(width, height, quality),
          )
        : undefined,
    [image, width, height, fit, zoom, focalX, focalY, adjust, quality],
  );
}

export function useArt(
  layer: ArtLayer,
  width: number,
  height: number,
  quality: number,
): HTMLCanvasElement {
  const { artId, seed, detail } = layer;
  const colors = layer.colors.join(",");
  return useMemo(() => {
    const scale = pixelScale(width, height, quality);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(canvas.width / width, canvas.height / height);
      drawArt(ctx, width, height, { artId, seed, detail, colors: colors.split(",") });
    }
    return canvas;
  }, [artId, seed, detail, colors, width, height, quality]);
}
