export const ART_IDS = [
  "contours",
  "relief",
  "watershed",
  "blocks",
  "tracts",
  "stack",
  "iso",
  "globe",
  "hex",
  "flow",
  "points",
  "ridges",
  "charts",
] as const;

export type ArtId = (typeof ART_IDS)[number];

export const ART_LABELS: Record<ArtId, string> = {
  contours: "Contours",
  relief: "Shaded relief",
  watershed: "Watershed",
  blocks: "City blocks",
  tracts: "Tracts",
  stack: "Layer stack",
  iso: "3D city",
  globe: "Globe",
  hex: "Hexbins",
  flow: "Flow lines",
  points: "Point clusters",
  ridges: "Ridgelines",
  charts: "Dashboard",
};
