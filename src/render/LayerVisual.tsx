import { Circle, Group, Image as KonvaImage, Path, Rect, Shape, Text } from "react-konva";
import { getFontCss } from "../constants";
import { findIcon } from "../icons/generated/iconData";
import type {
  ArtLayer,
  BackgroundImageLayer,
  Corners,
  DocumentSpec,
  FramedBox,
  IconLayer,
  ImageLayer,
  Layer,
  LogoLayer,
  Shadow,
  ShapeLayer,
  TextLayer,
} from "../state/types";
import { useArt, useCachedImage, useFontReady, usePicture } from "./hooks";
import { gradientProps, shadowProps, traceShape } from "./shapes";
import { displayText, fittedFontSize, konvaFontStyle } from "./textFit";

/** Extra Konva props for the editor: drag, click and transform handlers. */
export type NodeProps = Record<string, unknown>;

interface VisualProps<T> {
  layer: T;
  node: NodeProps;
  quality: number;
}

const PENDING_FILL = "#8a949c";

function TextVisual({ layer, node }: VisualProps<TextLayer>) {
  const ready = useFontReady(layer);
  const size = fittedFontSize(layer, ready);
  return (
    <Text
      {...node}
      text={displayText(layer)}
      // Konva only measures again when an attribute changes, so the family
      // switches once the font file has loaded.
      fontFamily={ready ? getFontCss(layer.fontId) : "sans-serif"}
      fontSize={size}
      fontStyle={konvaFontStyle(layer)}
      fill={layer.color}
      align={layer.align}
      width={layer.width}
      height={layer.height ?? ("auto" as unknown as number)}
      verticalAlign={layer.valign ?? "top"}
      lineHeight={layer.lineHeight}
      letterSpacing={layer.letterSpacing * (size / layer.fontSize)}
      stroke={layer.halo?.color}
      strokeEnabled={Boolean(layer.halo)}
      strokeWidth={(layer.halo?.width ?? 0) * 2}
      lineJoin="round"
      fillAfterStrokeEnabled
      {...shadowProps(layer.shadow)}
    />
  );
}

function ShapeVisual({ layer, node }: VisualProps<ShapeLayer>) {
  const { width, height } = layer;
  return (
    <Shape
      {...node}
      width={width}
      height={height}
      sceneFunc={(ctx, shape) => {
        traceShape(ctx, layer.shape, shape.width(), shape.height(), layer.cornerRadius, layer.corners);
        ctx.fillStrokeShape(shape);
      }}
      fill={layer.fill}
      stroke={layer.stroke?.color}
      strokeEnabled={Boolean(layer.stroke && layer.stroke.width > 0)}
      strokeWidth={layer.stroke?.width ?? 0}
      {...gradientProps(layer.gradient, width, height)}
      {...shadowProps(layer.shadow)}
    />
  );
}

function IconVisual({ layer, node }: VisualProps<IconLayer>) {
  const scale = layer.size / 16;
  return (
    <Group {...node} width={layer.size} height={layer.size}>
      <Rect width={layer.size} height={layer.size} fill="transparent" />
      <Group scaleX={scale} scaleY={scale}>
        {(findIcon(layer.iconId)?.paths ?? []).map((path, index) => (
          <Path
            key={index}
            data={path.d}
            fill={layer.color}
            opacity={path.opacity !== undefined ? parseFloat(path.opacity) : 1}
            listening={false}
            {...shadowProps(layer.shadow, scale)}
          />
        ))}
      </Group>
    </Group>
  );
}

function LogoVisual({ layer, node }: VisualProps<LogoLayer>) {
  const image = useCachedImage(layer.src);
  return (
    <Group {...node} width={layer.width} height={layer.height}>
      {image ? (
        <KonvaImage
          image={image}
          width={layer.width}
          height={layer.height}
          {...shadowProps(layer.shadow)}
        />
      ) : (
        <Rect width={layer.width} height={layer.height} fill={PENDING_FILL} opacity={0.4} />
      )}
    </Group>
  );
}

interface FrameLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  corners: Corners;
  outer: Corners;
  bar: number;
}

function frameLayout(box: FramedBox): FrameLayout {
  const { width, height } = box;
  const r = box.cornerRadius;
  const outer: Corners = box.corners ?? [r, r, r, r];
  if (box.frame === "browser") {
    const bar = Math.max(8, Math.min(width, height) * 0.075);
    return { x: 0, y: bar, width, height: height - bar, corners: [0, 0, outer[2], outer[3]], outer, bar };
  }
  if (box.frame === "phone") {
    const bezel = width * 0.045;
    const round = width * 0.15;
    const inner = round - bezel;
    return {
      x: bezel,
      y: bezel,
      width: width - bezel * 2,
      height: height - bezel * 2,
      corners: [inner, inner, inner, inner],
      outer: [round, round, round, round],
      bar: 0,
    };
  }
  return { x: 0, y: 0, width, height, corners: outer, outer, bar: 0 };
}

function Framed({
  layer,
  node,
  picture,
  layout,
}: {
  layer: FramedBox & { shadow?: Shadow };
  node: NodeProps;
  picture: HTMLCanvasElement | undefined;
  layout: FrameLayout;
}) {
  const { width, height, frame = "none" } = layer;
  const { bar } = layout;
  return (
    <Group {...node} width={width} height={height}>
      {frame !== "none" || layer.shadow || !picture ? (
        <Rect
          width={width}
          height={height}
          cornerRadius={layout.outer}
          fill={frame === "browser" ? "#e8ecef" : frame === "phone" ? "#0c0f12" : PENDING_FILL}
          {...shadowProps(layer.shadow)}
        />
      ) : null}
      {picture ? (
        <KonvaImage
          image={picture}
          x={layout.x}
          y={layout.y}
          width={layout.width}
          height={layout.height}
          cornerRadius={layout.corners}
        />
      ) : null}
      {frame === "browser" ? (
        <>
          {["#f0685d", "#f2bd4c", "#5cc36a"].map((color, i) => (
            <Circle key={color} x={bar * (0.75 + i * 0.72)} y={bar / 2} radius={bar * 0.19} fill={color} />
          ))}
          <Rect
            x={bar * 3.3}
            y={bar * 0.22}
            width={Math.max(1, width - bar * 4.3)}
            height={bar * 0.56}
            cornerRadius={bar * 0.28}
            fill="#ffffff"
          />
        </>
      ) : null}
      {frame === "phone" ? (
        <Rect
          x={width * 0.36}
          y={layout.y + width * 0.035}
          width={width * 0.28}
          height={width * 0.075}
          cornerRadius={width * 0.04}
          fill="#0c0f12"
        />
      ) : null}
    </Group>
  );
}

function ImageVisual({ layer, node, quality }: VisualProps<ImageLayer>) {
  const layout = frameLayout(layer);
  const picture = usePicture(layer, layout.width, layout.height, quality);
  return <Framed layer={layer} node={node} picture={picture} layout={layout} />;
}

function ArtVisual({ layer, node, quality }: VisualProps<ArtLayer>) {
  const layout = frameLayout(layer);
  const picture = useArt(layer, layout.width, layout.height, quality);
  return <Framed layer={layer} node={node} picture={picture} layout={layout} />;
}

function BackgroundVisual({
  layer,
  node,
  quality,
  doc,
}: VisualProps<BackgroundImageLayer> & { doc: DocumentSpec }) {
  const picture = usePicture(layer, doc.width, doc.height, quality);
  return picture ? (
    <KonvaImage {...node} image={picture} width={doc.width} height={doc.height} />
  ) : (
    <Rect {...node} width={doc.width} height={doc.height} fill={PENDING_FILL} />
  );
}

/**
 * The one way a layer is drawn. The editor, template previews, series and
 * exports all use it, so what you see is what you download.
 */
export function LayerVisual({
  layer,
  doc,
  quality,
  handlers,
}: {
  layer: Layer;
  doc: DocumentSpec;
  quality: number;
  handlers?: NodeProps;
}) {
  const node: NodeProps = {
    id: layer.id,
    x: layer.type === "backgroundImage" ? 0 : layer.x,
    y: layer.type === "backgroundImage" ? 0 : layer.y,
    rotation: layer.type === "backgroundImage" ? 0 : (layer.rotation ?? 0),
    opacity: layer.opacity,
    visible: layer.visible,
    listening: Boolean(handlers),
    ...handlers,
  };
  const props = { node, quality };
  switch (layer.type) {
    case "backgroundImage":
      return <BackgroundVisual layer={layer} doc={doc} {...props} />;
    case "image":
      return <ImageVisual layer={layer} {...props} />;
    case "art":
      return <ArtVisual layer={layer} {...props} />;
    case "logo":
      return <LogoVisual layer={layer} {...props} />;
    case "text":
      return <TextVisual layer={layer} {...props} />;
    case "shape":
      return <ShapeVisual layer={layer} {...props} />;
    case "icon":
      return <IconVisual layer={layer} {...props} />;
  }
}
