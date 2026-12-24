import type { ArtId } from "../art/artIds";

export interface ItemType {
  id: string;
  label: string;
  /** Short label printed on the thumbnail. */
  kicker: string;
  iconId: string;
  artId: ArtId;
  templateId: string;
  /** Matched against the ArcGIS type name, then against tags. */
  pattern: RegExp;
}

/** Most specific first; the first match wins. */
export const ITEM_TYPES: readonly ItemType[] = [
  { id: "dashboard", label: "Dashboard", kicker: "Dashboard", iconId: "dashboard", artId: "charts", templateId: "browser", pattern: /dashboard/i },
  { id: "storymap", label: "StoryMap", kicker: "StoryMap", iconId: "book", artId: "relief", templateId: "horizon", pattern: /story\s*map|journal|cascade|tour/i },
  { id: "survey", label: "Survey", kicker: "Survey", iconId: "formField", artId: "points", templateId: "phone", pattern: /survey|\bform\b/i },
  { id: "scene", label: "3D scene", kicker: "3D scene", iconId: "layer3D", artId: "iso", templateId: "lens", pattern: /scene|3d/i },
  { id: "imagery", label: "Imagery", kicker: "Imagery", iconId: "layerBasemap", artId: "relief", templateId: "sheet", pattern: /image|imagery|raster|lidar|elevation/i },
  { id: "webmap", label: "Web map", kicker: "Web map", iconId: "map", artId: "blocks", templateId: "side-panel", pattern: /web\s*map(?!ping)|webmap|map\s*(service|viewer)|wms|wfs/i },
  { id: "site", label: "Hub site", kicker: "Site", iconId: "browser", artId: "tracts", templateId: "browser", pattern: /\bhub\b|\bsite\b|\bpage\b/i },
  { id: "app", label: "App", kicker: "Web app", iconId: "apps", artId: "blocks", templateId: "side-panel", pattern: /app|experience|instant|web\s*mapping/i },
  { id: "dataset", label: "Table or file", kicker: "Dataset", iconId: "table", artId: "hex", templateId: "badge", pattern: /csv|spreadsheet|table|dataset|excel|pdf|document/i },
  { id: "feature", label: "Feature layer", kicker: "Feature layer", iconId: "layers", artId: "stack", templateId: "slant", pattern: /feature|layer|geodatabase|shapefile|geojson|kml|vector\s*tile|tile/i },
];

export const DEFAULT_ITEM_TYPE = ITEM_TYPES.find((t) => t.id === "webmap") as ItemType;

export function matchItemType(...texts: ReadonlyArray<string | undefined>): ItemType | undefined {
  for (const text of texts) {
    if (!text) continue;
    const found = ITEM_TYPES.find((t) => t.pattern.test(text));
    if (found) return found;
  }
  return undefined;
}

/** The type behind a stored label such as "Web Map" or "Feature Service". */
export function itemTypeFor(label: string | undefined): ItemType {
  return ITEM_TYPES.find((t) => t.label === label) ?? matchItemType(label) ?? DEFAULT_ITEM_TYPE;
}
