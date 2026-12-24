import { ART_IDS } from "../art/artIds";
import { TEXT_LIMITS } from "../state/types";
import type { DesignState } from "../state/types";
import { THEME_TOKENS } from "../theme/themes";

export const DESIGN_SNAPSHOT_FORMAT = "thumbnail-maker-design" as const;
export const DESIGN_SNAPSHOT_VERSION = 2 as const;
/** Version 1 files are a subset of version 2, so they open unchanged. */
const READABLE_VERSIONS: readonly unknown[] = [1, 2];

export interface DesignSnapshot extends DesignState {
  format: typeof DESIGN_SNAPSHOT_FORMAT;
  version: typeof DESIGN_SNAPSHOT_VERSION;
}

export class DesignSnapshotValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid design snapshot: ${issues.join("; ")}`);
    this.name = "DesignSnapshotValidationError";
    this.issues = [...issues];
  }
}

const COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const LAYER_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const EMBEDDED_RASTER_RE =
  /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/i;
const MIN_DOCUMENT_DIMENSION = 50;
const MAX_DOCUMENT_DIMENSION = 8000;
const MAX_LAYERS = 500;

type UnknownRecord = Record<string, unknown>;

/**
 * A field reads one untrusted value: it returns a clean copy, or records what
 * is wrong. Describing each layer once this way covers both checking and
 * copying, so a new property cannot be validated but dropped, or the reverse.
 */
type Field = (value: unknown, path: string, issues: string[]) => unknown;
type Fields = Record<string, Field>;

const OPTIONAL = new WeakSet<Field>();

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function check(test: (value: unknown) => boolean, message: string): Field {
  return (value, path, issues) => {
    if (!test(value)) issues.push(`${path} must be ${message}`);
    return value;
  };
}

function optional(field: Field): Field {
  const wrapped: Field = (value, path, issues) => field(value, path, issues);
  OPTIONAL.add(wrapped);
  return wrapped;
}

const isNumber = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

const finite = check(isNumber, "a finite number");
const positive = check((v) => isNumber(v) && v > 0, "a positive finite number");
const nonNegative = check((v) => isNumber(v) && v >= 0, "a non-negative finite number");
const flag = check((v) => typeof v === "boolean", "a boolean");
const color = check((v) => typeof v === "string" && COLOR_RE.test(v), "a CSS hex color");
const themeColor = check(
  (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v),
  "a six-digit hex color",
);
const between = (min: number, max: number): Field =>
  check((v) => isNumber(v) && v >= min && v <= max, `a finite number from ${min} to ${max}`);
const oneOf = (...options: ReadonlyArray<string | number>): Field =>
  check((v) => options.includes(v as string), `one of ${options.join(", ")}`);
const string = (maxLength: number, nonEmpty = false): Field =>
  check(
    (v) => typeof v === "string" && v.length <= maxLength && (!nonEmpty || v.length > 0),
    `a${nonEmpty ? " non-empty" : ""} string of at most ${maxLength} characters`,
  );
const dimension = check(
  (v) =>
    Number.isInteger(v) &&
    (v as number) >= MIN_DOCUMENT_DIMENSION &&
    (v as number) <= MAX_DOCUMENT_DIMENSION,
  `an integer from ${MIN_DOCUMENT_DIMENSION} to ${MAX_DOCUMENT_DIMENSION}`,
);
const picture = check(
  (v) => typeof v === "string" && EMBEDDED_RASTER_RE.test(v),
  "an embedded PNG, JPEG, or WebP data URL",
);

function list(item: Field, length: number): Field {
  return (value, path, issues) => {
    if (!Array.isArray(value) || value.length !== length) {
      issues.push(`${path} must be a list of ${length} values`);
      return value;
    }
    return value.map((v, i) => item(v, `${path}[${i}]`, issues));
  };
}

function set(options: readonly string[]): Field {
  return (value, path, issues) => {
    if (!Array.isArray(value) || !value.every((v) => options.includes(v as string))) {
      issues.push(`${path} must only contain ${options.join(", ")}`);
      return value;
    }
    return [...new Set(value)];
  };
}

const ROLES = ["title", "subtitle", "kicker", "logo", "badge", "visual", "decor"] as const;

function object(fields: Fields): Field {
  return (value, path, issues) => {
    if (!isRecord(value)) {
      issues.push(`${path} must be an object`);
      return value;
    }
    const out: UnknownRecord = {};
    for (const [key, field] of Object.entries(fields)) {
      if (value[key] === undefined && OPTIONAL.has(field)) continue;
      out[key] = field(value[key], `${path}.${key}`, issues);
    }
    return out;
  };
}

const BASE: Fields = {
  id: check((v) => typeof v === "string" && LAYER_ID_RE.test(v), "a safe layer identifier"),
  name: string(120),
  x: finite,
  y: finite,
  rotation: optional(finite),
  opacity: between(0, 1),
  visible: flag,
  locked: optional(flag),
  role: optional(oneOf(...ROLES)),
  shadow: optional(object({ color, blur: between(0, 2000), x: finite, y: finite })),
};

const PICTURE: Fields = {
  src: picture,
  fit: oneOf("cover", "contain", "stretch"),
  zoom: optional(between(1, 20)),
  focalX: optional(between(0, 1)),
  focalY: optional(between(0, 1)),
  adjust: optional(
    object({
      brightness: between(-100, 100),
      contrast: between(-100, 100),
      saturation: between(-100, 100),
      blur: between(0, 200),
      duotone: optional(object({ dark: themeColor, light: themeColor })),
    }),
  ),
};

const corners = optional(list(nonNegative, 4));

const FRAME: Fields = {
  width: positive,
  height: positive,
  cornerRadius: nonNegative,
  corners,
  frame: optional(oneOf("none", "browser", "phone")),
};

const LAYER_FIELDS: Record<string, Fields> = {
  backgroundImage: PICTURE,
  image: { ...PICTURE, ...FRAME },
  art: {
    ...FRAME,
    artId: oneOf(...ART_IDS),
    seed: between(0, 4294967295),
    detail: between(0.25, 3),
    colors: list(color, 5),
  },
  logo: { src: picture, width: positive, height: positive },
  text: {
    text: string(10_000),
    fontId: string(128, true),
    fontSize: positive,
    fontWeight: oneOf(300, 400, 500, 600, 700, 800, 900),
    italic: flag,
    color,
    align: oneOf("left", "center", "right"),
    width: positive,
    lineHeight: positive,
    letterSpacing: finite,
    height: optional(positive),
    valign: optional(oneOf("top", "middle", "bottom")),
    uppercase: optional(flag),
    halo: optional(object({ color, width: between(0, 400) })),
  },
  shape: {
    shape: oneOf("rectangle", "ellipse", "hexagon", "triangle", "slant"),
    width: positive,
    height: positive,
    fill: color,
    cornerRadius: nonNegative,
    corners,
    gradient: optional(object({ from: color, to: color, angle: finite })),
    stroke: optional(object({ color, width: between(0, 2000) })),
  },
  icon: { iconId: string(128, true), size: positive, color },
};

const LAYER_READERS = new Map(
  Object.entries(LAYER_FIELDS).map(([type, fields]) => [
    type,
    object({ ...BASE, type: oneOf(type), ...fields }),
  ]),
);

const readDocument = object({
  width: dimension,
  height: dimension,
  title: string(TEXT_LIMITS.title),
  subtitle: optional(string(TEXT_LIMITS.subtitle)),
  kicker: optional(string(TEXT_LIMITS.kicker)),
  itemType: optional(string(200)),
  templateId: optional(string(60)),
  theme: optional(
    object({
      id: string(60, true),
      name: string(120),
      ...Object.fromEntries(THEME_TOKENS.map((token) => [token, themeColor])),
    }),
  ),
  altTextOverride: optional(string(4000)),
  hiddenRoles: optional(set(ROLES)),
});

function readLayers(value: unknown, issues: string[]): unknown[] {
  if (!Array.isArray(value) || value.length > MAX_LAYERS) {
    issues.push(`layers must be an array of at most ${MAX_LAYERS}`);
    return [];
  }
  const seen = new Set<string>();
  return value.map((layer: unknown, index) => {
    const path = `layers[${index}]`;
    if (!isRecord(layer)) {
      issues.push(`${path} must be an object`);
      return layer;
    }
    if (typeof layer.id === "string") {
      if (seen.has(layer.id)) issues.push(`${path}.id must be unique`);
      seen.add(layer.id);
    }
    const reader = LAYER_READERS.get(layer.type as string);
    if (!reader) {
      issues.push(`${path}.type is not a supported layer type`);
      return layer;
    }
    return reader(layer, path, issues);
  });
}

function readDesign(value: UnknownRecord, issues: string[]): DesignState {
  return {
    doc: readDocument(value.doc, "doc", issues),
    backgroundColor: color(value.backgroundColor, "backgroundColor", issues),
    layers: readLayers(value.layers, issues),
  } as DesignState;
}

/** Creates a detached snapshot from trusted in-memory editor state. */
export function createDesignSnapshot(state: DesignState): DesignSnapshot {
  return {
    format: DESIGN_SNAPSHOT_FORMAT,
    version: DESIGN_SNAPSHOT_VERSION,
    ...readDesign(state as unknown as UnknownRecord, []),
  };
}

/** Validates and sanitizes an untrusted external snapshot. */
export function parseDesignSnapshot(value: unknown): DesignSnapshot {
  if (!isRecord(value)) {
    throw new DesignSnapshotValidationError(["snapshot must be an object"]);
  }
  const issues: string[] = [];
  if (value.format !== DESIGN_SNAPSHOT_FORMAT) {
    issues.push(`format must be ${DESIGN_SNAPSHOT_FORMAT}`);
  }
  if (!READABLE_VERSIONS.includes(value.version)) {
    issues.push(`version must be one of ${READABLE_VERSIONS.join(", ")}`);
  }
  const design = readDesign(value, issues);
  if (issues.length > 0) throw new DesignSnapshotValidationError(issues);
  return {
    format: DESIGN_SNAPSHOT_FORMAT,
    version: DESIGN_SNAPSHOT_VERSION,
    ...design,
  };
}

/** Returns detached editor/history data ready for an atomic store transition. */
export function designStateFromSnapshot(snapshot: DesignSnapshot): DesignState {
  return readDesign(snapshot as unknown as UnknownRecord, []);
}
