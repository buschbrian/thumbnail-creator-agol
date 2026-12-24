import { useBrandStore } from "../brand/brandStore";
import { isProjectFile, readProjectFile } from "../project/importProject";
import { useEditorStore } from "../state/store";
import { useUIStore } from "./uiStore";
import { importImage } from "./importImage";

/** Handles anything dropped, pasted or picked: a project file or a picture. */
export async function openFile(file: File): Promise<void> {
  const { pushAlert, markSaved } = useUIStore.getState();
  try {
    if (isProjectFile(file)) {
      useEditorStore.getState().loadDesign(await readProjectFile(file));
      markSaved();
      pushAlert("success", "Project opened", file.name);
      return;
    }
    const { src } = await importImage(file);
    useEditorStore.getState().setBackgroundImage(src);
  } catch (error) {
    pushAlert("danger", "Could not open file", (error as Error).message);
  }
}

/** The saved brand logo, for templates that have a logo slot. */
export function brandLogo(): { src: string; width: number; height: number } | undefined {
  return useBrandStore.getState().logo ?? undefined;
}
