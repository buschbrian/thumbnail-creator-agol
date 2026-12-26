import { FONT_OPTIONS } from "../constants";
import { findIcon } from "../icons/generated/iconData";
import { useChecks } from "../quality/useChecks";
import { fittedFontSize } from "../render/textFit";
import { useEditorStore, type AlignEdge } from "../state/store";
import type { IconLayer, Layer, ShapeLayer, TextLayer } from "../state/types";
import { IconButton, type LineIconId } from "../ui/lines";
import { textLimitOf } from "../ui/limitText";
import { useUIStore } from "../ui/uiStore";
import {
  ColorField,
  Field,
  NumberField,
  SegmentedField,
  SelectField,
  SliderField,
  SwitchField,
  TextField,
} from "./fields";
import { CheckList, ItemCard } from "./ItemCard";
import { ArtControls, FrameField, PhotoControls } from "./PicturePanel";

type Patch = (patch: Record<string, unknown>) => void;

const WEIGHTS = [
  { value: "300", label: "Light" },
  { value: "400", label: "Regular" },
  { value: "600", label: "Semibold" },
  { value: "700", label: "Bold" },
  { value: "800", label: "Extra bold" },
  { value: "900", label: "Black" },
];

const ALIGNMENTS: ReadonlyArray<{ edge: AlignEdge; icon: LineIconId; label: string }> = [
  { edge: "left", icon: "alignLeft", label: "Align to left edge" },
  { edge: "center", icon: "alignCenter", label: "Center left to right" },
  { edge: "right", icon: "alignRight", label: "Align to right edge" },
  { edge: "top", icon: "alignTop", label: "Align to top edge" },
  { edge: "middle", icon: "alignMiddle", label: "Center top to bottom" },
  { edge: "bottom", icon: "alignBottom", label: "Align to bottom edge" },
];

function textHeight(layer: TextLayer): number {
  return layer.fontSize * layer.lineHeight * Math.max(1, layer.text.split("\n").length);
}

function sizeOf(layer: Layer): { width: number; height: number } {
  switch (layer.type) {
    case "backgroundImage":
      return { width: 0, height: 0 };
    case "icon":
      return { width: layer.size, height: layer.size };
    case "text":
      return { width: layer.width, height: layer.height ?? textHeight(layer) };
    default:
      return { width: layer.width, height: layer.height };
  }
}

function TextControls({ layer, patch }: { layer: TextLayer; patch: Patch }) {
  const fonts = FONT_OPTIONS.filter((f) => !f.legacy || f.id === layer.fontId);
  const fits = layer.height !== undefined;
  const shrunk = fits && fittedFontSize(layer, true) < layer.fontSize - 0.5;
  return (
    <>
      <TextField
        label="Text"
        multiline
        value={layer.text}
        maxLength={textLimitOf(layer)}
        onChange={(text) => patch({ text })}
      />
      <SelectField
        label="Font"
        value={layer.fontId}
        options={fonts.map((f) => ({ value: f.id, label: f.label }))}
        onChange={(fontId) => patch({ fontId })}
      />
      <div className="field-pair">
        <SelectField
          label="Weight"
          value={String(layer.fontWeight === 500 ? 600 : layer.fontWeight)}
          options={WEIGHTS}
          onChange={(weight) => patch({ fontWeight: Number(weight) })}
        />
        <NumberField
          label={fits ? "Largest size" : "Size"}
          min={7}
          max={600}
          value={layer.fontSize}
          onChange={(fontSize) => patch({ fontSize })}
        />
      </div>
      <SwitchField
        label="Shrink to fit its box"
        checked={fits}
        onChange={(on) => patch({ height: on ? Math.round(textHeight(layer) * 1.05) : undefined })}
      />
      {shrunk ? (
        <p className="field-hint">
          Shown at {Math.round(fittedFontSize(layer, true))} px to fit. Make the box bigger for larger text.
        </p>
      ) : null}
      <ColorField label="Color" value={layer.color} onChange={(color) => patch({ color })} />
      <SegmentedField
        label="Align text"
        value={layer.align}
        options={[
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
          { value: "right", label: "Right" },
        ]}
        onChange={(align) => patch({ align })}
      />
      <SwitchField label="Italic" checked={layer.italic} onChange={(italic) => patch({ italic })} />
      <SwitchField label="All caps" checked={Boolean(layer.uppercase)} onChange={(uppercase) => patch({ uppercase })} />
      <SwitchField
        label="Map label halo"
        checked={Boolean(layer.halo)}
        onChange={(on) => {
          const ground = useEditorStore.getState().doc.theme?.ground ?? "#ffffff";
          patch({ halo: on ? { color: ground, width: Math.max(2, layer.fontSize * 0.12) } : undefined });
        }}
      />
      {layer.halo ? (
        <ColorField
          label="Halo color"
          value={layer.halo.color}
          onChange={(color) => patch({ halo: { width: layer.halo?.width ?? 3, color } })}
        />
      ) : null}
      <SliderField label="Line height" min={0.8} max={2} step={0.05} value={layer.lineHeight} onChange={(lineHeight) => patch({ lineHeight })} />
      <SliderField label="Letter spacing" min={-3} max={20} step={0.5} value={layer.letterSpacing} onChange={(letterSpacing) => patch({ letterSpacing })} />
    </>
  );
}

function ShapeControls({ layer, patch }: { layer: ShapeLayer; patch: Patch }) {
  const { gradient, stroke } = layer;
  return (
    <>
      {gradient ? (
        <>
          <ColorField label="From" value={gradient.from} onChange={(from) => patch({ gradient: { ...gradient, from } })} />
          <ColorField label="To" value={gradient.to} onChange={(to) => patch({ gradient: { ...gradient, to } })} />
          <SliderField label="Direction" min={0} max={360} step={5} suffix="°" value={gradient.angle} onChange={(angle) => patch({ gradient: { ...gradient, angle } })} />
        </>
      ) : (
        <ColorField label="Fill" value={layer.fill} onChange={(fill) => patch({ fill })} />
      )}
      <SwitchField
        label="Gradient"
        checked={Boolean(gradient)}
        onChange={(on) => {
          const accent2 = useEditorStore.getState().doc.theme?.accent2 ?? "#ffffff";
          patch({ gradient: on ? { from: layer.fill, to: accent2, angle: 90 } : undefined });
        }}
      />
      <SwitchField
        label="Outline"
        checked={Boolean(stroke)}
        onChange={(on) => patch({ stroke: on ? { color: "#ffffff", width: 3 } : undefined })}
      />
      {stroke ? (
        <>
          <ColorField label="Outline color" value={stroke.color} onChange={(color) => patch({ stroke: { ...stroke, color } })} />
          <SliderField label="Outline width" min={0.5} max={30} step={0.5} value={stroke.width} onChange={(width) => patch({ stroke: { ...stroke, width } })} />
        </>
      ) : null}
      {layer.shape === "rectangle" ? (
        <SliderField label="Rounded corners" min={0} max={200} value={layer.cornerRadius} onChange={(cornerRadius) => patch({ cornerRadius, corners: undefined })} />
      ) : null}
    </>
  );
}

function IconControls({ layer, patch }: { layer: IconLayer; patch: Patch }) {
  return (
    <>
      <Field label="Icon">
        <calcite-button
          scale="s"
          width="full"
          kind="neutral"
          appearance="outline-fill"
          onClick={() => useUIStore.getState().openIconPicker(layer.id)}
        >
          Change {findIcon(layer.iconId)?.label.toLowerCase() ?? "icon"}
        </calcite-button>
      </Field>
      <ColorField label="Color" value={layer.color} onChange={(color) => patch({ color })} />
      <NumberField label="Size" min={8} max={4000} value={layer.size} onChange={(size) => patch({ size })} />
    </>
  );
}

function TypeControls({ layer, patch }: { layer: Layer; patch: Patch }) {
  switch (layer.type) {
    case "text":
      return <TextControls layer={layer} patch={patch} />;
    case "shape":
      return <ShapeControls layer={layer} patch={patch} />;
    case "icon":
      return <IconControls layer={layer} patch={patch} />;
    case "art":
      return (
        <>
          <ArtControls layer={layer} />
          <FrameField layer={layer} />
        </>
      );
    case "image":
      return (
        <>
          <FrameField layer={layer} />
          <PhotoControls layer={layer} />
        </>
      );
    case "backgroundImage":
      return <PhotoControls layer={layer} />;
    case "logo":
      return null;
  }
}

function LayerInspector({ layer }: { layer: Layer }) {
  const editor = useEditorStore.getState();
  const patch: Patch = (values) => editor.updateLayer(layer.id, values);
  const placed = layer.type !== "backgroundImage";
  const size = sizeOf(layer);
  return (
    <div className="tab-body">
      <div className="inspector-head">
        <h2>{layer.name}</h2>
        {placed ? (
          <IconButton icon="copy" label="Duplicate" onClick={() => editor.duplicateLayer(layer.id)} />
        ) : null}
        <IconButton icon="trash" label="Delete" danger onClick={() => editor.removeLayer(layer.id)} />
        <IconButton icon="close" label="Done" onClick={() => editor.select(null)} />
      </div>
      {placed && layer.locked ? (
        <button type="button" className="notice-btn" onClick={() => patch({ locked: false })}>
          Locked in place. Unlock to move it.
        </button>
      ) : null}

      <TypeControls layer={layer} patch={patch} />

      {placed ? (
        <>
          <h2 className="section-title">Position</h2>
          <div className="align-row" role="group" aria-label="Align on the thumbnail">
            {ALIGNMENTS.map(({ edge, icon, label }) => (
              <IconButton
                key={edge}
                icon={icon}
                label={label}
                disabled={layer.locked}
                onClick={() => editor.alignLayer(layer.id, edge, size)}
              />
            ))}
          </div>
          <div className="field-pair">
            <NumberField label="X" min={-8000} max={8000} value={layer.x} onChange={(x) => patch({ x })} />
            <NumberField label="Y" min={-8000} max={8000} value={layer.y} onChange={(y) => patch({ y })} />
          </div>
          {layer.type !== "icon" ? (
            <div className="field-pair">
              <NumberField label="Width" min={4} max={8000} value={layer.width} onChange={(width) => patch({ width })} />
              {layer.height !== undefined ? (
                <NumberField label="Height" min={4} max={8000} value={layer.height} onChange={(height) => patch({ height })} />
              ) : null}
            </div>
          ) : null}
          <SliderField label="Rotation" min={-180} max={180} suffix="°" value={layer.rotation ?? 0} onChange={(rotation) => patch({ rotation })} />
        </>
      ) : null}

      <h2 className="section-title">Effects</h2>
      <SliderField label="Opacity" min={0} max={100} suffix="%" value={layer.opacity * 100} onChange={(v) => patch({ opacity: v / 100 })} />
      {placed ? (
        <SwitchField
          label="Drop shadow"
          checked={Boolean(layer.shadow)}
          onChange={(on) => {
            const unit = Math.min(editor.doc.width, editor.doc.height) / 100;
            patch({ shadow: on ? { color: "#00000073", blur: unit * 5, x: 0, y: unit * 1.5 } : undefined });
          }}
        />
      ) : null}
      {layer.shadow ? (
        <SliderField
          label="Shadow softness"
          min={0}
          max={100}
          value={layer.shadow.blur}
          onChange={(blur) => patch({ shadow: { ...layer.shadow, blur } })}
        />
      ) : null}
    </div>
  );
}

function DesignSummary() {
  const checks = useChecks();
  const backgroundColor = useEditorStore((s) => s.backgroundColor);
  return (
    <div className="tab-body">
      <h2 className="section-title">On an item card</h2>
      <ItemCard />
      <CheckList checks={checks} />
      <h2 className="section-title">Canvas</h2>
      <ColorField
        label="Background color"
        value={backgroundColor}
        onChange={(hex) => useEditorStore.getState().setBackgroundColor(hex)}
      />
      <p className="field-hint">Select anything on the canvas to edit it. Double-click text to type.</p>
    </div>
  );
}

export function Inspector() {
  const layer = useEditorStore((s) => s.layers.find((l) => l.id === s.selectedId));
  return layer ? <LayerInspector key={layer.id} layer={layer} /> : <DesignSummary />;
}
