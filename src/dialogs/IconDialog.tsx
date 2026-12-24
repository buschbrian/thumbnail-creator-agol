import { useMemo, useState } from "react";
import { useDomEvents } from "../hooks/useDomEvents";
import { ICON_CATALOG } from "../icons/generated/iconData";
import { useEditorStore } from "../state/store";
import { Glyph } from "../ui/Glyph";
import { useUIStore } from "../ui/uiStore";

export function IconDialog() {
  const replaceId = useUIStore((s) => s.replaceIconTargetId);
  const closeDialog = useUIStore((s) => s.closeDialog);
  const [query, setQuery] = useState("");
  const dialogRef = useDomEvents([["calciteDialogClose", () => closeDialog()]]);
  const searchRef = useDomEvents([
    ["calciteInputTextInput", (event) => setQuery((event.target as HTMLInputElement).value)],
  ]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return ICON_CATALOG.filter(
      (icon) =>
        icon.id.toLowerCase().includes(needle) || icon.label.toLowerCase().includes(needle),
    );
  }, [query]);

  const choose = (iconId: string): void => {
    const editor = useEditorStore.getState();
    if (replaceId) editor.updateLayer(replaceId, { iconId });
    else editor.addIcon(iconId);
    closeDialog();
  };

  return (
    <calcite-dialog
      ref={dialogRef}
      open
      modal
      heading={replaceId ? "Change icon" : "Add an icon"}
      width-scale="m"
    >
      <div className="dialog-body">
        <calcite-input-text
          ref={searchRef}
          icon="search"
          placeholder="Search icons"
          aria-label="Search icons"
          label="Search icons"
          value={query}
        />
        <div className="icon-grid" role="group" aria-label={`${results.length} icons`}>
          {results.map((icon) => (
            <button
              key={icon.id}
              type="button"
              className="tile"
              aria-label={icon.label}
              title={icon.label}
              onClick={() => choose(icon.id)}
            >
              <Glyph id={icon.id} size={26} />
            </button>
          ))}
        </div>
        {results.length === 0 ? <p className="empty-hint">No icons match “{query}”.</p> : null}
      </div>
    </calcite-dialog>
  );
}
