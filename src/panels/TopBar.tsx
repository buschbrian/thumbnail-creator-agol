import { useEffect, useRef, useState } from "react";
import { useDomEvents } from "../hooks/useDomEvents";
import { useHistoryFlags } from "../hooks/useHistoryFlags";
import { matchingSizePreset, SIZE_PRESETS } from "../presets/presets";
import {
  downloadPreparedProject,
  prepareProjectExport,
  type PreparedProjectExport,
} from "../project/exportProject";
import { useEditorStore } from "../state/store";
import { IconButton, LineIcon } from "../ui/lines";
import { brandLogo, openFile } from "../ui/openFile";
import { useUIStore } from "../ui/uiStore";

const MIN_EDGE = 50;
const MAX_EDGE = 8000;

function BrandMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <rect x="1" y="4" width="24" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M2 18c4-1 5-7 9-7s5 5 14 3" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".55" />
      <path d="M2 21c5 0 6-6 9.500-6s5.500 4 13 3" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".55" />
      <path d="M17 12V5.500l5.500 2.200L17 10" fill="#ff5c8a" stroke="#ff5c8a" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function SizeMenu({ onClose }: { onClose: () => void }) {
  const doc = useEditorStore((s) => s.doc);
  const setSize = useEditorStore((s) => s.setSize);
  const [custom, setCustom] = useState({ width: String(doc.width), height: String(doc.height) });
  const cardRef = useRef<HTMLDivElement>(null);
  const active = matchingSizePreset(doc.width, doc.height)?.id;

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (!cardRef.current?.parentElement?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const bind = (edge: "width" | "height") =>
    [
      "calciteInputNumberInput",
      (e: Event) => {
        const { value } = e.target as HTMLInputElement;
        setCustom((now) => ({ ...now, [edge]: value }));
      },
    ] as const;
  const widthRef = useDomEvents([bind("width")]);
  const heightRef = useDomEvents([bind("height")]);

  const applyCustom = (): void => {
    const width = Math.round(Number(custom.width));
    const height = Math.round(Number(custom.height));
    if (![width, height].every((n) => n >= MIN_EDGE && n <= MAX_EDGE)) {
      useUIStore
        .getState()
        .pushAlert("warning", "Check the size", `Use ${MIN_EDGE} to ${MAX_EDGE} pixels on each side.`);
      return;
    }
    setSize(width, height);
    onClose();
  };

  return (
    <div className="size-menu" ref={cardRef} role="dialog" aria-label="Canvas size">
      {SIZE_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          className={`size-option${active === preset.id ? " is-active" : ""}`}
          onClick={() => {
            setSize(preset.width, preset.height);
            onClose();
          }}
        >
          <span>
            {preset.label}
            <small>{preset.description}</small>
          </span>
          <span className="size-option-dims">
            {preset.width} × {preset.height}
          </span>
        </button>
      ))}
      <div className="size-menu-custom">
        <calcite-input-number ref={widthRef} scale="s" value={custom.width} number-button-type="none" aria-label="Custom width in pixels" label="Custom width in pixels" />
        <span aria-hidden="true">×</span>
        <calcite-input-number ref={heightRef} scale="s" value={custom.height} number-button-type="none" aria-label="Custom height in pixels" label="Custom height in pixels" />
        <calcite-button scale="s" kind="neutral" appearance="outline-fill" onClick={applyCustom}>
          Apply
        </calcite-button>
      </div>
    </div>
  );
}

function SaveButton() {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PreparedProjectExport | null>(null);
  const dialogRef = useDomEvents([["calciteDialogClose", () => setPending(null)]]);

  const download = (project: PreparedProjectExport, acceptWarnings: boolean): void => {
    downloadPreparedProject(project, { acceptWarnings });
    const ui = useUIStore.getState();
    ui.markSaved();
    ui.pushAlert("success", "Project saved", `Open ${project.filename} later to keep editing.`);
  };
  const failed = (error: unknown): void =>
    useUIStore.getState().pushAlert("danger", "Project save failed", (error as Error).message);

  const save = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const { doc, backgroundColor, layers } = useEditorStore.getState();
      const prepared = await prepareProjectExport({ doc, backgroundColor, layers });
      if (prepared.warnings.length > 0) setPending(prepared);
      else download(prepared, false);
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="bar-btn" disabled={busy} onClick={() => void save()}>
        Save project
      </button>
      {pending ? (
        <calcite-dialog ref={dialogRef} open modal heading="Large project" width-scale="s">
          <p className="dialog-text">{pending.warnings[0].message}</p>
          <calcite-button slot="footer-start" kind="neutral" appearance="transparent" onClick={() => setPending(null)}>
            Cancel
          </calcite-button>
          <calcite-button
            slot="footer-end"
            onClick={() => {
              try {
                download(pending, true);
              } catch (error) {
                failed(error);
              }
              setPending(null);
            }}
          >
            Save anyway
          </calcite-button>
        </calcite-dialog>
      ) : null}
    </>
  );
}

export function TopBar() {
  const doc = useEditorStore((s) => s.doc);
  const flags = useHistoryFlags();
  const [sizeOpen, setSizeOpen] = useState(false);
  const openRef = useRef<HTMLInputElement>(null);
  const openDialog = useUIStore((s) => s.openDialog);

  return (
    <div className="topbar">
      <div className="brand">
        <BrandMark />
        <h1>
          Thumbnail Maker <span>for ArcGIS Online</span>
        </h1>
      </div>

      <div className="topbar-group">
        <IconButton icon="undo" label="Undo" disabled={!flags.canUndo} onClick={() => useEditorStore.temporal.getState().undo()} />
        <IconButton icon="redo" label="Redo" disabled={!flags.canRedo} onClick={() => useEditorStore.temporal.getState().redo()} />
        <div className="size-anchor">
          <button
            type="button"
            className="bar-btn"
            aria-haspopup="dialog"
            aria-expanded={sizeOpen}
            aria-label={`Canvas size ${doc.width} by ${doc.height} pixels. Change size`}
            onClick={() => setSizeOpen((open) => !open)}
          >
            {doc.width} × {doc.height}
          </button>
          {sizeOpen ? <SizeMenu onClose={() => setSizeOpen(false)} /> : null}
        </div>
        <button
          type="button"
          className="bar-btn shuffle-btn"
          title="Try a random layout, theme and artwork. Undo brings the last one back."
          onClick={() => useEditorStore.getState().shuffle(Date.now(), brandLogo())}
        >
          <LineIcon id="shuffle" />
          Shuffle
        </button>
      </div>

      <div className="topbar-group topbar-end">
        <input
          ref={openRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Open a saved project"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void openFile(file);
          }}
        />
        <button type="button" className="bar-btn" onClick={() => openRef.current?.click()}>
          Open
        </button>
        <SaveButton />
        <button type="button" className="bar-btn is-outlined" onClick={() => openDialog("series")}>
          From ArcGIS
        </button>
        <button type="button" className="bar-btn is-primary" onClick={() => openDialog("export")}>
          Export
        </button>
      </div>
    </div>
  );
}
