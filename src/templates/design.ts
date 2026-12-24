import type { ArtId } from "../art/artIds";
import { newId } from "../state/id";
import type { DesignState, DocumentSpec, Layer } from "../state/types";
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
  /** Layers added by hand, kept on top of the new layout. */
  extras?: Layer[];
}

/** Builds a finished design. Pure apart from new layer ids. */
export function buildDesign(input: DesignInput): DesignState {
  const { theme, photo, logo, extras = [] } = input;
  const template = findTemplate(input.templateId) ?? TEMPLATES[0];
  const type = itemTypeFor(input.doc.itemType);
  const doc: DocumentSpec = {
    ...input.doc,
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
  return {
    doc,
    backgroundColor,
    layers: [
      ...layers.map((draft) => ({ ...draft, id: newId() }) as Layer),
      ...extras,
    ],
  };
}

/** Pulls out what should survive a template change. */
export function carriedContent(
  state: DesignState,
): Pick<DesignInput, "photo" | "logo" | "art" | "extras"> {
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
    extras: layers.filter((l) => l.role === undefined && l.type !== "backgroundImage"),
  };
}
