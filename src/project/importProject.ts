import { loadCachedImage } from "../render/assets";
import type { DesignState } from "../state/types";
import {
  DESIGN_SNAPSHOT_FORMAT,
  DesignSnapshotValidationError,
  designStateFromSnapshot,
  parseDesignSnapshot,
} from "./schema";

const MAX_PROJECT_BYTES = 64 * 1024 * 1024;

export function isProjectFile(file: File): boolean {
  return /\.json$/i.test(file.name) || file.type === "application/json";
}

/** Reads a saved project. Throws a plain-language error and changes nothing. */
export function parseProject(text: string): DesignState {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if ((value as { format?: unknown } | null)?.format !== DESIGN_SNAPSHOT_FORMAT) {
    throw new Error("This is not a Thumbnail Maker project. Look for a file ending in .thumbnail.json.");
  }
  try {
    return designStateFromSnapshot(parseDesignSnapshot(value));
  } catch (error) {
    if (error instanceof DesignSnapshotValidationError) {
      throw new Error(`The project file is damaged or was made by a newer version (${error.issues[0]}).`, {
        cause: error,
      });
    }
    throw error;
  }
}

export async function readProjectFile(file: File): Promise<DesignState> {
  if (file.size > MAX_PROJECT_BYTES) {
    throw new Error("This project file is too large to open.");
  }
  const design = parseProject(await file.text());
  try {
    await Promise.all(design.layers.map((l) => ("src" in l ? loadCachedImage(l.src) : null)));
  } catch (cause) {
    throw new Error("A picture inside this project file is damaged.", { cause });
  }
  return design;
}
