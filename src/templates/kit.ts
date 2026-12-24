import type { ArtId } from "../art/artIds";
import { alpha } from "../brand/colorMath";
import type { Theme } from "../theme/themes";
import type {
  ArtLayer,
  Corners,
  FitMode,
  FrameStyle,
  Halo,
  ImageCrop,
  LayerDraft,
  Shadow,
  ShapeLayer,
  TextLayer,
} from "../state/types";

export interface PhotoSource extends ImageCrop {
  src: string;
  fit: FitMode;
}

export interface TemplateContent {
  title: string;
  subtitle: string;
  kicker: string;
  iconId: string;
  photo?: PhotoSource;
  logo?: { src: string; width: number; height: number };
  art: { artId: ArtId; seed: number; detail: number };
}

export interface TemplateContext {
  width: number;
  height: number;
  theme: Theme;
  content: TemplateContent;
}

export interface TemplateResult {
  backgroundColor: string;
  layers: LayerDraft[];
}

export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  build: (context: TemplateContext) => TemplateResult;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

type TextOptions = Partial<
  Pick<
    TextLayer,
    | "fontId"
    | "fontWeight"
    | "align"
    | "valign"
    | "lineHeight"
    | "letterSpacing"
    | "uppercase"
    | "color"
    | "shadow"
  >
> & { size: number; halo?: Halo };

type ShapeOptions = Partial<
  Pick<
    ShapeLayer,
    | "shape"
    | "cornerRadius"
    | "corners"
    | "gradient"
    | "stroke"
    | "rotation"
    | "opacity"
    | "locked"
    | "shadow"
  >
>;

const round = (n: number): number => Math.round(n * 10) / 10;

export function artColors(theme: Theme): string[] {
  return [theme.ground, theme.groundAlt, theme.ink, theme.accent, theme.accent2];
}

/** Drawing helpers that keep every template proportional at any canvas size. */
export function createKit({ width, height, theme, content }: TemplateContext) {
  const unit = Math.sqrt((width * height) / 240000);
  const u = (n: number): number => round(n * unit);

  const box = (b: Box): Box => ({
    x: round(b.x),
    y: round(b.y),
    width: Math.max(1, round(b.width)),
    height: Math.max(1, round(b.height)),
  });

  const text = (
    role: "title" | "subtitle" | "kicker",
    at: Box,
    { size, ...options }: TextOptions,
  ): LayerDraft => ({
    type: "text",
    role,
    name: role === "title" ? "Title" : role === "subtitle" ? "Subtitle" : "Label",
    ...box(at),
    opacity: 1,
    visible: true,
    text: content[role],
    fontId: "nunito",
    fontSize: u(size),
    fontWeight: role === "title" ? 800 : role === "kicker" ? 700 : 500,
    italic: false,
    color: role === "title" ? theme.ink : theme.muted,
    align: "left",
    valign: "top",
    lineHeight: role === "title" ? 1.06 : 1.25,
    letterSpacing: 0,
    ...(role === "kicker" ? { uppercase: true, letterSpacing: u(size * 0.14) } : {}),
    ...options,
  });

  const shape = (
    name: string,
    at: Box,
    fill: string,
    options: ShapeOptions = {},
  ): LayerDraft => ({
    type: "shape",
    role: "decor",
    name,
    ...box(at),
    opacity: 1,
    visible: true,
    shape: "rectangle",
    fill,
    cornerRadius: 0,
    ...options,
  });

  const full: Box = { x: 0, y: 0, width, height };

  return {
    w: width,
    h: height,
    u,
    pad: u(28),
    /** Too square for side-by-side layouts. */
    narrow: width / height < 1.25,
    theme,
    content,
    full,

    title: (at: Box, options: TextOptions) => text("title", at, options),
    subtitle: (at: Box, options: TextOptions) => text("subtitle", at, options),
    kicker: (at: Box, options: TextOptions) => text("kicker", at, options),
    shape,

    ground: (angle = 60): LayerDraft =>
      shape("Background", full, theme.ground, {
        gradient: { from: theme.ground, to: theme.groundAlt, angle },
        locked: true,
      }),

    /** Fades from clear to the background colour so text stays readable. */
    fade: (at: Box, angle: number, strength = 0.94): LayerDraft =>
      shape("Fade", at, theme.ground, {
        gradient: {
          from: alpha(theme.ground, 0),
          to: alpha(theme.ground, strength),
          angle,
        },
        locked: true,
      }),

    tint: (strength: number): LayerDraft =>
      shape("Tint", full, alpha(theme.ground, strength), { locked: true }),

    /** The picture: your photo when there is one, map art when there is not. */
    visual: (
      at: Box = full,
      options: {
        cornerRadius?: number;
        corners?: Corners;
        frame?: FrameStyle;
        shadow?: Shadow;
        rotation?: number;
        artId?: ArtId;
      } = {},
    ): LayerDraft => {
      const { artId, ...frame } = options;
      const whole =
        at.x === 0 && at.y === 0 && at.width === width && at.height === height;
      const base = { role: "visual" as const, opacity: 1, visible: true };
      const { photo } = content;
      if (photo && whole) {
        return {
          ...base,
          ...photo,
          type: "backgroundImage",
          name: "Background image",
          x: 0,
          y: 0,
        };
      }
      if (photo) {
        return {
          ...base,
          ...photo,
          type: "image",
          name: "Picture",
          ...box(at),
          cornerRadius: 0,
          ...frame,
        };
      }
      return {
        ...base,
        type: "art",
        name: "Map art",
        ...box(at),
        cornerRadius: 0,
        ...frame,
        ...(whole ? { locked: true } : {}),
        ...content.art,
        ...(artId ? { artId } : {}),
        colors: artColors(theme),
      } satisfies Omit<ArtLayer, "id">;
    },

    /** Fits the logo in a box; draws nothing when there is no logo. */
    logo: (at: Box, anchorX = 0, anchorY = 0): LayerDraft[] => {
      const { logo } = content;
      if (!logo) return [];
      const scale = Math.min(at.width / logo.width, at.height / logo.height);
      const lw = logo.width * scale;
      const lh = logo.height * scale;
      return [
        {
          type: "logo",
          role: "logo",
          name: "Logo",
          src: logo.src,
          ...box({
            x: at.x + (at.width - lw) * anchorX,
            y: at.y + (at.height - lh) * anchorY,
            width: lw,
            height: lh,
          }),
          opacity: 1,
          visible: true,
        },
      ];
    },

    /** Item-type symbol on a coloured chip. */
    badge: (
      x: number,
      y: number,
      size: number,
      options: ShapeOptions & { fill?: string; iconColor?: string; ratio?: number } = {},
    ): LayerDraft[] => {
      const { fill = theme.accent, iconColor = theme.onAccent, ratio = 0.56, ...rest } = options;
      const icon = size * ratio;
      return [
        {
          ...shape("Badge", { x, y, width: size, height: size }, fill, {
            cornerRadius: round(size * 0.24),
            ...rest,
          }),
        },
        {
          type: "icon",
          role: "badge",
          name: "Item type symbol",
          x: round(x + (size - icon) / 2),
          y: round(y + (size - icon) / 2),
          opacity: 1,
          visible: true,
          iconId: content.iconId,
          size: round(icon),
          color: iconColor,
        },
      ];
    },

    softShadow: (strength = 0.4): Shadow => ({
      color: alpha("#000000", strength),
      blur: u(26),
      x: 0,
      y: u(10),
    }),
  };
}

export type Kit = ReturnType<typeof createKit>;
