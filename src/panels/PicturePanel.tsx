import { useMemo } from "react";
import { ART_IDS, ART_LABELS, type ArtId } from "../art/artIds";
import { drawArt } from "../art/generators";
import { NEUTRAL_ADJUST } from "../render/imageFx";
import { findVisual, useEditorStore } from "../state/store";
import type {
  ArtLayer,
  BackgroundImageLayer,
  ImageAdjust,
  ImageLayer,
  Layer,
} from "../state/types";
import { artColors } from "../templates/kit";
import { DEFAULT_THEME } from "../templates/design";
import { themeDuotone } from "../theme/themes";
import { useUIStore } from "../ui/uiStore";
import { openFile } from "../ui/openFile";
import { FileButton, SegmentedField, SelectField, SliderField, SwitchField } from "./fields";

const THUMB = { width: 84, height: 56 };

function ArtThumb({ artId, seed, colors }: { artId: ArtId; seed: number; colors: string }) {
  const url = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = THUMB.width * 2;
    canvas.height = THUMB.height * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.scale(canvas.width / 300, canvas.height / 200);
    drawArt(ctx, 300, 200, { artId, seed, detail: 1, colors: colors.split(",") });
    return canvas.toDataURL("image/jpeg", 0.85);
  }, [artId, seed, colors]);
  return <img src={url} alt="" width={THUMB.width} height={THUMB.height} />;
}

export function ArtControls({ layer }: { layer: ArtLayer }) {
  const update = (patch: Partial<ArtLayer>): void =>
    useEditorStore.getState().updateLayer(layer.id, patch);
  return (
    <>
      <SliderField
        label="Detail"
        min={0.5}
        max={2}
        step={0.1}
        value={layer.detail}
        onChange={(detail) => update({ detail })}
      />
      <calcite-button
        scale="s"
        width="full"
        kind="neutral"
        appearance="outline-fill"
        icon-start="refresh"
        onClick={() => update({ seed: 1 + ((layer.seed * 7919 + 13) % 99991) })}
      >
        Draw another like this
      </calcite-button>
    </>
  );
}

/** Crop and tone controls shared by backgrounds and framed images. */
export function PhotoControls({ layer }: { layer: BackgroundImageLayer | ImageLayer }) {
  const theme = useEditorStore((s) => s.doc.theme) ?? DEFAULT_THEME;
  const update = (patch: Record<string, unknown>): void =>
    useEditorStore.getState().updateLayer(layer.id, patch);
  const adjust: ImageAdjust = layer.adjust ?? NEUTRAL_ADJUST;
  const tune = (patch: Partial<ImageAdjust>): void => update({ adjust: { ...adjust, ...patch } });

  return (
    <>
      <SelectField
        label="Fit"
        value={layer.fit}
        options={[
          { value: "cover", label: "Fill and crop" },
          { value: "contain", label: "Fit inside" },
          { value: "stretch", label: "Stretch" },
        ]}
        onChange={(fit) => update({ fit })}
      />
      <SliderField label="Zoom" min={1} max={5} step={0.05} suffix="×" value={layer.zoom ?? 1} onChange={(zoom) => update({ zoom })} />
      <SliderField label="Move left or right" min={0} max={100} value={(layer.focalX ?? 0.5) * 100} onChange={(v) => update({ focalX: v / 100 })} />
      <SliderField label="Move up or down" min={0} max={100} value={(layer.focalY ?? 0.5) * 100} onChange={(v) => update({ focalY: v / 100 })} />
      <SwitchField
        label="Recolor to match theme"
        checked={Boolean(adjust.duotone)}
        onChange={(on) =>
          tune({ duotone: on ? themeDuotone(theme) : undefined })
        }
      />
      <SliderField label="Brightness" min={-100} max={100} value={adjust.brightness} onChange={(brightness) => tune({ brightness })} />
      <SliderField label="Contrast" min={-100} max={100} value={adjust.contrast} onChange={(contrast) => tune({ contrast })} />
      <SliderField label="Saturation" min={-100} max={100} value={adjust.saturation} onChange={(saturation) => tune({ saturation })} />
      <SliderField label="Blur" min={0} max={30} value={adjust.blur} onChange={(blur) => tune({ blur })} />
      {layer.adjust || layer.zoom || layer.focalX !== undefined || layer.focalY !== undefined ? (
        <calcite-button
          scale="s"
          width="full"
          kind="neutral"
          appearance="transparent"
          onClick={() =>
            update({ adjust: undefined, zoom: undefined, focalX: undefined, focalY: undefined })
          }
        >
          Reset picture
        </calcite-button>
      ) : null}
    </>
  );
}

export function FrameField({ layer }: { layer: ImageLayer | ArtLayer }) {
  return (
    <SegmentedField
      label="Frame"
      value={layer.frame ?? "none"}
      options={[
        { value: "none", label: "None" },
        { value: "browser", label: "Browser" },
        { value: "phone", label: "Phone" },
      ]}
      onChange={(frame) => useEditorStore.getState().updateLayer(layer.id, { frame })}
    />
  );
}

function isPhoto(layer: Layer | undefined): layer is BackgroundImageLayer | ImageLayer {
  return layer?.type === "backgroundImage" || layer?.type === "image";
}

export function PicturePanel() {
  const layers = useEditorStore((s) => s.layers);
  const theme = useEditorStore((s) => s.doc.theme) ?? DEFAULT_THEME;
  const visual = findVisual(layers);
  const colors = artColors(theme).join(",");
  const photo = isPhoto(visual);

  const chooseArt = (artId: ArtId): void => {
    const editor = useEditorStore.getState();
    if (photo) editor.removeBackgroundImage();
    if (findVisual(useEditorStore.getState().layers)?.type === "art") {
      useEditorStore.getState().setArt({ artId });
    } else {
      useEditorStore.getState().addArt(artId);
    }
  };

  return (
    <div className="tab-body">
      <div className="button-stack">
        <FileButton
          label="Upload a screenshot or photo"
          icon="upload"
          accept="image/*"
          primary
          onFile={(file) => void openFile(file)}
        />
        <calcite-button
          scale="s"
          width="full"
          kind="neutral"
          appearance="outline-fill"
          icon-start="map"
          onClick={() => useUIStore.getState().openDialog("map")}
        >
          Take a picture from the map
        </calcite-button>
      </div>
      <p className="field-hint">You can also paste a screenshot or drop a file on the canvas.</p>

      {photo ? (
        <>
          <h2 className="section-title">
            Adjust picture
            <button
              type="button"
              className="link-btn"
              onClick={() => useEditorStore.getState().removeBackgroundImage()}
            >
              Remove
            </button>
          </h2>
          <PhotoControls layer={visual} />
        </>
      ) : null}

      <h2 className="section-title">Map art</h2>
      <div className="art-grid" role="group" aria-label="Map art styles">
        {ART_IDS.map((artId) => {
          const active = visual?.type === "art" && visual.artId === artId;
          return (
            <button
              key={artId}
              type="button"
              className={`art-btn${active ? " is-active" : ""}`}
              aria-pressed={active}
              onClick={() => chooseArt(artId)}
            >
              <ArtThumb artId={artId} seed={11} colors={colors} />
              {ART_LABELS[artId]}
            </button>
          );
        })}
      </div>
      {visual?.type === "art" ? <ArtControls layer={visual} /> : null}
    </div>
  );
}
