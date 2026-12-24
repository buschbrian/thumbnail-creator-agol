import { findIcon } from "../icons/generated/iconData";

/** One icon from the Calcite set, drawn inline so it follows text colour. */
export function Glyph({ id, size = 16 }: { id: string; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      {(findIcon(id)?.paths ?? []).map((path, index) => (
        <path
          key={index}
          d={path.d}
          fill="currentColor"
          opacity={path.opacity !== undefined ? parseFloat(path.opacity) : 1}
        />
      ))}
    </svg>
  );
}
