import { useBrandStore } from "../brand/brandStore";
import { useEditorStore } from "../state/store";
import type { ShapeKind } from "../state/types";
import { shapePoints } from "../render/shapes";
import { TEXT_PRESETS } from "../templates/textPresets";
import { Glyph } from "../ui/Glyph";
import { importImage } from "../ui/importImage";
import { useUIStore } from "../ui/uiStore";
import { FileButton } from "./fields";

const QUICK_ICONS = [
  "map", "layers", "pin", "dashboard", "graphBar", "book", "globe", "apps",
  "table", "formField", "compass", "calendar", "home", "users", "car", "bus",
  "rain", "camera",
];

const SHAPES: ReadonlyArray<{ kind: ShapeKind; label: string }> = [
  { kind: "rectangle", label: "Rectangle" },
  { kind: "ellipse", label: "Ellipse" },
  { kind: "hexagon", label: "Hexagon" },
  { kind: "triangle", label: "Triangle" },
  { kind: "slant", label: "Slant" },
];

async function addFile(file: File, as: "addLogo" | "addImage"): Promise<void> {
  try {
    const { src, width, height } = await importImage(file);
    useEditorStore.getState()[as](src, width, height);
  } catch (error) {
    useUIStore.getState().pushAlert("danger", "Upload failed", (error as Error).message);
  }
}

export function ElementsPanel() {
  const logo = useBrandStore((s) => s.logo);
  return (
    <div className="tab-body">
      <h2 className="section-title">Text</h2>
      <div className="text-preset-list">
        {TEXT_PRESETS.map((preset) => (
          <button
            key={preset.kind}
            type="button"
            className="text-preset"
            style={preset.previewStyle}
            aria-label={`Add ${preset.label}: ${preset.description}`}
            onClick={() => useEditorStore.getState().addTextPreset(preset.kind)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <h2 className="section-title">Logo and images</h2>
      <div className="button-stack">
        {logo ? (
          <calcite-button
            scale="s"
            width="full"
            kind="neutral"
            appearance="outline-fill"
            icon-start="plus"
            onClick={() =>
              useEditorStore.getState().addLogo(logo.src, logo.width, logo.height)
            }
          >
            Add brand logo
          </calcite-button>
        ) : null}
        <FileButton label="Upload a logo" icon="upload" accept="image/*" onFile={(f) => void addFile(f, "addLogo")} />
        <FileButton label="Add a second image" icon="image-plus" accept="image/*" onFile={(f) => void addFile(f, "addImage")} />
      </div>

      <h2 className="section-title">Shapes</h2>
      <div className="tile-grid">
        {SHAPES.map(({ kind, label }) => (
          <button
            key={kind}
            type="button"
            className="tile"
            aria-label={`Add ${label}`}
            title={label}
            onClick={() => useEditorStore.getState().addShape(kind)}
          >
            <svg viewBox="-1 -1 26 22" width="26" height="22" aria-hidden="true">
              {kind === "ellipse" ? (
                <ellipse cx="12" cy="10" rx="10" ry="10" fill="currentColor" />
              ) : (
                <polygon
                  points={shapePoints(kind, kind === "hexagon" ? 18 : 24, 20)
                    .map(([x, y]) => `${x + (kind === "hexagon" ? 3 : 0)},${y}`)
                    .join(" ")}
                  fill="currentColor"
                />
              )}
            </svg>
          </button>
        ))}
      </div>

      <h2 className="section-title">
        Icons
        <button
          type="button"
          className="link-btn"
          onClick={() => useUIStore.getState().openIconPicker()}
        >
          Browse all
        </button>
      </h2>
      <div className="tile-grid">
        {QUICK_ICONS.map((id) => (
          <button
            key={id}
            type="button"
            className="tile"
            aria-label={`Add ${id} icon`}
            title={id}
            onClick={() => useEditorStore.getState().addIcon(id)}
          >
            <Glyph id={id} size={20} />
          </button>
        ))}
      </div>
    </div>
  );
}
