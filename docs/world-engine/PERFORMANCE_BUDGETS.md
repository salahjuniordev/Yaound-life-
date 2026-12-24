# Performance Budgets

Budgets are enforced by `npm run size` on the production build. Runtime targets
are instrumented, but real-device measurements are still pending.

## Bundle and asset budgets

| Check | Budget | Current |
| --- | --- | --- |
| JS total (gzip) | 620 KB | 594,268 B |
| CSS total (gzip) | 24 KB | 8,783 B |
| HTML total (gzip) | 5 KB | 1,813 B |
| First load JS+CSS+HTML (gzip) | 1 MB | 604,864 B |
| World assets raw | 24 MB | 17,805,627 B |
| World assets gzip | 6 MB | 3,241,290 B |

The deployed world tree is 509 files: Nlongkak has 90 catalog files plus
`files.json`/`precache.json` (92 files), Mvog-Mbi has 55 + 2 (57), Mokolo has
40 + 2 (42), Bastos has 55 + 2 (57), Ngoa-Ekelle has 55 + 2 (57), Boulevard du
20 Mai has 30 + 2 (32), Lac Municipal has 55 + 2 (57), Mvan has 55 + 2 (57) and
Mont Febe has 55 + 2 (57); `registry.json` is shared. The size check sees all
509 under `dist/world/`.

## Quality tiers

| Tier | Desired ring | Max loaded | Near buildings | Props | Shadow casters |
| --- | --- | ---: | ---: | ---: | ---: |
| low | 3 × 3, nearest subset | 5 | 210 m | 190 m | off |
| mid | 3 × 3 | 10 | 340 m | 330 m | off |
| high | 3 × 3 + warm chunk | 10 | 360 m | 420 m | 210 m |

Nlongkak has 16 chunks; Mvog-Mbi, Bastos, Ngoa-Ekelle, Lac Municipal, Mvan and
Mont Febe have 9 each; Mokolo has 6; Boulevard du 20 Mai has 4. The previous
high-tier 5 × 5/16-chunk working set was removed because near geometry that far
away cannot be resolved through the 300 m fog. Chunks outside the keep radius
are evicted first; the LRU never evicts an in-flight load.

## Runtime LOD

- Building near detail (windows, doors, awnings, shop boards, roof details,
  props) is used within 210/340/360 m for low/mid/high. Near geometry is
  retained to 210/430/470 m to avoid rebuilding on small camera moves; far
  massing covers the rest.
- Street props (trees, lamps, stalls, vehicles, benches, utility poles, wires,
  street signs, shrubs) are culled beyond 190/330/420 m for low/mid/high. Market clusters and
  utility pairs are capped by the same per-chunk prop budget (1/2/3 pole pairs
  for low/mid/high). Only high enables shadows; casters beyond 210 m are
  excluded from the shadow camera.
- Frontage detail is split between the existing near meshes and is capped per
  chunk: compound wall assemblies are 0/4/8 and upper-floor balconies are
  0/5/10 for low/mid/high. Each balcony uses a slab, a framed opening, an open
  metal rail with seven balusters, two side rails and two brackets. Compound
  candidates are limited to small houses with 4–8 footprint vertices and
  70–420 m² area; a gate opening faces the nearest road. Compound wall panels
  add overlapping circle colliders at high/mid; gate leaves and balconies remain
  visual-only. Vendor umbrellas/display tables are 2 per market cluster and one
  possible roadside stand per sampled road point, all inside the normal prop
  budget.
- The renderer clips the global road network to each loaded chunk and rebuilds
  it against that chunk's heightfield. Long segments are subdivided at 10/16/24
  m for high/mid/low and wide carriageway/shoulder surfaces are split laterally
  at roughly 4 m, so a long flat quad cannot be buried under a hill. This raises
  the static high-tier road count, but it fixes missing/buried cross-chunk
  roads without regenerating the pack.
- Road drainage gutters, curbs and pavements are part of the road mesh, so they
  scale with road length rather than prop budget; quality changes subdivision
  and disk segment counts.
- Bridge decks, parapets, abutments and ramps are part of the road mesh for the
  six OSM bridge ways; they do not consume the prop budget. The shared height
  sampler loops over those six ways per terrain query, not all 426 roads.
- A production-loader high-quality pass over the 16-chunk pack measured 640,576
  building triangles after the review-driven open balcony rail (619,456 before
  that correction, +21,120 or 3.4%), 102,550 prop triangles and 157,182 road
  triangles, with 128 compounds/gates, 86 vendor umbrellas/display tables, 18
  parking bays and 36 parked vehicles. These are geometry counts, not rendered
  frame measurements. The live software-Mesa frame at the spawn reported
  736,857 rendered triangles and 92 draw calls; the live frame at the actual
  compound gate reported 944,258 triangles and 94 draw calls.
- Graphics Phase 2/3 (2026-12-23) re-measured the same 16-chunk pack through the
  production loader with district palettes and capped detail enabled. High tier:
  1,149,444 building triangles (before the new detail caps: 1,137,876; +11,568,
  +1.02%) and 125,721 prop triangles (before: 112,065; +13,656, +12.19%), with
  256 street-edge items (16 per chunk cap), 8 roof-detail and 8 frontage-detail
  candidates per chunk. Mid tier: 1,069,014 buildings (+6,234, +0.59%) and
  71,627 props (+6,606, +10.16%), 128 street-edge items. Low tier is unchanged
  by the new caps: 323,022 buildings, 26,710 props and 0 street-edge items.
  These stay inside the requested +10% building / +20% prop gates and add no
  draw calls because every item is merged into the existing near building or
  prop mesh. The measured high-tier building/prop regression thresholds in
  `test/geo.test.ts` are now 1,210,000 and 138,000. The 640,576 figure above is
  the older Phase 0 reference; the 1,137,876 before-detail figure reflects
  later night-window/light-spill geometry already on `main`.
- Graphics Phase 2/3 fixed-coordinate frames (2026-12-24, 18 before/after pairs
  at 1280x720, 07:30 clear, same cameras and pack hashes; before `22a22cc`):
  draw calls did not change in any entry. Rendered triangles rose +0.76% to
  +4.40% at high/mid across the 12 anchors and the museum view (e.g. Nlongkak
  roundabout high 448,143 -> 454,461, +1.41%, 22 -> 22 calls; museum high
  307,274 -> 314,348, +2.30%, 23 -> 23 calls). These are 9-chunk near views, not
  full-pack totals; full-pack high geometry remains 1,149,444 buildings /
  125,721 props. Details and per-entry numbers are in
  `review/captures/graphics-phases/summary.md`.
- Terrain meshes always use the fine 8 m heightfield; quality changes props,
  shadows and draw distance.
- Data saver lowers quality and crowd density where supported.

These are code-level thresholds, not measured device guarantees.

## Instrumentation

`src/render/geo/metrics.ts` publishes:

- `fps`, `frameMs`
- `loadedChunks`, `activeBuildings`
- `triangles`, `drawCalls`, `geometries`, `textures`

Enable the overlay with `?debug=world` or
`localStorage.setItem('yaounde-world-debug', '1')`. The overlay updates once per
second and is hidden by default.

## Measurement procedure

1. Build and serve the production app on the target device.
2. Enable the overlay and walk through dense areas (markets, main roads).
3. Record FPS, frame time, draw calls, triangles and chunk count for low/mid/high.
4. Repeat with the network offline and the full pack downloaded.
5. Record first playable time and download time on a typical connection.

## Known gaps

- No real low-end Android measurement has been recorded in this repository.
  The only current runtime frame is Chromium + Mesa llvmpipe Vulkan at about 4
  FPS, which is software rendering and not a device target.
- No automated frame-time regression test; only bundle/asset budgets are CI-safe.
  The production-loader geometry smoke test checks finite, non-empty geometry
  for all nine packs, not frame time.
- No explicit triangle/draw-call cap is enforced in CI. The Nlongkak high-tier
  static geometry is about 900k triangles across all 16 chunks before terrain,
  crowd, water and shadow passes; the other eight packs have not had a production
  visual/performance pass. Device measurements should decide whether the road
  subdivision or building detail needs a lower tier.
- Shadows and near building detail are the first things to disable if a device
  misses the frame target.
