import { useState } from "react";
import { useEditorStore } from "../state/store";
import type { Layer } from "../state/types";
import { IconButton } from "../ui/lines";

const TYPE_LABELS: Record<Layer["type"], string> = {
  backgroundImage: "Picture",
  image: "Image",
  art: "Map art",
  logo: "Logo",
  text: "Text",
  shape: "Shape",
  icon: "Icon",
};

function labelOf(layer: Layer): string {
  if (layer.type === "text" && layer.text.trim()) return layer.text.trim().split("\n")[0];
  return layer.name || TYPE_LABELS[layer.type];
}

export function LayersList() {
  const layers = useEditorStore((s) => s.layers);
  const selectedId = useEditorStore((s) => s.selectedId);
  const { select, moveLayer, reorderLayer, updateLayer } = useEditorStore.getState();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  if (layers.length === 0) {
    return <p className="empty-hint">Nothing here yet. Pick a layout or add something.</p>;
  }
  const floor = layers[0]?.type === "backgroundImage" ? 1 : 0;

  return (
    <ol className="layer-list" aria-label="Layers, topmost first">
      {[...layers].reverse().map((layer) => {
        const index = layers.indexOf(layer);
        const label = labelOf(layer);
        const movable = index >= floor;
        return (
          <li
            key={layer.id}
            className={`layer-row${layer.id === selectedId ? " is-selected" : ""}${layer.visible ? "" : " is-hidden"}${overId === layer.id ? " is-over" : ""}`}
            draggable={movable}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", layer.id);
              setDraggedId(layer.id);
            }}
            onDragOver={(event) => {
              if (!draggedId || !movable) return;
              event.preventDefault();
              setOverId(layer.id);
            }}
            onDragLeave={() => setOverId(null)}
            onDrop={(event) => {
              event.preventDefault();
              if (draggedId) reorderLayer(draggedId, index);
              setOverId(null);
            }}
            onDragEnd={() => {
              setDraggedId(null);
              setOverId(null);
            }}
          >
            <button
              type="button"
              className="layer-name"
              aria-pressed={layer.id === selectedId}
              onClick={() => select(layer.id)}
            >
              <span>{label}</span>
              <small>{TYPE_LABELS[layer.type]}</small>
            </button>
            <span className="layer-actions">
              <IconButton
                icon="up"
                label={`Move ${label} up`}
                disabled={!movable || index === layers.length - 1}
                onClick={() => moveLayer(layer.id, 1)}
              />
              <IconButton
                icon="down"
                label={`Move ${label} down`}
                disabled={index <= floor}
                onClick={() => moveLayer(layer.id, -1)}
              />
            </span>
            <IconButton
              icon={layer.locked ? "lock" : "unlock"}
              label={layer.locked ? `Unlock ${label}` : `Lock ${label}`}
              pressed={Boolean(layer.locked)}
              onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
            />
            <IconButton
              icon={layer.visible ? "eye" : "eyeOff"}
              label={layer.visible ? `Hide ${label}` : `Show ${label}`}
              pressed={!layer.visible}
              onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
            />
          </li>
        );
      })}
    </ol>
  );
}
