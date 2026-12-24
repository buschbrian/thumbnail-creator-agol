export type Rng = () => number;

/** mulberry32: small, fast and identical in every browser. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return (h >>> 0) % 100000;
}

export type Noise2D = (x: number, y: number) => number;

/** Gradient noise in roughly -1..1. */
export function createNoise(seed: number): Noise2D {
  const rng = createRng(seed);
  const perm = new Uint8Array(512);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
  const gx = new Float32Array(256);
  const gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    gx[i] = Math.cos((i / 256) * Math.PI * 2);
    gy[i] = Math.sin((i / 256) * Math.PI * 2);
  }
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const X = xi & 255;
    const Y = yi & 255;
    const corner = (ix: number, iy: number): number => {
      const g = perm[perm[(X + ix) & 255] + ((Y + iy) & 255)];
      return gx[g] * (xf - ix) + gy[g] * (yf - iy);
    };
    const u = fade(xf);
    const v = fade(yf);
    const top = corner(0, 0) * (1 - u) + corner(1, 0) * u;
    const bottom = corner(0, 1) * (1 - u) + corner(1, 1) * u;
    return (top * (1 - v) + bottom * v) * 1.5;
  };
}

export function fbm(
  noise: Noise2D,
  x: number,
  y: number,
  octaves: number,
  gain = 0.5,
): number {
  let sum = 0;
  let amplitude = 1;
  let total = 0;
  let frequency = 1;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * frequency, y * frequency) * amplitude;
    total += amplitude;
    amplitude *= gain;
    frequency *= 2.03;
  }
  return sum / total;
}

export interface Field {
  cols: number;
  rows: number;
  step: number;
  values: Float32Array;
}

/** Samples a function on a grid that covers the box, stretched to 0..1. */
export function sampleField(
  width: number,
  height: number,
  step: number,
  fn: (x: number, y: number) => number,
): Field {
  const cols = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;
  const values = new Float32Array(cols * rows);
  let min = Infinity;
  let max = -Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = fn(c * step, r * step);
      values[r * cols + c] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const span = max - min || 1;
  for (let i = 0; i < values.length; i++) values[i] = (values[i] - min) / span;
  return { cols, rows, step, values };
}

/**
 * Marching squares. Returns flat segments: x1, y1, x2, y2, …
 */
export function contourSegments(field: Field, level: number): number[] {
  const { cols, rows, step, values } = field;
  const out: number[] = [];
  const lerp = (a: number, b: number): number =>
    Math.abs(b - a) < 1e-9 ? 0.5 : (level - a) / (b - a);
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      const tl = values[i];
      const tr = values[i + 1];
      const br = values[i + cols + 1];
      const bl = values[i + cols];
      const code =
        (tl > level ? 8 : 0) |
        (tr > level ? 4 : 0) |
        (br > level ? 2 : 0) |
        (bl > level ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const x = c * step;
      const y = r * step;
      const top = (): [number, number] => [x + lerp(tl, tr) * step, y];
      const right = (): [number, number] => [x + step, y + lerp(tr, br) * step];
      const bottom = (): [number, number] => [x + lerp(bl, br) * step, y + step];
      const left = (): [number, number] => [x, y + lerp(tl, bl) * step];
      const add = (a: [number, number], b: [number, number]): void => {
        out.push(a[0], a[1], b[0], b[1]);
      };
      switch (code) {
        case 1:
        case 14:
          add(left(), bottom());
          break;
        case 2:
        case 13:
          add(bottom(), right());
          break;
        case 3:
        case 12:
          add(left(), right());
          break;
        case 4:
        case 11:
          add(top(), right());
          break;
        case 6:
        case 9:
          add(top(), bottom());
          break;
        case 7:
        case 8:
          add(left(), top());
          break;
        case 5:
          add(left(), top());
          add(bottom(), right());
          break;
        case 10:
          add(left(), bottom());
          add(top(), right());
          break;
      }
    }
  }
  return out;
}
