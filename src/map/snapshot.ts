import { findBasemap, tilesForView, tileUrl, type BasemapId, type MapView } from "./tiles";

const tiles = new Map<string, Promise<HTMLImageElement | null>>();
const MAX_CACHED_TILES = 400;

/** Loads a tile with CORS so the canvas can still be exported. */
export function loadTile(url: string): Promise<HTMLImageElement | null> {
  const known = tiles.get(url);
  if (known) return known;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => {
      tiles.delete(url);
      resolve(null);
    };
    image.src = url;
  });
  if (tiles.size >= MAX_CACHED_TILES) tiles.delete(tiles.keys().next().value as string);
  tiles.set(url, promise);
  return promise;
}

/** Draws a map view to a picture and returns a local URL for it. */
export async function snapshotMap(
  view: MapView,
  width: number,
  height: number,
  basemapId: BasemapId,
): Promise<string> {
  const basemap = findBasemap(basemapId);
  const ratio = Math.min(2, 2400 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable in this browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.scale(canvas.width / width, canvas.height / height);

  const plan = tilesForView(view, width, height, basemap, basemap.detail);
  const images = await Promise.all(
    plan.map((t) => loadTile(tileUrl(basemap, t.z, t.x, t.y))),
  );
  let drawn = 0;
  plan.forEach((t, i) => {
    const image = images[i];
    if (!image) return;
    // A hair of overlap hides seams between tiles.
    ctx.drawImage(image, t.left, t.top, t.size + 0.6, t.size + 0.6);
    drawn++;
  });
  if (drawn === 0) {
    throw new Error("The USGS map service did not answer. Try again in a moment.");
  }
  if (drawn < plan.length) {
    throw new Error(`${plan.length - drawn} of ${plan.length} map tiles did not load. Try again.`);
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob) throw new Error("The map picture could not be created.");
  return URL.createObjectURL(blob);
}
