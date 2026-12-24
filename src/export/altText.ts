import { ART_LABELS } from "../art/artIds";
import { findIcon } from "../icons/generated/iconData";
import type { DocumentSpec, Layer } from "../state/types";

const MAX_RECOMMENDED_CHARS = 125;

/** Leaves names like "StoryMap" and "3D scene" alone. */
function lowerFirst(text: string): string {
  return /^[A-Z][a-z]+(?:\s|$)/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
}

export function generateAltText(doc: DocumentSpec, layers: Layer[]): string {
  const title = doc.title.trim() || "Untitled item";
  const itemType = doc.itemType?.trim();
  const shown = layers.filter((l) => l.visible);

  const parts: string[] = [];
  const art = shown.find((l) => l.type === "art");
  if (shown.some((l) => l.type === "backgroundImage" || l.type === "image")) {
    parts.push("a picture");
  } else if (art?.type === "art") {
    parts.push(`${lowerFirst(ART_LABELS[art.artId])} map art`);
  }
  const icon = shown.find((l) => l.type === "icon" && l.role !== "badge");
  if (icon?.type === "icon") {
    parts.push(`a ${findIcon(icon.iconId)?.label?.toLowerCase() ?? "small"} icon`);
  }
  if (shown.some((l) => l.type === "logo")) parts.push("an organization logo");

  const subject = `Thumbnail for the ArcGIS Online ${itemType ? lowerFirst(itemType) : "item"} "${title}"`;
  if (parts.length === 0) return `${subject}.`;
  const last = parts.pop() as string;
  return `${subject} with ${parts.length > 0 ? `${parts.join(", ")} and ` : ""}${last}.`;
}

export function resolveAltText(doc: DocumentSpec, layers: Layer[]): string {
  const override = (doc.altTextOverride ?? "").trim();
  return override.length > 0 ? override : generateAltText(doc, layers);
}

export function altTextHealth(text: string): {
  level: "good" | "long" | "empty";
  hint: string;
} {
  const length = text.trim().length;
  if (length === 0) {
    return { level: "empty", hint: "Screen readers need alt text." };
  }
  if (length > MAX_RECOMMENDED_CHARS) {
    return {
      level: "long",
      hint: `${length} characters. Aim for about ${MAX_RECOMMENDED_CHARS}.`,
    };
  }
  return { level: "good", hint: `${length} characters, a good length.` };
}
