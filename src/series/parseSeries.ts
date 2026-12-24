import { TEXT_LIMITS } from "../state/types";
import { parseAgolInput, type AgolTarget } from "../agol/parseInput";

export const MAX_SERIES = 60;

export type SeriesEntry =
  | { kind: "arcgis"; line: string; target: AgolTarget }
  | { kind: "manual"; line: string; title: string; subtitle: string; itemType: string }
  | { kind: "unknown"; line: string };

/**
 * One item per line: an ArcGIS link, an item ID, or "Title | Subtitle | Type"
 * for items that are not public.
 */
export function parseSeries(text: string): SeriesEntry[] {
  const seen = new Set<string>();
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !seen.has(line) && Boolean(seen.add(line)))
    .map((line): SeriesEntry => {
      const target = parseAgolInput(line);
      if (target) return { kind: "arcgis", line, target };
      if (/^https?:\/\//i.test(line)) return { kind: "unknown", line };
      const [title, subtitle = "", itemType = ""] = line.split("|").map((part) => part.trim());
      return title
        ? { kind: "manual", line, title: title.slice(0, TEXT_LIMITS.title), subtitle: subtitle.slice(0, TEXT_LIMITS.subtitle), itemType }
        : { kind: "unknown", line };
    });
}
