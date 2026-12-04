# World and visual review

Review tooling lives here. Nothing under `review/` is part of the production
build: Vite's build input is `index.html`, so these pages and their data are
served only by `npm run dev` and never appear in `dist/`, the app-shell
precache or the service-worker cache list.

## Fixed-coordinate visual baseline (graphics phase 0)

`visual-baseline.json` records the fixed matrix every graphics phase is
compared against: one Nlongkak view per landmark plus one landmark view for
each of the other eight packs. Each entry stores the pack id, `worldVersion`,
manifest `contentHash`, the matched OSM feature, WGS84, derived game
coordinates, camera framing, quality tier, game minute, weather, viewport, DPR
and which overlays are hidden.

Anchors are real pack features — OSM POIs, OSM road centrelines, an OSM water
polygon, an OSM building footprint, plus one deterministic prop placement (the
Nlongkak compound gate, which has no OSM feature and is flagged as such).
WGS84 is derived **from** the pack coordinate through `WorldTransform`
(EPSG:32632 + the pack origin), never surveyed, and the legacy gameplay `pos`
values in `src/data/places.ts` are not used as anchors.

### Commands

```sh
# Regenerate the manifest from the committed packs
NODE_OPTIONS='--import ./scripts/test-register.mjs' node scripts/visual-baseline.mjs

# Serve the harness (any port; the preview channel needs the port you expose)
npm run dev -- --port 3000
#   http://127.0.0.1:3000/review/visual-capture.html?entry=nlongkak-roundabout
#   http://127.0.0.1:3000/review/visual-capture.html?entry=nlongkak-market&quality=high
```

`?quality=low|mid|high` overrides the entry's tier. The page renders the real
`SkyAndWeather` component (production sun/sky/fog/hemisphere math and shadow
settings) and the real `buildTerrainGeometry`, `buildRoadGeometry`,
`buildBuildingGeometry`, `buildPropsGeometry`, `buildWaterGeometry` and
`buildWaterwaysGeometry` through the real pack loader, with the production
renderer settings mirrored from `GameCanvas.onCreated` (ACES filmic tone
mapping, exposure `1.04`, `PCFSoftShadowMap`).

The page exposes `window.__visualCapture` once rendered: resolved camera eye
and target, ground heights, pack/version/content hash, renderer string,
triangles, draw calls and loaded chunks. It sets no player state and adds no
teleport or debug UI to the game; the only store write is a clock/weather stub
so `SkyAndWeather` can read the requested minute.

### Capturing

Captures are committed under `review/captures/<entry-id>.png` with a
`<entry-id>.json` sidecar holding that same `window.__visualCapture` payload
plus `capturedAt` and `captureMethod`.

The runner is a Playwright loop driven from the chat's cloud browser
(`preview_playwright`), not a repo script, because this workspace has no local
Chromium. Per entry it sets a `1280 x 720` viewport, navigates to
`/review/visual-capture.html?entry=<id>`, waits for
`window.__visualCapture.ready === true`, screenshots, and writes the sidecar.
About 21 s per entry. To reproduce locally with a real browser, use the same
navigation and viewport and copy the returned payload into the sidecar.

### Known limitations

- The captures in `review/captures/` were taken through the chat's cloud
  browser, which reported `ANGLE (NVIDIA, NVIDIA GeForce RTX 5050 Laptop GPU,
  Direct3D11)` — a desktop GPU under ANGLE/D3D11. This is **hardware**
  rendering, unlike the earlier `Mesa llvmpipe` software evidence, but it is
  still not Android Chrome, a low-end phone or a named cultural review. Do not
  describe these frames as device acceptance.
- Renderer strings, culling and triangle counts differ between browsers, GPUs
  and viewports. Compare captures taken through the same path and viewport
  only; the sidecar records both.
- No contact sheet is composed yet; the 12 individual PNGs (about 2.3 MB) are
  committed instead.
- `boulevard-museum-parade` anchors on an OSM monument because the pack has no
  museum feature; the Museum itself has no OSM match in that pack. Treat the
  Boulevard view as the parade axis, not a museum façade.
- Shadows in these frames are the Phase 1 target: at 07:30 the shadowed
  façades and ground are visibly crushed. That is the defect, not a capture
  fault.

## Single-view world review (M8)

`m8-single-view.html` and `m8-single-view.ts` render production world geometry
in a standalone Three.js scene. They are review tooling, not part of the game
bundle.

Start the normal dev server and open the page with a `view` query parameter:

```sh
npm run dev -- --port 5174
# http://127.0.0.1:5174/review/m8-single-view.html?view=spawn-road
```

Supported views:

- `spawn-road`, `spawn-top`
- `compound`, `compound-top`, `compound-oblique`
- `balcony`
- `market`
- `parking`, `parking-top`
- `bridge`, `bridge-top`

The harness loads `public/world/v1` through the production `loadChunk` API and
uses `buildTerrainGeometry`, `buildRoadGeometry`, `buildBuildingGeometry` and
`buildPropsGeometry` at the `high` tier. It also uses the production
`roadsForChunk` clip so the evidence matches the game's cross-chunk road path.
The fixed camera positions target an actually placed compound gate, a parking
bay and the OSM bridge in the Nlongkak pack.

The page exposes `window.__m8SingleView` with the loaded chunks, rendered
triangle count and draw-call count. The screenshot runner used for review is
outside the repository; captured PNGs and JSON summaries live under the review
environment's `yaounde-probe/` directory.
