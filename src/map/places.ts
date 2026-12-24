export interface Place {
  name: string;
  detail: string;
  lon: number;
  lat: number;
}

const GNIS =
  "https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer/find";

/** Accepts "40.68, -111.83" with latitude first. */
export function parseCoordinates(text: string): { lon: number; lat: number } | null {
  const match = text
    .trim()
    .match(/^(-?\d{1,3}(?:\.\d+)?)°?\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)°?$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  return Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

export function placesFromResponse(json: unknown, query: string): Place[] {
  const results = (json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  const places: Place[] = [];
  const seen = new Set<string>();
  for (const result of results as Array<Record<string, unknown>>) {
    const a = (result.attributes ?? {}) as Record<string, unknown>;
    const g = (result.geometry ?? {}) as { x?: number; y?: number; points?: number[][] };
    const lon = g.points?.[0]?.[0] ?? g.x;
    const lat = g.points?.[0]?.[1] ?? g.y;
    if (typeof lon !== "number" || typeof lat !== "number") continue;
    const name = String(result.value ?? a.gaz_name ?? "");
    const detail = [a.county_name, a.state_alpha]
      .filter((v) => typeof v === "string" && v && v !== "Null")
      .join(", ");
    const key = `${name}|${detail}`;
    if (!name || seen.has(key)) continue;
    seen.add(key);
    places.push({ name, detail, lon, lat });
  }
  const needle = query.toLowerCase();
  const rank = (p: Place): number => {
    const n = p.name.toLowerCase();
    return n === needle ? 0 : n.endsWith(` of ${needle}`) ? 1 : n.startsWith(needle) ? 2 : 3;
  };
  return places.sort((p, q) => rank(p) - rank(q)).slice(0, 40);
}

/** Searches official US place names (USGS Geographic Names). */
export async function searchPlaces(query: string): Promise<Place[]> {
  const [name, state] = query.split(",").map((part) => part.trim());
  const params = new URLSearchParams({
    searchText: name,
    contains: "true",
    searchFields: "gaz_name",
    layers: "1,3,5,7",
    sr: "4326",
    returnGeometry: "true",
    f: "json",
  });
  let response: Response;
  try {
    response = await fetch(`${GNIS}?${params.toString()}`);
  } catch {
    throw new Error("Could not reach the USGS place-name service.");
  }
  if (!response.ok) throw new Error("The USGS place-name service did not answer.");
  const places = placesFromResponse(await response.json(), name);
  if (!state) return places;
  const wanted = state.toLowerCase();
  const inState = places.filter((p) => p.detail.toLowerCase().endsWith(wanted));
  return inState.length > 0 ? inState : places;
}
