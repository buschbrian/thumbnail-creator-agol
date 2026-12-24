import { alpha } from "../brand/colorMath";
import type { LayerDraft } from "../state/types";
import {
  createKit,
  type Kit,
  type TemplateContext,
  type TemplateDefinition,
  type TemplateResult,
} from "./kit";

function define(
  id: string,
  name: string,
  description: string,
  compose: (k: Kit) => LayerDraft[] | { background: string; layers: LayerDraft[] },
): TemplateDefinition {
  return {
    id,
    name,
    description,
    build: (context: TemplateContext): TemplateResult => {
      const result = compose(createKit(context));
      return Array.isArray(result)
        ? { backgroundColor: context.theme.ground, layers: result }
        : { backgroundColor: result.background, layers: result.layers };
    },
  };
}

export const TEMPLATES: readonly TemplateDefinition[] = [
  define("side-panel", "Side panel", "Picture on the left, title panel on the right", (k) => {
    const { w, h, u, theme, narrow } = k;
    const round = u(22);
    if (narrow) {
      const split = h * 0.52;
      return [
        k.ground(90),
        k.visual({ x: 0, y: 0, width: w, height: split }, { corners: [0, 0, round, round], shadow: k.softShadow() }),
        k.shape("Accent bar", { x: u(24), y: split + u(26), width: u(34), height: u(4) }, theme.accent),
        k.kicker({ x: u(24), y: split + u(40), width: w - u(48), height: u(18) }, { size: 12, color: theme.accent }),
        k.title({ x: u(24), y: split + u(60), width: w - u(48), height: h - split - u(112) }, { size: 38 }),
        k.subtitle({ x: u(24), y: h - u(44), width: w - u(48), height: u(26) }, { size: 13, valign: "middle" }),
        ...k.logo({ x: u(20), y: u(20), width: u(90), height: u(48) }),
      ];
    }
    const split = w * 0.6;
    const x = split + u(24);
    const width = w - x - u(20);
    return [
      k.ground(90),
      k.visual({ x: 0, y: 0, width: split, height: h }, { corners: [0, round, round, 0], shadow: k.softShadow() }),
      ...(k.content.logo
        ? k.logo({ x, y: u(26), width: Math.min(width, u(150)), height: u(58) })
        : k.badge(x, u(28), u(46))),
      k.shape("Accent bar", { x, y: h * 0.345, width: u(36), height: u(4) }, theme.accent),
      k.kicker({ x, y: h * 0.345 + u(16), width, height: u(18) }, { size: 11.5, color: theme.accent }),
      k.title({ x, y: h * 0.345 + u(40), width, height: h * 0.36 }, { size: 38 }),
      k.subtitle({ x, y: h * 0.84, width, height: h * 0.11 }, { size: 15 }),
    ];
  }),

  define("horizon", "Horizon", "Full picture with the title along the bottom", (k) => {
    const { w, h, u, pad, theme } = k;
    return [
      k.visual(),
      k.fade({ x: 0, y: h * 0.22, width: w, height: h * 0.78 }, 90, 0.97),
      k.fade({ x: 0, y: 0, width: w, height: h * 0.3 }, 270, 0.72),
      ...k.badge(pad, pad, u(38)),
      k.kicker({ x: pad + u(50), y: pad, width: w * 0.5, height: u(38) }, { size: 13, valign: "middle", color: theme.ink }),
      ...k.logo({ x: w - pad - u(120), y: u(20), width: u(120), height: u(56) }, 1, 0),
      k.title({ x: pad, y: h * 0.4, width: w - pad * 2, height: h * 0.44 }, { size: 58, valign: "bottom", lineHeight: 1.0, fontWeight: 900 }),
      k.subtitle({ x: pad, y: h * 0.855, width: w - pad * 2, height: h * 0.085 }, { size: 17, valign: "middle" }),
    ];
  }),

  define("spotlight", "Spotlight card", "Floating card over a full picture", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    const cw = narrow ? w - pad * 2 : w * 0.55;
    const ch = h * 0.52;
    const x = pad;
    const y = h - ch - pad;
    const inner = u(22);
    return [
      k.visual(),
      k.shape("Card", { x, y, width: cw, height: ch }, theme.surface, { cornerRadius: u(16), shadow: k.softShadow(0.5) }),
      ...k.badge(x + inner, y + inner, u(38)),
      k.kicker({ x: x + inner + u(50), y: y + inner, width: cw - inner * 2 - u(50), height: u(38) }, { size: 11.5, valign: "middle", color: alpha(theme.onSurface, 0.78) }),
      k.title({ x: x + inner, y: y + inner + u(50), width: cw - inner * 2, height: ch - inner * 2 - u(82) }, { size: 38, color: theme.onSurface }),
      k.subtitle({ x: x + inner, y: y + ch - inner - u(24), width: cw - inner * 2, height: u(26) }, { size: 15, valign: "bottom", color: alpha(theme.onSurface, 0.85) }),
      ...k.logo({ x: w - pad - u(110), y: u(20), width: u(110), height: u(58) }, 1, 0),
    ];
  }),

  define("poster", "Poster", "Oversized condensed title", (k) => {
    const { w, h, u, pad, theme } = k;
    return [
      k.visual(),
      k.tint(0.62),
      k.fade({ x: 0, y: h * 0.3, width: w, height: h * 0.7 }, 90, 0.9),
      ...k.logo({ x: w - pad - u(110), y: u(22), width: u(110), height: u(56) }, 1, 0),
      k.shape("Accent bar", { x: pad, y: u(28), width: u(46), height: u(7) }, theme.accent),
      k.title({ x: pad - u(2), y: h * 0.13, width: w - pad * 2, height: h * 0.68 }, {
        size: 150, fontId: "big-shoulders", fontWeight: 900, uppercase: true, lineHeight: 0.88, valign: "bottom",
      }),
      k.shape("Rule", { x: pad, y: h * 0.835, width: w - pad * 2, height: Math.max(1, u(1.5)) }, alpha(theme.ink, 0.55)),
      k.kicker({ x: pad, y: h * 0.86, width: w * 0.36, height: h * 0.07 }, { size: 14, valign: "middle", color: theme.accent, fontId: "archivo" }),
      k.subtitle({ x: w * 0.42, y: h * 0.86, width: w * 0.58 - pad, height: h * 0.07 }, { size: 14.5, valign: "middle", align: "right", fontId: "archivo", color: theme.ink }),
    ];
  }),

  define("browser", "Browser window", "A screenshot of your app or dashboard", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    if (narrow) {
      return [
        k.ground(),
        ...k.logo({ x: w - pad - u(110), y: pad - u(10), width: u(110), height: u(32) }, 1, 0.5),
        k.kicker({ x: pad, y: pad, width: w - pad * 2 - u(120), height: u(18) }, { size: 12, color: theme.accent }),
        k.title({ x: pad, y: pad + u(26), width: w - pad * 2, height: h * 0.26 }, { size: 40 }),
        k.visual({ x: pad, y: h * 0.45, width: w, height: h * 0.62 }, { frame: "browser", cornerRadius: u(10), shadow: k.softShadow(0.5) }),
      ];
    }
    return [
      k.ground(),
      k.shape("Glow", { x: w * 0.42, y: h * 0.32, width: h * 0.95, height: h * 0.95 }, alpha(theme.accent, 0.2), { shape: "ellipse", locked: true }),
      k.visual({ x: w * 0.41, y: h * 0.15, width: w * 0.68, height: h * 0.78 }, { frame: "browser", cornerRadius: u(11), shadow: k.softShadow(0.55) }),
      ...(k.content.logo ? k.logo({ x: pad, y: pad, width: u(130), height: u(52) }) : k.badge(pad, pad, u(44))),
      k.kicker({ x: pad, y: h * 0.32, width: w * 0.32, height: u(18) }, { size: 11.5, color: theme.accent }),
      k.title({ x: pad, y: h * 0.32 + u(23), width: w * 0.33, height: h * 0.38 }, { size: 38 }),
      k.subtitle({ x: pad, y: h * 0.79, width: w * 0.33, height: h * 0.14 }, { size: 15, valign: "bottom" }),
    ];
  }),

  define("phone", "Phone", "Field apps, surveys and mobile maps", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    const pw = narrow ? w * 0.36 : h * 0.5;
    const ph = pw * 2.05;
    const px = narrow ? w - pw - u(18) : w * 0.62;
    const disc = narrow ? pw * 1.35 : h * 0.86;
    const discX = px + pw / 2 - disc / 2;
    const tw = discX - pad - u(10);
    return [
      k.ground(),
      k.shape("Disc", { x: discX, y: h * 0.09 + (ph - disc) * (narrow ? 0.5 : 0.36), width: disc, height: disc }, theme.accent, { shape: "ellipse", locked: true }),
      k.visual({ x: px, y: h * 0.09, width: pw, height: ph }, { frame: "phone", shadow: k.softShadow(0.5) }),
      ...(k.content.logo ? k.logo({ x: pad, y: pad, width: Math.min(tw, u(140)), height: u(54) }) : k.badge(pad, pad, u(44))),
      k.kicker({ x: pad, y: h * 0.3, width: tw, height: u(18) }, { size: 12, color: theme.accent }),
      k.title({ x: pad, y: h * 0.3 + u(24), width: tw, height: h * 0.4 }, { size: 50, lineHeight: 1.02 }),
      k.subtitle({ x: pad, y: h * 0.8, width: tw, height: h * 0.13 }, { size: 14.5, valign: "bottom" }),
    ];
  }),

  define("badge", "Hex badge", "Large item symbol with quiet art behind", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    const size = narrow ? h * 0.36 : h * 0.46;
    const bx = narrow ? pad : w * 0.07;
    const by = narrow ? pad : (h - size) / 2;
    const tx = narrow ? pad : bx + size + u(30);
    const tw = w - tx - pad;
    return [
      k.visual(),
      k.tint(0.74),
      ...k.badge(bx, by, size, {
        shape: "hexagon",
        cornerRadius: u(13),
        ratio: 0.48,
        gradient: { from: theme.accent, to: theme.accent2, angle: 55 },
        shadow: k.softShadow(0.45),
      }),
      k.kicker({ x: tx, y: narrow ? h * 0.5 : h * 0.24, width: tw, height: u(18) }, { size: 13, color: theme.accent }),
      k.title({ x: tx, y: narrow ? h * 0.56 : h * 0.24 + u(26), width: tw, height: narrow ? h * 0.27 : h * 0.4 }, { size: 48, valign: narrow ? "top" : "middle", fontId: "montserrat" }),
      k.subtitle({ x: tx, y: narrow ? h * 0.85 : h * 0.73, width: tw, height: h * 0.1 }, { size: 15 }),
      ...k.logo({ x: w - pad - u(110), y: narrow ? pad : h - u(20) - u(44), width: u(110), height: u(44) }, 1, narrow ? 0 : 1),
    ];
  }),

  define("slant", "Slant", "Angled title panel over the picture", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    const pw = narrow ? w * 0.86 : w * 0.64;
    const tw = pw - pad - h * 0.24;
    return [
      k.visual(),
      k.shape("Edge", { x: 0, y: 0, width: pw + u(13), height: h }, theme.accent, { shape: "slant", locked: true, shadow: k.softShadow(0.45) }),
      k.shape("Panel", { x: 0, y: 0, width: pw, height: h }, theme.ground, {
        shape: "slant",
        locked: true,
        gradient: { from: theme.ground, to: theme.groundAlt, angle: 25 },
      }),
      ...(k.content.logo ? k.logo({ x: pad, y: pad, width: u(140), height: u(54) }) : k.badge(pad, pad, u(44))),
      k.kicker({ x: pad, y: h * 0.33, width: tw, height: u(18) }, { size: 12.5, color: theme.accent, fontId: "archivo" }),
      k.title({ x: pad, y: h * 0.33 + u(24), width: tw, height: h * 0.38 }, { size: 46, fontId: "archivo", fontWeight: 800, lineHeight: 1.02 }),
      k.subtitle({ x: pad, y: h * 0.82, width: tw, height: h * 0.11 }, { size: 14, fontId: "archivo", valign: "bottom" }),
    ];
  }),

  define("map-label", "Map label", "Title set like a label on the map", (k) => {
    const { w, h, u, pad, theme } = k;
    const halo = { color: theme.ground, width: u(4.5) };
    return [
      k.visual(),
      k.tint(0.16),
      k.kicker({ x: pad, y: h * 0.2, width: w - pad * 2, height: u(22) }, { size: 15, align: "center", color: theme.accent, halo: { color: theme.ground, width: u(3.5) } }),
      k.title({ x: pad, y: h * 0.27, width: w - pad * 2, height: h * 0.42 }, { size: 64, align: "center", valign: "middle", halo, fontWeight: 900, lineHeight: 1.02 }),
      k.subtitle({ x: pad, y: h * 0.71, width: w - pad * 2, height: h * 0.08 }, { size: 16, align: "center", color: theme.ink, halo: { color: theme.ground, width: u(3.5) }, fontWeight: 700 }),
      ...k.logo({ x: w / 2 - u(60), y: h - u(20) - u(48), width: u(120), height: u(48) }, 0.5, 1),
    ];
  }),

  define("sheet", "Map sheet", "Printed map sheet with a neatline and collar", (k) => {
    const { w, h, u, theme } = k;
    const m = u(20);
    const mapH = h * 0.7;
    const mapW = w - m * 2;
    const line = Math.max(1, u(1.3));
    const collar = m + mapH + u(14);
    const ticks: LayerDraft[] = [];
    for (let i = 1; i < 6; i++) {
      ticks.push(k.shape("Tick", { x: m + (mapW * i) / 6, y: m - u(9), width: line, height: u(8) }, alpha(theme.onSurface, 0.7), { locked: true }));
    }
    for (let i = 1; i < 4; i++) {
      ticks.push(k.shape("Tick", { x: m - u(9), y: m + (mapH * i) / 4, width: u(8), height: line }, alpha(theme.onSurface, 0.7), { locked: true }));
      ticks.push(k.shape("Tick", { x: w - m + u(1), y: m + (mapH * i) / 4, width: u(8), height: line }, alpha(theme.onSurface, 0.7), { locked: true }));
    }
    const barW = u(26);
    const barX = w - m - barW * 4;
    return {
      background: theme.surface,
      layers: [
        ...ticks,
        k.visual({ x: m, y: m, width: mapW, height: mapH }),
        k.shape("Neatline", { x: m, y: m, width: mapW, height: mapH }, alpha(theme.surface, 0), { stroke: { color: theme.onSurface, width: u(2) }, locked: true }),
        k.title({ x: m, y: collar, width: w * 0.6, height: h - collar - u(32) }, { size: 32, color: theme.onSurface, fontId: "overpass", valign: "middle" }),
        k.subtitle({ x: m, y: h - u(31), width: w * 0.6, height: u(20) }, { size: 12, color: alpha(theme.onSurface, 0.8), fontId: "overpass", valign: "middle" }),
        ...k.logo({ x: m + u(12), y: m + u(12), width: u(110), height: u(56) }),
        k.kicker({ x: w * 0.66, y: collar, width: w * 0.34 - m, height: u(26) }, { size: 11, align: "right", color: theme.onSurface, fontId: "jetbrains", valign: "middle" }),
        ...[0, 1, 2, 3].map((i) =>
          k.shape("Scale bar", { x: barX + barW * i, y: h - u(38), width: barW, height: u(7) }, i % 2 === 0 ? theme.onSurface : theme.surface, { stroke: { color: theme.onSurface, width: line } }),
        ),
      ],
    };
  }),

  define("block", "Color block", "Solid accent color with a strip of map", (k) => {
    const { w, h, u, pad, theme } = k;
    const strip = h * 0.36;
    return {
      background: theme.accent,
      layers: [
        k.visual({ x: 0, y: 0, width: w, height: strip }),
        k.shape("Panel", { x: 0, y: strip, width: w, height: h - strip }, theme.accent, { locked: true }),
        ...k.badge(pad, strip - u(27), u(54), { fill: theme.ground, iconColor: theme.ink, cornerRadius: u(14) }),
        k.kicker({ x: pad + u(66), y: strip + u(5), width: w * 0.5, height: u(22) }, { size: 13, color: theme.onAccent, valign: "middle", fontId: "montserrat", fontWeight: 800 }),
        k.title({ x: pad, y: strip + u(48), width: w - pad * 2, height: h * 0.37 }, { size: 62, color: theme.onAccent, fontId: "montserrat", fontWeight: 900, lineHeight: 0.98, valign: "middle" }),
        k.subtitle({ x: pad, y: h - u(44), width: w * 0.66, height: u(26) }, { size: 14.5, color: theme.onAccent, fontId: "montserrat", fontWeight: 600, valign: "middle" }),
        ...k.logo({ x: w - pad - u(110), y: h - u(18) - u(46), width: u(110), height: u(46) }, 1, 1),
      ],
    };
  }),

  define("lens", "Lens", "Picture in a large circle", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    const d = narrow ? w * 0.84 : h * 1.06;
    const x = narrow ? w * 0.36 : w * 0.49;
    const y = narrow ? -h * 0.32 : -h * 0.03;
    const ring = (gap: number, color: string, width: number): LayerDraft =>
      k.shape("Ring", { x: x - gap, y: y - gap, width: d + gap * 2, height: d + gap * 2 }, alpha(theme.ground, 0), {
        shape: "ellipse", stroke: { color, width }, locked: true,
      });
    const tw = narrow ? w - pad * 2 : w * 0.45;
    return [
      k.ground(120),
      ring(u(30), alpha(theme.ink, 0.16), u(1.5)),
      ring(u(10), theme.accent, u(3.5)),
      k.visual({ x, y, width: d, height: d }, { cornerRadius: d / 2, shadow: k.softShadow(0.45) }),
      ...(k.content.logo ? k.logo({ x: pad, y: pad, width: u(130), height: u(52) }) : k.badge(pad, pad, u(44))),
      k.kicker({ x: pad, y: narrow ? h * 0.56 : h * 0.31, width: tw * 0.8, height: u(18) }, { size: 12, color: theme.accent, fontId: "dm-sans" }),
      k.title({ x: pad, y: (narrow ? h * 0.56 : h * 0.31) + u(24), width: narrow ? tw : tw * 0.86, height: narrow ? h * 0.24 : h * 0.4 }, { size: 46, fontId: "dm-sans", lineHeight: 1.0, letterSpacing: -u(0.8) }),
      k.subtitle({ x: pad, y: h * 0.84, width: tw * 0.9, height: h * 0.1 }, { size: 14, fontId: "dm-sans", valign: "bottom" }),
    ];
  }),

  define("header", "Header bar", "Title bar on top, picture below", (k) => {
    const { w, h, u, theme } = k;
    const band = h * 0.27;
    const chip = band * 0.56;
    const x = u(22) + chip + u(16);
    const logoW = k.content.logo ? u(100) : 0;
    const tw = w - x - u(22) - (logoW ? logoW + u(12) : 0);
    return [
      k.visual({ x: 0, y: band, width: w, height: h - band }),
      k.shape("Header", { x: 0, y: 0, width: w, height: band }, theme.surface, { locked: true, shadow: k.softShadow(0.35) }),
      k.shape("Accent rule", { x: 0, y: band, width: w, height: u(5) }, theme.accent, { locked: true }),
      ...k.badge(u(22), (band - chip) / 2, chip),
      k.title({ x, y: band * 0.13, width: tw, height: band * 0.5 }, { size: 36, valign: "middle", color: theme.onSurface, fontId: "archivo" }),
      k.kicker({ x, y: band * 0.64, width: tw * 0.4, height: band * 0.22 }, { size: 12, valign: "middle", color: alpha(theme.onSurface, 0.78), fontId: "archivo" }),
      k.subtitle({ x: x + tw * 0.4, y: band * 0.64, width: tw * 0.6, height: band * 0.22 }, { size: 14, valign: "middle", align: "right", color: alpha(theme.onSurface, 0.85), fontId: "archivo" }),
      ...k.logo({ x: w - u(18) - logoW, y: band * 0.16, width: Math.max(1, logoW), height: band * 0.68 }, 1, 0.5),
    ];
  }),

  define("print", "Photo print", "Tilted print on a colored stack", (k) => {
    const { w, h, u, pad, theme, narrow } = k;
    const pw = narrow ? w * 0.6 : w * 0.5;
    const ph = narrow ? h * 0.42 : h * 0.7;
    const x = narrow ? w * 0.33 : w * 0.47;
    const y = narrow ? h * 0.08 : h * 0.13;
    const card = (name: string, turn: number, fill: string, dx: number, dy: number): LayerDraft =>
      k.shape(name, { x: x + dx, y: y + dy, width: pw, height: ph }, fill, { rotation: turn, cornerRadius: u(8), locked: true });
    const mat = u(9);
    return [
      k.ground(100),
      card("Back card", 7, theme.accent, u(20), -u(14)),
      card("Middle card", -5, theme.accent2, -u(8), u(20)),
      k.shape("Print", { x: x - mat, y: y - mat + u(8), width: pw + mat * 2, height: ph + mat * 2 }, "#fbfcfd", { rotation: 1.6, cornerRadius: u(8), shadow: k.softShadow(0.5) }),
      k.visual({ x, y: y + u(8), width: pw, height: ph }, { rotation: 1.6, cornerRadius: u(4) }),
      ...(k.content.logo ? k.logo({ x: pad, y: pad, width: u(120), height: u(52) }) : k.badge(pad, pad, u(44))),
      k.kicker({ x: pad, y: narrow ? h * 0.61 : h * 0.31, width: w * 0.36, height: u(18) }, { size: 12, color: theme.accent }),
      k.title({ x: pad, y: narrow ? h * 0.66 : h * 0.31 + u(24), width: narrow ? w - pad * 2 : w * 0.37, height: narrow ? h * 0.2 : h * 0.4 }, { size: 42 }),
      k.subtitle({ x: pad, y: h * 0.85, width: narrow ? w - pad * 2 : w * 0.37, height: h * 0.1 }, { size: 15, valign: "bottom" }),
    ];
  }),

  define("caption", "Caption bar", "Mostly picture, with a slim title bar", (k) => {
    const { w, h, u, theme } = k;
    const bar = h * 0.27;
    const y = h - bar;
    const logoW = k.content.logo ? u(104) : 0;
    const tw = w - u(48) - (logoW ? logoW + u(16) : 0);
    return [
      k.visual({ x: 0, y: 0, width: w, height: y }),
      k.shape("Bar", { x: 0, y, width: w, height: bar }, theme.ground, { gradient: { from: theme.ground, to: theme.groundAlt, angle: 0 }, locked: true }),
      k.shape("Accent rule", { x: 0, y: y - u(3), width: w, height: u(6) }, theme.accent, { locked: true }),
      k.title({ x: u(24), y: y + bar * 0.13, width: tw, height: bar * 0.48 }, { size: 38, valign: "middle" }),
      k.subtitle({ x: u(24), y: y + bar * 0.64, width: tw, height: bar * 0.25 }, { size: 14.5, valign: "middle" }),
      ...k.logo({ x: w - u(22) - logoW, y: y + bar * 0.17, width: Math.max(1, logoW), height: bar * 0.68 }, 1, 0.5),
      ...k.badge(u(22), u(22), u(42), { shadow: k.softShadow(0.4) }),
    ];
  }),

  define("centered", "Centered", "Quiet framed title for stories and sites", (k) => {
    const { w, h, u, pad, theme } = k;
    const inset = u(16);
    return [
      k.visual(),
      k.tint(0.74),
      k.shape("Frame", { x: inset, y: inset, width: w - inset * 2, height: h - inset * 2 }, alpha(theme.ground, 0), { stroke: { color: alpha(theme.ink, 0.6), width: u(1.3) }, locked: true }),
      ...k.logo({ x: w / 2 - u(70), y: h * 0.09, width: u(140), height: u(58) }, 0.5, 0),
      k.kicker({ x: pad * 2, y: h * 0.27, width: w - pad * 4, height: u(20) }, { size: 13, align: "center", color: theme.accent, fontId: "dm-sans" }),
      k.title({ x: pad * 1.7, y: h * 0.34, width: w - pad * 3.4, height: h * 0.34 }, { size: 54, align: "center", valign: "middle", fontId: "dm-sans", fontWeight: 600, lineHeight: 1.04, letterSpacing: -u(1) }),
      k.shape("Rule", { x: w / 2 - u(22), y: h * 0.725, width: u(44), height: u(3) }, theme.accent),
      k.subtitle({ x: pad * 2, y: h * 0.77, width: w - pad * 4, height: h * 0.1 }, { size: 16, align: "center", fontId: "dm-sans", color: theme.ink }),
    ];
  }),

  define("sign", "Highway sign", "Guide sign with an exit tab", (k) => {
    const { w, h, u, theme } = k;
    const x = w * 0.09;
    const y = h * 0.27;
    const sw = w * 0.82;
    const sh = h * 0.57;
    const tabW = sw * 0.44;
    const tabH = h * 0.13;
    const edge = u(6);
    return [
      k.visual(),
      k.shape("Tab", { x: x + sw - tabW - u(14), y: y - tabH + u(4), width: tabW, height: tabH }, theme.accent, { corners: [u(9), u(9), 0, 0], stroke: { color: theme.ink, width: u(3) }, shadow: k.softShadow(0.4) }),
      k.kicker({ x: x + sw - tabW - u(8), y: y - tabH + u(7), width: tabW - u(12), height: tabH - u(5) }, { size: 17, align: "center", valign: "middle", color: theme.onAccent, fontId: "overpass", fontWeight: 800 }),
      k.shape("Sign", { x, y, width: sw, height: sh }, theme.ground, { cornerRadius: u(20), shadow: k.softShadow(0.5) }),
      k.shape("Sign border", { x: x + edge, y: y + edge, width: sw - edge * 2, height: sh - edge * 2 }, alpha(theme.ground, 0), { cornerRadius: u(15), stroke: { color: theme.ink, width: u(4) } }),
      k.title({ x: x + u(28), y: y + u(20), width: sw - u(56), height: sh * 0.62 }, { size: 58, align: "center", valign: "middle", fontId: "overpass", fontWeight: 800, lineHeight: 1.05 }),
      k.subtitle({ x: x + u(28), y: y + sh * 0.74, width: sw - u(56), height: sh * 0.16 }, { size: 18, align: "center", valign: "middle", fontId: "overpass", fontWeight: 600, color: theme.ink }),
      ...k.logo({ x: u(20), y: u(16), width: u(120), height: u(58) }),
    ];
  }),

  define("blank", "Blank", "Only your picture, logo and own layers", () => []),
];

export function findTemplate(id: string | undefined): TemplateDefinition | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
