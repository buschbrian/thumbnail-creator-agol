import { useDeferredValue, useMemo } from "react";
import { useBrandStore } from "../brand/brandStore";
import { DesignStage } from "../render/DesignStage";
import { useEditorStore } from "../state/store";
import type { DesignState, Layer } from "../state/types";
import { buildDesign, carriedContent, DEFAULT_THEME } from "../templates/design";
import { ITEM_TYPES, itemTypeFor } from "../templates/itemTypes";
import { TEMPLATES } from "../templates/templates";
import { THEMES, themeFromBrand, type Theme } from "../theme/themes";
import { brandLogo } from "../ui/openFile";
import { SelectField, TextField } from "./fields";

const CARD_WIDTH = 136;

function ThemeButton({ theme, active }: { theme: Theme; active: boolean }) {
  return (
    <button
      type="button"
      className={`theme-btn${active ? " is-active" : ""}`}
      aria-pressed={active}
      aria-label={`${theme.name} theme`}
      title={theme.name}
      onClick={() => useEditorStore.getState().applyTheme(theme)}
      style={{ background: `linear-gradient(120deg, ${theme.ground}, ${theme.groundAlt})` }}
    >
      <span style={{ background: theme.ink }} />
      <span style={{ background: theme.accent }} />
      <span style={{ background: theme.accent2 }} />
    </button>
  );
}

function Themes() {
  const current = useEditorStore((s) => s.doc.theme?.id);
  const colors = useBrandStore((s) => s.colors);
  const name = useBrandStore((s) => s.name);
  const brand = useMemo(() => themeFromBrand(colors, name), [colors, name]);
  return (
    <div className="theme-grid" role="group" aria-label="Color themes">
      {[...(brand ? [brand] : []), ...THEMES].map((theme) => (
        <ThemeButton key={theme.id} theme={theme} active={theme.id === current} />
      ))}
    </div>
  );
}

/** Every layout, drawn live with the current title, colours and picture. */
function Layouts() {
  const doc = useEditorStore((s) => s.doc);
  const layers = useEditorStore((s) => s.layers);
  const logo = useBrandStore((s) => s.logo);
  const design = useDeferredValue(useMemo(() => ({ doc, layers }), [doc, layers]));

  const previews = useMemo(() => {
    const state: DesignState = { ...design, backgroundColor: "" };
    const { extras: _extras, ...carried } = carriedContent(state);
    return TEMPLATES.map((template) => {
      const built = buildDesign({
        ...carried,
        logo: carried.logo ?? logo ?? undefined,
        doc: design.doc,
        templateId: template.id,
        theme: design.doc.theme ?? DEFAULT_THEME,
      });
      // Stable ids let the previews update in place while you type.
      const stable = built.layers.map((l, i) => ({ ...l, id: `p${i}` }) as Layer);
      return { template, preview: { ...built, layers: stable } };
    });
  }, [design, logo]);

  return (
    <div className="gallery-grid">
      {previews.map(({ template, preview }) => (
        <button
          key={template.id}
          type="button"
          className={`gallery-card${doc.templateId === template.id ? " is-active" : ""}`}
          aria-pressed={doc.templateId === template.id}
          aria-label={`${template.name} layout. ${template.description}`}
          title={template.description}
          onClick={() => useEditorStore.getState().applyTemplate(template.id, brandLogo())}
        >
          <span className="gallery-thumb" aria-hidden="true">
            <DesignStage design={preview} width={CARD_WIDTH} quality={0.5} />
          </span>
          {template.name}
        </button>
      ))}
    </div>
  );
}

export function DesignPanel() {
  const doc = useEditorStore((s) => s.doc);
  const { setTitle, setSubtitle, setKicker, setItemType } = useEditorStore.getState();
  return (
    <div className="tab-body">
      <TextField label="Title" value={doc.title} maxLength={80} onChange={setTitle} />
      <TextField
        label="Subtitle"
        value={doc.subtitle ?? ""}
        placeholder="Optional"
        maxLength={120}
        onChange={setSubtitle}
      />
      <div className="field-pair">
        <SelectField
          label="Item type"
          value={itemTypeFor(doc.itemType).label}
          options={ITEM_TYPES.map((t) => ({ value: t.label, label: t.label }))}
          onChange={setItemType}
        />
        <TextField label="Label" value={doc.kicker ?? ""} maxLength={40} onChange={setKicker} />
      </div>

      <h2 className="section-title">Colors</h2>
      <Themes />

      <h2 className="section-title">Layout</h2>
      <Layouts />
    </div>
  );
}
