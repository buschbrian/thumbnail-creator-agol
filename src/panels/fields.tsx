import { useEffect, useRef } from "react";
import { useDomEvents } from "../hooks/useDomEvents";
import { ColorSwatch } from "./ColorSwatch";
import { pauseHistory, resumeHistory } from "../state/store";
import { limitEdit } from "../ui/limitText";

type ValueTarget = { value: string; checked: boolean };
const valueOf = (event: Event): string => (event.target as unknown as ValueTarget).value;

/** Closes an edit that never sent its final event, such as a hidden panel. */
function useEditGuard(): void {
  useEffect(() => resumeHistory, []);
}

export function Field({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field">
      <span className="field-label">
        {label}
        {value !== undefined ? <output>{value}</output> : null}
      </span>
      {children}
    </div>
  );
}

export function TextField({
  label,
  value,
  placeholder,
  maxLength,
  multiline,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  maxLength?: number;
  multiline?: boolean;
  onChange: (value: string) => void;
}) {
  useEditGuard();
  // The text an input method started from, while it is composing.
  const composing = useRef<string | null>(null);
  const live = (event: Event, before = value): void => {
    const host = event.currentTarget as HTMLInputElement;
    const limit = maxLength ?? Infinity;
    const over = host.value.length > limit;
    // Changing the text or its limit while an input method is composing would cancel it.
    if (composing.current !== null && (over || composing.current.length > limit)) return;
    const box = host.shadowRoot?.querySelector<HTMLInputElement>("input, textarea");
    const text = over && box ? limitEdit(box, before, limit) : host.value;
    if (text !== host.value) host.value = text;
    if (text === value) return;
    pauseHistory();
    onChange(text);
  };
  const shared = [
    ["compositionstart", () => void (composing.current = value)],
    [
      "compositionend",
      (event: Event) => {
        const before = composing.current ?? value;
        composing.current = null;
        live(event, before);
      },
    ],
    // Calcite sends no change event when the last keystroke was turned away.
    ["focusout", () => resumeHistory()],
  ] as const;
  const inputRef = useDomEvents([
    ["calciteInputTextInput", live],
    ["calciteInputTextChange", () => resumeHistory()],
    ...shared,
  ]);
  const areaRef = useDomEvents([
    ["calciteTextAreaInput", live],
    ["calciteTextAreaChange", () => resumeHistory()],
    ...shared,
  ]);
  return (
    <Field label={label}>
      {multiline ? (
        <calcite-text-area
          ref={areaRef}
          scale="s"
          rows={3}
          resize="vertical"
          value={value}
          placeholder={placeholder}
          aria-label={label}
          label={label}
        />
      ) : (
        <calcite-input-text
          ref={inputRef}
          scale="s"
          value={value}
          placeholder={placeholder}
          // Below the current length, the browser would drop every replacement.
          max-length={maxLength && Math.max(maxLength, value.length)}
          aria-label={label}
          label={label}
        />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const ref = useDomEvents([["calciteSelectChange", (e) => onChange(valueOf(e))]]);
  return (
    <Field label={label}>
      <calcite-select ref={ref} scale="s" value={value} label={label}>
        {options.map((option) => (
          <calcite-option key={option.value} value={option.value}>
            {option.label}
          </calcite-option>
        ))}
      </calcite-select>
    </Field>
  );
}

export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const ref = useDomEvents([
    [
      "calciteInputNumberChange",
      (event) => {
        const parsed = Number(valueOf(event));
        if (valueOf(event) !== "" && Number.isFinite(parsed)) {
          onChange(Math.min(max, Math.max(min, parsed)));
        }
      },
    ],
  ]);
  return (
    <Field label={label}>
      <calcite-input-number
        ref={ref}
        scale="s"
        value={String(Math.round(value * 100) / 100)}
        min={min}
        max={max}
        step={step}
        aria-label={label}
        label={label}
      />
    </Field>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  useEditGuard();
  const ref = useDomEvents([
    [
      "calciteSliderInput",
      (event) => {
        pauseHistory();
        onChange(Number(valueOf(event)));
      },
    ],
    [
      "calciteSliderChange",
      (event) => {
        onChange(Number(valueOf(event)));
        resumeHistory();
      },
    ],
  ]);
  return (
    <Field label={label} value={`${Math.round(value * 100) / 100}${suffix}`}>
      <calcite-slider
        ref={ref}
        scale="s"
        min={min}
        max={max}
        step={step}
        value={value}
        min-label={label}
        label={label}
      />
    </Field>
  );
}

export function SegmentedField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  const ref = useDomEvents([
    ["calciteSegmentedControlChange", (event) => onChange(valueOf(event) as T)],
  ]);
  return (
    <Field label={label}>
      <calcite-segmented-control
        ref={ref}
        scale="s"
        width="full"
        value={value}
        aria-label={label}
      >
        {options.map((option) => (
          <calcite-segmented-control-item
            key={option.value}
            value={option.value}
            checked={option.value === value}
          >
            {option.label}
          </calcite-segmented-control-item>
        ))}
      </calcite-segmented-control>
    </Field>
  );
}

export function SwitchField({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const ref = useDomEvents([
    [
      "calciteSwitchChange",
      (event) => onChange((event.target as unknown as ValueTarget).checked),
    ],
  ]);
  return (
    <div className="field switch-field">
      <span className="field-label">{label}</span>
      <calcite-switch
        ref={ref}
        scale="s"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        label={label}
      />
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <Field label={label}>
      <ColorSwatch label={label} value={value} onChange={onChange} />
    </Field>
  );
}

/** A button that opens the file chooser. */
export function FileButton({
  label,
  icon,
  accept,
  primary,
  onFile,
}: {
  label: string;
  icon: string;
  accept: string;
  primary?: boolean;
  onFile: (file: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        hidden
        aria-label={label}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <calcite-button
        scale="s"
        width="full"
        kind={primary ? "brand" : "neutral"}
        appearance={primary ? "solid" : "outline-fill"}
        icon-start={icon}
        onClick={() => ref.current?.click()}
      >
        {label}
      </calcite-button>
    </>
  );
}
