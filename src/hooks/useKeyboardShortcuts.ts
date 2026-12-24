import { useEffect } from "react";
import { performExport } from "../export/exportNow";
import { useEditorStore } from "../state/store";
import type { Layer } from "../state/types";
import { openFile } from "../ui/openFile";
import { useUIStore } from "../ui/uiStore";

function isTyping(event: Event): boolean {
  return event
    .composedPath()
    .some(
      (node) =>
        node instanceof HTMLElement &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(node.tagName) || node.isContentEditable),
    );
}

const CONTROLS =
  "calcite-slider, calcite-switch, calcite-select, calcite-segmented-control, calcite-color-picker, [role=tab]";

let copied: Layer | null = null;

function onKeyDown(event: KeyboardEvent): void {
  const editor = useEditorStore.getState();
  const history = useEditorStore.temporal.getState();
  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();

  if (mod && key === "s") {
    event.preventDefault();
    void performExport();
    return;
  }
  if (isTyping(event) || useUIStore.getState().dialog) return;

  if (mod) {
    if (key === "z") {
      event.preventDefault();
      if (event.shiftKey) history.redo();
      else history.undo();
    } else if (key === "y") {
      event.preventDefault();
      history.redo();
    } else if (key === "c" && !window.getSelection()?.toString()) {
      copied = editor.layers.find((l) => l.id === editor.selectedId) ?? null;
    } else if (key === "d" && editor.selectedId) {
      event.preventDefault();
      editor.duplicateLayer(editor.selectedId);
    }
    return;
  }

  // Sliders, switches and tabs use these keys themselves.
  if ((event.target as Element | null)?.closest?.(CONTROLS)) return;

  if (key === "escape") {
    editor.select(null);
    return;
  }

  const layer = editor.layers.find((l) => l.id === editor.selectedId);
  if (!layer) return;
  if (key === "delete" || key === "backspace") {
    event.preventDefault();
    editor.removeLayer(layer.id);
  } else if (event.altKey && (key === "arrowup" || key === "arrowdown")) {
    event.preventDefault();
    editor.moveLayer(layer.id, key === "arrowup" ? 1 : -1);
  } else if (key.startsWith("arrow") && !layer.locked) {
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    editor.updateLayer(layer.id, {
      x: layer.x + (key === "arrowleft" ? -step : key === "arrowright" ? step : 0),
      y: layer.y + (key === "arrowup" ? -step : key === "arrowdown" ? step : 0),
    });
  }
}

/** A pasted screenshot becomes the picture; otherwise paste the copied layer. */
function onPaste(event: ClipboardEvent): void {
  if (isTyping(event) || useUIStore.getState().dialog) return;
  const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
  if (file) {
    event.preventDefault();
    void openFile(file);
  } else if (copied && copied.type !== "backgroundImage") {
    event.preventDefault();
    useEditorStore.getState().pasteLayer(copied);
  }
}

function onBeforeUnload(event: BeforeUnloadEvent): void {
  const edited = useEditorStore.temporal.getState().pastStates.length > 0;
  const { doc, backgroundColor, layers } = useEditorStore.getState();
  const { saved } = useUIStore.getState();
  const unchanged =
    saved?.doc === doc && saved.layers === layers && saved.backgroundColor === backgroundColor;
  if (edited && !unchanged) {
    event.preventDefault();
  }
}

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("paste", onPaste);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, []);
}
