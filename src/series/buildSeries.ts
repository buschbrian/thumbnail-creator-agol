import { fetchAgolInfo, fetchImageFile, type AgolSourceInfo } from "../agol/fetchInfo";
import { hashString } from "../art/noise";
import { csvCell, createZip, uniqueNames } from "../export/zip";
import { exportDesign, type ExportedImage } from "../export/exportNow";
import { snapshotMap } from "../map/snapshot";
import { fitExtent, isCovered, type BasemapId } from "../map/tiles";
import { NEUTRAL_ADJUST } from "../render/imageFx";
import { TEXT_LIMITS } from "../state/types";
import type { DesignState, DocumentSpec, ImageAdjust } from "../state/types";
import { buildDesign } from "../templates/design";
import { DEFAULT_ITEM_TYPE, matchItemType } from "../templates/itemTypes";
import type { TemplateContent } from "../templates/kit";
import { themeDuotone, type Theme } from "../theme/themes";
import { importImage } from "../ui/importImage";
import type { ExportSettings } from "../ui/uiStore";
import type { SeriesEntry } from "./parseSeries";

export type Backdrop = "art" | "imagery" | "topo" | "relief" | "thumbnail";

export interface SeriesOptions {
  width: number;
  height: number;
  theme: Theme;
  /** Undefined picks a layout to suit each item type. */
  templateId?: string;
  backdrop: Backdrop;
  logo?: TemplateContent["logo"];
}

export interface SeriesResult {
  line: string;
  design?: DesignState;
  /** Why the item failed, or what was used instead of the chosen backdrop. */
  note?: string;
}

const BASEMAP: Partial<Record<Backdrop, BasemapId>> = {
  imagery: "imagery",
  topo: "topo",
  relief: "relief",
};

/** Shaded relief is nearly white on flat ground, so dark themes need it darkened. */
function reliefAdjust(theme: Theme): ImageAdjust {
  const duotone = themeDuotone(theme);
  return duotone.dark === theme.ground
    ? { ...NEUTRAL_ADJUST, brightness: -48, contrast: 90, duotone }
    : { ...NEUTRAL_ADJUST, contrast: 40, duotone };
}

async function backdropFor(
  info: AgolSourceInfo,
  { backdrop, width, height }: SeriesOptions,
): Promise<{ src?: string; note?: string }> {
  if (backdrop === "art") return {};
  if (backdrop === "thumbnail") {
    if (!info.thumbnailAbsoluteUrl) return { note: "No current thumbnail, so map art was used." };
    return { src: (await importImage(await fetchImageFile(info.thumbnailAbsoluteUrl))).src };
  }
  const { extent } = info;
  if (!extent) return { note: "The item has no map extent, so map art was used." };
  const view = fitExtent(extent, width, height, 0);
  if (!isCovered(view)) return { note: "Outside USGS map coverage, so map art was used." };
  return { src: await snapshotMap(view, width, height, BASEMAP[backdrop] ?? "imagery") };
}

export async function buildSeriesItem(
  entry: SeriesEntry,
  options: SeriesOptions,
): Promise<SeriesResult> {
  if (entry.kind === "unknown") {
    return { line: entry.line, note: "This is not an ArcGIS item, app or service link." };
  }
  let info: AgolSourceInfo | undefined;
  if (entry.kind === "arcgis") {
    try {
      info = await fetchAgolInfo(entry.target);
    } catch (error) {
      return { line: entry.line, note: (error as Error).message };
    }
  }
  const type =
    (entry.kind === "manual"
      ? matchItemType(entry.itemType, entry.title)
      : matchItemType(info?.typeName, info?.tags.join(" "))) ?? DEFAULT_ITEM_TYPE;

  let picture: { src?: string; note?: string } = {};
  if (info) {
    try {
      picture = await backdropFor(info, options);
    } catch (error) {
      picture = { note: `${(error as Error).message} Map art was used.` };
    }
  }

  const doc: DocumentSpec = {
    width: options.width,
    height: options.height,
    title: entry.kind === "manual" ? entry.title : (info?.title ?? "").slice(0, TEXT_LIMITS.title),
    subtitle: entry.kind === "manual" ? entry.subtitle : "",
    itemType: type.label,
  };
  return {
    line: entry.line,
    note: picture.note,
    design: buildDesign({
      doc,
      templateId: options.templateId ?? type.templateId,
      theme: options.theme,
      logo: options.logo,
      photo: picture.src
        ? {
            src: picture.src,
            fit: "cover",
            ...(options.backdrop === "relief"
              ? { adjust: reliefAdjust(options.theme) }
              : {}),
          }
        : undefined,
      art: { artId: type.artId, seed: 1 + (hashString(entry.line) % 9999), detail: 1 },
    }),
  };
}

/** Runs a job over every item, a few at a time, keeping results in order. */
export async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  job: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++;
      results[index] = await job(items[index], index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** A zip of every finished thumbnail, plus a spreadsheet of alt text. */
export async function zipSeries(
  results: readonly SeriesResult[],
  settings: ExportSettings,
): Promise<Blob> {
  const done = results.filter((r): r is SeriesResult & { design: DesignState } => Boolean(r.design));
  const images: ExportedImage[] = [];
  for (const result of done) images.push(await exportDesign(result.design, settings));
  const names = uniqueNames(images.map((image) => image.filename));
  const rows = [
    ["file", "title", "source", "alt text"],
    ...done.map((r, i) => [names[i], r.design.doc.title, r.line, images[i].altText]),
  ];
  const csv = `\ufeff${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
  return createZip([
    ...(await Promise.all(
      images.map(async (image, i) => ({
        name: names[i],
        bytes: new Uint8Array(await image.blob.arrayBuffer()),
      })),
    )),
    { name: "alt-text.csv", bytes: new TextEncoder().encode(csv) },
  ]);
}
