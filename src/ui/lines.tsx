/** Small stroke icons for editor controls that the picker catalogue leaves out. */
const PATHS = {
  undo: "M6 3.5 2.5 7 6 10.5M2.5 7H10a3.5 3.5 0 0 1 0 7H7",
  redo: "M10 3.5 13.5 7 10 10.5M13.5 7H6a3.5 3.5 0 0 0 0 7h3",
  shuffle: "M1.5 4.5h2.6c3.4 0 3.8 7 7.4 7H14M1.5 11.5h2.6c1.4 0 2.300-1.200 3-2.700M8.700 6.200c.6-1 1.500-1.700 2.800-1.700H14M12 2.500l2 2-2 2M12 9.500l2 2-2 2",
  trash: "M2.500 4h11M6 4V2.500h4V4M4 4l.7 9.500h6.600L12 4M6.700 6.500v4.500M9.300 6.500v4.500",
  copy: "M5.500 5.500h8v8h-8zM10.500 5.500v-3h-8v8h3",
  up: "M8 13V3.500M4 7.500l4-4 4 4",
  down: "M8 3v9.500M4 8.500l4 4 4-4",
  lock: "M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 5 0v2.500",
  unlock: "M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 4.800-1",
  eye: "M1.500 8S4 3.800 8 3.800 14.500 8 14.500 8 12 12.200 8 12.200 1.500 8 1.500 8zM8 6.300a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z",
  eyeOff: "M2.500 2.500l11 11M6.200 4.100A6 6 0 0 1 8 3.800c4 0 6.500 4.200 6.500 4.200a12 12 0 0 1-2 2.400M4.200 5.300A12 12 0 0 0 1.500 8S4 12.200 8 12.200a6 6 0 0 0 2.600-.6",
  alignLeft: "M2.500 2v12M5 5h8M5 11h5",
  alignCenter: "M8 2v12M3.500 5h9M5 11h6",
  alignRight: "M13.500 2v12M3 5h8M6 11h5",
  alignTop: "M2 2.500h12M5 5v8M11 5v5",
  alignMiddle: "M2 8h12M5 3.500v9M11 5v6",
  alignBottom: "M2 13.500h12M5 3v8M11 6v5",
  plus: "M8 3v10M3 8h10",
  minus: "M3 8h10",
  close: "M3.500 3.500l9 9M12.500 3.500l-9 9",
  check: "M3 8.500l3.200 3.200L13 4.800",
  warn: "M8 2 14.500 13.500h-13zM8 6.500v3.500M8 11.700v.3",
  dice: "M2.500 2.500h11v11h-11zM5.500 5.500h.01M10.500 5.500h.01M8 8h.01M5.500 10.500h.01M10.500 10.500h.01",
} as const;

export type LineIconId = keyof typeof PATHS;

export function LineIcon({ id, size = 16 }: { id: LineIconId; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path
        d={PATHS[id]}
        fill="none"
        stroke="currentColor"
        strokeWidth={id === "dice" ? 1.6 : 1.35}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
  pressed,
  danger,
}: {
  icon: LineIconId;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={`icon-btn${danger ? " is-danger" : ""}`}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      <LineIcon id={icon} />
    </button>
  );
}
