import { useEffect, useMemo, useState } from "react";
import { renderDesignToCanvas } from "../render/renderDesign";
import { fittedFontSize } from "../render/textFit";
import { useEditorStore } from "../state/store";
import type { DesignState } from "../state/types";
import { pixelContrast, runChecks, titleLayer, type Check } from "./checks";

const SETTLE_MS = 350;
const SAMPLE_WIDTH = 300;

/** Draws the design without its text and measures what is behind the title. */
async function measureContrast(design: DesignState): Promise<number | null> {
  const title = titleLayer(design);
  if (!title) return null;
  const titleIndex = design.layers.indexOf(title);
  const behind = design.layers.filter((l, i) => i < titleIndex && l.type !== "text");
  const ratio = SAMPLE_WIDTH / design.doc.width;
  const canvas = await renderDesignToCanvas({ ...design, layers: behind }, ratio);
  const size = fittedFontSize(title, true);
  const height = title.height ?? size * title.lineHeight * 2;
  const x = Math.max(0, Math.floor(title.x * ratio));
  const y = Math.max(0, Math.floor(title.y * ratio));
  const w = Math.min(canvas.width - x, Math.ceil(title.width * ratio));
  const h = Math.min(canvas.height - y, Math.ceil(height * ratio));
  if (w <= 0 || h <= 0) return null;
  const pixels = canvas.getContext("2d")?.getImageData(x, y, w, h).data;
  return pixels ? pixelContrast(pixels, title.color) : null;
}

export function useChecks(): Check[] {
  const doc = useEditorStore((s) => s.doc);
  const layers = useEditorStore((s) => s.layers);
  const backgroundColor = useEditorStore((s) => s.backgroundColor);
  const [contrast, setContrast] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      measureContrast({ doc, layers, backgroundColor })
        .catch(() => null)
        .then((value) => {
          if (current) setContrast(value);
        });
    }, SETTLE_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [doc, layers, backgroundColor]);

  return useMemo(
    () => runChecks({ doc, layers, backgroundColor }, contrast),
    [doc, layers, backgroundColor, contrast],
  );
}
