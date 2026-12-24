import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import type Konva from "konva";
import type { DesignState } from "../state/types";
import { preloadAssets } from "./assets";
import { DesignStage } from "./DesignStage";

const DRAW_TIMEOUT_MS = 8000;

/** Draws a design offscreen at its exact pixel size, times pixelRatio. */
export async function renderDesignToCanvas(
  design: DesignState,
  pixelRatio = 1,
): Promise<HTMLCanvasElement> {
  await preloadAssets(design.layers);
  const holder = document.createElement("div");
  const root = createRoot(holder);
  const held: { stage: Konva.Stage | null } = { stage: null };
  try {
    flushSync(() =>
      root.render(
        <DesignStage
          design={design}
          width={design.doc.width}
          quality={2 * pixelRatio}
          stageRef={(stage) => {
            if (stage) held.stage = stage;
          }}
        />,
      ),
    );
    // react-konva commits the canvas tree on its own schedule.
    const started = Date.now();
    const expected = design.layers.length + 1;
    while ((held.stage?.getLayers()[0]?.getChildren().length ?? 0) < expected) {
      if (Date.now() - started > DRAW_TIMEOUT_MS) {
        throw new Error("The design took too long to draw.");
      }
      await new Promise((resolve) => setTimeout(resolve, 4));
    }
    const stage = held.stage as Konva.Stage;
    stage.draw();
    return stage.toCanvas({
      pixelRatio,
      x: 0,
      y: 0,
      width: design.doc.width,
      height: design.doc.height,
    });
  } finally {
    root.unmount();
  }
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: "png" | "jpeg",
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The browser could not encode the image.")),
      format === "jpeg" ? "image/jpeg" : "image/png",
      Math.min(1, Math.max(0, quality / 100)),
    ),
  );
}
