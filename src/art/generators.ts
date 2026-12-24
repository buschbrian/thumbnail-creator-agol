import { alpha, hexToRgb, mix, relativeLuminance } from "../brand/colorMath";
import type { ArtId } from "./artIds";
import {
  contourSegments,
  createNoise,
  createRng,
  fbm,
  sampleField,
  type Field,
  type Noise2D,
  type Rng,
} from "./noise";

type Ctx = CanvasRenderingContext2D;

interface Palette {
  ground: string;
  alt: string;
  ink: string;
  accent: string;
  accent2: string;
}

interface Brush {
  ctx: Ctx;
  w: number;
  h: number;
  /** Unit that keeps line weights and spacing right at any size. */
  u: number;
  /** 0.5 (sparse) to 2 (busy). */
  detail: number;
  rng: Rng;
  noise: Noise2D;
  c: Palette;
}

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function fillGround({ ctx, w, h, c }: Brush): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, c.ground);
  g.addColorStop(1, c.alt);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function strokeSegments(ctx: Ctx, segments: number[]): void {
  ctx.beginPath();
  for (let i = 0; i < segments.length; i += 4) {
    ctx.moveTo(segments[i], segments[i + 1]);
    ctx.lineTo(segments[i + 2], segments[i + 3]);
  }
  ctx.stroke();
}

function polygon(ctx: Ctx, points: ReadonlyArray<readonly [number, number]>): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function terrain(
  b: Brush,
  scale: number,
  octaves: number,
  step: number,
  ridged = 0,
): Field {
  const { noise, u } = b;
  return sampleField(b.w, b.h, step, (x, y) => {
    const px = x / (scale * u);
    const py = y / (scale * u);
    const wx = fbm(noise, px + 5.2, py + 1.3, 2) * 0.32;
    const wy = fbm(noise, px + 9.7, py + 8.1, 2) * 0.32;
    const smooth = fbm(noise, px + wx, py + wy, octaves);
    if (ridged === 0) return smooth;
    let crest = 0;
    let amplitude = 0.5;
    for (let o = 0; o < octaves; o++) {
      const f = 0.8 * 2 ** o;
      const n = 1 - Math.abs(noise((px + wx) * f + 31, (py + wy) * f + 17)) * 1.6;
      crest += n * n * amplitude;
      amplitude *= 0.48;
    }
    return smooth * (1 - ridged) + crest * ridged;
  });
}

/** Paints a raster colour per sample point, then lets the canvas smooth it. */
function paintField(
  b: Brush,
  field: Field,
  color: (value: number, col: number, row: number) => [number, number, number],
): void {
  const canvas = document.createElement("canvas");
  canvas.width = field.cols;
  canvas.height = field.rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(field.cols, field.rows);
  for (let i = 0; i < field.values.length; i++) {
    const col = i % field.cols;
    const [r, g, bl] = color(field.values[i], col, (i - col) / field.cols);
    image.data[i * 4] = r;
    image.data[i * 4 + 1] = g;
    image.data[i * 4 + 2] = bl;
    image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  b.ctx.imageSmoothingEnabled = true;
  b.ctx.imageSmoothingQuality = "high";
  b.ctx.drawImage(
    canvas,
    -field.step / 2,
    -field.step / 2,
    field.cols * field.step,
    field.rows * field.step,
  );
}

function ramp(stops: string[]): (t: number) => [number, number, number] {
  const rgb = stops.map(hexToRgb);
  return (t) => {
    const p = clamp01(t) * (rgb.length - 1);
    const i = Math.min(rgb.length - 2, Math.floor(p));
    const f = p - i;
    return [0, 1, 2].map((k) => rgb[i][k] + (rgb[i + 1][k] - rgb[i][k]) * f) as [
      number,
      number,
      number,
    ];
  };
}

function contours(b: Brush): void {
  const { ctx, u, c, detail } = b;
  const field = terrain(b, 190, 4, 4 * u);
  const levels = Math.round(17 * detail);
  const shade = ramp([c.ground, c.ground, c.alt, mix(c.alt, c.accent, 0.35)]);
  paintField(b, field, (v) => shade(Math.floor(v * levels) / levels));
  ctx.lineCap = "round";
  for (let i = 1; i < levels; i++) {
    const index = i % 5 === 0;
    ctx.strokeStyle = index ? c.accent : alpha(c.accent, 0.42);
    ctx.lineWidth = (index ? 1.7 : 0.8) * u;
    strokeSegments(ctx, contourSegments(field, i / levels));
  }
}

function relief(b: Brush): void {
  const { u, c, detail } = b;
  const step = 1.6 * u;
  const field = terrain(b, 230 / detail, 6, step, 0.72);
  const tint = ramp([
    mix(c.ground, "#000000", 0.25),
    c.ground,
    c.alt,
    mix(c.alt, c.accent, 0.55),
    mix(c.accent, c.ink, 0.35),
  ]);
  const { cols, rows, values } = field;
  const lift = 21 / detail;
  paintField(b, field, (v, col, row) => {
    const at = (cc: number, rr: number): number =>
      values[Math.min(rows - 1, Math.max(0, rr)) * cols + Math.min(cols - 1, Math.max(0, cc))];
    const dx = (at(col + 1, row) - at(col - 1, row)) * lift;
    const dy = (at(col, row + 1) - at(col, row - 1)) * lift;
    const light = (dx * 0.62 + dy * 0.62 + 0.72) / Math.sqrt(dx * dx + dy * dy + 1);
    const k = 0.45 + light * 0.78;
    const base = tint(v);
    return base.map((ch) => Math.min(255, ch * k)) as [number, number, number];
  });
}

/** Drainage network from flow accumulation over depression-filled terrain. */
function watershed(b: Brush): void {
  const { ctx, w, h, u, c, noise, detail, rng } = b;
  fillGround(b);
  const step = (4.6 / Math.sqrt(detail)) * u;
  const tilt = rng() * TAU;
  const field = sampleField(w, h, step, (x, y) => {
    const n = fbm(noise, x / (150 * u), y / (150 * u), 5, 0.55);
    return n + ((Math.cos(tilt) * x) / w + (Math.sin(tilt) * y) / h) * 0.55;
  });
  const { cols, rows, values } = field;
  const total = cols * rows;
  const filled = new Float32Array(total).fill(Infinity);
  const down = new Int32Array(total).fill(-1);
  const basin = new Int32Array(total).fill(-1);
  const order: number[] = [];

  const heap: number[] = [];
  const less = (i: number, j: number): boolean => filled[heap[i]] < filled[heap[j]];
  const swap = (i: number, j: number): void => {
    [heap[i], heap[j]] = [heap[j], heap[i]];
  };
  const push = (cell: number): void => {
    heap.push(cell);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(i, p)) break;
      swap(i, p);
      i = p;
    }
  };
  const pop = (): number => {
    const top = heap[0];
    const last = heap.pop() as number;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        let m = i;
        if (l < heap.length && less(l, m)) m = l;
        if (l + 1 < heap.length && less(l + 1, m)) m = l + 1;
        if (m === i) break;
        swap(i, m);
        i = m;
      }
    }
    return top;
  };

  for (let i = 0; i < total; i++) {
    const col = i % cols;
    const row = (i - col) / cols;
    if (col === 0 || row === 0 || col === cols - 1 || row === rows - 1) {
      filled[i] = values[i];
      basin[i] = i;
      push(i);
    }
  }
  while (heap.length > 0) {
    const cell = pop();
    order.push(cell);
    const col = cell % cols;
    const row = (cell - col) / cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const next = nr * cols + nc;
        if (filled[next] !== Infinity) continue;
        filled[next] = Math.max(values[next], filled[cell] + 1e-6);
        down[next] = cell;
        basin[next] = basin[cell];
        push(next);
      }
    }
  }
  const flow = new Float32Array(total).fill(1);
  for (let i = order.length - 1; i >= 0; i--) {
    if (down[order[i]] >= 0) flow[down[order[i]]] += flow[order[i]];
  }
  const basinFlow = new Map<number, number>();
  for (let i = 0; i < total; i++) {
    basinFlow.set(basin[i], Math.max(basinFlow.get(basin[i]) ?? 0, flow[i]));
  }
  const ranked = [...basinFlow.entries()].sort((a, z) => z[1] - a[1]).map(([id]) => id);
  const colors = [c.accent, c.accent2, c.ink, mix(c.accent, c.ink, 0.5), mix(c.accent2, c.accent, 0.5)];
  const colorOf = new Map(ranked.map((id, i) => [id, colors[i % colors.length]]));
  ctx.lineCap = "round";
  for (const cell of order) {
    const to = down[cell];
    if (to < 0 || flow[cell] < 3) continue;
    const size = Math.sqrt(flow[cell]);
    ctx.strokeStyle = alpha(colorOf.get(basin[cell]) ?? c.accent, 0.35 + Math.min(0.65, size / 14));
    ctx.lineWidth = Math.min(4.6, 0.3 + size * 0.105) * u;
    ctx.beginPath();
    ctx.moveTo((cell % cols) * step, Math.floor(cell / cols) * step);
    ctx.lineTo((to % cols) * step, Math.floor(to / cols) * step);
    ctx.stroke();
  }
}

function blocks(b: Brush): void {
  const { ctx, w, h, u, c, rng, detail, noise } = b;
  ctx.fillStyle = c.alt;
  ctx.fillRect(0, 0, w, h);
  const reach = Math.hypot(w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(((rng() - 0.5) * 50 * Math.PI) / 180);
  const minSize = (44 * u) / detail;
  const lot = mix(c.ground, c.alt, 0.25);
  const edge = mix(c.ground, c.alt, 0.7);

  const drawBlock = (x: number, y: number, bw: number, bh: number): void => {
    const pick = rng();
    const near = fbm(noise, x / (180 * u) + 3, y / (180 * u), 2);
    if (pick < 0.07) {
      ctx.fillStyle = alpha(c.accent2, 0.9);
      ctx.fillRect(x, y, bw, bh);
      return;
    }
    const across = Math.max(1, Math.round(bw / (15 * u)));
    const deep = bh > 24 * u ? 2 : 1;
    const lw = bw / across;
    const lh = bh / deep;
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < deep; j++) {
        const hot = near > 0.12 && rng() < 0.55;
        ctx.fillStyle = hot
          ? alpha(c.accent, 0.55 + rng() * 0.45)
          : rng() < 0.12
            ? mix(lot, c.accent, 0.28)
            : lot;
        ctx.fillRect(x + i * lw, y + j * lh, lw - 0.9 * u, lh - 0.9 * u);
        const bwid = lw * (0.34 + rng() * 0.3);
        const bhei = lh * (0.3 + rng() * 0.3);
        ctx.fillStyle = hot ? mix(c.accent, c.ground, 0.35) : edge;
        ctx.fillRect(
          x + i * lw + (lw - bwid) * (0.3 + rng() * 0.4),
          y + j * lh + (j === 0 ? lh * 0.16 : lh * 0.84 - bhei),
          bwid,
          bhei,
        );
      }
    }
  };
  const split = (x: number, y: number, bw: number, bh: number, depth: number): void => {
    const long = Math.max(bw, bh);
    if (long < minSize * 1.7 || (long < minSize * 2.6 && rng() < 0.3)) {
      drawBlock(x, y, bw, bh);
      return;
    }
    const gap = (depth < 2 ? 9 : depth < 4 ? 5.5 : 3.6) * u;
    const t = 0.38 + rng() * 0.24;
    if (bw > bh) {
      split(x, y, bw * t - gap / 2, bh, depth + 1);
      split(x + bw * t + gap / 2, y, bw * (1 - t) - gap / 2, bh, depth + 1);
    } else {
      split(x, y, bw, bh * t - gap / 2, depth + 1);
      split(x, y + bh * t + gap / 2, bw, bh * (1 - t) - gap / 2, depth + 1);
    }
  };
  split(-reach / 2, -reach / 2, reach, reach, 0);
  ctx.restore();

  const y0 = h * (0.2 + rng() * 0.6);
  const bend = (rng() - 0.5) * h * 1.3;
  const river = (): void => {
    ctx.beginPath();
    ctx.moveTo(-30 * u, y0);
    ctx.bezierCurveTo(w * 0.3, y0 + bend, w * 0.6, y0 - bend, w + 30 * u, y0 + bend * 0.5);
  };
  ctx.lineCap = "butt";
  river();
  ctx.strokeStyle = c.alt;
  ctx.lineWidth = 34 * u;
  ctx.stroke();
  river();
  ctx.strokeStyle = mix(c.ground, c.ink, 0.16);
  ctx.lineWidth = 23 * u;
  ctx.stroke();

  const x0 = w * (0.15 + rng() * 0.7);
  const road = (): void => {
    ctx.beginPath();
    ctx.moveTo(x0, -20 * u);
    ctx.bezierCurveTo(x0 + 70 * u, h * 0.35, x0 - 110 * u, h * 0.6, x0 + 40 * u, h + 20 * u);
  };
  road();
  ctx.strokeStyle = c.alt;
  ctx.lineWidth = 13 * u;
  ctx.stroke();
  road();
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 6.5 * u;
  ctx.stroke();
  road();
  ctx.strokeStyle = c.accent2;
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
}

function tracts(b: Brush): void {
  const { ctx, w, h, u, c, rng, noise, detail } = b;
  const size = (46 * u) / detail;
  const cols = Math.ceil(w / size) + 2;
  const rows = Math.ceil(h / size) + 2;
  const node = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => {
    const col = i % (cols + 1);
    const row = Math.floor(i / (cols + 1));
    return [
      (col - 0.6 + (rng() - 0.5) * 0.72) * size,
      (row - 0.6 + (rng() - 0.5) * 0.72) * size,
    ] as const;
  });
  const color = ramp([c.ground, c.alt, mix(c.alt, c.accent, 0.5), c.accent, mix(c.accent, c.accent2, 0.75)]);
  const kink = (
    a: readonly [number, number],
    z: readonly [number, number],
  ): readonly [number, number] => {
    const flip = a[0] * 7 + a[1] * 13 > z[0] * 7 + z[1] * 13;
    const [p, q] = flip ? [z, a] : [a, z];
    const k = noise(p[0] * 0.13 + 0.5, q[1] * 0.17 + 0.5) * 0.34;
    return [(p[0] + q[0]) / 2 + (q[1] - p[1]) * k, (p[1] + q[1]) / 2 - (q[0] - p[0]) * k];
  };
  ctx.lineJoin = "round";
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const i = r * (cols + 1) + col;
      const [tl, tr, bl, br] = [node[i], node[i + 1], node[i + cols + 1], node[i + cols + 2]];
      const v = fbm(noise, tl[0] / (150 * u), tl[1] / (150 * u), 3) * 1.15 + 0.46 + (rng() - 0.5) * 0.24;
      const [rr, gg, bb] = color(Math.round(clamp01(v) * 5) / 5);
      ctx.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
      polygon(ctx, [tl, kink(tl, tr), tr, kink(tr, br), br, kink(br, bl), bl, kink(bl, tl)]);
      ctx.fill();
      ctx.strokeStyle = c.ground;
      ctx.lineWidth = 1.5 * u;
      ctx.stroke();
    }
  }
}

function hex(b: Brush): void {
  const { ctx, w, h, u, c, noise, rng, detail } = b;
  fillGround(b);
  const r = (15 * u) / detail;
  const dx = r * Math.sqrt(3);
  const color = ramp([c.alt, mix(c.alt, c.accent, 0.45), c.accent, mix(c.accent, c.accent2, 0.6), c.accent2]);
  for (let row = -1; row * r * 1.5 < h + r * 2; row++) {
    for (let col = -1; col * dx < w + dx; col++) {
      const x = col * dx + (row & 1 ? dx / 2 : 0);
      const y = row * r * 1.5;
      const v = fbm(noise, x / (135 * u), y / (135 * u), 3) * 1.35 + 0.42 + (rng() - 0.5) * 0.12;
      if (v < 0.12) continue;
      const size = r * (0.42 + clamp01(v) * 0.5);
      polygon(
        ctx,
        Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * TAU + Math.PI / 6;
          return [x + Math.cos(a) * size, y + Math.sin(a) * size] as const;
        }),
      );
      const [rr, gg, bb] = color(v);
      ctx.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
      ctx.fill();
    }
  }
}

function flow(b: Brush): void {
  const { ctx, w, h, u, c, noise, rng, detail } = b;
  fillGround(b);
  ctx.lineCap = "round";
  const count = Math.round(620 * detail);
  for (let i = 0; i < count; i++) {
    let x = (rng() * 1.2 - 0.1) * w;
    let y = (rng() * 1.2 - 0.1) * h;
    const pick = rng();
    const color = pick < 0.6 ? c.accent : pick < 0.82 ? c.ink : c.accent2;
    const steps = 18 + Math.floor(rng() * 50);
    const weight = (0.5 + rng() * rng() * 2.6) * u;
    for (let s = 0; s < steps; s++) {
      const a = fbm(noise, x / (240 * u), y / (240 * u), 2) * TAU * 1.25;
      const nx = x + Math.cos(a) * 4 * u;
      const ny = y + Math.sin(a) * 4 * u;
      ctx.strokeStyle = alpha(color, 0.06 + 0.72 * (s / steps));
      ctx.lineWidth = weight * (0.35 + 0.65 * (s / steps));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      x = nx;
      y = ny;
    }
  }
}

function points(b: Brush): void {
  const { ctx, w, h, u, c, rng, detail } = b;
  fillGround(b);
  ctx.strokeStyle = alpha(c.ink, 0.1);
  ctx.lineWidth = 0.8 * u;
  ctx.beginPath();
  for (let x = 0; x < w; x += 50 * u) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y < h; y += 50 * u) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  const gauss = (): number => (rng() + rng() + rng() + rng() - 2) * 0.9;
  const clusters = Array.from({ length: 6 }, (_, i) => ({
    x: w * (0.08 + rng() * 0.84),
    y: h * (0.1 + rng() * 0.8),
    spread: (34 + rng() * 74) * u,
    n: Math.round((60 + rng() * 170) * detail),
    color: i % 3 === 1 ? c.accent2 : c.accent,
  }));
  for (const k of clusters) {
    const glow = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, k.spread * 1.7);
    glow.addColorStop(0, alpha(k.color, 0.36));
    glow.addColorStop(1, alpha(k.color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
  for (const k of clusters) {
    for (let i = 0; i < k.n; i++) {
      const big = rng() < 0.05;
      const radius = (big ? 5 + rng() * 6 : 1.2 + rng() * 1.8) * u;
      ctx.beginPath();
      ctx.arc(k.x + gauss() * k.spread, k.y + gauss() * k.spread, radius, 0, TAU);
      ctx.fillStyle = alpha(k.color, big ? 0.5 : 0.92);
      ctx.fill();
      if (big) {
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 1.1 * u;
        ctx.stroke();
      }
    }
  }
}

function ridges(b: Brush): void {
  const { ctx, w, h, u, c, noise, detail } = b;
  fillGround(b);
  const rows = Math.round(25 * detail);
  const gap = (h * 1.05) / rows;
  const shade = ramp([c.accent2, c.accent, c.ink]);
  ctx.lineJoin = "round";
  for (let i = 0; i < rows; i++) {
    const base = h * 0.2 + i * gap;
    ctx.beginPath();
    ctx.moveTo(-5 * u, h + 10 * u);
    for (let x = -5 * u; x <= w + 5 * u; x += 3 * u) {
      const envelope = 0.25 + 0.75 * Math.exp(-(((x / w - 0.58) * 2.5) ** 2));
      const peak = Math.max(0, fbm(noise, x / (74 * u), i * 0.26, 4, 0.42) + 0.3);
      ctx.lineTo(x, base - peak * envelope * 150 * u);
    }
    ctx.lineTo(w + 5 * u, h + 10 * u);
    ctx.closePath();
    ctx.fillStyle = mix(c.ground, c.alt, i / rows);
    ctx.fill();
    const [r, g, bl] = shade(i / rows);
    ctx.strokeStyle = `rgb(${r | 0},${g | 0},${bl | 0})`;
    ctx.lineWidth = 1.35 * u;
    ctx.stroke();
  }
}

function iso(b: Brush): void {
  const { ctx, w, h, u, c, noise, rng, detail } = b;
  fillGround(b);
  const tile = (19 * u) / Math.sqrt(detail);
  const hw = tile;
  const hh = tile * 0.5;
  const span = Math.ceil((w / hw + h / hh) / 2) + 6;
  const cx = w * 0.5;
  const cy = -h * 0.12;
  const peakX = 0.34 + rng() * 0.32;
  const peakY = 0.42 + rng() * 0.22;
  for (let sum = 0; sum < span * 2; sum++) {
    for (let i = 0; i <= sum; i++) {
      const j = sum - i;
      const x = cx + (i - j) * hw;
      const y = cy + (i + j) * hh;
      if (x < -hw * 2 || x > w + hw * 2 || y > h + 150 * u) continue;
      if (i % 5 === 0 || j % 6 === 0) continue;
      const d = Math.hypot(x / w - peakX, (y / h - peakY) * 0.8);
      const core = Math.exp(-((d * 3.6) ** 2));
      const tall = (4 + core * 112 * (0.35 + rng() * 0.8) + (fbm(noise, i * 0.3, j * 0.3, 2) + 0.4) * 13) * u;
      const lit = rng();
      const top = lit < 0.09 ? c.accent2 : mix(c.alt, c.accent, clamp01(0.14 + core * 0.95));
      const s = 0.86;
      const a = hw * s;
      const e = hh * s;
      polygon(ctx, [[x - a, y - tall], [x, y + e - tall], [x, y + e], [x - a, y]]);
      ctx.fillStyle = mix(top, "#000000", 0.3);
      ctx.fill();
      polygon(ctx, [[x + a, y - tall], [x, y + e - tall], [x, y + e], [x + a, y]]);
      ctx.fillStyle = mix(top, "#000000", 0.52);
      ctx.fill();
      polygon(ctx, [[x, y - e - tall], [x + a, y - tall], [x, y + e - tall], [x - a, y - tall]]);
      ctx.fillStyle = top;
      ctx.fill();
    }
  }
}

function globe(b: Brush): void {
  const { ctx, w, h, u, c, noise, rng, detail } = b;
  fillGround(b);
  ctx.fillStyle = alpha(c.ink, 0.5);
  for (let i = 0; i < 90; i++) ctx.fillRect(rng() * w, rng() * h, 1.1 * u, 1.1 * u);
  const R = Math.min(w, h) * 0.56;
  const cx = w * 0.6;
  const cy = h * 0.58;
  const lon0 = rng() * 360;
  const lat0 = (18 + rng() * 22) * (Math.PI / 180);
  const project = (lon: number, lat: number): [number, number, number] => {
    const l = ((lon - lon0) * Math.PI) / 180;
    const p = (lat * Math.PI) / 180;
    return [
      cx + R * Math.cos(p) * Math.sin(l),
      cy - R * (Math.cos(lat0) * Math.sin(p) - Math.sin(lat0) * Math.cos(p) * Math.cos(l)),
      Math.sin(lat0) * Math.sin(p) + Math.cos(lat0) * Math.cos(p) * Math.cos(l),
    ];
  };
  const halo = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.28);
  halo.addColorStop(0, alpha(c.accent, relativeLuminance(c.ground) > 0.5 ? 0.16 : 0.5));
  halo.addColorStop(1, alpha(c.accent, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  const body = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.1, cx, cy, R);
  body.addColorStop(0, mix(c.alt, c.accent, 0.32));
  body.addColorStop(1, mix(c.ground, "#000000", 0.25));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();

  const line = (at: (t: number) => [number, number, number]): void => {
    ctx.beginPath();
    let pen = false;
    for (let t = 0; t <= 1.0001; t += 1 / 90) {
      const [x, y, z] = at(t);
      if (z < 0) pen = false;
      else if (pen) ctx.lineTo(x, y);
      else {
        ctx.moveTo(x, y);
        pen = true;
      }
    }
    ctx.stroke();
  };
  ctx.strokeStyle = alpha(c.ink, 0.2);
  ctx.lineWidth = 0.8 * u;
  for (let lon = 0; lon < 360; lon += 15) line((t) => project(lon, -90 + t * 180));
  for (let lat = -75; lat <= 75; lat += 15) line((t) => project(t * 360, lat));

  const step = 2.6 / Math.sqrt(detail);
  for (let lat = -84; lat <= 84; lat += step) {
    const ring = Math.max(6, Math.round((360 / step) * Math.cos((lat * Math.PI) / 180)));
    for (let k = 0; k < ring; k++) {
      const lon = (k / ring) * 360;
      const [x, y, z] = project(lon, lat);
      if (z < 0.03) continue;
      const p = (lat * Math.PI) / 180;
      const l = (lon * Math.PI) / 180;
      const land = fbm(noise, Math.cos(p) * Math.cos(l) * 1.7 + 4, Math.cos(p) * Math.sin(l) * 1.7 + Math.sin(p) * 2.1, 4);
      if (land < 0.02) continue;
      ctx.fillStyle = alpha(land > 0.32 ? c.accent2 : c.accent, 0.35 + z * 0.65);
      ctx.beginPath();
      ctx.arc(x, y, (0.7 + z * 1.35) * u, 0, TAU);
      ctx.fill();
    }
  }
}

function stack(b: Brush): void {
  const { ctx, w, h, u, c, rng, noise, detail } = b;
  fillGround(b);
  const half = Math.min(w * 0.36, h * 0.56);
  const cx = w * 0.5;
  const lift = h * 0.215;
  const at = (s: number, t: number, level: number): [number, number] => [
    cx + (s - t) * half,
    h * 0.565 + (s + t - 1) * half * 0.5 - level * lift + lift * 0.9,
  ];
  const plane = (level: number, fill: string, edge: string): void => {
    const quad = [at(0, 0, level), at(1, 0, level), at(1, 1, level), at(0, 1, level)];
    ctx.save();
    ctx.shadowColor = alpha("#000000", 0.35);
    ctx.shadowBlur = 22 * u;
    ctx.shadowOffsetY = 12 * u;
    polygon(ctx, quad);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.6 * u;
    ctx.stroke();
  };
  const n = Math.max(4, Math.round(8 * detail));

  plane(0, mix(c.ground, c.alt, 0.5), alpha(c.ink, 0.5));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = clamp01(fbm(noise, i * 0.32, j * 0.32, 2) * 1.3 + 0.5);
      polygon(ctx, [at(i / n, j / n, 0), at((i + 1) / n, j / n, 0), at((i + 1) / n, (j + 1) / n, 0), at(i / n, (j + 1) / n, 0)]);
      ctx.fillStyle = mix(c.alt, c.accent, v * 0.85);
      ctx.fill();
      ctx.strokeStyle = c.ground;
      ctx.lineWidth = 0.9 * u;
      ctx.stroke();
    }
  }

  plane(1, alpha(mix(c.alt, c.ink, 0.14), 0.88), alpha(c.ink, 0.6));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let k = 0; k < 6; k++) {
    const vertical = k % 2 === 0;
    const offset = 0.14 + (k / 6) * 0.76;
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.05) {
      const drift = Math.min(0.97, Math.max(0.03, offset + noise(t * 2 + k * 5.3, k * 1.7) * 0.13));
      const [x, y] = vertical ? at(drift, t, 1) : at(t, drift, 1);
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = k === 0 ? c.accent2 : k < 3 ? c.ink : alpha(c.ink, 0.6);
    ctx.lineWidth = (k === 0 ? 4 : k < 3 ? 2.3 : 1.2) * u;
    ctx.stroke();
  }

  plane(2, alpha(mix(c.alt, c.accent, 0.22), 0.86), c.accent);
  const count = Math.round(26 * detail);
  for (let k = 0; k < count; k++) {
    const [x, y] = at(0.07 + rng() * 0.86, 0.07 + rng() * 0.86, 2);
    const r = (2.4 + rng() * rng() * 8) * u;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, 0, 0, TAU);
    ctx.fillStyle = k % 4 === 0 ? c.accent2 : c.ink;
    ctx.fill();
  }
  ctx.setLineDash([3 * u, 4 * u]);
  ctx.strokeStyle = alpha(c.ink, 0.45);
  ctx.lineWidth = 1.1 * u;
  for (const [s, t] of [[1, 0], [0, 1], [1, 1]] as const) {
    ctx.beginPath();
    ctx.moveTo(...at(s, t, 0));
    ctx.lineTo(...at(s, t, 2));
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function charts(b: Brush): void {
  const { ctx, w, h, u, c, rng, noise } = b;
  fillGround(b);
  const card = mix(c.alt, c.ink, 0.1);
  const pad = 14 * u;
  const cols = [0.36, 0.64].map((f) => (w - pad * 3) * f);
  const panel = (x: number, y: number, pw: number, ph: number): void => {
    ctx.fillStyle = card;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, ph, 7 * u);
    ctx.fill();
  };
  const label = (x: number, y: number, len: number, tone = 0.5): void => {
    ctx.fillStyle = alpha(c.ink, tone);
    ctx.fillRect(x, y, len, 4 * u);
  };
  const topH = (h - pad * 3) * 0.36;
  const botH = (h - pad * 3) * 0.64;
  const x2 = pad * 2 + cols[0];
  const y2 = pad * 2 + topH;

  panel(pad, pad, cols[0], topH);
  label(pad * 2, pad * 1.9, cols[0] * 0.4);
  ctx.fillStyle = c.accent;
  const digits = [0.2, 0.26, 0.16];
  let dx = pad * 2;
  for (const d of digits) {
    ctx.beginPath();
    ctx.roundRect(dx, pad + topH * 0.42, cols[0] * d, topH * 0.34, 4 * u);
    ctx.fill();
    dx += cols[0] * (d + 0.05);
  }

  panel(x2, pad, cols[1], topH);
  label(x2 + pad, pad * 1.9, cols[1] * 0.25);
  const bars = 18;
  const slot = (cols[1] - pad * 2) / bars;
  for (let i = 0; i < bars; i++) {
    const v = clamp01(0.45 + noise(i * 0.35, 2.2) * 0.7 + (rng() - 0.5) * 0.25);
    const bh = Math.max(4 * u, v * topH * 0.56);
    ctx.fillStyle = i === 12 ? c.accent2 : mix(card, c.accent, 0.45 + v * 0.55);
    ctx.fillRect(x2 + pad + i * slot, pad + topH - pad * 0.7 - bh, slot * 0.66, bh);
  }

  panel(pad, y2, cols[0], botH);
  label(pad * 2, y2 + pad * 0.9, cols[0] * 0.34);
  const cx = pad + cols[0] / 2;
  const cy = y2 + botH * 0.56;
  const R = Math.min(cols[0], botH) * 0.31;
  const slices = [0.42, 0.27, 0.19, 0.12];
  let a0 = -Math.PI / 2;
  slices.forEach((s, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, R, a0, a0 + s * TAU - 0.05);
    ctx.strokeStyle = [c.accent, c.accent2, mix(card, c.accent, 0.5), alpha(c.ink, 0.5)][i];
    ctx.lineWidth = R * 0.44;
    ctx.stroke();
    a0 += s * TAU;
  });

  panel(x2, y2, cols[1], botH);
  label(x2 + pad, y2 + pad * 0.9, cols[1] * 0.3);
  ctx.strokeStyle = alpha(c.ink, 0.12);
  ctx.lineWidth = 1 * u;
  for (let i = 1; i < 5; i++) {
    const y = y2 + botH * (0.14 + i * 0.165);
    ctx.beginPath();
    ctx.moveTo(x2 + pad, y);
    ctx.lineTo(x2 + cols[1] - pad, y);
    ctx.stroke();
  }
  const series = (offset: number, base: number, color: string, filled: boolean): void => {
    const n = 42;
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const v = clamp01(base + fbm(noise, i * 0.11 + offset, offset, 3) * 0.75 + (i / n) * 0.22);
      return [x2 + pad + (i / n) * (cols[1] - pad * 2), y2 + botH * (0.9 - v * 0.7)] as const;
    });
    const trace = (): void => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    };
    if (filled) {
      trace();
      ctx.lineTo(x2 + cols[1] - pad, y2 + botH * 0.9);
      ctx.lineTo(x2 + pad, y2 + botH * 0.9);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, y2, 0, y2 + botH);
      g.addColorStop(0, alpha(color, 0.65));
      g.addColorStop(1, alpha(color, 0.04));
      ctx.fillStyle = g;
      ctx.fill();
    }
    trace();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6 * u;
    ctx.lineJoin = "round";
    ctx.stroke();
  };
  series(3.1, 0.42, c.accent, true);
  series(11.4, 0.26, c.accent2, false);
}

const GENERATORS: Record<ArtId, (b: Brush) => void> = {
  contours,
  relief,
  watershed,
  blocks,
  tracts,
  stack,
  iso,
  globe,
  hex,
  flow,
  points,
  ridges,
  charts,
};

export interface ArtSpec {
  artId: ArtId;
  seed: number;
  detail: number;
  colors: readonly string[];
}

/** Draws the art to fill a width × height box at the context's origin. */
export function drawArt(ctx: Ctx, width: number, height: number, spec: ArtSpec): void {
  const [ground, alt, ink, accent, accent2] = spec.colors.map((c) => c.slice(0, 7));
  ctx.save();
  GENERATORS[spec.artId]({
    ctx,
    w: width,
    h: height,
    u: Math.max(0.3, Math.sqrt((width * height) / 240000)),
    detail: spec.detail,
    rng: createRng(spec.seed),
    noise: createNoise(spec.seed + 101),
    c: { ground, alt, ink, accent, accent2 },
  });
  ctx.restore();
}
