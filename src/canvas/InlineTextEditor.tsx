import { useEffect, useRef } from "react";
import { getFontCss } from "../constants";
import { fittedFontSize } from "../render/textFit";
import { pauseHistory, resumeHistory, useEditorStore } from "../state/store";
import type { TextLayer } from "../state/types";
import { useUIStore } from "../ui/uiStore";

/** A text box laid over the canvas text, matched to its font and position. */
export function InlineTextEditor({ layer, scale }: { layer: TextLayer; scale: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const size = fittedFontSize(layer, true);

  useEffect(() => {
    pauseHistory();
    ref.current?.focus();
    ref.current?.select();
    return resumeHistory;
  }, []);

  const lines = Math.max(1, layer.text.split("\n").length);
  const height = layer.height ?? size * layer.lineHeight * (lines + 1);
  return (
    <textarea
      ref={ref}
      className="inline-editor"
      aria-label={`Edit ${layer.name}`}
      value={layer.text}
      onChange={(event) =>
        useEditorStore.getState().updateLayer(layer.id, { text: event.target.value })
      }
      onBlur={() => useUIStore.getState().setEditingText(null)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape" || (event.key === "Enter" && !event.shiftKey)) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      style={{
        left: layer.x * scale,
        top: layer.y * scale,
        width: layer.width * scale,
        height: height * scale,
        transform: `rotate(${layer.rotation ?? 0}deg)`,
        color: layer.color,
        fontFamily: getFontCss(layer.fontId),
        fontSize: size * scale,
        fontWeight: layer.fontWeight,
        fontStyle: layer.italic ? "italic" : "normal",
        lineHeight: layer.lineHeight,
        letterSpacing: layer.letterSpacing * (size / layer.fontSize) * scale,
        textAlign: layer.align,
        textTransform: layer.uppercase ? "uppercase" : "none",
        alignContent:
          layer.valign === "bottom" ? "end" : layer.valign === "middle" ? "center" : "start",
      }}
    />
  );
}
