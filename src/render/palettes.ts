/**
 * Documented accent palettes for Yaoundé Life (graphics Phase 2).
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

export type RGB = [number, number, number];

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

export interface LandmarkPalette {
  /** Stable id: a `landmarkId` from `src/data/places.ts` or a baseline view id. */
  id: string;
  /** Display name (English). */
  name: string;
  /** Display name (French). */
  nameFr?: string;
  /** District id. */
  districtId: string;
  /** Primary accent colour (hex). */
  accent: string;
  /** Ground/terrace colour (hex). */
  ground: string;
  /** Optional water colour (hex). */
  water?: string;
  /** Short provenance note. */
  note: string;
}

/**
 * Per-landmark accent palettes. Keys include both `landmarkId` values from
 * `src/data/places.ts` and the baseline view ids from `review/visual-baseline.json`,
 * so any landmark reference resolves. Unknown ids fall back to the default
 * (`nlongkak_roundabout`) via `landmarkPalette()`.
 */
export const LANDMARK_PALETTES: Record<string, LandmarkPalette> = {
  nlongkak_roundabout: {
    id: 'nlongkak_roundabout',
    name: 'Nlongkak Roundabout',
    nameFr: 'Rond-point de Nlongkak',
    districtId: 'nlongkak',
    accent: '#6b7f4a',
    ground: '#8a8373',
    note: 'Green turf island with concrete kerb ring (Phase 2).',
  },
  nlongkak_compound_gate: {
    id: 'nlongkak_compound_gate',
    name: 'Nlongkak compound gate',
    nameFr: 'Portail de compound Nlongkak',
    districtId: 'nlongkak',
    accent: '#4a5a46',
    ground: '#9a9080',
    note: 'Dark green leaf with pale rails (M8 review).',
  },
  nlongkak_balcony: {
    id: 'nlongkak_balcony',
    name: 'Nlongkak balcony frontage',
    nameFr: 'Balcon Nlongkak',
    districtId: 'nlongkak',
    accent: '#46564a',
    ground: '#b7ad9d',
    note: 'Ironwork rail tones on a concrete slab.',
  },
  nlongkak_market: {
    id: 'nlongkak_market',
    name: 'Nlongkak market',
    nameFr: 'Marché Nlongkak',
    districtId: 'nlongkak',
    accent: '#c0403a',
    ground: '#8a6b48',
    note: 'Pagne fabric awnings over timber stalls.',
  },
  mvog_mbi_junction: {
    id: 'mvog_mbi_junction',
    name: 'Mvog-Mbi junction',
    nameFr: 'Carrefour Mvog-Mbi',
    districtId: 'mvog_mbi',
    accent: '#5b4430',
    ground: '#9a9080',
    note: 'Boulevard de l\u2019OUA approach, asphalt and paving.',
  },
  mokolo_hall: {
    id: 'mokolo_hall',
    name: 'Mokolo Market Hall',
    nameFr: 'Halle Mokolo',
    districtId: 'mokolo',
    accent: '#8a2f2c',
    ground: '#8a6b48',
    note: 'Dense market: pagne fabric and timber stalls.',
  },
  mokolo_market_hall: {
    id: 'mokolo_market_hall',
    name: 'Mokolo Market Hall',
    nameFr: 'Halle Mokolo',
    districtId: 'mokolo',
    accent: '#8a2f2c',
    ground: '#8a6b48',
    note: 'Dense market: pagne fabric and timber stalls.',
  },
  university_gate: {
    id: 'university_gate',
    name: 'University Gate',
    nameFr: 'Portail universitaire',
    districtId: 'ngoa_ekelle',
    accent: '#245a45',
    ground: '#9a9080',
    note: 'Institutional green gate and signage.',
  },
  ngoa_ekelle_university_gate: {
    id: 'ngoa_ekelle_university_gate',
    name: 'University Gate',
    nameFr: 'Portail universitaire',
    districtId: 'ngoa_ekelle',
    accent: '#245a45',
    ground: '#9a9080',
    note: 'Institutional green gate and signage.',
  },
  bastos_hotel: {
    id: 'bastos_hotel',
    name: 'Bastos hotel approach',
    nameFr: 'Approche hôtel Bastos',
    districtId: 'bastos',
    accent: '#345f8a',
    ground: '#b0b4b8',
    note: 'Ministry/hotel approach, painted concrete.',
  },
  bastos_hotel_approach: {
    id: 'bastos_hotel_approach',
    name: 'Bastos hotel approach',
    nameFr: 'Approche hôtel Bastos',
    districtId: 'bastos',
    accent: '#345f8a',
    ground: '#b0b4b8',
    note: 'Ministry/hotel approach, painted concrete.',
  },
  museum: {
    id: 'museum',
    name: 'National Museum',
    nameFr: 'Musée National',
    districtId: 'boulevard',
    accent: '#8a3a34',
    ground: '#9a9080',
    note: 'Museum/parade axis, painted concrete.',
  },
  boulevard_parade: {
    id: 'boulevard_parade',
    name: 'Boulevard du 20 Mai',
    nameFr: 'Boulevard du 20 Mai',
    districtId: 'boulevard',
    accent: '#8a3a34',
    ground: '#9a9080',
    note: 'Parade axis, painted concrete and asphalt.',
  },
  boulevard_museum_parade: {
    id: 'boulevard_museum_parade',
    name: 'Boulevard du 20 Mai',
    nameFr: 'Boulevard du 20 Mai',
    districtId: 'boulevard',
    accent: '#8a3a34',
    ground: '#9a9080',
    note: 'Parade axis, painted concrete and asphalt.',
  },
  lac_path: {
    id: 'lac_path',
    name: 'Lac Municipal path',
    nameFr: 'Sentier du Lac Municipal',
    districtId: 'lac_municipal',
    accent: '#3a7a95',
    ground: '#6b7b4d',
    water: '#3a7a95',
    note: 'Lake shore: water surface and green banks.',
  },
  lac_municipal_shore: {
    id: 'lac_municipal_shore',
    name: 'Lac Municipal shore',
    nameFr: 'Rive du Lac Municipal',
    districtId: 'lac_municipal',
    accent: '#3a7a95',
    ground: '#6b7b4d',
    water: '#3a7a95',
    note: 'Lake shore: water surface and green banks.',
  },
  mvan_transport_hub: {
    id: 'mvan_transport_hub',
    name: 'Mvan transport hub',
    nameFr: 'Pôle de transport Mvan',
    districtId: 'mvan',
    accent: '#5d5d59',
    ground: '#9a9080',
    note: 'Bus station: poles, signage, asphalt.',
  },
  mont_febe_viewpoint: {
    id: 'mont_febe_viewpoint',
    name: 'Mont Fébé viewpoint',
    nameFr: 'Point de vue Mont Fébé',
    districtId: 'mont_febe',
    accent: '#4f6b38',
    ground: '#6b7b4d',
    note: 'Hilltop vegetation and rock.',
  },
  febe_viewpoint: {
    id: 'febe_viewpoint',
    name: 'Mont Fébé viewpoint',
    nameFr: 'Point de vue Mont Fébé',
    districtId: 'mont_febe',
    accent: '#4f6b38',
    ground: '#6b7b4d',
    note: 'Hilltop vegetation and rock.',
  },
};

export const DEFAULT_LANDMARK_ID = 'nlongkak_roundabout';

export function landmarkPalette(id?: string): LandmarkPalette {
  if (id && LANDMARK_PALETTES[id]) return LANDMARK_PALETTES[id];
  return LANDMARK_PALETTES[DEFAULT_LANDMARK_ID];
}

export function hasLandmarkPalette(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(LANDMARK_PALETTES, id);
}

/** All landmark ids known to this module. */
export const LANDMARK_IDS: string[] = Object.keys(LANDMARK_PALETTES);
