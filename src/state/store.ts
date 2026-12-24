import { create } from "zustand";
import { temporal } from "zundo";
import { newId } from "./id";
import {
  COLORS,
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_FONT_ID,
  DEFAULT_TITLE,
} from "../constants";
import { ART_IDS, ART_LABELS, type ArtId } from "../art/artIds";
import { createRng, hashString } from "../art/noise";
import { BRAND_THEME_ID, THEMES, retheme, type Theme } from "../theme/themes";
import {
  buildDesign,
  carriedContent,
  DEFAULT_THEME,
  type ArtSettings,
} from "../templates/design";
import { itemTypeFor } from "../templates/itemTypes";
import { artColors } from "../templates/kit";
import { TEMPLATES } from "../templates/templates";
import { buildTextPreset } from "../templates/textPresets";
import type { TextPresetKind } from "../templates/textPresets";
import type {
  ArtLayer,
  DesignState,
  DocumentSpec,
  Layer,
  LayerDraft,
  ShapeKind,
} from "./types";

export type AlignEdge = "left" | "center" | "right" | "top" | "middle" | "bottom";

export interface EditorState extends DesignState {
  selectedId: string | null;

  loadDesign(design: DesignState): void;
  setSize(width: number, height: number): void;
  setTitle(title: string): void;
  setSubtitle(subtitle: string): void;
  setKicker(kicker: string): void;
  setItemType(itemType?: string): void;
  setAltTextOverride(text: string): void;
  setBackgroundColor(color: string): void;
  setBackgroundImage(src: string): void;
  removeBackgroundImage(): void;
  setArt(patch: Partial<ArtSettings>): void;

  applyTemplate(templateId: string, logo?: LogoSource): void;
  applyTheme(theme: Theme): void;
  shuffle(seed: number, logo?: LogoSource): void;

  addText(): string;
  addTextPreset(kind: TextPresetKind): string;
  addLogo(src: string, naturalWidth: number, naturalHeight: number): string;
  addImage(src: string, naturalWidth: number, naturalHeight: number): string;
  addArt(artId: ArtId): string;
  addShape(shape: ShapeKind): string;
  addIcon(iconId: string): string;

  updateLayer(id: string, patch: Record<string, unknown>): void;
  removeLayer(id: string): void;
  duplicateLayer(id: string): string | null;
  pasteLayer(layer: Layer): string;
  moveLayer(id: string, direction: -1 | 1): void;
  reorderLayer(id: string, toIndex: number): void;
  alignLayer(id: string, edge: AlignEdge, size: { width: number; height: number }): void;
  select(id: string | null): void;
}

export interface LogoSource {
  src: string;
  width: number;
  height: number;
}

export function createBlankState(): DesignState & { selectedId: string | null } {
  return {
    doc: { width: 600, height: 400, title: DEFAULT_TITLE },
    backgroundColor: DEFAULT_BACKGROUND_COLOR,
    layers: [],
    selectedId: null,
  };
}

/** What the app opens with, so nobody starts from an empty canvas. */
export function createStarterState(): DesignState & { selectedId: string | null } {
  return {
    ...buildDesign({
      doc: createBlankState().doc,
      templateId: "horizon",
      theme: DEFAULT_THEME,
      art: { artId: "contours", seed: 7, detail: 1 },
    }),
    selectedId: null,
  };
}

function designOf(state: DesignState): DesignState {
  return { doc: state.doc, backgroundColor: state.backgroundColor, layers: state.layers };
}

function rescaleLayer(layer: Layer, fx: number, fy: number): Layer {
  const f = Math.min(fx, fy);
  const scaled = {
    ...layer,
    x: Math.round(layer.x * fx),
    y: Math.round(layer.y * fy),
    ...(layer.shadow
      ? {
          shadow: {
            ...layer.shadow,
            blur: layer.shadow.blur * f,
            x: layer.shadow.x * f,
            y: layer.shadow.y * f,
          },
        }
      : {}),
  };
  switch (scaled.type) {
    case "backgroundImage":
      return layer;
    case "logo":
      return {
        ...scaled,
        width: Math.max(12, Math.round(scaled.width * f)),
        height: Math.max(12, Math.round(scaled.height * f)),
      };
    case "text":
      return {
        ...scaled,
        width: Math.round(scaled.width * fx),
        ...(scaled.height === undefined ? {} : { height: Math.round(scaled.height * fy) }),
        fontSize: Math.max(9, Math.round(scaled.fontSize * f)),
        letterSpacing: scaled.letterSpacing * f,
        ...(scaled.halo
          ? { halo: { ...scaled.halo, width: scaled.halo.width * f } }
          : {}),
      };
    case "shape":
    case "image":
    case "art":
      return {
        ...scaled,
        width: Math.max(1, Math.round(scaled.width * fx)),
        height: Math.max(1, Math.round(scaled.height * fy)),
        cornerRadius: scaled.cornerRadius * f,
        ...(scaled.corners
          ? { corners: scaled.corners.map((c) => c * f) as typeof scaled.corners }
          : {}),
        ...(scaled.type === "shape" && scaled.stroke
          ? { stroke: { ...scaled.stroke, width: scaled.stroke.width * f } }
          : {}),
      };
    case "icon":
      return { ...scaled, size: Math.max(10, Math.round(scaled.size * f)) };
  }
}

function withRoleText(
  layers: Layer[],
  role: "title" | "subtitle" | "kicker",
  text: string,
): Layer[] {
  return layers.map((l) =>
    l.type === "text" && l.role === role ? { ...l, text } : l,
  );
}

function isFullBleed(layer: Layer, doc: DocumentSpec): boolean {
  return (
    layer.type === "art" &&
    layer.x <= 0 &&
    layer.y <= 0 &&
    layer.width >= doc.width &&
    layer.height >= doc.height
  );
}

/** The picture a design is built around: a photo, a framed image or map art. */
export function findVisual(layers: ReadonlyArray<Layer>): Layer | undefined {
  return (
    layers.find((l) => l.role === "visual") ??
    layers.find((l) => l.type === "backgroundImage")
  );
}

export const useEditorStore = create<EditorState>()(
  temporal(
    (set, get) => {
      const append = (draft: LayerDraft, prefix: string): string => {
        const id = newId(prefix);
        set((state) => ({
          layers: [...state.layers, { ...draft, id } as Layer],
          selectedId: id,
        }));
        return id;
      };
      const middle = (width: number, height: number): { x: number; y: number } => {
        const { doc } = get();
        return {
          x: Math.round((doc.width - width) / 2),
          y: Math.round((doc.height - height) / 2),
        };
      };
      const themeNow = (): Theme => get().doc.theme ?? DEFAULT_THEME;

      return {
        ...createBlankState(),

        loadDesign: (design) => set({ ...designOf(design), selectedId: null }),

        setSize: (width, height) =>
          set((state) => {
            const { doc } = state;
            const sameShape =
              Math.abs(width / height - doc.width / doc.height) < 0.01;
            const layers = state.layers.map((l) =>
              rescaleLayer(l, width / doc.width, height / doc.height),
            );
            const next = { ...doc, width, height };
            if (sameShape || !doc.templateId || doc.templateId === "blank") {
              return { doc: next, layers };
            }
            // A new shape needs a new arrangement, not a stretched one.
            const carried = carriedContent(state);
            return {
              ...buildDesign({
                ...carried,
                doc: next,
                templateId: doc.templateId,
                theme: themeNow(),
                extras: layers.filter(
                  (l) => l.role === undefined && l.type !== "backgroundImage",
                ),
              }),
              selectedId: null,
            };
          }),

        setTitle: (title) =>
          set((state) => ({
            doc: { ...state.doc, title },
            layers: withRoleText(state.layers, "title", title),
          })),

        setSubtitle: (subtitle) =>
          set((state) => ({
            doc: { ...state.doc, subtitle },
            layers: withRoleText(state.layers, "subtitle", subtitle),
          })),

        setKicker: (kicker) =>
          set((state) => ({
            doc: { ...state.doc, kicker },
            layers: withRoleText(state.layers, "kicker", kicker),
          })),

        setItemType: (itemType) =>
          set((state) => {
            const before = itemTypeFor(state.doc.itemType);
            const after = itemTypeFor(itemType);
            const kicker =
              state.doc.kicker === undefined || state.doc.kicker === before.kicker
                ? after.kicker
                : state.doc.kicker;
            return {
              doc: { ...state.doc, itemType, kicker },
              layers: withRoleText(state.layers, "kicker", kicker).map((l) => {
                if (l.type === "icon" && l.role === "badge" && l.iconId === before.iconId) {
                  return { ...l, iconId: after.iconId };
                }
                if (l.type === "art" && l.role === "visual" && l.artId === before.artId) {
                  return { ...l, artId: after.artId };
                }
                return l;
              }),
            };
          }),

        setAltTextOverride: (altTextOverride) =>
          set((state) => ({ doc: { ...state.doc, altTextOverride } })),

        setBackgroundColor: (backgroundColor) => set({ backgroundColor }),

        setBackgroundImage: (src) =>
          set((state) => {
            const visual = findVisual(state.layers);
            const fresh = {
              src,
              fit: "cover" as const,
              zoom: undefined,
              focalX: undefined,
              focalY: undefined,
              adjust: undefined,
            };
            if (visual?.type === "image") {
              return {
                layers: state.layers.map((l) =>
                  l === visual ? { ...visual, ...fresh, name: "Picture" } : l,
                ),
              };
            }
            if (visual?.type === "art" && !isFullBleed(visual, state.doc)) {
              const { artId: _a, seed: _s, detail: _d, colors: _c, ...box } = visual;
              return {
                layers: state.layers.map((l) =>
                  l === visual
                    ? ({ ...box, ...fresh, type: "image", name: "Picture" } as Layer)
                    : l,
                ),
              };
            }
            return {
              layers: [
                {
                  id: newId("bg"),
                  name: "Background image",
                  type: "backgroundImage",
                  role: "visual",
                  ...fresh,
                  x: 0,
                  y: 0,
                  opacity: 1,
                  visible: true,
                },
                ...state.layers.filter((l) => l !== visual),
              ],
              selectedId:
                state.selectedId === visual?.id ? null : state.selectedId,
            };
          }),

        removeBackgroundImage: () =>
          set((state) => {
            const visual = findVisual(state.layers);
            if (visual?.type !== "backgroundImage" && visual?.type !== "image") {
              return state;
            }
            const selectedId =
              state.selectedId === visual.id ? null : state.selectedId;
            if (!state.doc.templateId) {
              return { layers: state.layers.filter((l) => l !== visual), selectedId };
            }
            const type = itemTypeFor(state.doc.itemType);
            const whole = visual.type === "backgroundImage";
            const art: ArtLayer = {
              id: newId("art"),
              name: "Map art",
              type: "art",
              role: "visual",
              x: visual.x,
              y: visual.y,
              rotation: visual.rotation,
              opacity: visual.opacity,
              visible: visual.visible,
              shadow: visual.shadow,
              ...(whole
                ? { width: state.doc.width, height: state.doc.height, cornerRadius: 0, locked: true }
                : {
                    width: visual.width,
                    height: visual.height,
                    cornerRadius: visual.cornerRadius,
                    corners: visual.corners,
                    frame: visual.frame,
                  }),
              artId: type.artId,
              seed: 7,
              detail: 1,
              colors: artColors(themeNow()),
            };
            return {
              layers: state.layers.map((l) => (l === visual ? art : l)),
              selectedId,
            };
          }),

        setArt: (patch) =>
          set((state) => {
            const visual = findVisual(state.layers);
            if (visual?.type !== "art") return state;
            return {
              layers: state.layers.map((l) =>
                l === visual ? { ...visual, ...patch } : l,
              ),
            };
          }),

        applyTemplate: (templateId, logo) =>
          set((state) => {
            const carried = carriedContent(state);
            return {
              ...buildDesign({
                ...carried,
                logo: carried.logo ?? logo,
                doc: state.doc,
                templateId,
                theme: themeNow(),
              }),
              selectedId: null,
            };
          }),

        applyTheme: (theme) =>
          set((state) =>
            state.doc.theme
              ? retheme(designOf(state), state.doc.theme, theme)
              : { doc: { ...state.doc, theme } },
          ),

        shuffle: (seed, logo) =>
          set((state) => {
            const rng = createRng(seed);
            const pick = <T,>(items: readonly T[], not?: T): T => {
              const pool = items.filter((item) => item !== not);
              return pool[Math.floor(rng() * pool.length)];
            };
            const carried = carriedContent(state);
            const layouts = TEMPLATES.map((t) => t.id).filter((id) => id !== "blank");
            const current = state.doc.theme;
            const theme =
              current?.id === BRAND_THEME_ID
                ? current
                : pick(THEMES, THEMES.find((t) => t.id === current?.id));
            return {
              ...buildDesign({
                ...carried,
                logo: carried.logo ?? logo,
                doc: state.doc,
                templateId: pick(layouts, state.doc.templateId),
                theme,
                art: {
                  artId: pick(ART_IDS),
                  seed: 1 + Math.floor(rng() * 9999),
                  detail: carried.art?.detail ?? 1,
                },
              }),
              selectedId: null,
            };
          }),

        addText: () => {
          const { doc } = get();
          return append(
            {
              name: "Text",
              type: "text",
              x: Math.round(doc.width * 0.06),
              y: Math.round(doc.height * 0.08),
              opacity: 1,
              visible: true,
              text: "Your text here",
              fontId: DEFAULT_FONT_ID,
              fontSize: Math.max(16, Math.round(doc.height * 0.08)),
              fontWeight: 700,
              italic: false,
              color: doc.theme?.ink ?? COLORS.white,
              align: "left",
              width: Math.round(doc.width * 0.6),
              lineHeight: 1.15,
              letterSpacing: 0,
            },
            "text",
          );
        },

        addTextPreset: (kind) =>
          append(buildTextPreset(kind, get().doc, themeNow()), "text"),

        addLogo: (src, naturalWidth, naturalHeight) => {
          const { doc, layers } = get();
          const limit = Math.min(doc.width, doc.height) * 0.28;
          const scale = Math.min(limit / Math.max(1, naturalWidth), limit / Math.max(1, naturalHeight));
          const width = Math.max(24, Math.round(naturalWidth * scale));
          const height = Math.max(24, Math.round(naturalHeight * scale));
          const padding = Math.round(Math.min(doc.width, doc.height) * 0.05);
          return append(
            {
              name: "Logo",
              type: "logo",
              ...(layers.some((l) => l.role === "logo") ? {} : { role: "logo" as const }),
              x: Math.max(padding, doc.width - width - padding),
              y: Math.max(padding, doc.height - height - padding),
              opacity: 1,
              visible: true,
              src,
              width,
              height,
            },
            "logo",
          );
        },

        addImage: (src, naturalWidth, naturalHeight) => {
          const { doc } = get();
          const scale = Math.min(
            (doc.width * 0.5) / Math.max(1, naturalWidth),
            (doc.height * 0.6) / Math.max(1, naturalHeight),
          );
          const width = Math.max(24, Math.round(naturalWidth * scale));
          const height = Math.max(24, Math.round(naturalHeight * scale));
          return append(
            {
              name: "Image",
              type: "image",
              ...middle(width, height),
              opacity: 1,
              visible: true,
              src,
              fit: "cover",
              width,
              height,
              cornerRadius: Math.round(doc.height * 0.02),
            },
            "image",
          );
        },

        addArt: (artId) => {
          const { doc } = get();
          const width = Math.round(doc.width * 0.42);
          const height = Math.round(doc.height * 0.42);
          return append(
            {
              name: ART_LABELS[artId],
              type: "art",
              ...middle(width, height),
              opacity: 1,
              visible: true,
              width,
              height,
              cornerRadius: Math.round(doc.height * 0.02),
              artId,
              seed: 1 + (hashString(newId()) % 9999),
              detail: 1,
              colors: artColors(themeNow()),
            },
            "art",
          );
        },

        addShape: (shape) => {
          const { doc } = get();
          const side = Math.round(Math.min(doc.width, doc.height) * 0.3);
          const width = shape === "rectangle" || shape === "slant" ? Math.round(side * 1.6) : side;
          return append(
            {
              name: { rectangle: "Rectangle", ellipse: "Ellipse", hexagon: "Hexagon", triangle: "Triangle", slant: "Slant" }[shape],
              type: "shape",
              shape,
              ...middle(width, side),
              opacity: 1,
              visible: true,
              width,
              height: side,
              fill: themeNow().accent,
              cornerRadius: shape === "rectangle" ? 8 : 0,
            },
            "shape",
          );
        },

        addIcon: (iconId) => {
          const { doc } = get();
          const size = Math.round(Math.min(doc.width, doc.height) * 0.2);
          return append(
            {
              name: "Icon",
              type: "icon",
              ...middle(size, size),
              opacity: 1,
              visible: true,
              iconId,
              size,
              color: themeNow().ink,
            },
            "icon",
          );
        },

        updateLayer: (id, patch) =>
          set((state) => {
            const target = state.layers.find((l) => l.id === id);
            if (!target) return state;
            const text = patch.text;
            // Title, subtitle and label layers stay in step with the document.
            const field =
              typeof text === "string" &&
              (target.role === "title" || target.role === "subtitle" || target.role === "kicker")
                ? target.role
                : null;
            const flat = typeof text === "string" ? text.replace(/\s*\n\s*/g, " ") : "";
            return {
              layers: state.layers.map((l) =>
                l === target ? ({ ...l, ...patch } as Layer) : l,
              ),
              ...(field
                ? { doc: { ...state.doc, [field]: field === "title" ? flat.slice(0, 80) : flat } }
                : {}),
            };
          }),

        removeLayer: (id) =>
          set((state) => ({
            layers: state.layers.filter((l) => l.id !== id),
            selectedId: state.selectedId === id ? null : state.selectedId,
          })),

        duplicateLayer: (id) => {
          const layer = get().layers.find((l) => l.id === id);
          return layer && layer.type !== "backgroundImage" ? get().pasteLayer(layer) : null;
        },

        pasteLayer: (layer) => {
          const { doc } = get();
          const offset = Math.round(Math.min(doc.width, doc.height) * 0.04);
          const { id: _id, role: _role, locked: _locked, ...rest } = layer;
          return append(
            { ...rest, x: layer.x + offset, y: layer.y + offset } as LayerDraft,
            layer.type,
          );
        },

        moveLayer: (id, direction) => {
          const index = get().layers.findIndex((l) => l.id === id);
          if (index >= 0) get().reorderLayer(id, index + direction);
        },

        reorderLayer: (id, toIndex) =>
          set((state) => {
            const from = state.layers.findIndex((l) => l.id === id);
            const floor = state.layers[0]?.type === "backgroundImage" ? 1 : 0;
            if (from < floor || toIndex < floor || toIndex >= state.layers.length || from === toIndex) {
              return state;
            }
            const layers = [...state.layers];
            const [layer] = layers.splice(from, 1);
            layers.splice(toIndex, 0, layer);
            return { layers };
          }),

        alignLayer: (id, edge, size) =>
          set((state) => {
            const { width, height } = state.doc;
            const patch: Partial<Record<"x" | "y", number>> =
              edge === "left"
                ? { x: 0 }
                : edge === "center"
                  ? { x: Math.round((width - size.width) / 2) }
                  : edge === "right"
                    ? { x: Math.round(width - size.width) }
                    : edge === "top"
                      ? { y: 0 }
                      : edge === "middle"
                        ? { y: Math.round((height - size.height) / 2) }
                        : { y: Math.round(height - size.height) };
            return {
              layers: state.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
            };
          }),

        select: (selectedId) => set({ selectedId }),
      };
    },
    {
      partialize: (state: EditorState): DesignState => designOf(state),
      // Selecting a layer is not an edit, so it must not add an undo step.
      equality: (a, b) =>
        a.doc === b.doc &&
        a.backgroundColor === b.backgroundColor &&
        a.layers === b.layers,
      limit: 80,
    },
  ),
);

const HISTORY_LIMIT = 80;
let gestureStart: DesignState | null = null;

/**
 * Starts a live edit such as a slider drag. Everything until resumeHistory()
 * becomes one undo step back to the state before the gesture.
 */
export const pauseHistory = (): void => {
  if (gestureStart) return;
  gestureStart = designOf(useEditorStore.getState());
  useEditorStore.temporal.getState().pause();
};

export const resumeHistory = (): void => {
  useEditorStore.temporal.getState().resume();
  const before = gestureStart;
  gestureStart = null;
  if (!before) return;
  const now = useEditorStore.getState();
  if (
    before.doc === now.doc &&
    before.layers === now.layers &&
    before.backgroundColor === now.backgroundColor
  ) {
    return;
  }
  const { pastStates } = useEditorStore.temporal.getState();
  useEditorStore.temporal.setState({
    pastStates: [...pastStates, before].slice(-HISTORY_LIMIT),
    futureStates: [],
  });
};

export function resetEditorForTests(): void {
  gestureStart = null;
  useEditorStore.setState(createBlankState());
  useEditorStore.temporal.getState().clear();
}
