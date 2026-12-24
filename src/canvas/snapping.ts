export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapResult {
  /** How far to move the dragged box. */
  dx: number;
  dy: number;
  /** Guide lines to draw, in document coordinates. */
  vertical: number | null;
  horizontal: number | null;
}

function nearest(
  start: number,
  size: number,
  targets: ReadonlyArray<number>,
  threshold: number,
): { shift: number; line: number } | null {
  let best: { shift: number; line: number } | null = null;
  for (const line of targets) {
    for (const edge of [start, start + size / 2, start + size]) {
      const shift = line - edge;
      if (Math.abs(shift) < threshold && (!best || Math.abs(shift) < Math.abs(best.shift))) {
        best = { shift, line };
      }
    }
  }
  return best;
}

/** Snaps a box to the document and to the edges and centres of other layers. */
export function snapBox(
  box: Rect,
  doc: { width: number; height: number },
  others: ReadonlyArray<Rect>,
  threshold: number,
): SnapResult {
  const xs = [0, doc.width / 2, doc.width];
  const ys = [0, doc.height / 2, doc.height];
  for (const o of others) {
    xs.push(o.x, o.x + o.width / 2, o.x + o.width);
    ys.push(o.y, o.y + o.height / 2, o.y + o.height);
  }
  const v = nearest(box.x, box.width, xs, threshold);
  const h = nearest(box.y, box.height, ys, threshold);
  return {
    dx: v?.shift ?? 0,
    dy: h?.shift ?? 0,
    vertical: v?.line ?? null,
    horizontal: h?.line ?? null,
  };
}
