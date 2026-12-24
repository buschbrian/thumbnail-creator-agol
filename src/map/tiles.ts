export interface Extent {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface MapView {
  lon: number;
  lat: number;
  /** Web map zoom; may be fractional. */
  zoom: number;
}

export type BasemapId = "imagery" | "hybrid" | "topo" | "relief";

export interface Basemap {
  id: BasemapId;
  label: string;
  service: string;
  maxZoom: number;
  /** Extra tile zoom for sharper output. Kept at 0 where labels would shrink. */
  detail: number;
}

/** USGS National Map basemaps: public domain, no key, United States only. */
export const BASEMAPS: readonly Basemap[] = [
  { id: "imagery", label: "Imagery", service: "USGSImageryOnly", maxZoom: 16, detail: 1 },
  { id: "hybrid", label: "Imagery + labels", service: "USGSImageryTopo", maxZoom: 16, detail: 0 },
  { id: "topo", label: "Topo", service: "USGSTopo", maxZoom: 16, detail: 0 },
  { id: "relief", label: "Shaded relief", service: "USGSShadedReliefOnly", maxZoom: 16, detail: 1 },
];

export const TILE_SIZE = 256;
const MAX_LAT = 85.0511;

export function findBasemap(id: BasemapId): Basemap {
  return BASEMAPS.find((b) => b.id === id) ?? BASEMAPS[0];
}

export function tileUrl(basemap: Basemap, z: number, x: number, y: number): string {
  return `https://basemap.nationalmap.gov/arcgis/rest/services/${basemap.service}/MapServer/tile/${z}/${y}/${x}`;
}

/** Longitude/latitude to pixels in the world map at a zoom level. */
export function toWorld(lon: number, lat: number, zoom: number): { x: number; y: number } {
  const size = TILE_SIZE * 2 ** zoom;
  const clamped = Math.min(MAX_LAT, Math.max(-MAX_LAT, lat));
  const sin = Math.sin((clamped * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

export function fromWorld(x: number, y: number, zoom: number): { lon: number; lat: number } {
  const size = TILE_SIZE * 2 ** zoom;
  return {
    lon: (x / size) * 360 - 180,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI,
  };
}

/** The view that shows an extent inside a box, with a margin around it. */
export function fitExtent(
  extent: Extent,
  width: number,
  height: number,
  margin = 0.08,
): MapView {
  const a = toWorld(extent.west, extent.north, 0);
  const b = toWorld(extent.east, extent.south, 0);
  const room = 1 - margin * 2;
  const zoom = Math.log2(
    Math.min(
      (width * room) / Math.max(1e-9, b.x - a.x),
      (height * room) / Math.max(1e-9, b.y - a.y),
    ),
  );
  const center = fromWorld((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
  return { ...center, zoom: Math.min(16, Math.max(3, zoom)) };
}

/** True where the USGS basemaps have detail worth using. */
export function isCovered({ lon, lat }: { lon: number; lat: number }): boolean {
  const lower48 = lon > -125.5 && lon < -66 && lat > 24 && lat < 50;
  const alaska = lon > -172 && lon < -129 && lat > 51 && lat < 72;
  const hawaii = lon > -161 && lon < -154 && lat > 18.5 && lat < 22.8;
  const puertoRico = lon > -68 && lon < -64 && lat > 17.5 && lat < 18.8;
  return lower48 || alaska || hawaii || puertoRico;
}

export interface TilePlacement {
  z: number;
  x: number;
  y: number;
  left: number;
  top: number;
  size: number;
}

/** Tiles that cover a view, with where to draw each one in the box. */
export function tilesForView(
  view: MapView,
  width: number,
  height: number,
  basemap: Basemap,
  extraDetail = 0,
): TilePlacement[] {
  const z = Math.min(basemap.maxZoom, Math.max(0, Math.round(view.zoom + extraDetail)));
  const scale = 2 ** (view.zoom - z);
  const size = TILE_SIZE * scale;
  const center = toWorld(view.lon, view.lat, z);
  const originX = center.x * scale - width / 2;
  const originY = center.y * scale - height / 2;
  const count = 2 ** z;
  const out: TilePlacement[] = [];
  for (let y = Math.floor(originY / size); y * size < originY + height; y++) {
    if (y < 0 || y >= count) continue;
    for (let x = Math.floor(originX / size); x * size < originX + width; x++) {
      out.push({
        z,
        x: ((x % count) + count) % count,
        y,
        left: x * size - originX,
        top: y * size - originY,
        size,
      });
    }
  }
  return out;
}
