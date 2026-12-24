import { useState } from "react";
import { useBrandStore } from "../brand/brandStore";
import { QUICK_PALETTE } from "../constants";
import { useDomEvents } from "../hooks/useDomEvents";
import { pauseHistory, resumeHistory, useEditorStore } from "../state/store";
import { DEFAULT_THEME } from "../templates/design";

const HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;

function Picker({ label, value, onChange }: ColorSwatchProps) {
  const ref = useDomEvents([
    [
      "calciteColorPickerInput",
      (event) => {
        const hex = (event.target as HTMLInputElement).value;
        if (!HEX.test(hex)) return;
        pauseHistory();
        onChange(hex.toLowerCase());
      },
    ],
    ["calciteColorPickerChange", () => resumeHistory()],
  ]);
  return (
    <calcite-color-picker
      ref={ref}
      className="swatch-picker"
      scale="s"
      value={value}
      alpha-channel
      saved-disabled
      aria-label={label}
    />
  );
}

interface ColorSwatchProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

/** Theme and brand colours one click away, with a full picker behind them. */
export function ColorSwatch({ label, value, onChange }: ColorSwatchProps) {
  const [open, setOpen] = useState(false);
  const brand = useBrandStore((s) => s.colors);
  const theme = useEditorStore((s) => s.doc.theme) ?? DEFAULT_THEME;

  const names = new Map<string, string>();
  for (const [hex, name] of [
    [theme.accent, "Accent"],
    [theme.accent2, "Second accent"],
    [theme.ground, "Background"],
    [theme.ink, "Text"],
    ...brand.map((c) => [c.hex, c.name ?? c.hex] as const),
    ...QUICK_PALETTE.map((hex) => [hex, hex] as const),
  ] as const) {
    const key = hex.toLowerCase();
    if (!names.has(key)) names.set(key, name);
  }

  return (
    <div className="color-swatch-field">
      <div className="palette-row" role="group" aria-label={`${label} quick colors`}>
        <button
          type="button"
          className={`swatch-btn${open ? " is-open" : ""}`}
          aria-expanded={open}
          aria-label={`${label}: ${value}. Open color picker`}
          onClick={() => setOpen((o) => !o)}
        >
          <span className="swatch-color" style={{ background: value }} />
          {value.toUpperCase()}
        </button>
        {[...names].slice(0, 12).map(([hex, name]) => (
          <button
            key={hex}
            type="button"
            className={`palette-dot${value.toLowerCase() === hex ? " is-active" : ""}`}
            style={{ background: hex }}
            title={name}
            aria-label={`Use ${name}`}
            onClick={() => onChange(hex)}
          />
        ))}
      </div>
      {open ? <Picker label={label} value={value} onChange={onChange} /> : null}
    </div>
  );
}
