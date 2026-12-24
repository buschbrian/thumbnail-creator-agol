import { SegmentedField, SliderField, TextField } from "../panels/fields";
import { CheckList, ItemCard } from "../panels/ItemCard";
import { resolveAltText, generateAltText } from "../export/altText";
import { copyImage, performExport } from "../export/exportNow";
import { buildFilename } from "../export/filename";
import { useDomEvents } from "../hooks/useDomEvents";
import { useChecks } from "../quality/useChecks";
import { DesignStage } from "../render/DesignStage";
import { useEditorStore } from "../state/store";
import { useUIStore } from "../ui/uiStore";

const PREVIEW = { width: 420, height: 300 };

export function ExportDialog() {
  const doc = useEditorStore((s) => s.doc);
  const layers = useEditorStore((s) => s.layers);
  const backgroundColor = useEditorStore((s) => s.backgroundColor);
  const { format, quality } = useUIStore((s) => s.exportSettings);
  const busy = useUIStore((s) => s.exportBusy);
  const setExportSettings = useUIStore((s) => s.setExportSettings);
  const closeDialog = useUIStore((s) => s.closeDialog);
  const checks = useChecks();
  const dialogRef = useDomEvents([["calciteDialogClose", () => closeDialog()]]);
  const scale = Math.min(PREVIEW.width / doc.width, PREVIEW.height / doc.height);

  return (
    <calcite-dialog ref={dialogRef} open modal heading="Export thumbnail" width-scale="m" className="wide-dialog">
      <div className="dialog-body export-body">
        <div className="export-previews">
          <div className="export-main">
            <DesignStage
              design={{ doc, layers, backgroundColor }}
              width={Math.round(doc.width * scale)}
              quality={1.5}
            />
          </div>
          <ItemCard />
        </div>
        <div className="export-settings">
          <CheckList checks={checks} />
          <SegmentedField
            label="Format"
            value={format}
            options={[
              { value: "png", label: "PNG" },
              { value: "jpeg", label: "JPEG" },
            ]}
            onChange={(next) => setExportSettings({ format: next })}
          />
          {format === "jpeg" ? (
            <SliderField
              label="Quality"
              min={40}
              max={100}
              suffix="%"
              value={quality}
              onChange={(next) => setExportSettings({ quality: next })}
            />
          ) : null}
          <TextField
            label="Alt text"
            multiline
            value={resolveAltText(doc, layers)}
            onChange={(text) =>
              useEditorStore
                .getState()
                .setAltTextOverride(text === generateAltText(doc, layers) ? "" : text)
            }
          />
          {doc.altTextOverride ? (
            <button
              type="button"
              className="link-btn"
              onClick={() => useEditorStore.getState().setAltTextOverride("")}
            >
              Write it for me again
            </button>
          ) : null}
          <p className="field-hint export-filename">
            {buildFilename(doc.title, doc.width, doc.height, format)}
          </p>
        </div>
      </div>
      <calcite-button slot="footer-start" kind="neutral" appearance="outline-fill" icon-start="copy-to-clipboard" onClick={() => void copyImage()}>
        Copy image
      </calcite-button>
      <calcite-button
        slot="footer-end"
        icon-start="download"
        loading={busy}
        onClick={() => void performExport().then(closeDialog)}
      >
        Download {format.toUpperCase()}
      </calcite-button>
    </calcite-dialog>
  );
}
