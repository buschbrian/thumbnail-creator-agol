import { CARD_WIDTH } from "../quality/checks";
import type { Check } from "../quality/checks";
import { DesignStage } from "../render/DesignStage";
import { useEditorStore } from "../state/store";
import { itemTypeFor } from "../templates/itemTypes";
import { LineIcon } from "../ui/lines";

/** The design at the size people see it in ArcGIS Online. */
export function ItemCard() {
  const doc = useEditorStore((s) => s.doc);
  const layers = useEditorStore((s) => s.layers);
  const backgroundColor = useEditorStore((s) => s.backgroundColor);
  const cardHeight = Math.round(CARD_WIDTH / 1.5);
  const width = Math.max(CARD_WIDTH, Math.round(cardHeight * (doc.width / doc.height)));
  return (
    <figure className="item-card" aria-label="Preview as an ArcGIS Online item card">
      <div className="item-card-image" style={{ width: CARD_WIDTH, height: cardHeight }}>
        <DesignStage design={{ doc, layers, backgroundColor }} width={width} quality={1} />
      </div>
      <figcaption>
        <strong>{doc.title || "Untitled"}</strong>
        <span>{itemTypeFor(doc.itemType).label}</span>
      </figcaption>
    </figure>
  );
}

export function CheckList({ checks }: { checks: Check[] }) {
  return (
    <ul className="check-list" aria-label="Checks">
      {checks.map((check) => (
        <li key={check.id} className={`is-${check.level}`}>
          <LineIcon id={check.level === "good" ? "check" : "warn"} size={14} />
          <span>{check.text}</span>
        </li>
      ))}
    </ul>
  );
}
