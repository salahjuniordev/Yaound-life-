#!/usr/bin/env node
/**
 * Generate review/visual-landmarks.json — fixed-coordinate views for the
 * graphics Phase 2B landmark register.
 *
 * Only the rendered landmark (the museum frontage on real OSM building
 * osm-a376559242) gets a new camera. The other six register entries add no
 * geometry; their anchors are already covered by review/visual-baseline.json
 * (see the mapping printed at the end and in review/captures/graphics-phases).
 *
 * The camera looks at the middle of the building's longest edge, which is the
 * edge buildBuildingGeometry uses for the museum frontage, from outside along
 * that edge's outward normal.
 *
 * Run: node scripts/visual-landmarks.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'review', 'visual-landmarks.json');
const MUSEUM_GAME = { x: 350.322, z: -115.656 };

// Derived from the real OSM ring of osm-a376559242 in boulevard c_0_0:
// longest clear frontage edge is edge 6, midpoint (353.400, -106.900),
// outward normal (-0.678, 0.735) facing the service road. Game offset from the
// anchor:
const target = { x: 353.4 - MUSEUM_GAME.x, z: -106.9 - MUSEUM_GAME.z };
const eyeFromTarget = { x: -0.678028 * 24, z: 0.735036 * 24 };
const eye = { x: target.x + eyeFromTarget.x, z: target.z + eyeFromTarget.z };

const baseline = JSON.parse(readFileSync(join(ROOT, 'review', 'visual-baseline.json'), 'utf8'));
const boulevard = baseline.entries.find((entry) => entry.pack === 'boulevard');

const entry = {
  id: 'boulevard-museum-facade',
  pack: 'boulevard',
  districtId: 'boulevard',
  basePath: boulevard ? boulevard.basePath : 'world/boulevard/v1',
  worldVersion: boulevard ? boulevard.worldVersion : 'boulevard-2026-10-30-v1',
  manifestContentHash: boulevard ? boulevard.manifestContentHash : null,
  view: 'museum-facade',
  osmFeature: 'area/376559242',
  matchedFeature: 'Musée National (osm-a376559242)',
  anchorSource:
    'OSM building footprint centroid in boulevard c_0_0, derived through WorldTransform; not surveyed',
  note:
    'Fixed view of the museum frontage edge (longest OSM edge). Before = commit 22a22cc (no landmark register), after = graphics Phase 2B/3.',
  wgs84: { lon: 11.5156283, lat: 3.860436 },
  game: MUSEUM_GAME,
  framing: {
    eye: [Number(eye.x.toFixed(3)), 7.6, Number(eye.z.toFixed(3))],
    target: [Number(target.x.toFixed(3)), 4.2, Number(target.z.toFixed(3))],
    fov: 50,
  },
  quality: 'high',
  minute: 450,
  weather: 'clear',
  viewport: [1280, 720],
  dpr: 1,
  hidden: ['ui', 'crowd', 'vehicles'],
};

const manifest = {
  format: 'yaounde-life-visual-landmarks',
  formatVersion: 1,
  generatedAt: '2026-12-24T00:00:00.000Z',
  note: 'Graphics Phase 2B landmark view. One new camera for the only landmark that adds geometry; other register entries add no geometry and reuse the fixed baseline anchor views.',
  source: 'review/visual-baseline.json + src/render/landmarks.ts',
  entries: [entry],
};

writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${OUT}`);
console.log('non-rendered landmark anchors are covered by review/visual-baseline.json:');
console.log('  febe_viewpoint        -> mont-febe-viewpoint');
console.log('  lac_path              -> lac-municipal-shore');
console.log('  nlongkak_roundabout   -> nlongkak-roundabout');
console.log('  university_gate       -> ngoa-ekelle-university-gate');
console.log('  mokolo_hall           -> mokolo-market-hall');
console.log('  boulevard_parade      -> boulevard-museum-parade');
