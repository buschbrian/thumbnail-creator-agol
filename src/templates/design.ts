import type { ArtId } from "../art/artIds";
import { newId } from "../state/id";
import type { DesignState, DocumentSpec, Layer, LayerDraft, LayerRole } from "../state/types";
import { THEMES, type Theme } from "../theme/themes";
import { itemTypeFor } from "./itemTypes";
import type { PhotoSource, TemplateContent } from "./kit";
import { findTemplate, TEMPLATES } from "./templates";

export const DEFAULT_THEME = THEMES[0];

export interface ArtSettings {
  artId: ArtId;
  seed: number;
  detail: number;
}

export interface DesignInput {
  doc: DocumentSpec;
  templateId: string;
  theme: Theme;
  photo?: PhotoSource;
  logo?: TemplateContent["logo"];
  art?: ArtSettings;
  /** Parts the user has hidden, which stay hidden in the new layout. */
  hidden?: LayerRole[];
  /** Layers added by hand, kept on top of the new layout. */
  extras?: Layer[];
}

/** Keeps a photo or logo that the layout has no place for. */
function withUnplaced(
  layers: LayerDraft[],
  { width, height }: DocumentSpec,
  photo: PhotoSource | undefined,
  logo: TemplateContent["logo"],
): LayerDraft[] {
  const out = [...layers];
  if (photo && !out.some((l) => l.role === "visual")) {
    out.unshift({
      ...photo,
      name: "Background image",
      type: "backgroundImage",
      role: "visual",
      x: 0,
      y: 0,
      opacity: 1,
      visible: true,
    });
  }
  if (logo && !out.some((l) => l.role === "logo")) {
    const edge = Math.min(width, height);
    const scale = Math.min((edge * 0.28) / logo.width, (edge * 0.14) / logo.height);
    const box = { 
      width: Math.max(1, Math.round(logo.width * scale)),
      height: Math.max(1, Math.round(logo.height * scale)),
    };
    out.push({
      ...box,
      name: "Logo",
      type: "logo",
      role: "logo",
      src: logo.src,
      x: Math.round(width - box.width - edge * 0.05),
      y: Math.round(height - box.height - edge * 0.05),
      opacity: 1,
      visible: true,
    });
  }
  return out;
}

/** Builds a finished design. Pure apart from new layer ids. */
export function buildDesign(input: DesignInput): DesignState {
  const { theme, photo, logo, hidden = [], extras = [] } = input;
  const template = findTemplate(input.templateId) ?? TEMPLATES[0];
  const type = itemTypeFor(input.doc.itemType);
  const { hiddenRoles: _old, ...rest } = input.doc;
  const doc: DocumentSpec = {
    ...rest,
    itemType: input.doc.itemType ?? type.label,
    kicker: input.doc.kicker ?? type.kicker,
    templateId: template.id,
    theme,
  };
  const { backgroundColor, layers } = template.build({
    width: doc.width,
    height: doc.height,
    theme,
    content: {
      title: doc.title,
      subtitle: doc.subtitle ?? "",
      kicker: doc.kicker ?? "",
      iconId: type.iconId,
      photo,
      logo,
      art: input.art ?? { artId: type.artId, seed: 7, detail: 1 },
    },
  });
  const placed = withUnplaced(layers, doc, photo, logo);
  const waiting = hidden.filter((role) => !placed.some((l) => l.role === role));
  return {
    doc: waiting.length > 0 ? { ...doc, hiddenRoles: waiting } : doc,
    backgroundColor,
    layers: [
      ...placed.map(
        (draft) =>
          ({
            ...draft,
            id: newId(),
            visible: draft.visible && !(draft.role && hidden.includes(draft.role)),
          }) as Layer,
      ),
      ...extras,
    ],
  };
}

/** Pulls out what should survive a template change. */
export function carriedContent(
  state: DesignState,
): Pick<DesignInput, "photo" | "logo" | "art" | "hidden" | "extras"> {
  const { layers } = state;
  const picture =
    layers.find((l) => l.type === "backgroundImage") ??
    layers.find((l) => l.type === "image" && l.role === "visual");
  const logo = layers.find((l) => l.type === "logo" && l.role === "logo");
  const art = layers.find((l) => l.type === "art" && l.role === "visual");
  return {
    photo:
      picture?.type === "backgroundImage" || picture?.type === "image"
        ? {
            src: picture.src,
            fit: picture.fit,
            zoom: picture.zoom,
            focalX: picture.focalX,
            focalY: picture.focalY,
            adjust: picture.adjust,
          }
        : undefined,
    logo:
      logo?.type === "logo"
        ? { src: logo.src, width: logo.width, height: logo.height }
        : undefined,
    art:
      art?.type === "art"
        ? { artId: art.artId, seed: art.seed, detail: art.detail }
        : undefined,
    hidden: [
      ...new Set([
        ...(state.doc.hiddenRoles ?? []),
        ...layers.flatMap((l) => (l.role && l.role !== "decor" && !l.visible ? [l.role] : [])),
      ]),
    ],
    extras: layers.filter((l) => l.role === undefined && l.type !== "backgroundImage"),
  };
}
