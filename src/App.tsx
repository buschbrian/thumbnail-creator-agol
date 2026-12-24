import { lazy, Suspense } from "react";
import { EditorCanvas } from "./canvas/EditorCanvas";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { AlertHost } from "./panels/AlertHost";
import { BrandPanel } from "./panels/BrandPanel";
import { DesignPanel } from "./panels/DesignPanel";
import { ElementsPanel } from "./panels/ElementsPanel";
import { Inspector } from "./panels/Inspector";
import { LayersList } from "./panels/LayersList";
import { PicturePanel } from "./panels/PicturePanel";
import { TopBar } from "./panels/TopBar";
import { useUIStore, type DialogId, type LeftTab } from "./ui/uiStore";

const DIALOGS: Record<DialogId, React.LazyExoticComponent<() => React.ReactElement>> = {
  map: lazy(() => import("./dialogs/MapDialog").then((m) => ({ default: m.MapDialog }))),
  series: lazy(() => import("./dialogs/SeriesDialog").then((m) => ({ default: m.SeriesDialog }))),
  export: lazy(() => import("./dialogs/ExportDialog").then((m) => ({ default: m.ExportDialog }))),
  icons: lazy(() => import("./dialogs/IconDialog").then((m) => ({ default: m.IconDialog }))),
};

const TABS: ReadonlyArray<{ id: LeftTab; label: string; Panel: () => React.ReactElement }> = [
  { id: "design", label: "Design", Panel: DesignPanel },
  { id: "picture", label: "Picture", Panel: PicturePanel },
  { id: "elements", label: "Elements", Panel: ElementsPanel },
  { id: "brand", label: "Brand", Panel: BrandPanel },
];

function LeftPanel() {
  const active = useUIStore((s) => s.leftTab);
  const setLeftTab = useUIStore((s) => s.setLeftTab);
  const Panel = (TABS.find((t) => t.id === active) ?? TABS[0]).Panel;

  const onKeyDown = (event: React.KeyboardEvent): void => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const index = TABS.findIndex((t) => t.id === active);
    const next = TABS[(index + step + TABS.length) % TABS.length].id;
    setLeftTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <aside className="panel panel-left" aria-label="Design tools">
      <div className="tabs" role="tablist" aria-label="Design tools" onKeyDown={onKeyDown}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={tab.id === active}
            aria-controls="left-panel"
            tabIndex={tab.id === active ? 0 : -1}
            onClick={() => setLeftTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        className="panel-scroll"
        id="left-panel"
        role="tabpanel"
        aria-labelledby={`tab-${active}`}
        key={active}
      >
        <Panel />
      </div>
    </aside>
  );
}

export function App() {
  useKeyboardShortcuts();
  const dialog = useUIStore((s) => s.dialog);
  const Dialog = dialog ? DIALOGS[dialog] : null;

  return (
    <div className="calcite-mode-dark app">
      <calcite-shell>
        <header slot="header">
          <TopBar />
        </header>
        <div className="workspace">
          <LeftPanel />
          <main className="stage-area" aria-label="Canvas">
            <EditorCanvas />
          </main>
          <aside className="panel panel-right" aria-label="Selection and layers">
            <div className="panel-scroll">
              <Inspector />
            </div>
            <section className="layers-dock" aria-label="Layers">
              <h2 className="section-title">Layers</h2>
              <LayersList />
            </section>
          </aside>
        </div>
      </calcite-shell>

      {Dialog ? (
        <Suspense fallback={null}>
          <Dialog />
        </Suspense>
      ) : null}
      <AlertHost />
    </div>
  );
}
