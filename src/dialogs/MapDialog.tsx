import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SegmentedField } from "../panels/fields";
import { useDomEvents } from "../hooks/useDomEvents";
import { parseCoordinates, searchPlaces, type Place } from "../map/places";
import { snapshotMap } from "../map/snapshot";
import {
  BASEMAPS,
  findBasemap,
  fromWorld,
  isCovered,
  tilesForView,
  tileUrl,
  toWorld,
  type BasemapId,
  type MapView,
} from "../map/tiles";
import { findVisual, useEditorStore } from "../state/store";
import { IconButton } from "../ui/lines";
import { useUIStore } from "../ui/uiStore";

const MIN_ZOOM = 3;
const MAX_ZOOM = 17;
const PLACE_ZOOM = 13;
const PAN_STEP = 80;

/** Remembered while the page is open so the picker reopens where it was. */
let lastView: { view: MapView; basemap: BasemapId } = {
  view: { lon: -111.8755, lat: 40.6869, zoom: 11.5 },
  basemap: "imagery",
};

/** The box the picture will fill, so the map is framed at the right shape. */
function targetSize(): { width: number; height: number } {
  const { doc, layers } = useEditorStore.getState();
  const visual = findVisual(layers);
  return visual?.type === "image" || visual?.type === "art"
    ? { width: visual.width, height: visual.height }
    : { width: doc.width, height: doc.height };
}

function panBy(view: MapView, dx: number, dy: number): MapView {
  const at = toWorld(view.lon, view.lat, view.zoom);
  return { ...view, ...fromWorld(at.x + dx, at.y + dy, view.zoom) };
}

/** Zooms while keeping the point under the cursor still. */
function zoomAround(view: MapView, delta: number, dx: number, dy: number): MapView {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom + delta));
  const anchor = panBy(view, dx, dy);
  return panBy({ ...anchor, zoom }, -dx, -dy);
}

export function MapDialog() {
  const closeDialog = useUIStore((s) => s.closeDialog);
  const [target] = useState(targetSize);
  const [view, setView] = useState(lastView.view);
  const [basemapId, setBasemapId] = useState(lastView.basemap);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState<"search" | "snapshot" | null>(null);
  const [error, setError] = useState("");
  const [size, setSize] = useState({ width: 0, height: 0 });
  const frameRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(true);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const dialogRef = useDomEvents([["calciteDialogClose", () => closeDialog()]]);
  const searchRef = useDomEvents([
    ["calciteInputTextInput", (e) => setQuery((e.target as HTMLInputElement).value)],
  ]);

  useEffect(() => {
    lastView = { view, basemap: basemapId };
  }, [view, basemapId]);

  useEffect(() => {
    openRef.current = true;
    return () => {
      openRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const measure = (): void =>
      setSize({ width: frame.clientWidth, height: frame.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    measure();
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const box = frame.getBoundingClientRect();
      const dx = event.clientX - box.left - box.width / 2;
      const dy = event.clientY - box.top - box.height / 2;
      const step = Math.max(-0.6, Math.min(0.6, -event.deltaY * 0.005));
      setView((now) => zoomAround(now, step, dx, dy));
    };
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      frame.removeEventListener("wheel", onWheel);
    };
  }, []);

  const goTo = useCallback((lon: number, lat: number): void => {
    setView((now) => ({ lon, lat, zoom: Math.max(now.zoom, PLACE_ZOOM) }));
    setPlaces(null);
  }, []);

  const search = async (): Promise<void> => {
    const text = query.trim();
    if (!text || busy) return;
    setError("");
    const point = parseCoordinates(text);
    if (point) return goTo(point.lon, point.lat);
    setBusy("search");
    try {
      const found = await searchPlaces(text);
      if (found.length === 1) goTo(found[0].lon, found[0].lat);
      else setPlaces(found);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const capture = async (): Promise<void> => {
    if (busy || size.width === 0) return;
    setBusy("snapshot");
    setError("");
    try {
      // Draw at the design's size but show exactly the framed area.
      const zoom = view.zoom + Math.log2(target.width / size.width);
      const src = await snapshotMap({ ...view, zoom }, target.width, target.height, basemapId);
      // Cancelled while the map was loading.
      if (!openRef.current) return URL.revokeObjectURL(src);
      useEditorStore.getState().setBackgroundImage(src);
      closeDialog();
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  const basemap = findBasemap(basemapId);
  const tiles = size.width > 0 ? tilesForView(view, size.width, size.height, basemap) : [];

  return (
    <calcite-dialog ref={dialogRef} open modal heading="Take a picture from the map" width-scale="m" className="wide-dialog">
      <div className="dialog-body">
        <form
          className="map-search"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <calcite-input-text
            ref={searchRef}
            icon="search"
            value={query}
            placeholder="City, peak, lake or “40.69, -111.88”"
            aria-label="Find a place in the United States"
            label="Find a place in the United States"
            onKeyDown={(event: React.KeyboardEvent) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void search();
              }
            }}
          />
          <calcite-button loading={busy === "search"} onClick={() => void search()}>
            Find
          </calcite-button>
        </form>
        {places ? (
          <ul className="place-list" aria-label="Places found">
            {places.map((place) => (
              <li key={`${place.name}${place.lon}${place.lat}`}>
                <button type="button" onClick={() => goTo(place.lon, place.lat)}>
                  {place.name} <small>{place.detail}</small>
                </button>
              </li>
            ))}
            {places.length === 0 ? <li className="empty-hint">No US places by that name.</li> : null}
          </ul>
        ) : null}

        <div
          ref={frameRef}
          className="map-frame"
          style={{
            aspectRatio: `${target.width} / ${target.height}`,
            maxWidth: `calc(46vh * ${target.width / target.height})`,
          }}
          tabIndex={0}
          role="application"
          aria-label="Map. Drag or use arrow keys to move, plus and minus to zoom."
          onPointerDown={(event) => {
            if ((event.target as HTMLElement).closest("button")) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            dragRef.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerMove={(event) => {
            const from = dragRef.current;
            if (!from) return;
            dragRef.current = { x: event.clientX, y: event.clientY };
            setView((now) => panBy(now, from.x - event.clientX, from.y - event.clientY));
          }}
          onPointerUp={() => (dragRef.current = null)}
          onPointerCancel={() => (dragRef.current = null)}
          onDoubleClick={() => setView((now) => zoomAround(now, 1, 0, 0))}
          onKeyDown={(event) => {
            const pan: Record<string, [number, number]> = {
              ArrowLeft: [-PAN_STEP, 0],
              ArrowRight: [PAN_STEP, 0],
              ArrowUp: [0, -PAN_STEP],
              ArrowDown: [0, PAN_STEP],
            };
            const zoom = { "+": 0.5, "=": 0.5, "-": -0.5 }[event.key];
            if (!pan[event.key] && !zoom) return;
            event.preventDefault();
            const move = pan[event.key];
            setView((now) => (move ? panBy(now, ...move) : zoomAround(now, zoom ?? 0, 0, 0)));
          }}
        >
          {tiles.map((t) => (
            <img
              key={`${basemapId}/${t.z}/${t.x}/${t.y}/${Math.round(t.left / t.size)}`}
              src={tileUrl(basemap, t.z, t.x, t.y)}
              crossOrigin="anonymous"
              alt=""
              draggable={false}
              style={{ left: t.left, top: t.top, width: t.size + 0.6, height: t.size + 0.6 }}
            />
          ))}
          <div className="map-zoom">
            <IconButton icon="plus" label="Zoom in" onClick={() => setView((now) => zoomAround(now, 0.5, 0, 0))} />
            <IconButton icon="minus" label="Zoom out" onClick={() => setView((now) => zoomAround(now, -0.5, 0, 0))} />
          </div>
        </div>

        <SegmentedField
          label="Map style"
          value={basemapId}
          options={BASEMAPS.map((b) => ({ value: b.id, label: b.label }))}
          onChange={setBasemapId}
        />
        {!isCovered(view) ? (
          <p className="field-hint">These maps have little detail outside the United States.</p>
        ) : null}
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="field-hint">
          Maps and place names come from the USGS National Map, which is public domain. Your
          searches are sent to USGS.
        </p>
      </div>
      <calcite-button slot="footer-start" kind="neutral" appearance="transparent" onClick={closeDialog}>
        Cancel
      </calcite-button>
      <calcite-button slot="footer-end" loading={busy === "snapshot"} onClick={() => void capture()}>
        Use this view
      </calcite-button>
    </calcite-dialog>
  );
}
