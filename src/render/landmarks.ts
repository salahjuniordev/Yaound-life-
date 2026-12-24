/**
 * Landmark register (graphics Phase 2B).
 *
 * Renderer-only metadata keyed by the existing gameplay `landmarkId` strings.
 * The register is the union of `src/data/districts.ts` `LANDMARKS` and the
 * `landmarkId` values in `src/data/places.ts`.
 *
 * Rules:
 * - Prefer a real OSM footprint or named OSM feature as the base mass.
 * - Never add a second landmark box on top of an existing OSM building.
 * - If no safe OSM match exists in the pack, skip added geometry and label the
 *   entry `skipped_no_safe_match` rather than guessing a location.
 * - Gameplay positions in `places.ts` are NOT used as surveyed coordinates.
 *   WGS84 anchors are derived from pack features through WorldTransform.
 */
import type { DistrictId } from '../sim/types';

export type LandmarkProvenanceStatus =
  | 'sourced_building_detail'
  | 'existing_osm_mesh'
  | 'skipped_no_safe_match';

export interface LandmarkEntry {
  id: string;
  districtId: DistrictId;
  name: string;
  osmFeature: string | null;
  matchedFeature: string | null;
  wgs84: { lon: number; lat: number } | null;
  game: { x: number; z: number } | null;
  /** Where the base mass comes from. */
  massingSource: 'osm_building_footprint' | 'existing_osm_mesh' | 'none';
  /** True when this renderer adds bespoke geometry. */
  rendered: boolean;
  /** Matched OSM building id when rendered on an existing building. */
  buildingId?: string;
  provenance: {
    source: string;
    sourceVersion: string;
    license: string;
  };
  status: LandmarkProvenanceStatus;
  renderSpec: string;
  lod: { near: boolean; far: string };
  note: string;
}

const OSM: LandmarkEntry['provenance'] = {
  source: 'openstreetmap',
  sourceVersion: '2026-10-30',
  license: 'ODbL-1.0',
};

export const LANDMARK_REGISTER: Record<string, LandmarkEntry> = {
  museum: {
    id: 'museum',
    districtId: 'boulevard',
    name: 'National Museum',
    osmFeature: 'area/376559242',
    matchedFeature: 'Musée National',
    wgs84: { lon: 11.5156283, lat: 3.860436 },
    game: { x: 350.322, z: -115.656 },
    massingSource: 'osm_building_footprint',
    rendered: true,
    buildingId: 'osm-a376559242',
    provenance: OSM,
    status: 'sourced_building_detail',
    renderSpec:
      'Bespoke museum frontage on the existing OSM building: four-column portico, entablature, sign band and entrance steps in the merged near building mesh. Existing OSM building remains the only mass; no second landmark box.',
    lod: { near: true, far: 'Existing OSM building massing (no added detail).' },
    note: 'Sourced from the real OSM footprint of Musée National in boulevard chunk c_0_0; bespoke detail is procedural, not a surveyed façade survey.',
  },
  febe_viewpoint: {
    id: 'febe_viewpoint',
    districtId: 'mont_febe',
    name: 'Mont Febe Viewpoint',
    osmFeature: 'node/2307687958',
    matchedFeature: 'Rocher viewpoint',
    wgs84: { lon: 11.4901747, lat: 3.9107896 },
    game: { x: 688.671, z: -642.588 },
    massingSource: 'none',
    rendered: false,
    provenance: OSM,
    status: 'skipped_no_safe_match',
    renderSpec: 'No added geometry in this pass; the OSM viewpoint anchor has no building footprint and no safe terrain-mesh placement was justified.',
    lod: { near: false, far: 'Existing terrain and viewpoint POI.' },
    note: 'Skipped rather than placing an unsourced structure at the viewpoint. Future work needs a surveyed footprint or explicit reviewer reference.',
  },
  lac_path: {
    id: 'lac_path',
    districtId: 'lac_municipal',
    name: 'Lac Municipal Path',
    osmFeature: 'area/2108933088',
    matchedFeature: 'Lac Municipal',
    wgs84: { lon: 11.5106908, lat: 3.8646774 },
    game: { x: 689.722, z: -519.536 },
    massingSource: 'existing_osm_mesh',
    rendered: false,
    provenance: OSM,
    status: 'existing_osm_mesh',
    renderSpec: 'No added geometry; the existing lake water mesh, shoreline paths and terrain provide the mass. The water polygon centroid is not a building site.',
    lod: { near: false, far: 'Existing lake mesh and terrain.' },
    note: 'Anchor is the OSM Lac Municipal water polygon centroid (packs/pois provenance way/... shoreline anchor remains a gameplay anchor, not a surveyed structure).',
  },
  nlongkak_roundabout: {
    id: 'nlongkak_roundabout',
    districtId: 'nlongkak',
    name: 'Nlongkak Roundabout',
    osmFeature: 'way/35897075',
    matchedFeature: 'Rond-Point de Nlongkak',
    wgs84: { lon: 11.5187608, lat: 3.884328 },
    game: { x: 688.481, z: -702.175 },
    massingSource: 'existing_osm_mesh',
    rendered: false,
    provenance: OSM,
    status: 'existing_osm_mesh',
    renderSpec: 'No added geometry; the existing roundabout carriageway mesh already builds the island and kerb ring from the real OSM roundabout way.',
    lod: { near: false, far: 'Existing OSM roundabout road mesh.' },
    note: 'Road centreline midpoint anchor; the island is part of the road mesh, so adding a second box would duplicate it.',
  },
  university_gate: {
    id: 'university_gate',
    districtId: 'ngoa_ekelle',
    name: 'University Gate',
    osmFeature: 'area/376145494',
    matchedFeature: 'Université de Yaoundé I',
    wgs84: { lon: 11.4950453, lat: 3.8590335 },
    game: { x: 172.853, z: -944.646 },
    massingSource: 'none',
    rendered: false,
    provenance: OSM,
    status: 'skipped_no_safe_match',
    renderSpec: 'No added geometry; the pack has the university area POI but no mapped gate footprint, and the academic buildings are not a gate.',
    lod: { near: false, far: 'Existing university buildings and terrain.' },
    note: 'Skipped rather than placing a gate at a guessed road position.',
  },
  mokolo_hall: {
    id: 'mokolo_hall',
    districtId: 'mokolo',
    name: 'Mokolo Market Hall',
    osmFeature: 'area/437079004',
    matchedFeature: 'Marché Mokolo',
    wgs84: { lon: 11.4982726, lat: 3.875431 },
    game: { x: 598.531, z: -458.811 },
    massingSource: 'none',
    rendered: false,
    provenance: OSM,
    status: 'skipped_no_safe_match',
    renderSpec: 'No added geometry; the pack has the Marché Mokolo marketplace area POI but no mapped market-hall building footprint to extend.',
    lod: { near: false, far: 'Existing market cluster props and terrain.' },
    note: 'Skipped rather than inventing a hall footprint that would overlap stalls or roads.',
  },
  boulevard_parade: {
    id: 'boulevard_parade',
    districtId: 'boulevard',
    name: 'Boulevard du 20 Mai',
    osmFeature: 'way/35811024',
    matchedFeature: 'Place du 20 Mai roundabout',
    wgs84: { lon: 11.5153421, lat: 3.8661593 },
    game: { x: 316.64, z: -748.788 },
    massingSource: 'existing_osm_mesh',
    rendered: false,
    provenance: OSM,
    status: 'existing_osm_mesh',
    renderSpec: 'No added geometry; the existing Place du 20 Mai roundabout and boulevard road meshes carry the parade axis.',
    lod: { near: false, far: 'Existing OSM boulevard road mesh.' },
    note: 'Anchor is the OSM Place du 20 Mai roundabout way; the legacy gameplay pos remains a gameplay anchor only.',
  },
};

/** Return the landmark whose bespoke detail belongs on this OSM building. */
export function landmarkForBuilding(districtId: string | undefined, buildingId: string): LandmarkEntry | null {
  if (!districtId) return null;
  for (const entry of Object.values(LANDMARK_REGISTER)) {
    if (entry.rendered && entry.buildingId === buildingId && entry.districtId === districtId) return entry;
  }
  return null;
}
