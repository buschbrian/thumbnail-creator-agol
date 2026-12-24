export const COLORS = {
  accent: "#d32436",
  ink: "#13171d",
  white: "#ffffff",
} as const;

export interface FontOption {
  id: string;
  label: string;
  css: string;
  /** Kept so older project files open; not offered for new text. */
  legacy?: boolean;
}

/**
 * Fonts ship with the app so a design looks the same on every computer.
 * All are under the SIL Open Font License.
 */
export const FONT_OPTIONS: readonly FontOption[] = [
  { id: "nunito", label: "Nunito Sans", css: '"Nunito Sans Variable", "Avenir Next", sans-serif' },
  { id: "dm-sans", label: "DM Sans", css: '"DM Sans Variable", sans-serif' },
  { id: "montserrat", label: "Montserrat", css: '"Montserrat Variable", sans-serif' },
  { id: "archivo", label: "Archivo", css: '"Archivo Variable", sans-serif' },
  { id: "overpass", label: "Overpass (road signs)", css: '"Overpass Variable", sans-serif' },
  { id: "big-shoulders", label: "Big Shoulders (condensed)", css: '"Big Shoulders Display Variable", "Arial Narrow", sans-serif' },
  { id: "jetbrains", label: "JetBrains Mono", css: '"JetBrains Mono Variable", monospace' },
  { id: "avenir", label: "Avenir", css: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif', legacy: true },
  { id: "arial", label: "Arial", css: "Arial, Helvetica, sans-serif", legacy: true },
  { id: "georgia", label: "Georgia", css: 'Georgia, "Times New Roman", serif', legacy: true },
  { id: "verdana", label: "Verdana", css: "Verdana, Geneva, sans-serif", legacy: true },
  { id: "trebuchet", label: "Trebuchet MS", css: '"Trebuchet MS", Tahoma, sans-serif', legacy: true },
  { id: "times", label: "Times New Roman", css: '"Times New Roman", Times, serif', legacy: true },
  { id: "courier", label: "Courier New", css: '"Courier New", Courier, monospace', legacy: true },
];

export const DEFAULT_FONT_ID = "nunito";

export function getFontCss(fontId: string): string {
  return FONT_OPTIONS.find((f) => f.id === fontId)?.css ?? FONT_OPTIONS[0].css;
}

export const DEFAULT_BACKGROUND_COLOR = "#0a2036";

export const DEFAULT_TITLE = "My thumbnail";

export const QUICK_PALETTE: readonly string[] = ["#ffffff", "#13171d"];
