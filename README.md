# ArcGIS Thumbnail Maker

Makes good-looking thumbnails for ArcGIS Online items, right in the browser.
Type a title, pick a layout and colors, and export at the exact size ArcGIS
Online wants. It opens with a finished design, so there is no empty canvas.

**Use it:** <https://buschbrian.github.io/thumbnail-creator-agol/>

There is no server and nothing you make is uploaded. See
[What it contacts](#what-it-contacts) for the public services it reads from.

## Features

- **17 layouts, 12 color themes, 13 map-art styles.** They are independent, so
  any layout works with any colors and picture. The gallery shows every layout
  drawn with your own title and picture. Shuffle tries a random combination.
- **Pictures.** Upload, paste or drop a screenshot, or frame a view of USGS
  imagery, topo or shaded relief. Crop, adjust tone, or recolor it to the theme.
  Map art (contours, watersheds, city blocks, hexbins and more) is drawn from a
  seed, so the same settings always give the same picture.
- **Many items at once.** Paste ArcGIS item, StoryMap, dashboard, app or service
  links, one per line. Each gets its own title, type, layout and picture of its
  area. Download them as a zip with a spreadsheet of alt text. For private
  items, type `Title | Subtitle | Type`.
- **Checks as you work.** A preview at item-card size, plus title contrast
  measured from the real pixels behind it, readability, shape and alt text.
- **Editing.** Drag, resize and rotate with snapping, double-click text to type,
  layer order, locking, alignment, shapes, about 420 icons, gradients, halos,
  shadows, and browser or phone frames. Each slider drag is one undo step.
- **Brand kit.** A logo and palette kept in this browser. Its colors become a
  readable theme. Import colors from CSS, JSON, `.gpl`, a Coolors link or the
  logo, and share the kit as a `.brandkit.json` file.
- **Projects.** Save a `.thumbnail.json` file with its pictures inside and open
  it later. Files from earlier versions still open.
- **Export.** PNG or JPEG at the exact pixel size, with alt text embedded, or
  copy the image to the clipboard.

### Keyboard

| Keys | Action |
| --- | --- |
| Ctrl/Cmd + Z, Shift + Z | Undo, redo |
| Ctrl/Cmd + S | Download the thumbnail |
| Ctrl/Cmd + C, V, D | Copy, paste, duplicate a layer |
| Arrows (with Shift) | Move by 1 (10) pixels |
| Alt + Up, Down | Move a layer forward, back |
| Alt while dragging | Turn snapping off |
| Ctrl/Cmd + scroll | Zoom the canvas |

### What it contacts

Only when you use the feature, and never with a sign-in:

- ArcGIS Online, ArcGIS Enterprise or ArcGIS Server, for the public items you
  paste.
- The USGS National Map, for map pictures and place-name searches. Both are
  public domain and cover the United States.

## Getting started

```bash
npm install     # also copies Calcite assets + generates the icon catalog
npm run dev     # http://localhost:5173/thumbnail-creator-agol/
```

Requires Node 20.19+ or 22.12+ (Vite 8's minimum). CI builds with Node 22.
`npm run test:e2e` uses Google Chrome already installed on the machine.
CI runners also need Chrome available. For a nonstandard installation, set
`CHROME_EXECUTABLE_PATH` to the Chrome executable; on macOS the usual path is
`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`.
No Playwright browser download is needed.

## Scripts

| Command             | Purpose                                        |
| ------------------- | ---------------------------------------------- |
| `npm run dev`       | Start the dev server                           |
| `npm run build`     | Generate icons, typecheck, build to `dist/`    |
| `npm run preview`   | Serve the production build locally             |
| `npm run lint`      | ESLint                                         |
| `npm run typecheck` | TypeScript project check                       |
| `npm run test`      | Vitest unit tests                              |
| `npm run test:e2e`  | Playwright end-to-end tests (system Chrome)    |

## Tech stack

- Vite + React 19 + TypeScript (strict)
- Konva.js / react-konva — canvas editing
- Zustand (+ zundo) — state and undo/redo history
- Esri Calcite Design System v5 (`@esri/calcite-components`) — UI chrome,
  used directly as web components (React 19 custom-element support)
- `@esri/calcite-ui-icons` — icon artwork for the picker
- Fontsource — bundled fonts, so designs look the same on every computer
- Vitest + Playwright

## Deployment (GitHub Pages)

`.github/workflows/deploy.yml` builds and deploys to GitHub Pages on every
push to `main`; the live site is
<https://buschbrian.github.io/thumbnail-creator-agol/>.

To deploy your own fork, set **Settings → Pages → Build and deployment →
Source** to **GitHub Actions**. The Vite `base` path is set to
`/thumbnail-creator-agol/`; if you rename the repo, update `base` in
`vite.config.ts` to match.

## Licensing notes

- All project code here: MIT.
- Bundled fonts (npm `@fontsource-variable/*`): SIL Open Font License 1.1.
- USGS maps and place names: public domain.
- The UI uses the **Esri Calcite Design System** and **Calcite UI Icons**
  (npm packages `@esri/calcite-components`, `@esri/calcite-ui-icons`),
  which are © Esri and provided under the [Esri Master Agreement
  terms](https://developers.arcgis.com/calcite-design-system/resources/licensing/).
  Use of this app therefore assumes an ArcGIS Online, ArcGIS Enterprise, or
  free ArcGIS Location Platform account. Icon path data is generated at build
  time from the npm dependency and is not committed to this repository.

## Project layout

```
src/
  agol/        ArcGIS link parsing and public metadata reads
  art/         seeded map-art generators
  brand/       brand kit store, color parsing, logo color extraction
  canvas/      the editor canvas: snapping, resizing, typing in place
  dialogs/     map picker, many-items, export and icon dialogs
  export/      files, metadata, alt text, zip
  hooks/       DOM event binding, keyboard shortcuts, history flags
  icons/       generated icon catalog (from @esri/calcite-ui-icons)
  map/         USGS tiles, map pictures and place search
  panels/      top bar, side panels, inspector and layer list
  presets/     size presets
  project/     project file schema, saving and opening
  quality/     contrast and readability checks
  render/      the one renderer used by the editor, previews and exports
  series/      thumbnails for many items at once
  state/       Zustand store, layer types, undo/redo
  templates/   layouts, item types and text presets
  theme/       color themes and recoloring
  ui/          UI-only state, file opening and small shared controls
scripts/       asset copying (postinstall) + icon catalog generation
e2e/           Playwright smoke tests
tasks/         roadmap (plan.md) and task checklist (todo.md)
```

Contributor and coding-agent conventions are in [`AGENTS.md`](AGENTS.md).
