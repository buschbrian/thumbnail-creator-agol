import type { Ref } from "react";
import { Layer, Rect, Stage } from "react-konva";
import type Konva from "konva";
import type { DesignState } from "../state/types";
import { LayerVisual } from "./LayerVisual";

/** A design drawn at any width, with no editing controls. */
export function DesignStage({
  design,
  width,
  quality,
  stageRef,
}: {
  design: DesignState;
  width: number;
  quality: number;
  stageRef?: Ref<Konva.Stage>;
}) {
  const { doc, backgroundColor, layers } = design;
  const scale = width / doc.width;
  return (
    <Stage
      ref={stageRef}
      width={width}
      height={Math.round(doc.height * scale)}
      scaleX={scale}
      scaleY={scale}
      listening={false}
    >
      <Layer name="content" listening={false}>
        <Rect name="bg-fill" width={doc.width} height={doc.height} fill={backgroundColor} />
        {layers.map((layer) => (
          <LayerVisual key={layer.id} layer={layer} doc={doc} quality={quality} />
        ))}
      </Layer>
    </Stage>
  );
}
