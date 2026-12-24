import { useCallback, useEffect, useRef, useState } from "react";
import { Layer as KonvaLayer, Line, Rect, Stage, Transformer } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { LayerVisual, type NodeProps } from "../render/LayerVisual";
import { useEditorStore } from "../state/store";
import type { Layer } from "../state/types";
import { IconButton } from "../ui/lines";
import { openFile } from "../ui/openFile";
import { useUIStore } from "../ui/uiStore";
import { InlineTextEditor } from "./InlineTextEditor";
import { snapBox } from "./snapping";
import { useFitScale } from "./useFitScale";

const SNAP_PX = 6;
/** Survey-flagging pink: the one colour maps and photos rarely contain. */
const FLAG = "#ff4f86";
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];
const ALL_ANCHORS = [...CORNERS, "top-center", "middle-left", "middle-right", "bottom-center"];

const clampZoom = (value: number): number =>
  Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));

function anchorsFor(layer: Layer): { anchors: string[]; keepRatio: boolean } {
  switch (layer.type) {
    case "text":
      return layer.height === undefined
        ? { anchors: ["middle-left", "middle-right", ...CORNERS], keepRatio: true }
        : { anchors: ALL_ANCHORS, keepRatio: false };
    case "logo":
    case "icon":
      return { anchors: CORNERS, keepRatio: true };
    default:
      return { anchors: ALL_ANCHORS, keepRatio: false };
  }
}

/** Turns a finished transform into plain layer values and clears the scale. */
function transformPatch(layer: Layer, node: Konva.Node): Record<string, unknown> {
  const sx = node.scaleX();
  const sy = node.scaleY();
  const at = {
    x: Math.round(node.x() * 10) / 10,
    y: Math.round(node.y() * 10) / 10,
    rotation: Math.round(node.rotation() * 10) / 10,
  };
  node.scale({ x: 1, y: 1 });
  switch (layer.type) {
    case "backgroundImage":
      return {};
    case "icon":
      return { ...at, size: Math.max(8, Math.round(layer.size * sx)) };
    case "text": {
      const width = Math.max(24, Math.round(layer.width * sx));
      if (layer.height !== undefined) {
        return { ...at, width, height: Math.max(10, Math.round(layer.height * sy)) };
      }
      // Side handles change the wrap width; corners scale the type.
      const scaled = Math.abs(sy - 1) > 0.001;
      return scaled
        ? { ...at, width, fontSize: Math.max(7, Math.round(layer.fontSize * sy)) }
        : { ...at, width };
    }
    default:
      return {
        ...at,
        width: Math.max(4, Math.round(layer.width * sx)),
        height: Math.max(4, Math.round(layer.height * sy)),
      };
  }
}

export function EditorCanvas() {
  const doc = useEditorStore((s) => s.doc);
  const backgroundColor = useEditorStore((s) => s.backgroundColor);
  const layers = useEditorStore((s) => s.layers);
  const selectedId = useEditorStore((s) => s.selectedId);
  const select = useEditorStore((s) => s.select);
  const editingId = useUIStore((s) => s.editingTextId);
  const setEditingText = useUIStore((s) => s.setEditingText);

  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const snapVRef = useRef<Konva.Line>(null);
  const snapHRef = useRef<Konva.Line>(null);
  const [dropping, setDropping] = useState(false);

  const fitScale = useFitScale(wrapRef, doc.width, doc.height);
  const [zoom, setZoom] = useState<"fit" | number>("fit");
  const scale = zoom === "fit" ? fitScale : zoom;

  const selected = layers.find((l) => l.id === selectedId);
  const active =
    selected && !selected.locked && selected.type !== "backgroundImage" && selected.id !== editingId
      ? selected
      : undefined;
  const editing = layers.find((l) => l.id === editingId);

  useEffect(() => {
    const transformer = transformerRef.current;
    const node = active ? stageRef.current?.findOne(`#${active.id}`) : undefined;
    if (!transformer) return;
    if (active && node) {
      const { anchors, keepRatio } = anchorsFor(active);
      transformer.enabledAnchors(anchors);
      transformer.keepRatio(keepRatio);
      transformer.nodes([node]);
    } else {
      transformer.nodes([]);
    }
    transformer.getLayer()?.batchDraw();
  }, [active, scale, layers]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onWheel = (event: WheelEvent): void => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom((now) =>
        clampZoom((now === "fit" ? fitScale : now) * Math.exp(-event.deltaY * 0.004)),
      );
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", onWheel);
  }, [fitScale]);

  const hideGuides = useCallback((): void => {
    snapVRef.current?.visible(false);
    snapHRef.current?.visible(false);
  }, []);

  const onDragMove = (event: KonvaEventObject<DragEvent>): void => {
    const stage = stageRef.current;
    const node = event.target;
    if (!stage || event.evt.altKey) return hideGuides();
    const options = { relativeTo: stage, skipShadow: true, skipStroke: true };
    const others = layers
      .filter((l) => l.visible && !l.locked && l.id !== node.id() && l.type !== "backgroundImage")
      .flatMap((l) => {
        const other = stage.findOne(`#${l.id}`);
        return other ? [other.getClientRect(options)] : [];
      });
    const snap = snapBox(node.getClientRect(options), doc, others, SNAP_PX / scale);
    node.position({ x: node.x() + snap.dx, y: node.y() + snap.dy });
    snapVRef.current?.visible(snap.vertical !== null);
    snapHRef.current?.visible(snap.horizontal !== null);
    if (snap.vertical !== null) {
      snapVRef.current?.points([snap.vertical, 0, snap.vertical, doc.height]);
    }
    if (snap.horizontal !== null) {
      snapHRef.current?.points([0, snap.horizontal, doc.width, snap.horizontal]);
    }
  };

  const handlersFor = (layer: Layer): NodeProps | undefined => {
    if (layer.locked || layer.type === "backgroundImage") return undefined;
    return {
      draggable: true,
      visible: layer.visible && layer.id !== editingId,
      onMouseDown: () => select(layer.id),
      onTap: () => select(layer.id),
      onDblClick: () => layer.type === "text" && setEditingText(layer.id),
      onDblTap: () => layer.type === "text" && setEditingText(layer.id),
      onDragStart: () => select(layer.id),
      onDragMove,
      onDragEnd: (event: KonvaEventObject<DragEvent>) => {
        hideGuides();
        useEditorStore.getState().updateLayer(layer.id, {
          x: Math.round(event.target.x() * 10) / 10,
          y: Math.round(event.target.y() * 10) / 10,
        });
      },
      onTransformEnd: (event: KonvaEventObject<Event>) =>
        useEditorStore
          .getState()
          .updateLayer(layer.id, transformPatch(layer, event.target)),
      onMouseEnter: () => {
        if (stageRef.current) stageRef.current.container().style.cursor = "move";
      },
      onMouseLeave: () => {
        if (stageRef.current) stageRef.current.container().style.cursor = "default";
      },
    };
  };

  const onBackdrop = (event: KonvaEventObject<Event>): void => {
    if (event.target === event.target.getStage()) select(null);
  };

  return (
    <div
      ref={wrapRef}
      className={`canvas-wrap${zoom === "fit" ? "" : " is-zoomed"}${dropping ? " is-dropping" : ""}`}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) select(null);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDropping(false);
        const file = event.dataTransfer.files?.[0];
        if (file) void openFile(file);
      }}
    >
      <div
        className="canvas-frame"
        style={{ width: Math.round(doc.width * scale), height: Math.round(doc.height * scale) }}
      >
        <Stage
          ref={stageRef}
          width={Math.round(doc.width * scale)}
          height={Math.round(doc.height * scale)}
          scale={{ x: scale, y: scale }}
          onMouseDown={onBackdrop}
          onTouchStart={onBackdrop}
        >
          <KonvaLayer name="content">
            <Rect
              name="bg-fill"
              listening={false}
              width={doc.width}
              height={doc.height}
              fill={backgroundColor}
            />
            {layers.map((layer) => (
              <LayerVisual
                key={layer.id}
                layer={layer}
                doc={doc}
                quality={2}
                handlers={handlersFor(layer)}
              />
            ))}
          </KonvaLayer>
          <KonvaLayer name="guides">
            <Line
              ref={snapVRef}
              visible={false}
              listening={false}
              stroke={FLAG}
              strokeWidth={1.2 / scale}
              points={[0, 0, 0, 0]}
            />
            <Line
              ref={snapHRef}
              visible={false}
              listening={false}
              stroke={FLAG}
              strokeWidth={1.2 / scale}
              points={[0, 0, 0, 0]}
            />
            <Transformer
              ref={transformerRef}
              ignoreStroke
              flipEnabled={false}
              rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
              anchorSize={9}
              anchorCornerRadius={5}
              anchorStroke={FLAG}
              anchorFill="#ffffff"
              anchorStrokeWidth={1.5}
              borderStroke={FLAG}
              borderStrokeWidth={1.5}
              rotateAnchorOffset={24}
              boundBoxFunc={(oldBox, newBox) =>
                newBox.width < 6 || newBox.height < 4 ? oldBox : newBox
              }
            />
          </KonvaLayer>
        </Stage>
        {editing?.type === "text" ? (
          <InlineTextEditor key={editing.id} layer={editing} scale={scale} />
        ) : null}
      </div>

      {dropping ? <div className="drop-note">Drop a picture or a saved project</div> : null}

      <div className="zoom-pill" role="group" aria-label="Zoom controls">
        <IconButton
          icon="minus"
          label="Zoom out"
          disabled={scale <= MIN_ZOOM + 0.001}
          onClick={() => setZoom(clampZoom(scale / ZOOM_STEP))}
        />
        <button
          type="button"
          className="zoom-value"
          title="Fit to view"
          aria-label={`Zoom ${Math.round(scale * 100)} percent. Fit to view`}
          onClick={() => setZoom("fit")}
        >
          {Math.round(scale * 100)}%
        </button>
        <IconButton
          icon="plus"
          label="Zoom in"
          disabled={scale >= MAX_ZOOM - 0.001}
          onClick={() => setZoom(clampZoom(scale * ZOOM_STEP))}
        />
      </div>
    </div>
  );
}
