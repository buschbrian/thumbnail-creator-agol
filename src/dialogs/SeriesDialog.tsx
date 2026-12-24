import { useEffect, useMemo, useRef, useState } from "react";
import { downloadBlob } from "../export/download";
import { useDomEvents } from "../hooks/useDomEvents";
import { Field, SelectField } from "../panels/fields";
import { DesignStage } from "../render/DesignStage";
import {
  buildSeriesItem,
  mapLimited,
  zipSeries,
  type Backdrop,
  type SeriesResult,
} from "../series/buildSeries";
import { MAX_SERIES, parseSeries } from "../series/parseSeries";
import { useEditorStore } from "../state/store";
import type { DesignState } from "../state/types";
import { DEFAULT_THEME } from "../templates/design";
import { TEMPLATES } from "../templates/templates";
import { brandLogo } from "../ui/openFile";
import { useUIStore } from "../ui/uiStore";

const AUTO = "auto";
const PARALLEL = 4;

const BACKDROPS: ReadonlyArray<{ value: Backdrop; label: string }> = [
  { value: "imagery", label: "Aerial imagery of the item's area" },
  { value: "relief", label: "Shaded relief in theme colors" },
  { value: "topo", label: "Topo map of the item's area" },
  { value: "thumbnail", label: "The item's current thumbnail" },
  { value: "art", label: "Map art" },
];

export function SeriesDialog() {
  const closeDialog = useUIStore((s) => s.closeDialog);
  const doc = useEditorStore((s) => s.doc);
  const theme = doc.theme ?? DEFAULT_THEME;
  const [text, setText] = useState("");
  const [backdrop, setBackdrop] = useState<Backdrop>("imagery");
  const [layout, setLayout] = useState(AUTO);
  const [results, setResults] = useState<SeriesResult[] | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [zipping, setZipping] = useState(false);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const entries = useMemo(() => parseSeries(text), [text]);
  const dialogRef = useDomEvents([["calciteDialogClose", () => closeDialog()]]);
  const textRef = useDomEvents([
    ["calciteTextAreaInput", (e) => setText((e.target as HTMLTextAreaElement).value)],
  ]);

  const openDesign = (design: DesignState): void => {
    useEditorStore.getState().loadDesign(design);
    closeDialog();
  };

  const make = async (): Promise<void> => {
    if (progress || entries.length === 0) return;
    const batch = entries.slice(0, MAX_SERIES);
    const options = {
      width: doc.width,
      height: doc.height,
      theme,
      templateId: layout === AUTO ? undefined : layout,
      backdrop,
      logo: brandLogo(),
    };
    setResults(null);
    setProgress({ done: 0, total: batch.length });
    const made = await mapLimited(batch, PARALLEL, async (entry) => {
      const result = await buildSeriesItem(entry, options).catch(
        (error: unknown): SeriesResult => ({ line: entry.line, note: (error as Error).message }),
      );
      if (open.current) setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
      return result;
    });
    // Closing the dialog cancels: never replace the design behind their back.
    if (!open.current) return;
    setProgress(null);
    if (made.length === 1 && made[0].design) {
      openDesign(made[0].design);
      if (made[0].note) useUIStore.getState().pushAlert("info", "Heads up", made[0].note);
    } else {
      setResults(made);
    }
  };

  const downloadAll = async (): Promise<void> => {
    if (!results || zipping) return;
    setZipping(true);
    const ui = useUIStore.getState();
    try {
      downloadBlob(await zipSeries(results, ui.exportSettings), "thumbnails.zip");
      ui.pushAlert("success", "Downloaded", "The zip includes a spreadsheet of alt text.");
    } catch (error) {
      ui.pushAlert("danger", "Download failed", (error as Error).message);
    } finally {
      setZipping(false);
    }
  };

  const finished = results?.filter((r) => r.design).length ?? 0;

  return (
    <calcite-dialog ref={dialogRef} open modal heading="Make thumbnails from ArcGIS items" width-scale="m" className="wide-dialog">
      <div className="dialog-body">
        {results ? (
          <ul className="series-grid" aria-label="Finished thumbnails">
            {results.map((result) => (
              <li key={result.line}>
                {result.design ? (
                  <button
                    type="button"
                    className="series-card"
                    aria-label={`Edit ${result.design.doc.title}`}
                    onClick={() => openDesign(result.design as DesignState)}
                  >
                    <DesignStage design={result.design} width={204} quality={1} />
                    <strong>{result.design.doc.title}</strong>
                  </button>
                ) : (
                  <div className="series-card is-failed">
                    <strong>{result.line}</strong>
                  </div>
                )}
                {result.note ? <small>{result.note}</small> : null}
              </li>
            ))}
          </ul>
        ) : (
          <>
            <Field label="Item links, one per line">
              <calcite-text-area
                ref={textRef}
                rows={6}
                value={text}
                resize="vertical"
                placeholder={
                  "https://www.arcgis.com/home/item.html?id=…\nhttps://storymaps.arcgis.com/stories/…\nSnow plow routes | Winter 2026 | Dashboard"
                }
                aria-label="Item links, one per line"
                label="Item links, one per line"
              />
            </Field>
            <p className="field-hint">
              Public items, apps and services fill themselves in. For private items, type the
              title, subtitle and type with | between them.
            </p>
            <div className="field-pair">
              <SelectField label="Picture" value={backdrop} options={BACKDROPS} onChange={(v) => setBackdrop(v as Backdrop)} />
              <SelectField
                label="Layout"
                value={layout}
                options={[
                  { value: AUTO, label: "Best for each item type" },
                  ...TEMPLATES.filter((t) => t.id !== "blank").map((t) => ({ value: t.id, label: t.name })),
                ]}
                onChange={setLayout}
              />
            </div>
            <p className="field-hint">
              Uses the {theme.name} colors at {doc.width} × {doc.height}, and your brand logo if you
              saved one.
              {entries.length > MAX_SERIES ? ` Only the first ${MAX_SERIES} lines will be made.` : ""}
            </p>
          </>
        )}
      </div>
      {results ? (
        <calcite-button slot="footer-start" kind="neutral" appearance="transparent" onClick={() => setResults(null)}>
          Back
        </calcite-button>
      ) : null}
      {results ? (
        <calcite-button slot="footer-end" icon-start="download" loading={zipping} disabled={finished === 0} onClick={() => void downloadAll()}>
          Download all {finished}
        </calcite-button>
      ) : (
        <calcite-button slot="footer-end" loading={Boolean(progress)} disabled={entries.length === 0} onClick={() => void make()}>
          {progress
            ? `Making ${progress.done} of ${progress.total}`
            : entries.length > 1
              ? `Make ${Math.min(entries.length, MAX_SERIES)} thumbnails`
              : "Make thumbnail"}
        </calcite-button>
      )}
    </calcite-dialog>
  );
}
