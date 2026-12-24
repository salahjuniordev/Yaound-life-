# Remaining World-Engine Work

Last updated: 2026-12-04

Status: **M0–M7 complete; M8 partial; nine geographic packs registered
(Nlongkak, Mvog-Mbi, Mokolo, Bastos, Ngoa-Ekelle, Boulevard du 20 Mai, Lac
Municipal, Mvan and Mont Febe) with Phase 5 district coverage complete. All
nine districts now meet the automated four-place/two-job/taxi/activity parity
checks, including the Mvan transport-hub close-out.** The
master brief defines no M9. A headless Chromium + Mesa software-browser pass
now covers the Nlongkak quality tiers and the non-active offline
download/cancel/remove/reload flow. Physical Android, hardware-GPU, remaining
pack visual and named cultural checks remain unverified. The remaining active
build work is acceptance evidence, any future content polish, and the blocked
Open Buildings production import. Nothing in this document is a claim that an
unperformed check has passed.

## M8 acceptance work — status

These were the live-review/device/culture items parked while the remaining
master-brief build audit proceeded. The automated software-browser checks have
now run. The recorded hardware and cultural gaps still prevent an M8-complete
claim.

1. **Done 2026-11-16 — single-view WebGL frames.** A committed harness at
   `review/m8-single-view.html` / `review/m8-single-view.ts` renders the
   production loader and geometry in real Three.js/WebGL under Chromium + Mesa
   llvmpipe Vulkan. Frames cover the compound gate and top, balcony, market,
   bridge top, parking and spawn ground/top. The multi-view harness is
   superseded; it is not used as compound/balcony proof.
2. **Resolved 2026-11-16 — live findings.**
   - The grassy spawn was a real renderer/data-ownership defect: cross-chunk
     roads were missing or sampled against the wrong heightfield. The renderer
     now clips the global road network per chunk, rebuilds it against the local
     terrain, and subdivides long/wide road surfaces. The live spawn now shows
     asphalt, markings and pavements.
   - The near-black compound approach was camera framing under a neighbouring
     roof, not a gate material/LOD defect. A controlled production-geometry
     frame and a live-app frame at the actual placed gate show the dark-green
     leaf and pale rails; no gate material change was made.
3. **Done 2026-11-16 — verification and documentation.** `npm run typecheck`,
   217/217 tests, build, size budgets and `world:validate` pass. Production
   geometry is 640,576 building + 102,550 prop + 157,182 road triangles at high
   quality. `M8_VISUAL_CULTURAL_REVIEW.md` records the frames, root causes and
   limits. The world pack, gameplay IDs and saves were not changed.
4. **Done 2026-12-04 — software-browser acceptance pass.** Production build
   `d032ec237597` booted Nlongkak in headless Chromium + Mesa llvmpipe Vulkan
   at a `411 x 760` mobile viewport. Low/mid/high settled at 191,348 /
   565,233 / 769,131 triangles and 86 / 88 / 94 draw calls, about 4–5 FPS under
   CPU software rendering. The non-active Bastos pack was partially downloaded
   and cancelled, fully downloaded, removed without cache resurrection,
   redownloaded, then reloaded online and offline after the app server stopped.
   Two removal bugs were fixed. Details and limits are in
   `DEVICE_ACCEPTANCE.md`.
5. **Deferred — external hardware/cultural gates.** Actual Android Chrome on
   the SM-A716U: screenshots, input, real-device low/mid/high FPS, installation,
   persistent-storage prompt, Settings download/cancel/remove and offline
   reload on hardware. Named local Cameroonian cultural review of gates,
   balconies, market dressing, vendor tables, signage, vehicles and bridge
   parapets. The software captures also show very deep early-morning building
   shadows; this needs human visual triage. Use `DEVICE_ACCEPTANCE.md` and the
   debug overlay's copy-diagnostics action for the evidence. Do not claim these
   done.

The Mesa run is real WebGL evidence, but it is **not** Android Chrome,
hardware-GPU or real-device performance evidence.

## What remains to be built from the master brief

### M8 — Visual, cultural, legal and performance hardening

The master brief's M8 hardening scope is implemented, including the last
explicit missing asset category:

| M8 item | State | Evidence / limitation |
| --- | --- | --- |
| Environmental assets | Built | Pavements, drainage, utility poles/cables, street signs, streetlights, vegetation |
| Local architecture | Built | Painted concrete walls, gabled/corrugated roofs, shop fronts, awnings, compound walls/gates, balconies |
| Vegetation | Built | Bounded tropical trees, palms, bushes and terrain grass |
| Vehicles | Built | Taxis, private cars, minibuses, trucks and motos |
| Signs | Built | Painted shop boards, blade signs, street-name boards |
| Market details | Built | Market clusters, stalls, produce mats, boards, vendor umbrellas and display tables |
| Pedestrians | Integrated | Existing instanced crowd/LOD mapped onto the geographic world |
| Lighting | Built | Day/night lighting and streetlight geometry; real-device frame rate unmeasured |
| Visual variety | Built | Deterministic archetypes, colours, signs, traffic and props |
| Mobile optimization | Budgeted, not device-verified | Size/triangle caps pass; Android FPS and draw-call targets remain unmeasured |
| Data attribution | Built | In-app attribution, `licenses.json`, in-pack provenance |
| Licensing documentation | Built | `LICENSING_AND_ATTRIBUTION.md`, source-specific obligations |
| Feature flags and rollback | Built | Geographic world flag, per-district packs/legacy fallback and Settings control |
| Parking areas / roadside transport | Built 2026-11-16 | 18 bays and 36 parked vehicles after the road correction; single-view WebGL parking frame reviewed; device appearance untested |

M8 is still **partial** because the hardware-device, remaining-pack visual and
cultural acceptance gates are not complete. See
`M8_VISUAL_CULTURAL_REVIEW.md`. The software-browser checks passed; they do not
replace hardware or human review.

The renderer now clips the global road network per chunk instead of trusting
the pack's midpoint ownership. This fixed the missing/buried spawn road and
also gave props and compound gates the same local road set the player can see.
It is a renderer-only correction: the pack, road IDs, gameplay collision and
saves are unchanged.

### Open Buildings ingestion

Google Open Buildings V3 is still **not ingested**. No licensed local export is
present, and the brief forbids fabricating production footprints to hide that
gap. The current packs contain no Open Buildings geometry and remain built from
OSM plus Copernicus DEM only.

The optional importer contract is now implemented:

- `src/world/openBuildings.ts` validates the explicit
  source/licence/Google-attribution/SHA-256 config, parses Open Buildings V3
  CSV/WKT, filters confidence/area/bounds,
  deduplicates against OSM and other detections, and emits provenance-bearing
  candidates.
- `scripts/world-build.mjs` runs the importer only when the area config contains
  `openBuildings.enabled: true`; otherwise it is a no-op. OSM buildings are
  collected first and Open Buildings candidates are only appended for gaps.
  OSM geometry is never replaced.
- `test/openBuildings.test.ts` covers the contract with synthetic fixtures in
  `test/fixtures/`; no synthetic footprint is production data.
- `metadata/build-report.json` records enabled-import statistics and rejection
  examples. `licenses.json` and manifest sources switch to the selected
  dual-licence attribution when an import is enabled.

This cannot produce production footprints until a licensed export exists.
A future real import still needs a rebuilt pack, `world:validate`, visual review
and licence review. The current `worldVersion` and save format must not change
solely because the importer contract exists.

### Phase 5 — Geographic city expansion

All nine gameplay districts are now geographic. Nlongkak, Mvog-Mbi, Mokolo,
Bastos, Ngoa-Ekelle, Boulevard du 20 Mai, Lac Municipal, Mvan and Mont Febe each
have a registered pack. The legacy procedural world remains an explicit fallback,
not the default for any district with a valid pack.

The multi-pack infrastructure is implemented without changing gameplay district
IDs or the save format:

1. **Area build configuration and reproducible extraction.** Each district has
   an explicit config under `data/geodata/config/`. The `world:acquire` script
   takes an area config, derives its bbox and DEM window, and runs
   `world:build`; the raw OSM/DEM inputs remain pinned and gitignored. Mvog-Mbi
   used OSM relation `3093787`; Mokolo used `2758122`; Bastos uses `3096136` as
   a reference for a central slice; Mvan uses `3092564`; Ngoa-Ekelle uses way
   `583759448`; Boulevard du 20 Mai uses node `6310721515`; Mont Febe uses node
   `2370598711`; and Lac Municipal uses a shoreline-derived anchor recorded as
   `way/1054466544+shore`. All use the same 2026-10-30 OSM/Copernicus inputs.
2. **Registry/selector.** `public/world/registry.json` maps gameplay district IDs
   to versioned packs. `src/world/registry.ts` validates unique districts, safe
   site-relative `basePath`s, version tokens and manifest-format compatibility,
   and provides a built-in nine-pack fallback if the registry request fails.
3. **Loader and offline support.** `loadWorldRegistry` and `loadManifest` check
   the registered `worldVersion` and `area.id`. Settings selects among
   compatible registered packs, downloads each separately and removes only the
   selected pack; cleanup preserves every registered version. Nlongkak and
   Mvog-Mbi have `precacheOnInstall: true`; the other seven packs are on-demand.
4. **Adapter and gameplay mapping.** `src/render/geo/adapter.ts` derives its
   district, anchor, place filter, `districtAt` and position mapping from the
   loaded manifest/`WorldDistrictAnchor`. A non-Nlongkak adapter test and
   runtime-loader, chunk and default-spawn checks over every registered pack
   cover the path.
5. **Save compatibility.** `test/registry.test.ts` round-trips saves for a
   geographic and a legacy district without changing district IDs or save
   format.
6. **Per-area review.** Automated pack/runtime/geometry review now covers all
   nine packs. Production visual, Android/device/offline/Settings and named
   cultural review remain unperformed for every pack; only Nlongkak has the
   internal renderer-only and Chromium + Mesa WebGL review.
7. **Gameplay content parity.** Boulevard du 20 Mai, Lac Municipal and Mont
   Febe have designed places, jobs and scheduled NPCs mapped near real roads:
   an events office, museum cafe and corner kiosk; a lakeside cafe, snack kiosk
   and garden steps; and a guesthouse, trailhead and viewpoint kiosk. Mvan now
   adds a freight office, junction grill and produce stall, plus garage-assistant
   and freight-clerk jobs, around its transport hub and workshop. Mokolo gained
   a wholesale assistant and Ngoa-Ekelle a library assistant, and the automated
   parity test now covers all nine districts. All are fictional gameplay
   locations, not claims about real businesses or addresses.

Remaining Phase 5 work:

- no further district pack is currently pending; future areas should still be
  built one coherent pack at a time;
- keep automated manifest/runtime/chunk/spawn validation and size budgets green
  for every pack;
- record visual/device/offline/cultural evidence later, when browser and local
  review work is resumed, before claiming any area device-playable;
- keep the legacy procedural fallback available for missing or invalid packs.

Do not regenerate packs without a reason. Keep the existing nine `worldVersion`s
unchanged unless their inputs or format are rebuilt and revalidated.

## Not build work

These require hardware, people or external accounts and cannot be closed by
code alone:

- actual Android Chrome input/screenshots and real-device performance;
- Settings download/cancel/remove and a real offline reload on device;
- named local Cameroonian cultural review;
- Cloudflare/Sentry/PostHog production deployment and email/SMTP setup;
- real playtest acceptance criteria (50-player crash rate, local first-day
  playtest).

## Already complete

- M0–M7 and their documented gates.
- Real Nlongkak pack: 426 roads, 8,085 buildings, 409 POIs, 2 water polygons,
  35 waterway lines.
- Real Mvog-Mbi pack: 224 roads, 2,659 buildings, 89 POIs, 5 water polygons,
  18 waterway lines; runtime loader, all 9 chunks and default-spawn clearance
  validated.
- Real Mokolo pack: 100 roads, 1,989 buildings, 38 POIs, 1 water polygon, 15
  waterway lines; runtime loader, all 6 chunks and default-spawn clearance
  validated; registered for on-demand download.
- Real Bastos pack: 170 roads, 2,270 buildings, 352 POIs, 11 waterway lines;
  runtime loader, all 9 chunks and default-spawn clearance validated;
  registered for on-demand download.
- Real Ngoa-Ekelle pack: 198 roads, 2,862 buildings, 723 POIs, 25 water
  polygons, 50 waterway lines; 9 chunks; on-demand.
- Real Boulevard du 20 Mai pack: 229 roads, 467 buildings, 250 POIs, 17 water
  polygons, 7 waterway lines; 4 chunks (2 × 2); on-demand.
- Real Lac Municipal pack: 208 roads, 743 buildings, 124 POIs, 5 water polygons,
  7 waterway lines; 9 chunks; shoreline gameplay anchor; on-demand.
- Real Mvan pack: 102 roads, 1,539 buildings, 20 POIs, 1 water polygon, 29
  waterway lines; 9 chunks; on-demand.
- Real Mont Febe pack: 91 roads, 492 buildings, 12 POIs, 0 water polygons, 2
  waterway lines; 9 chunks; on-demand.
- Offline packaging, registry-driven service-worker lifecycle, app-shell
  precache, pack download UI and multi-pack cache cleanup with automated tests.
- Phase 5 multi-pack infrastructure: district-keyed registry, manifest/version
  validation, generic adapter, path-aware service-worker caching and save
  compatibility tests. All nine district packs are registered.
- Gameplay content parity for Boulevard du 20 Mai, Lac Municipal and Mont Febe:
  nine designed places, six jobs and three scheduled NPCs, with place-activity
  integrity and district-coverage tests.
- M8 geometry implementation, attribution/licensing, feature flag/rollback and
  size budgets.
- Current verification (2026-12-04): typecheck pass, 283/283 tests, production
  build pass, all size budgets pass — JS 594,268 B gzip, first load 604,864 B,
  world assets 17,805,627 B raw / 3,241,290 B gzip across 509 files — and
  `world:validate` passes for all nine packs.
- Renderer-only visual review and internal cultural plausibility review.
- Live-app Chromium + Mesa software WebGL captures at Nlongkak for low/mid/high
  quality, the market and the full non-active offline flow. No equivalent
  hardware/device review exists yet for the other eight packs.

## Exact next action

1. The automated software-browser pass is complete. Run the same checklist on
   physical Android Chrome for touch, installation, persistent storage and
   hardware performance; obtain a named cultural review and human visual triage
   of the early-morning shadows. Do not mark M8 complete without that evidence.
2. Phase 5 district coverage and the all-nine content parity checks are
   complete. Do not add or regenerate a pack without a concrete reason; if a new
   area is needed, use a per-area OSM/DEM config, `npm run world:acquire --
   ...`, then `world:validate`, and do not invent inputs. Do not pad places or
   jobs without a scoped design pass.
3. Keep automated pack/runtime/chunk/spawn validation and size budgets green
   for every registered pack. A static renderer-geometry pass is useful; visual
   claims still require later review.
4. Use the Open Buildings importer only when a licensed export and licence
   review exist.
5. Update `IMPLEMENTATION_PROGRESS.md` and `IMPLEMENTATION_CHECKLIST.md` after
   each step; keep every change within the existing size and world-pack
   budgets.
