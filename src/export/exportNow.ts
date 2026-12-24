import { useEditorStore } from "../state/store";
import type { DesignState } from "../state/types";
import { canvasToBlob, renderDesignToCanvas } from "../render/renderDesign";
import { useUIStore, type ExportSettings } from "../ui/uiStore";
import { resolveAltText } from "./altText";
import { downloadBlob } from "./download";
import { buildFilename } from "./filename";
import { embedJpegMetadata, embedPngMetadata } from "./metadata";

export interface ExportedImage {
  blob: Blob;
  filename: string;
  altText: string;
}

/** Turns any design into a finished file at its exact pixel size. */
export async function exportDesign(
  design: DesignState,
  { format, quality }: ExportSettings,
): Promise<ExportedImage> {
  const { doc, layers } = design;
  const altText = resolveAltText(doc, layers);
  const raw = await canvasToBlob(await renderDesignToCanvas(design), format, quality);
  const metadata = { title: doc.title || "Thumbnail", description: altText };
  return {
    blob:
      format === "png"
        ? await embedPngMetadata(raw, metadata)
        : await embedJpegMetadata(raw, metadata),
    filename: buildFilename(doc.title, doc.width, doc.height, format),
    altText,
  };
}

export async function performExport(): Promise<void> {
  const ui = useUIStore.getState();
  if (ui.exportBusy) return;
  ui.setExportBusy(true);
  try {
    const { blob, filename } = await exportDesign(
      useEditorStore.getState(),
      ui.exportSettings,
    );
    downloadBlob(blob, filename);
    ui.markSaved();
    ui.pushAlert("success", "Exported", `${filename} has its alt text embedded.`);
  } catch (error) {
    ui.pushAlert("danger", "Export failed", (error as Error).message);
  } finally {
    ui.setExportBusy(false);
  }
}

export async function copyImage(): Promise<void> {
  const ui = useUIStore.getState();
  try {
    // Safari only allows this when the promise is handed over inside the click.
    const png = renderDesignToCanvas(useEditorStore.getState()).then((canvas) =>
      canvasToBlob(canvas, "png", 100),
    );
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    ui.pushAlert("success", "Image copied", "Paste it anywhere that takes pictures.");
  } catch {
    ui.pushAlert("danger", "Copy failed", "Your browser blocked it. Use Download instead.");
  }
}
