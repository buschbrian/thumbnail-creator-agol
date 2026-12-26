import { useEffect, useRef, useState } from "react";
import { getFontCss } from "../constants";
import { fittedFontSize } from "../render/textFit";
import { pauseHistory, resumeHistory, useEditorStore } from "../state/store";
import type { TextLayer } from "../state/types";
import { limitEdit, textLimitOf } from "../ui/limitText";
import { useUIStore } from "../ui/uiStore";

/** A text box laid over the canvas text, matched to its font and position. */
export function InlineTextEditor({ layer, scale }: { layer: TextLayer; scale: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // The text an input method started from, while it is composing.
  const composing = useRef<string | null>(null);
  // Text over the limit while an input method is still composing it.
  const [draft, setDraft] = useState<string | null>(null);
  const size = fittedFontSize(layer, true);
  const limit = textLimitOf(layer);

  const commit = (box: HTMLTextAreaElement, before = layer.text): void => {
    const text = limitEdit(box, before, limit);
    setDraft(null);
    if (text !== layer.text) useEditorStore.getState().updateLayer(layer.id, { text });
  };

  useEffect(() => {
    // Focus first: a panel field losing focus resumes history, which would end
    // this edit's undo step before it began.
    ref.current?.focus();
    ref.current?.select();
    pauseHistory();
    return resumeHistory;
  }, []);

  const lines = Math.max(1, layer.text.split("\n").length);
  const height = layer.height ?? size * layer.lineHeight * (lines + 1);
  return (
    <textarea
      ref={ref}
      className="inline-editor"
      aria-label={`Edit ${layer.name}`}
      value={draft ?? layer.text}
      maxLength={limit && Math.max(limit, layer.text.length)}
      onChange={(event) => {
        const box = event.target;
        const start = composing.current;
        const over = Math.max(box.value.length, start?.length ?? 0) > (limit ?? Infinity);
        if (start !== null && over) setDraft(box.value);
        else commit(box);
      }}
      onCompositionStart={() => {
        composing.current = layer.text;
      }}
      onCompositionEnd={(event) => {
        const before = composing.current ?? layer.text;
        composing.current = null;
        commit(event.currentTarget, before);
      }}
      onBlur={() => useUIStore.getState().setEditingText(null)}
      onKeyDown={(event) => {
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
