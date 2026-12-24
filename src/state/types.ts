import type { ArtId } from "../art/artIds";
import type { Theme } from "../theme/themes";

export type FitMode = "cover" | "contain" | "stretch";

export interface Shadow {
  color: string;
  blur: number;
  x: number;
  y: number;
}

/** Two-stop linear gradient. 0° runs left to right, 90° top to bottom. */
export interface Gradient {
  from: string;
  to: string;
  angle: number;
}

/** Text outline drawn behind the fill, like a map label halo. */
export interface Halo {
  color: string;
  width: number;
}

export interface Stroke {
  color: string;
  width: number;
}

/** Tone controls run from -100 to 100, with 0 meaning unchanged. */
export interface ImageAdjust {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  duotone?: { dark: string; light: string };
}

/** Top-left, top-right, bottom-right, bottom-left. */
export type Corners = [number, number, number, number];

export type FrameStyle = "none" | "browser" | "phone";

/**
 * What a layer does in a template. Content follows the role when the template
 * changes; layers without a role were added by hand and are kept as they are.
 */
export type LayerRole =
  | "title"
  | "subtitle"
  | "kicker"
  | "logo"
  | "badge"
  | "visual"
  | "decor";

export interface BaseLayer {
  id: string;
  name: string;
  x: number;
  y: number;
  rotation?: number;
  opacity: number;
  visible: boolean;
  locked?: boolean;
  role?: LayerRole;
  shadow?: Shadow;
}

/** How a picture is cropped inside its box. Focal values run from 0 to 1. */
export interface ImageCrop {
  zoom?: number;
  focalX?: number;
  focalY?: number;
  adjust?: ImageAdjust;
}

export interface BackgroundImageLayer extends BaseLayer, ImageCrop {
  type: "backgroundImage";
  src: string;
  fit: FitMode;
}

export interface LogoLayer extends BaseLayer {
  type: "logo";
  src: string;
  width: number;
  height: number;
}

export interface FramedBox {
  width: number;
  height: number;
  cornerRadius: number;
  corners?: Corners;
  frame?: FrameStyle;
}

export interface ImageLayer extends BaseLayer, ImageCrop, FramedBox {
  type: "image";
  src: string;
  fit: FitMode;
}

/** Map art drawn from a seed, so the same settings always give the same picture. */
export interface ArtLayer extends BaseLayer, FramedBox {
  type: "art";
  artId: ArtId;
  seed: number;
  detail: number;
  /** ground, ground alternate, ink, accent, second accent */
  colors: string[];
}

export type FontWeight = 300 | 400 | 500 | 600 | 700 | 800 | 900;

export interface TextLayer extends BaseLayer {
  type: "text";
  text: string;
  fontId: string;
  fontSize: number;
  fontWeight: FontWeight;
  italic: boolean;
  color: string;
  align: "left" | "center" | "right";
  width: number;
  lineHeight: number;
  letterSpacing: number;
  /** With a height set, fontSize is the maximum and text shrinks to fit. */
  height?: number;
  valign?: "top" | "middle" | "bottom";
  uppercase?: boolean;
  halo?: Halo;
}

export type ShapeKind = "rectangle" | "ellipse" | "hexagon" | "triangle" | "slant";

export interface ShapeLayer extends BaseLayer {
  type: "shape";
  shape: ShapeKind;
  width: number;
  height: number;
  fill: string;
  cornerRadius: number;
  corners?: Corners;
  gradient?: Gradient;
  stroke?: Stroke;
}

export interface IconLayer extends BaseLayer {
  type: "icon";
  iconId: string;
  size: number;
  color: string;
}

export type Layer =
  | BackgroundImageLayer
  | LogoLayer
  | ImageLayer
  | ArtLayer
  | TextLayer
  | ShapeLayer
  | IconLayer;

/** Longest title, subtitle and label the app and its project files accept. */
export const TEXT_LIMITS = { title: 80, subtitle: 400, kicker: 120 } as const;

export interface DocumentSpec {
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  kicker?: string;
  itemType?: string;
  templateId?: string;
  /** Stored in full so a project keeps its colours on any computer. */
  theme?: Theme;
  altTextOverride?: string;
  /** Hidden parts the current layout has no place for, so they stay hidden later. */
  hiddenRoles?: LayerRole[];
}

/** The complete design data tracked by editor history and portable snapshots. */
export interface DesignState {
  doc: DocumentSpec;
  backgroundColor: string;
  layers: Layer[];
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type LayerDraft = DistributiveOmit<Layer, "id">;
