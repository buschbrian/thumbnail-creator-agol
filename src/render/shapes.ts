import type { Corners, Gradient, Shadow, ShapeKind } from "../state/types";

export type Point = readonly [number, number];

/** Corner points for the straight-sided shapes, in a width × height box. */
export function shapePoints(kind: ShapeKind, w: number, h: number): Point[] {
  switch (kind) {
    case "hexagon":
      return [[w / 2, 0], [w, h / 4], [w, (h * 3) / 4], [w / 2, h], [0, (h * 3) / 4], [0, h / 4]];
    case "triangle":
      return [[w / 2, 0], [w, h], [0, h]];
    case "slant": {
      const lean = Math.min(w * 0.5, h * 0.3);
      return [[0, 0], [w, 0], [w - lean, h], [0, h]];
    }
    default:
      return [[0, 0], [w, 0], [w, h], [0, h]];
  }
}

interface PathContext {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number): void;
  closePath(): void;
}

export function traceShape(
  ctx: PathContext,
  kind: ShapeKind,
  w: number,
  h: number,
  radius: number,
  corners?: Corners,
): void {
  ctx.beginPath();
  if (kind === "ellipse") {
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  const points = shapePoints(kind, w, h);
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(points[points.length - 1], points[0]);
  ctx.moveTo(start[0], start[1]);
  points.forEach((point, i) => {
    const previous = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const room =
      Math.min(
        Math.hypot(point[0] - previous[0], point[1] - previous[1]),
        Math.hypot(point[0] - next[0], point[1] - next[1]),
      ) / 2;
    const wanted = kind === "rectangle" && corners ? corners[i] : radius;
    const target = mid(point, next);
    ctx.arcTo(point[0], point[1], target[0], target[1], Math.min(wanted, room));
  });
  ctx.closePath();
}

export function gradientProps(
  gradient: Gradient | undefined,
  w: number,
  h: number,
): Record<string, unknown> {
  if (!gradient) return { fillPriority: "color" };
  const a = (gradient.angle * Math.PI) / 180;
  const reach = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2;
  const dx = Math.cos(a) * reach;
  const dy = Math.sin(a) * reach;
  return {
    fillPriority: "linear-gradient",
    fillLinearGradientStartPoint: { x: w / 2 - dx, y: h / 2 - dy },
    fillLinearGradientEndPoint: { x: w / 2 + dx, y: h / 2 + dy },
    fillLinearGradientColorStops: [0, gradient.from, 1, gradient.to],
  };
}

export function shadowProps(
  shadow: Shadow | undefined,
  scale = 1,
): Record<string, unknown> {
  if (!shadow) return { shadowEnabled: false };
  return {
    shadowEnabled: true,
    shadowColor: shadow.color,
    shadowBlur: shadow.blur / scale,
    shadowOffsetX: shadow.x / scale,
    shadowOffsetY: shadow.y / scale,
  };
}
