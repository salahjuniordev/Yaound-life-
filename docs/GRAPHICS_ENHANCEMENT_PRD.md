# Yaoundé Life — Graphics Enhancement PRD

Status: active implementation record.
Source: handoff prompt supplied on 2026-12-23.
This file keeps the requested graphics phases, guardrails and acceptance gates
together so each phase has a visible status and rollback note.

## Shared guardrails

Read first: `IMPLEMENTATION_PROGRESS.md`, `PERFORMANCE_BUDGETS.md`,
`M8_VISUAL_CULTURAL_REVIEW.md`, `DEVICE_ACCEPTANCE.md`,
`BUILDING_GENERATION.md`, `GEOGRAPHIC_DATA_SOURCES.md`,
`LICENSING_AND_ATTRIBUTION.md`, `CHUNK_FORMAT.md`, `WORLD_MANIFEST_SPEC.md`,
`src/render/geo/geometry.ts`, `src/render/geo/GeoScene.tsx`,
`src/render/geo/lodPolicy.ts`, `src/render/Sky.tsx`,
`src/render/GameCanvas.tsx`, `src/world/buildings.ts`,
`src/world/openBuildings.ts`, `src/data/districts.ts`, `src/data/places.ts`.

Baseline when this PRD started: `main` at `22a22cc` (graphics Phases 0–1 and
the earlier palette/accent pass were already committed; 283+ tests passed).
GeoScene is the active geographic renderer; LegacyScene/WorldMeshes is the
fallback. Nine world packs exist. All existing visual evidence is from
Chromium + Mesa/hardware ANGLE in the cloud VM; it is not Android Chrome,
hardware-phone or named cultural acceptance.

Invariants:

1. Preserve player movement, collision, spawning, NPC schedules/paths, saves,
   district IDs, place IDs, landmarkId strings, pack IDs and `worldVersion`.
2. Do not rename or remove gameplay places or landmarks. New visual IDs must be
   separate, stable and namespaced.
3. Renderer-only phases must not edit `public/world` packs, manifests, building
   IDs or save schemas.
4. Keep GeoScene active and the legacy fallback intact.
5. Keep facade, prop and detail geometry merged. No per-window, per-prop or
   per-detail draw calls. Prefer vertex colours and shared materials. Dispose
   geometry on chunk eviction.
6. Ground every placement with `heightAt`. Keep roads, pavements, spawn points
   and pedestrian paths clear. Add colliders only when an object should block,
   and test them.
7. No runtime network fetches, unlicensed imagery, scraping, Google
   Maps/Street View content or invented reference photos.
8. New data/assets need licence, attribution, source snapshot and provenance.
   Open Buildings needs a real licensed export; never fabricate or scrape it.
9. Do not touch `.env.local` or print secrets.
10. One retained concern per commit. Run `npm test`, `npm run typecheck`,
    `npm run build`, `npm run size` and `npm run world:validate` before each
    push. Never force-push or rewrite history.
11. If a licensed dataset, reference photo or reviewer input is missing, stop
    that phase and report. Do not invent data, names, photos or acceptance.
12. Update the relevant docs with exact measured evidence, remaining defects
    and rollback notes.

Working method: one change, verify, commit, move on. Capture before/after
evidence at fixed coordinates for every visual change. Keep low and mid tiers
conservative; expensive detail is high quality and near distance only. Report
commands, test counts, triangle/draw-call measurements, renderer string and
remaining risks.

## Phase status

| Phase | Status | Notes |
| --- | --- | --- |
| 0 — Baseline and fixed-coordinate capture harness | Done (earlier commit `a21e51f`) | `review/visual-baseline.json` + 12 packs/views, runner metadata, `review/README.md`; captures were hardware ANGLE/D3D11, not device acceptance. |
| 1 — Morning lighting | Done (earlier commit `ef838fa`) | `src/render/sun.ts` + `Sky.tsx`; 24 clear/rain before/after pairs at 06:30/07:30/08:30; geometry counts unchanged. |
| 2A — District façade palettes | Done (commit `fea7d57`) | `src/render/districtPalettes.ts`, provisional palettes for all nine district IDs, deterministic per-building sampling in merged meshes, tests in `test/districtPalettes.test.ts`. |
| 2B — Landmark massing | Done (commit `c6db887`) | `src/render/landmarks.ts`: one-to-one register for seven IDs; museum extends real OSM building `osm-a376559242`; other entries use existing OSM meshes or are explicitly skipped. `test/landmarks.test.ts`. |
| 3 — Roof, frontage and street-edge detail | Done (this round) | Capped merged roof/frontage/street-edge detail; measured high-tier Nlongkak +1.02% building / +12.19% prop triangles, 0 new draw calls, low tier unchanged. `test/detail.test.ts`. |
| 4 — Licensed Open Buildings and tagged heights | Blocked (contract hardened) | No licensed Open Buildings export or licence review exists. Importer now also requires a Google Open Buildings attribution and a pinned SHA-256 export digest, verified by `world:build`; fixture coverage expanded. Production ingestion stays disabled; do not fabricate data. |
| 5 — Named review and comparison evidence | Partially complete — named review blocked on human input | 18 fixed-coordinate before/after pairs for Phases 2–3 plus a museum landmark view are committed (`review/captures/graphics-phases/`), with a report/test and an intake/decision template (`docs/world-engine/GRAPHICS_REVIEW_EVIDENCE.md`). Named reviewer, photo permissions, human sign-off and device acceptance still need real people; none were invented. |

## Implementation record — 2026-12-23

Renderer-only changes landed on `main`; no world pack, manifest, building ID,
place ID, district ID, `worldVersion` or save schema changed.

- **Palettes (`fea7d57`).** `src/render/districtPalettes.ts` exports
  `DISTRICT_PALETTES` keyed by the nine `DistrictId` values, each with
  `status: 'provisional'`, wall/trim/roof/accent arrays and sign pairs.
  `sampleDistrictPalette` hashes the building id for deterministic sampling;
  `paletteForDistrict` returns `null` for unknown districts. `GeoScene` passes
  `pack.districtId` into `buildBuildingGeometry` (near, windows and far meshes),
  so merged vertex colours change without new geometry or draw calls.
- **Landmarks (`c6db887`).** `src/render/landmarks.ts` exports
  `LANDMARK_REGISTER` for `museum`, `febe_viewpoint`, `lac_path`,
  `nlongkak_roundabout`, `university_gate`, `mokolo_hall`, `boulevard_parade`.
  Anchors are pack OSM features; WGS84 is derived via `WorldTransform`.
  `museum` adds a portico, steps, entablature and sign band onto the real OSM
  Musée National footprint in boulevard `c_0_0`; the roundabout, lake and
  parade entries rely on existing OSM meshes; the three without a safe
  footprint are skipped and labelled `skipped_no_safe_match`.
- **Detail.** `ROOF_DETAIL_LIMITS`, `FRONTAGE_DETAIL_LIMITS` and
  `STREET_EDGE_LIMITS` are `0/4/8`, `0/4/8` and `0/8/16` per chunk for
  low/mid/high. Roof clutter and frontage details stay in the near building
  mesh; street-edge bins, bollards, planters, benches and a small lean-to
  kiosk stay in the props mesh with obstacle circles where they block. Every
  placement uses `heightAt`, existing building/road/prop clearance checks and
  deterministic hashes.
- **Measured Nlongkak geometry (production loader, 16 chunks).** High:
  1,149,444 building triangles (before detail 1,137,876, +1.02%) and 125,721
  prop triangles (before 112,065, +12.19%), 256 street-edge items. Mid:
  1,069,014 buildings (+0.59%), 71,627 props (+10.16%), 128 street-edge items.
  Low: 323,022 buildings, 26,710 props, 0 street-edge items (unchanged by the
  new caps). Draw calls are unchanged because all detail is merged. Regression
  thresholds: 1,210,000 buildings / 138,000 props.
- **Not completed (2026-12-23 pass).** Phase 4 stays blocked on a licensed Open
  Buildings export and licence review; production ingestion remains disabled.
  Phase 5 needs a named reviewer, photo permissions and human sign-off; no
  evidence was invented.

## Implementation record — 2026-12-24 close-out round

- **Bug fixes (`eb0600c`).** Baseboard/plinth shading now follows the effective
  palette wall; roof clutter is kept inside irregular footprints with item
  clearance; the kiosk front panel rotates with the kiosk; each bollard has its
  own collider. Museum frontage now sits on the local terrain height and picks
  the longest edge with a clear outward approach, so the portico is visible and
  not buried on the sloped site; covered by `test/landmarks.test.ts`.
- **Open Buildings contract (`f4afdd5`).** Attribution must contain "Google Open
  Buildings"; `exportSha256` is required (64 hex), checked by `world:build` and
  recorded in the source/manifest report. Malformed fixtures now cover a wrong
  field count and an out-of-range latitude. All nine configs still leave
  production ingestion disabled.
- **Phase 2–3 fixed-coordinate evidence.** `review/visual-graphics.json` (18
  entries), `review/visual-landmarks.json`, `scripts/visual-landmarks.mjs`,
  `scripts/visual-graphics.mjs`, `scripts/visual-graphics-report.mjs`,
  `review/captures/graphics-phases/` and `test/visual-graphics.test.ts`.
  Before is commit `22a22cc`; after is this round. Draw calls unchanged in all
  18 pairs, triangles +0.76% to +4.40%, all cameras/anchors equal, all frames
  1280x720. Museum high triangles 307,274 -> 314,348, median luma 48 -> 61.
- **Phase 5 templates.** `docs/world-engine/GRAPHICS_REVIEW_EVIDENCE.md` holds
  the reviewer intake, photo-permission fields, decision log and sign-off
  table; all stay empty/pending until a real named reviewer signs.
- **Still blocked.** Phase 4 needs a licensed export plus legal review before a
  pack rebuild with a `worldVersion` bump. Phase 5 needs a named local reviewer
  and a physical Android Chrome/device pass; the committed frames are desktop
  ANGLE/D3D11 hardware evidence, not device or cultural acceptance.

## Phase 0 — Baseline and fixed-coordinate capture harness

Scope: reproducible visual baseline only. Do not change lighting, palettes,
landmarks, geometry or packs.

Deliver: fixed-camera capture path using the production loader and production
geometry; for lighting captures also the production SkyAndWeather/GameCanvas
path; no player-facing teleport or debug UI; document any dev-only route.
Committed capture manifest `review/visual-baseline.json` recording pack id and
worldVersion/content hash, OSM feature id or named anchor, WGS84 lon/lat, game
x/z via WorldTransform, camera eye/target/roll/up/FOV, viewport, DPR, quality
tier, game minute, weather, hidden UI/crowd/vehicles, browser user agent and
GPU renderer string. Capture Nlongkak's four views plus one landmark view for
each other pack. Commit contact sheets and JSON sidecars where size allows; keep
raw captures outside the repo if needed. Add `review/README.md` commands,
Chromium flags and limitations. Verify no gameplay/runtime change with all
gates. If the production lighting path cannot render, label a geometry-only
baseline explicitly.

## Phase 1 — Morning lighting

Scope: morning lighting and shadow readability only. Do not change palettes,
landmarks, props or packs.

1. Reproduce at fixed views for 06:30, 07:30, 08:30, clear and rain, high tier,
   using the Phase 0 baseline.
2. Diagnose sun elevation/azimuth and directional intensity/colour, hemisphere
   fill, tone mapping/exposure, shadow map size/bias/normalBias/bounds,
   vertex colours/roughness, fog/LOD darkening; separate real causes from
   software-renderer artefacts.
3. Implement a documented approximation of a Yaoundé morning (~3.85°N): low
   warm sun with credible elevation/azimuth curve, strong cool sky fill and
   gentle ground bounce, believable shadow softness/contact, no crushed blacks
   or clipped highlights. Keep game-clock meaning, day length, weather states,
   quality tiers and high-only shadows. No expensive post-processing.
4. Prefer fill/colour balance over global exposure; show a highlight check if
   exposure changes.
5. Acceptance: at 07:30 shadowed façades show material colour/detail; sky,
   horizon, sun and fog agree; low/mid stable; high shadow cost bounded;
   triangles/draw calls unchanged; before/after captures use the same views
   and report the renderer string.
6. Unit test extracted solar/time functions and shadow settings where
   practical.
7. Commit only the lighting concern.

## Phase 2 — District palettes and landmark massing

Two commits: palettes first, landmarks second. Renderer-only; do not rebuild
world packs.

### A. District façade palettes

1. One palette module keyed by the nine stable district IDs. Each palette
   provides a constrained set of wall, trim, roof, accent and sign colours,
   plus `sourceStatus`: `provisional` or `reviewer-confirmed`.
2. Apply palettes as deterministic per-building sampling, not one flat colour
   per district. Preserve variation across a street.
3. Use merged, vertex-coloured meshes. No new draw calls, no pack rebuild, no
   building ID or save changes.
4. Until named reviewer references exist, mark palettes provisional. Do not
   claim cultural or visual accuracy.
5. Tests: every district has a palette, palettes are deterministic, unknown
   districts fall back safely.

### B. Landmark massing

1. A landmark register keyed by existing `landmarkId` values, covering the
   union of `src/data/districts.ts` `LANDMARKS` and `src/data/places.ts`
   `landmarkId`: `museum`, `febe_viewpoint`, `lac_path`,
   `nlongkak_roundabout`, `university_gate`, `mokolo_hall`,
   `boulevard_parade`.
2. Each entry records gameplay landmark id and district, matched OSM
   feature/name if any, WGS84 anchor and derived game position if sourced,
   footprint/massing source (OSM footprint, Open Buildings footprint or
   stylized reconstruction), render spec and LOD, provenance/status.
3. Prefer the real OSM footprint or named OSM feature as the base mass, then
   add bespoke roof/colonnade/gate/terrace/railing/signage detail. Do not
   duplicate an existing OSM building with a second landmark box.
4. If no safe OSM match exists, skip that landmark in that pack rather than
   placing it in the wrong location. Label any stylized fallback as such.
5. Place from WGS84 via WorldTransform or from pack OSM features. Do not treat
   legacy gameplay `pos` as a surveyed coordinate unless documented as a
   gameplay anchor.
6. Ground with `heightAt`. Keep clear of roads, pavements, building footprints,
   spawn points and pedestrian paths. Landmarks are visual-only unless a
   collider is added and tested.
7. Merge each landmark into at most one mesh per owning chunk. Far LOD is a
   silhouette, not full detail. No per-column/railing/sign draw calls.
8. Tests: one-to-one mapping between register IDs and gameplay landmark IDs,
   no duplicates/missing IDs, finite non-empty geometry, no road/building
   intersection at the anchor, deterministic output, draw-call and triangle
   caps, all nine packs load/validate.
9. Capture fixed-coordinate before/after views for each landmark. Record what
   is sourced and what is stylized.

## Phase 3 — Capped roof, frontage and street-edge detail

Scope: near-detail only. Preserve merged geometry and streaming budgets.

Add in value order: (1) roof clutter — water tanks, stair bulkheads, satellite
dishes, antennas, roof patches, parapets, laundry lines; (2) walls, gates and
balconies — wall caps, pilasters, gate leaves, rails, AC units, planters,
better balcony openings; (3) informal extensions — lean-to kiosks, container
stalls, sheds, canopies, small workshops, attached frontage; (4) street-edge
detail — stoops, steps, bins, bollards, benches, street-name plates, planters,
low fences, laundry, potted plants.

Rules: ordinary, respectful urban detail; no caricature, invented brand names
or poverty-tourism imagery. Every object deterministic from building/chunk ID
and capped per chunk and tier. Low none/minimal; mid small caps; high full caps.
Keep everything in existing merged near meshes or at most one extra merged mesh
per chunk. No new materials/textures unless measured and justified. Minimum
clearance from carriageway, pavement, building footprints, spawn points and
pedestrian paths. Ground with `heightAt`; no floating/underground objects. Add
colliders only for objects that should block; register in the existing obstacle
path and test NPC/crowd/player collision. Budget gate: no more than +10%
high-tier building triangles and +20% props over the Phase 0 baseline, and no
more than +1 draw call per chunk; lower caps if exceeded; update tests with
measured thresholds. Tests for caps, determinism, clearance, finite geometry,
NPC placement and all-pack loading. Capture high and mid before/after views.
Low stays unchanged except explicitly intended minimal accents. Commit roof
detail, frontage detail and street-edge detail separately if the diff is large.

Reference points: high-tier static Nlongkak is about 640,576 building
triangles, 102,550 prop triangles and 157,182 road triangles; the live software
frame reported about 769,131 triangles and 94 draw calls. Treat as regression
references, not device targets.

## Phase 4 — Licensed Open Buildings and tagged heights

Do not start without a real licensed export and a licence review. Open
Buildings provides footprints, not heights; heights must come from OSM tags or
documented inference.

Preconditions: pinned licensed export with licence, snapshot date, attribution
and checksum; confirmation that redistribution is allowed and how it interacts
with the existing OSM ODbL obligations. If absent, stop. Do not scrape, mirror
or substitute another dataset.

Implementation when unblocked: per-district config only for packs that use the
export; preserve OSM as authoritative and deduplicate; Open Buildings-only
footprints get inferred height/floors and `heightStatus=inferred` unless a
documented spatial rule, confidence and provenance exist for a tagged height;
preserve sourceId, sourceVersion, licence, attribution, confidence and
row/provenance on every imported footprint; rebuild only affected packs with an
explicit `worldVersion` bump, update registry/service-worker caches/manifest
sources/`licenses.json`/attribution; keep old pack loading and rollback
possible; saves stay compatible and place/district IDs do not change; measure
asset size, building counts, triangles and draw calls before/after; tests for
config/licence validation, OSM deduplication, height provenance, generated
pack validation, old-pack loading compatibility and no gameplay ID changes;
update the test that asserts production ingestion is disabled so it asserts
the intended licensed packs are enabled and all others remain disabled (do not
delete the guard); if export is absent, verify fixture coverage and document
acquisition/checksum/ingestion, leaving production disabled. World assets are
about 17.8 MB raw / 3.24 MB gzip; measure before accepting growth.

## Phase 5 — Named review and comparison evidence

Evidence gate, not a feature phase. Collect and apply human evidence; do not
invent it.

Reference intake: reviewer name only with consent, date, district, WGS84
location, viewing direction, time, weather, what was reviewed, redactions.
Record photo permission/licence; do not commit photos without permission; use
metadata plus a private link where necessary. No AI-generated reference photos
and no invented reviewer names.

Comparison captures: use the Phase 0 manifest and the same camera, time,
weather, quality and pack version for each before/after pair. Cover lighting,
palettes/landmarks, detail and Open Buildings if used. Side-by-side contact
sheets plus JSON metadata and renderer string. Label all Chromium/Mesa captures
as software-only.

Apply review: revise palettes, landmark massing and detail only where the
reference supports it. Keep a decision log (accepted/rejected/unresolved and
why). Do not claim cultural accuracy without a named reviewer's sign-off.

Update `M8_VISUAL_CULTURAL_REVIEW.md`, `DEVICE_ACCEPTANCE.md`,
`IMPLEMENTATION_PROGRESS.md`, `PERFORMANCE_BUDGETS.md`,
`LICENSING_AND_ATTRIBUTION.md`, `IMPLEMENTATION_CHECKLIST.md`.

Final report: exact files/commits, tests/build results, triangle/draw-call
measurements per tier, what is sourced/inferred/stylized, remaining defects and
performance risks, rollback path, explicit statement of what is unverified.

## Fixed capture matrix

Use WGS84 as the real-world key; derive game coordinates through
WorldTransform. Do not use legacy gameplay coordinates as surveyed positions.

| Pack | Minimum fixed views | Anchor source |
| --- | --- | --- |
| Nlongkak | roundabout, compound gate, balcony, market | OSM roundabout; osm-a387926624; osm-a387924672; Nkol Eton market |
| Mvog-Mbi | main junction, residential compound, pitch | OSM junction/POIs; placed compound; pitch |
| Mokolo | market hall, wholesale street | OSM marketplace/market-hall feature |
| Ngoa-Ekelle | university gate, campus road | OSM university gate/POI |
| Bastos | ministry/hotel approach, hillside street | OSM named POIs; hillside road |
| Boulevard | museum/parade, boulevard axis | OSM museum/parade feature |
| Lac Municipal | lake path, cafe/shore | OSM lake path/POI |
| Mvan | transport hub, workshop street | OSM station/junction |
| Mont Fébé | viewpoint, trailhead/hotel | OSM viewpoint/trailhead |

Each capture entry records pack, view, osmFeature, wgs84, game, camera
(eye/target/fov), quality, minute, weather, viewport, dpr, hidden overlays and
renderer string. If a pack has no matching OSM feature for a landmark, record it
as absent rather than forcing a location.

## Recommended commit order

1. `docs/review: add fixed-coordinate visual baseline and capture harness` — done (`a21e51f`).
2. `feat(render): improve morning sun, sky fill and shadow readability` — done (`ef838fa`).
3. `feat(render): add provisional district façade palettes` — this PRD pass.
4. `feat(render): add sourced landmark massing with LODs` — this PRD pass.
5. `feat(render): add capped roof and frontage detail` — this PRD pass.
6. `feat(render): add capped street-edge and informal frontage detail` — this PRD pass.
7. `feat(world): ingest licensed Open Buildings with height provenance` — blocked: no licensed export (contract hardened in `f4afdd5`).
8. `docs: add named review evidence and fixed-coordinate comparisons` — fixed-coordinate comparisons done; named review blocked on human input (`docs/world-engine/GRAPHICS_REVIEW_EVIDENCE.md`).

Discipline: renderer-only phases must not regenerate packs, and Open Buildings
must not be faked to make visuals look more complete.
