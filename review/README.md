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
- Shadows in these frames are the Phase 0/Phase 1 defect record: at 07:30 the
  shadowed façades and ground are visibly crushed. Phase 1 measures the same
  views before and after the lighting change under `captures/morning/`.

## Morning lighting (graphics phase 1)

Phase 1 replaces the placeholder sun with a latitude-based solar position and a
sky-fill term, in `src/render/sun.ts` (pure, unit-tested) and
`src/render/Sky.tsx` (applies it). No geometry, material, pack, manifest,
collider, spawn, schedule or save is touched; only the light and sky colours
change.

### What was wrong

Measured at 07:30 clear, before the change, on the fixed Phase 0 cameras:

- The sun was at ~41° elevation. The old model put it on a 24-hour circle
  (`angle = minute / 1440 * 2π - π/2`) with a fixed `+z` offset, which is a
  temperate-morning sun. Yaoundé (3.85°N) is at ~22.5° at 07:30.
- Only the hemisphere light lit a surface facing away from the sun, at
  intensity `0.26 + day * 0.52` against a sun of `0.12 + day * 0.95`. Under
  Lambert + ACES that is a ~7:1 sun:fill ratio, and shadowed façades fell to a
  few percent of display luminance — dark olive, no material colour.
- The sun was `#fff2dd` for almost the whole day; warmth came from a
  minute-based dawn band that had already passed by 07:30.

### What it does now

- `solarPosition(minute)` at 3.85°N, declination 0 (equinox, the neutral choice
  for a game with a clock but no calendar). Solar elevation is 7.5° at 06:30,
  22.5° at 07:30, 37.4° at 08:30, and >85° at noon; azimuth is ~90° at 07:30,
  i.e. due east, matching a tropical morning. At this latitude the real 07:30
  elevation varies only 20.1°–23.2° across the year, so the fixed-declination
  approximation is within ±1.6°.
- Compass bearings are mapped to game axes through `+x` east / `+z` south
  (`projectedToGame` uses `z = -(north - origin.north)`).
- Sun colour warms to `#ffab63` near the horizon and cools to `#fff4e4`; the
  warm horizon band is now derived from elevation, not from the clock.
- Sky fill has its own ramp that saturates at ~14° elevation, because at 06:30
  the sun is low but the whole sky is already bright. Sun:fill is held near 2:1
  at 07:30 instead of 7:1, and the fill colour is a blue-sky/warm-ground mix
  rather than the fog colour.
- Fog colour follows the sky bottom as before; fog distances, the shadow map
  (1024², bias `-0.00022`, normalBias `0.028`, ±110 ortho, far 320) and the
  renderer's ACES/exposure `1.04` are unchanged.

### Measured evidence

`captures/morning/summary.md` is generated by
`node scripts/visual-morning-report.mjs` from the committed sidecars. It covers
the four Nlongkak views at 06:30, 07:30 and 08:30, in clear and rain (24
before/after pairs, 1280x720, high tier, same cameras).

All 24 pairs kept identical triangle and draw-call counts; the only difference
between a before and an after frame is lighting. Highlights at 07:30 clear:

| view | median luma (0–255) | crushed pixels (< 8/255) |
| --- | --- | --- |
| roundabout | 39 → 78 | 0.73% → 0.26% |
| compound-gate | 35 → 70 | 6.13% → 3.84% |
| balcony | 24 → 47 | 6.39% → 0.08% |
| market | 40 → 77 | 0.53% → 0.13% |

Across the four views, the mean crushed share at 07:30 clear went from 3.4% to
1.1%, and no frame clips more than 0.7% of its pixels. The 06:30 frames are not
darker than before either: the roundabout median rose 21 → 32 and its crushed
share 4.9% → 0.5%, with a warm eastern horizon that the old model could not
produce.

### Reproducing

```sh
# Morning matrix manifest (derived from the fixed baseline; no new anchors)
node scripts/visual-morning.mjs

# Harness supports explicit clock/weather overrides as well as the manifest
npm run dev -- --port 3000
#   /review/visual-capture.html?entry=nlongkak-roundabout-0730-clear
#   /review/visual-capture.html?entry=nlongkak-market&minute=390&weather=rain

# Before/after table from the committed sidecars
node scripts/visual-morning-report.mjs
```

Each capture also records `frame`: luminance percentiles over the framebuffer
plus the crushed and clipped pixel shares, so a lighting change is compared by
numbers as well as by image.

### Rollback

Phase 1 is two files plus a test: `git revert <phase-1 commit>` restores the old
sky. If the revert is not wanted, check out the previous sky at the Phase 0 tag
and delete the new module:

```sh
git checkout a21e51f -- src/render/Sky.tsx
rm src/render/sun.ts test/sun.test.ts
```

Nothing else consumes `sun.ts`, so no other module needs a matching change.
The captures under `captures/morning/` are evidence, not inputs.

### Known limitations

- Solar time is the game clock: no equation of time, longitude correction,
  season or cloud scattering model. It is an approximation and is documented
  as one.
- The shadow map is unchanged, so long, low-sun shadows still alias at 1024².
  Phase 1 fixes exposure and fill, not shadow filtering.
- The sky shader's sun disc saturates to white near the horizon; the halo is
  intentionally clipped.
- Rain adds one draw call for the rain points (present before Phase 1 too), and
  rain frames are dimmer by design: overcast scatters the sun away.
- These are hardware-GPU ANGLE/D3D11 frames from the chat cloud browser. They
  are not Android Chrome, not a low-end phone and not the named cultural
  review, which remains Phase 5.

## Palette and landmark pass (graphics phase 2)

Phase 2 centralises the renderer's accent colours into `src/render/palettes.ts`
and applies them to the merged geometry: roundabout island/ring, balcony rail,
market/vendor fabric, awnings, shop boards, water surfaces (lake, waterways,
interior props) and the minimap lake overlay. The module exposes only the
accent constants that the renderer consumes; no per-landmark registry is kept,
to avoid dead complexity. No geometry, pack, manifest, building id, collider,
spawn, schedule or save is touched; triangle and draw-call counts are identical
in every before/after pair.

### Measured evidence

`captures/palettes/summary.md` is generated by
`node scripts/visual-palettes-report.mjs` from the committed sidecars. It
covers all 12 baseline anchors at 07:30 in clear and rain (24 before/after
pairs, 1280x720, high tier, same cameras). Geometry check: no entry changed
its triangle or draw-call count.

### Reproducing

```sh
node scripts/visual-palettes.mjs
npm run dev -- --port 3000
#   /review/visual-capture.html?entry=nlongkak-roundabout-palette-clear
node scripts/visual-palettes-report.mjs
```

### CI visual regression check

The committed sidecars are guarded by an automated check that runs in `npm test`
(`test/visual-palettes-regression.test.ts`) and as `npm run visual:check`:

```sh
npm run visual:check            # validate committed evidence
npm run visual:check -- --capture  # re-render via Playwright and compare to goldens
```

The default mode needs no browser: it verifies every matrix entry has both
before/after sidecars and PNGs, that triangle and draw-call counts are
identical before/after, that frame metrics are finite and well-ordered, and
that `summary.md` is up to date. With `--capture` (and `VISUAL_BASE_URL`
pointing at a running dev server, plus `playwright` installed) it re-renders
the current code and compares luma metrics to the committed goldens within a
5% tolerance, failing on drift. Full re-capture of both phases still requires
the cloud-browser procedure in `scripts/capture-morning.mjs`.

### Rollback

Phase 2 is the new module plus edits to four renderer files. Revert with:

```sh
git revert <phase-2 commit>
```

or manually:

```sh
git checkout <phase-1 commit> -- src/render/geo/geometry.ts src/render/worldGeometry.ts src/render/interiorProps.ts review/visual-capture.tsx
rm src/render/palettes.ts test/palettes.test.ts
```

Nothing else consumes `palettes.ts` except the geometry builders and the test,
so no other module needs a matching change. The captures under
`captures/palettes/` are evidence, not inputs.

### Known limitations

- Colours are authored constants only: no reference photos or named reviewers
  are used (those remain Phase 5).
- Open Buildings ingestion (Phase 4) is blocked on a licensed export.
- Captures are hardware-GPU ANGLE/D3D11 frames from the chat cloud browser,
  not Android Chrome, a low-end phone or a named cultural review.

## Night lighting (graphics phase 3)

Phase 3 completes the time-of-day model: cool moonlight sun colour/intensity
below the horizon, a moon disc + halo in the sky shader, warm horizon dusk that
peaks at the horizon (so nights stay cool rather than dusk-tinted), and a
cooler night sky/fog. Window glass stays the daytime-correct cool blue-grey;
true emissive window glow at night is left as a follow-up (geometry is merged
and static, so it cannot be time-dependent without rebuilding chunks).

### Measured evidence

`review/captures/night/` holds 8 after captures (4 Nlongkak views at 21:00,
clear and rain, 1280x720, high tier, same cameras). All 8 are very dark by
design (median luma 0–1, crushed 0.65–1.0); the lamps and moon disc are the
intended local/celestial light sources. Geometry (triangles, draw calls)
unchanged from the daytime captures.

### Reproducing

```sh
npm run dev -- --port 3000
#   /review/visual-capture.html?entry=nlongkak-roundabout-2100-clear
```

### Known limitations

- Night is lit only by the global hemisphere + moonlight sun; lamps and windows
  are not emissive, so they do not cast light. Emissive materials or point
  lights would be needed for true night readability (follow-up).
- Captures are hardware-GPU ANGLE/D3D11 frames from the chat cloud browser.

## District palettes, landmark register and capped detail (graphics phases 2–3, 2026-12-23)

Renderer-only additions on `main`:

- `src/render/districtPalettes.ts` supplies provisional per-district wall/trim/
  roof/accent/sign colours; `GeoScene` passes `pack.districtId` to the merged
  building geometry so each building samples deterministically.
- `src/render/landmarks.ts` is the one-to-one landmark register for the seven
  gameplay `landmarkId` values. `museum` adds a portico/steps/entablature/sign
  band to real OSM building `osm-a376559242`; three entries use existing OSM
  meshes and three are explicitly skipped for lack of a safe footprint.
- Capped roof clutter, frontage cornice/pilasters/AC and street-edge bins,
  bollards, planters, benches and lean-to kiosks are merged into the existing
  building/prop meshes. Caps are 0/4/8, 0/4/8 and 0/8/16 per chunk.

High-tier Nlongkak geometry moved from 1,137,876 to 1,149,444 building triangles
(+1.02%) and from 112,065 to 125,721 prop triangles (+12.19%), with 0 added
merges/draw calls. Low tier adds none of the new detail.

### Fixed-coordinate before/after evidence (2026-12-24)

`review/captures/graphics-phases/` now holds 18 before/after pairs (36 PNGs,
36 JSON sidecars and `summary.md`) at 1280x720, 07:30 clear, same cameras and
pack content hashes. Before is commit `22a22cc`; after is the Phase 2A/2B/3
renderer. The matrix `review/visual-graphics.json` covers all 12 fixed anchors
at high tier, four Nlongkak mid-tier views and the museum landmark view at high
and mid.

The museum view (`boulevard-museum-facade`) uses
`review/visual-landmarks.json`: its camera targets the middle of the museum's
longest **clear** frontage edge, chosen at runtime so a neighbouring building
cannot hide the portico. The other six landmark register entries add no
geometry; their anchors map to the existing baseline views: `febe_viewpoint`
-> `mont-febe-viewpoint`, `lac_path` -> `lac-municipal-shore`,
`nlongkak_roundabout` -> `nlongkak-roundabout`, `university_gate` ->
`ngoa-ekelle-university-gate`, `mokolo_hall` -> `mokolo-market-hall` and
`boulevard_parade` -> `boulevard-museum-parade`.

Measured across the 18 pairs: draw calls unchanged in every entry, triangles
+0.76% to +4.40%, all cameras and anchors equal, all frames 1280x720. Museum
high triangles 307,274 -> 314,348 and median luma 48 -> 61 (portico no longer
buried). `test/visual-graphics.test.ts` checks completeness, geometry/camera
invariance and summary freshness.

```sh
node scripts/visual-landmarks.mjs
node scripts/visual-graphics.mjs
# before: temporary worktree at 22a22cc, same harness/manifests, serve port 3000
npm run dev -- --port 3000
node scripts/visual-graphics-report.mjs
NODE_OPTIONS='--import ./scripts/test-register.mjs' node --test test/visual-graphics.test.ts
```

These are desktop ANGLE/D3D11 frames from the chat cloud browser, not Android
Chrome, a low-end phone or named cultural acceptance. Named review remains
Phase 5 and is tracked in `docs/world-engine/GRAPHICS_REVIEW_EVIDENCE.md`.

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
