import { TEXT_LIMITS, type Layer } from "../state/types";

type TextBox = Pick<HTMLInputElement, "value" | "selectionEnd" | "setSelectionRange">;

/** The longest text a layer can hold, for text that is shared with the document. */
export function textLimitOf(layer: Layer): number | undefined {
  const { role } = layer;
  return role === "title" || role === "subtitle" || role === "kicker"
    ? TEXT_LIMITS[role]
    : undefined;
}

/** The start of the text that fits, without cutting a visible character in two. */
function fitWhole(text: string, room: number): string {
  let end = 0;
  for (const { index, segment } of new Intl.Segmenter().segment(text)) {
    if (index + segment.length > room) break;
    end = index + segment.length;
  }
  return text.slice(0, end);
}

/**
 * Shortens what was just typed or pasted into a box, never the text around it.
 * `before` is the text prior to the edit, which ended at the caret.
 *
 * Limits count UTF-16 units, as maxlength does. Title, subtitle and label hold
 * 80, 400 and 120 (TEXT_LIMITS), but their Design panel fields accept only 80,
 * 120 and 40. A field can therefore open on text that is already too long: such
 * text may be deleted from or replaced at the same length, but never grow.
 */
export function limitEdit(box: TextBox, before: string, limit = Infinity): string {
  const max = Math.max(limit, before.length);
  const after = box.value;
  if (after.length <= max) return after;

  const caret = box.selectionEnd ?? after.length;
  let suffix = after.length - caret;
  if (!before.endsWith(after.slice(caret))) {
    suffix = 0;
    while (suffix < before.length && before.at(-1 - suffix) === after.at(-1 - suffix)) suffix++;
  }
  const shared = Math.min(before.length, after.length) - suffix;
  let prefix = 0;
  while (prefix < shared && before[prefix] === after[prefix]) prefix++;
  // Two emoji can share their first half.
  if (/[\uD800-\uDBFF]/.test(after.charAt(prefix - 1))) prefix--;

  const end = after.length - suffix;
  const head = after.slice(0, prefix) + fitWhole(after.slice(prefix, end), max - prefix - suffix);
  const text = head + after.slice(end);
  box.value = text;
  box.setSelectionRange(head.length, head.length);
  return text;
}
