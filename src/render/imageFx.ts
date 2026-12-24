import { hexToRgb } from "../brand/colorMath";
import type { FitMode, ImageAdjust, ImageCrop } from "../state/types";

export const NEUTRAL_ADJUST: ImageAdjust = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
};

export interface Placement {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where to draw a picture so it fills its box around the focal point. */
export function placeImage(
  naturalWidth: number,
  naturalHeight: number,
  boxWidth: number,
  boxHeight: number,
  fit: FitMode,
  crop: ImageCrop = {},
): Placement {
  const zoom = Math.max(1, crop.zoom ?? 1);
  let width = boxWidth * zoom;
  let height = boxHeight * zoom;
  if (fit !== "stretch") {
    const pick = fit === "cover" ? Math.max : Math.min;
    const scale =
      pick(boxWidth / naturalWidth, boxHeight / naturalHeight) * zoom;
    width = naturalWidth * scale;
    height = naturalHeight * scale;
  }
  return {
    x: (boxWidth - width) * (crop.focalX ?? 0.5),
    y: (boxHeight - height) * (crop.focalY ?? 0.5),
    width,
    height,
  };
}

/** Adjusts RGBA pixels in place. The same input always gives the same output. */
export function adjustPixels(data: Uint8ClampedArray, adjust: ImageAdjust): void {
  const bright = 1 + adjust.brightness / 100;
  const contrast = adjust.contrast >= 0
    ? 1 + (adjust.contrast / 100) * 1.5
    : 1 + adjust.contrast / 100;
  const sat = 1 + adjust.saturation / 100;
  const duo = adjust.duotone
    ? { dark: hexToRgb(adjust.duotone.dark), light: hexToRgb(adjust.duotone.light) }
    : null;
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = ((grey + (r - grey) * sat) * bright - 128) * contrast + 128;
    g = ((grey + (g - grey) * sat) * bright - 128) * contrast + 128;
    b = ((grey + (b - grey) * sat) * bright - 128) * contrast + 128;
    if (duo) {
      const t = Math.min(1, Math.max(0, (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255));
      r = duo.dark[0] + (duo.light[0] - duo.dark[0]) * t;
      g = duo.dark[1] + (duo.light[1] - duo.dark[1]) * t;
      b = duo.dark[2] + (duo.light[2] - duo.dark[2]) * t;
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** Three box passes, close to a Gaussian. Safari has no canvas filter to rely on. */
export function blurPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.round(radius);
  if (r < 1) return;
  const line = new Float32Array(Math.max(width, height) * 4);
  const pass = (count: number, stride: number, start: number): void => {
    const sum = [0, 0, 0, 0];
    const at = (i: number): number =>
      start + Math.min(count - 1, Math.max(0, i)) * stride;
    for (let k = -r; k <= r; k++) {
      for (let c = 0; c < 4; c++) sum[c] += data[at(k) + c];
    }
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 4; c++) {
        line[i * 4 + c] = sum[c] / (2 * r + 1);
        sum[c] += data[at(i + r + 1) + c] - data[at(i - r) + c];
      }
    }
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 4; c++) data[start + i * stride + c] = line[i * 4 + c];
    }
  };
  for (let n = 0; n < 3; n++) {
    for (let y = 0; y < height; y++) pass(width, 4, y * width * 4);
    for (let x = 0; x < width; x++) pass(height, width * 4, x * 4);
  }
}

export function isNeutral(adjust: ImageAdjust | undefined): boolean {
  return (
    !adjust ||
    (adjust.brightness === 0 &&
      adjust.contrast === 0 &&
      adjust.saturation === 0 &&
      adjust.blur === 0 &&
      !adjust.duotone)
  );
}

/** Draws the cropped, adjusted picture to a canvas sized for its box. */
export function renderPicture(
  image: HTMLImageElement,
  boxWidth: number,
  boxHeight: number,
  fit: FitMode,
  crop: ImageCrop,
  pixelScale: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(boxWidth * pixelScale));
  canvas.height = Math.max(1, Math.round(boxHeight * pixelScale));
  const ctx = canvas.getContext("2d", { willReadFrequently: !isNeutral(crop.adjust) });
  if (!ctx) return canvas;
  ctx.imageSmoothingQuality = "high";
  const p = placeImage(
    image.naturalWidth || 1,
    image.naturalHeight || 1,
    canvas.width,
    canvas.height,
    fit,
    crop,
  );
  ctx.drawImage(image, p.x, p.y, p.width, p.height);
  if (crop.adjust && !isNeutral(crop.adjust)) {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    blurPixels(pixels.data, canvas.width, canvas.height, crop.adjust.blur * pixelScale);
    adjustPixels(pixels.data, crop.adjust);
    ctx.putImageData(pixels, 0, 0);
  }
  return canvas;
}
