import { loadCachedImage } from "../render/assets";

export interface ImportedImage {
  src: string;
  width: number;
  height: number;
}

const MAX_EDGE = 2600;
const KEEP_AS_IS = new Set(["image/png", "image/jpeg", "image/webp"]);
/** SVG logos without a size are drawn this wide. */
const VECTOR_WIDTH = 900;

/**
 * Turns a picked, dropped or pasted file into a local picture. SVG, GIF, AVIF
 * and very large files are redrawn as PNG so projects can always embed them.
 */
export async function importImage(file: File): Promise<ImportedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`"${file.name}" is not an image file.`);
  }
  const url = URL.createObjectURL(file);
  let image: HTMLImageElement;
  try {
    image = await loadCachedImage(url);
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`Could not read "${file.name}".`);
  }
  const isVector = file.type === "image/svg+xml";
  const naturalWidth = image.naturalWidth || VECTOR_WIDTH;
  const naturalHeight = image.naturalHeight || VECTOR_WIDTH;
  const longest = Math.max(naturalWidth, naturalHeight);
  if (KEEP_AS_IS.has(file.type) && longest <= MAX_EDGE) {
    return { src: url, width: naturalWidth, height: naturalHeight };
  }
  const scale = isVector ? VECTOR_WIDTH / naturalWidth : Math.min(1, MAX_EDGE / longest);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable in this browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    file.type === "image/jpeg"
      ? canvas.toBlob(resolve, "image/jpeg", 0.92)
      : canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw new Error(`Could not convert "${file.name}".`);
  URL.revokeObjectURL(url);
  return { src: URL.createObjectURL(blob), width: canvas.width, height: canvas.height };
}
