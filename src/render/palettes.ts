/**
 * Documented accent palettes for Yaoundé Life renderer (graphics Phase 2).
 *
 * Renderer-only module. Every colour here is consumed by the merged geometry
 * builders in `src/render/geo/geometry.ts` (and the minimap/interior helpers);
 * no world pack, manifest, building id, collider, spawn, schedule or save
 * schema is touched by this file. Values are authored sRGB hex strings so they
 * can be passed straight to the geometry builder's `rgb()` helper.
 *
 * Provenance: colours are derived from the Yaoundé reference notes in
 * `docs/world-engine/M8_VISUAL_CULTURAL_REVIEW.md` (painted concrete, corrugated
 * roofs, pagne fabric, green roundabout turf, lake water) and are intentionally
 * modest shifts from the pre-Phase-2 literals so the before/after captures
 * show a readable change without altering geometry or counts.
 */

/** Roundabout island turf and its concrete kerb ring. */
export const ROUNDABOUT_ISLAND = '#6b7f4a'; // documented: Yaoundé roundabout turf
export const ROUNDABOUT_RING = '#8a8373'; // documented: concrete kerb ring

/** Upper-floor balcony metal rail options (ironwork, three tones). */
export const BALCONY_RAILS = ['#3a4a42', '#46564a', '#52463a'];

/** Market/vendor fabric colours (pagne-inspired). */
export const MARKET_FABRIC = ['#c0403a', '#2a7a55', '#d49228', '#3568a0', '#8a4890', '#e0d6c0'];

/** Awning colours (shop fronts). */
export const AWNING_COLOURS = ['#c0403a', '#2a7a55', '#d49228', '#3568a0'];

/** Hand-painted shop-board palettes: bright backgrounds with contrasting lettering. */
export const SIGN_STYLES: [string, string][] = [
  ['#f1e4c8', '#4a2f1d'],
  ['#1f4f5c', '#f4ecd8'],
  ['#8a2f2c', '#f7e9cf'],
  ['#d9a12f', '#2c2418'],
  ['#2d3c2c', '#f0e4c4'],
  ['#e8e3d6', '#8a2f2c'],
];

/** Water surfaces. */
export const WATER_DEEP = '#3a7a95'; // documented: Lac Municipal deep water
export const WATER_SHALLOW = '#4a8ca5'; // documented: Lac Municipal shallow water
export const WATERWAY = '#457888'; // documented: urban stream
export const WATERWAY_RIPPLE = '#568a98'; // documented: stream ripple

/** Lake overlay used by the minimap / world geometry. */
export const LAKE_OVERLAY = '#3a7a95';

/** Water in interior props (basins/buckets). */
export const INTERIOR_WATER = '#3a7a95';
