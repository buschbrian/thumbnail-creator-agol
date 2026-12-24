export interface SizePreset {
  id: string;
  label: string;
  description: string;
  width: number;
  height: number;
}

export const SIZE_PRESETS: readonly SizePreset[] = [
  { id: "agol", label: "ArcGIS Online", description: "Item thumbnail", width: 600, height: 400 },
  { id: "highres", label: "High resolution", description: "Same shape, twice the size", width: 1200, height: 800 },
  { id: "square", label: "Square", description: "Group or profile picture", width: 400, height: 400 },
  { id: "social", label: "Social card", description: "StoryMap cover or link preview", width: 1200, height: 630 },
];

export function matchingSizePreset(width: number, height: number): SizePreset | undefined {
  return SIZE_PRESETS.find((p) => p.width === width && p.height === height);
}
