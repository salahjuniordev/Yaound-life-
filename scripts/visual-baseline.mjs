#!/usr/bin/env node
/**
 * Generate review/visual-baseline.json — the fixed-coordinate visual baseline
 * manifest used by review/visual-capture.html.
 *
 * Anchors are real pack features (OSM POIs, OSM road centrelines, water
 * polygons or deterministic prop placements), never the legacy gameplay
 * `pos` values from src/data/places.ts. WGS84 is recovered from the pack
 * coordinate through that pack's own projection and origin, so a capture can
 * always be traced back to a real-world location and an OSM feature id.
 *
 * Run: NODE_OPTIONS='--import ./scripts/test-register.mjs' node scripts/visual-baseline.mjs
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { WorldTransform } from '../src/world/transform.ts';
import { decodeBuildings, polygonCentroid } from '../src/world/buildings.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const PUBLIC = join(ROOT, 'public');
const OUT = join(ROOT, 'review', 'visual-baseline.json');

const QUALITY = 'high';
const MINUTE = 450; // 07:30, the Phase 1 acceptance time
const WEATHER = 'clear';
const VIEWPORT = [1280, 720];
const DPR = 1;
const HIDDEN = ['ui', 'crowd', 'vehicles'];

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function packDir(basePath) {
  return join(PUBLIC, basePath);
}

function loadPois(dir) {
  const poiDir = join(dir, 'pois');
  if (!existsSync(poiDir)) return [];
  const seen = new Map();
  for (const name of readdirSync(poiDir)) {
    for (const poi of readJson(join(poiDir, name))) seen.set(poi.id, poi);
  }
  return [...seen.values()];
}

function loadWater(dir) {
  const waterDir = join(dir, 'water');
  if (!existsSync(waterDir)) return [];
  return readdirSync(waterDir).flatMap((name) => readJson(join(waterDir, name)));
}

function centroid(ring) {
  let x = 0;
  let z = 0;
  for (const [px, pz] of ring) {
    x += px;
    z += pz;
  }
  return [x / ring.length, z / ring.length];
}

function polygonArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) / 2;
}

/**
 * Pack feature ids keep their OSM source id verbatim. `n`/`w` prefixes map to
 * node/way; `a` marks an OSM area (closed way or relation), which the pack does
 * not separate, so it stays labelled as an area.
 */
function osmFeatureFor(sourceId) {
  if (!sourceId) return null;
  if (sourceId.startsWith('n')) return `node/${sourceId.slice(1)}`;
  if (sourceId.startsWith('w')) return `way/${sourceId.slice(1)}`;
  if (sourceId.startsWith('a')) return `area/${sourceId.slice(1)}`;
  return null;
}

/**
 * View definitions. `source` selects how the anchor is derived:
 *   poi      — pack POI id (OSM node/way)
 *   road     — pack road id, anchor at the road's midpoint
 *   water    — pack water polygon id, anchor at its centroid
 *   prop     — deterministic prop placement recorded by buildPropsGeometry
 *              (not an OSM feature; flagged as such in the entry)
 */
const VIEWS = [
  {
    id: 'nlongkak-roundabout',
    pack: 'nlongkak',
    view: 'roundabout',
    source: { kind: 'road', id: 'osm-w35897075' },
    note: 'Rond-Point de Nlongkak road centreline midpoint.',
    framing: { eye: [-24, 4.2, 24], target: [0, 1.2, 0], fov: 55 },
  },
  {
    id: 'nlongkak-compound-gate',
    pack: 'nlongkak',
    view: 'compound-gate',
    source: { kind: 'prop', id: 'compound-gate-c_1_1', game: [775.73, -944.54] },
    note: 'Deterministic compound gate placed by buildPropsGeometry in chunk c_1_1; a prop placement, not an OSM feature.',
    framing: { eye: [8.5, 2.1, 8.5], target: [0, 1.2, 0], fov: 55 },
  },
  {
    id: 'nlongkak-balcony',
    pack: 'nlongkak',
    view: 'balcony',
    source: { kind: 'building', id: 'osm-a387923744' },
    note: 'OSM building used for the upper-floor balcony frontage detail.',
    framing: { eye: [12, 6.6, 12], target: [0, 5.5, 0], fov: 50 },
  },
  {
    id: 'nlongkak-market',
    pack: 'nlongkak',
    view: 'market',
    source: { kind: 'poi', match: /^marketplace$|march/i },
    note: 'OSM marketplace POI; nearest market cluster is built from it.',
    framing: { eye: [-18, 7, 18], target: [0, 2, 0], fov: 55 },
  },
  {
    id: 'mvog-mbi-junction',
    pack: 'mvog_mbi',
    view: 'main-junction',
    source: { kind: 'road', id: 'osm-w706737155' },
    note: "Boulevard de l'OUA centreline midpoint — main junction approach.",
    framing: { eye: [-22, 4.5, 22], target: [0, 1.2, 0], fov: 55 },
  },
  {
    id: 'mokolo-market-hall',
    pack: 'mokolo',
    view: 'market-hall',
    source: { kind: 'poi', id: 'osm-a437079004' },
    note: 'Marché Mokolo OSM marketplace feature.',
    framing: { eye: [-20, 5, 20], target: [0, 2, 0], fov: 55 },
  },
  {
    id: 'ngoa-ekelle-university-gate',
    pack: 'ngoa_ekelle',
    view: 'university-gate',
    source: { kind: 'poi', id: 'osm-a376145494' },
    note: 'Université de Yaoundé I OSM feature (university gate approach).',
    framing: { eye: [-18, 3.5, 18], target: [0, 1.6, 0], fov: 55 },
  },
  {
    id: 'bastos-hotel-approach',
    pack: 'bastos',
    view: 'ministry-hotel-approach',
    source: { kind: 'poi', id: 'osm-n6337780957' },
    note: 'Hôtel le Diplomate OSM POI on the ministry/hotel approach street.',
    framing: { eye: [-16, 3.2, 16], target: [0, 2.4, 0], fov: 55 },
  },
  {
    id: 'boulevard-museum-parade',
    pack: 'boulevard',
    view: 'museum-parade',
    source: { kind: 'poi', id: 'osm-n2292701979' },
    note: 'OSM monument on the Boulevard du 20 Mai axis (museum/parade approach).',
    framing: { eye: [-26, 4.5, 26], target: [0, 2, 0], fov: 55 },
  },
  {
    id: 'lac-municipal-shore',
    pack: 'lac_municipal',
    view: 'lake-shore',
    source: { kind: 'water' },
    note: 'Largest OSM water polygon centroid — lake path/shore view.',
    framing: { eye: [-20, 3.2, 20], target: [0, 0.6, 0], fov: 55 },
  },
  {
    id: 'mvan-transport-hub',
    pack: 'mvan',
    view: 'transport-hub',
    source: { kind: 'poi', id: 'osm-n4381897490' },
    note: 'Danay Express OSM bus station POI (transport hub).',
    framing: { eye: [-20, 4, 20], target: [0, 1.8, 0], fov: 55 },
  },
  {
    id: 'mont-febe-viewpoint',
    pack: 'mont_febe',
    view: 'viewpoint',
    source: { kind: 'poi', id: 'osm-n2307687958' },
    note: 'Rocher OSM viewpoint POI.',
    framing: { eye: [-16, 3.4, 16], target: [0, 1.4, 0], fov: 55 },
  },
];

const registry = readJson(join(PUBLIC, 'world', 'registry.json'));
const entries = [];

for (const def of VIEWS) {
  const pack = registry.packs.find((p) => p.id === def.pack);
  if (!pack) throw new Error(`unknown pack ${def.pack}`);
  const dir = packDir(pack.basePath);
  const manifest = readJson(join(dir, 'manifest.json'));
  const transform = WorldTransform.fromManifest(manifest);

  let game = null;
  let osmFeature = null;
  let matched = '';
  let sourced = '';

  if (def.source.kind === 'poi') {
    const pois = loadPois(dir);
    const poi = def.source.id ? pois.find((p) => p.id === def.source.id) : pois.find((p) => def.source.match.test(p.name ?? '') || def.source.match.test(p.kind ?? ''));
    if (!poi) throw new Error(`${def.id}: no POI matched`);
    game = poi.pos;
    osmFeature = osmFeatureFor(poi.provenance?.sourceId);
    matched = poi.name || poi.kind;
    sourced = `${poi.kind} via ${poi.provenance?.source ?? 'unknown source'}, snapshot ${poi.provenance?.sourceVersion ?? 'n/a'}`;
  } else if (def.source.kind === 'road') {
    const roads = readJson(join(dir, 'roads', 'network.json'));
    const road = roads.find((r) => r.id === def.source.id);
    if (!road) throw new Error(`${def.id}: road ${def.source.id} not found`);
    game = road.points[Math.floor(road.points.length / 2)];
    osmFeature = osmFeatureFor(road.sourceId);
    matched = road.name || road.roadClass;
    sourced = `road centreline via ${road.provenance?.source ?? 'unknown source'}, snapshot ${road.provenance?.sourceVersion ?? 'n/a'}`;
  } else if (def.source.kind === 'water') {
    const water = loadWater(dir);
    if (water.length === 0) throw new Error(`${def.id}: no water polygons in pack`);
    const largest = water
      .map((w) => ({ w, ring: w.points ?? [] }))
      .filter((r) => r.ring.length > 2)
      .sort((a, b) => polygonArea(b.ring) - polygonArea(a.ring))[0];
    if (!largest) throw new Error(`${def.id}: water polygons have no usable ring`);
    game = centroid(largest.ring);
    osmFeature = osmFeatureFor(largest.w.provenance?.sourceId);
    matched = largest.w.name ?? largest.w.id;
    sourced = `water polygon via ${largest.w.provenance?.source ?? 'unknown source'}, snapshot ${largest.w.provenance?.sourceVersion ?? 'n/a'}`;
  } else if (def.source.kind === 'building') {
    // Building metadata carries no coordinates; the footprint lives in the
    // chunk's binary, so decode the owning chunk and take the ring centroid.
    const buildingsDir = join(dir, 'buildings');
    let found = null;
    for (const file of readdirSync(buildingsDir).filter((f) => f.endsWith('.json'))) {
      const metas = readJson(join(buildingsDir, file));
      const index = metas.findIndex((b) => (b.id ?? '').startsWith(def.source.id));
      if (index < 0) continue;
      const binPath = join(buildingsDir, file.replace(/\.json$/, '.bin'));
      const buffer = readFileSync(binPath);
      const decoded = decodeBuildings(
        buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
      );
      const geometry = decoded[index];
      if (!geometry) throw new Error(`${def.id}: decoded building ${index} missing in ${file}`);
      found = { meta: metas[index], ring: geometry.ring, chunk: file.replace(/\.json$/, '') };
      break;
    }
    if (!found) throw new Error(`${def.id}: building ${def.source.id} not found`);
    game = polygonCentroid(found.ring);
    osmFeature = osmFeatureFor(found.meta.sourceId);
    matched = `${found.meta.id} (${found.meta.classification}, ${found.chunk})`;
    sourced = `OSM building footprint in ${found.chunk}, height ${found.meta.heightStatus} via ${found.meta.source}, snapshot ${found.meta.sourceVersion ?? 'n/a'}`;
  } else if (def.source.kind === 'prop') {
    game = def.source.game;
    osmFeature = null;
    matched = def.source.id;
    sourced = 'deterministic prop placement (no OSM feature)';
  }

  const wgs84 = transform.lonLatFromGame({ x: game[0], z: game[1] });
  entries.push({
    id: def.id,
    pack: def.pack,
    districtId: pack.districtId,
    basePath: pack.basePath,
    worldVersion: pack.worldVersion,
    manifestContentHash: manifest.contentHash ?? null,
    view: def.view,
    osmFeature,
    matchedFeature: matched,
    anchorSource: sourced,
    note: def.note,
    wgs84: { lon: Number(wgs84.lon.toFixed(7)), lat: Number(wgs84.lat.toFixed(7)) },
    game: { x: Number(game[0].toFixed(3)), z: Number(game[1].toFixed(3)) },
    framing: def.framing,
    quality: QUALITY,
    minute: MINUTE,
    weather: WEATHER,
    viewport: VIEWPORT,
    dpr: DPR,
    hidden: HIDDEN,
  });
}

const manifest = {
  format: 'yaounde-life-visual-baseline',
  formatVersion: 1,
  generatedAt: new Date().toISOString(),
  note:
    'Fixed-coordinate visual baseline. WGS84 is derived from pack coordinates through WorldTransform, not surveyed. Camera eye/target are resolved at capture time from framing offsets plus heightAt and written to review/captures/<id>.json.',
  coordinateSystem: 'game x/z metres from pack origin; WGS84 via EPSG:32632 + pack origin',
  entries,
};

writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${entries.length} entries to review/visual-baseline.json`);
for (const entry of entries) {
  console.log(`  ${entry.id.padEnd(34)} ${entry.osmFeature ?? '(prop)'.padEnd(18)} ${entry.game.x.toFixed(1)},${entry.game.z.toFixed(1)}`);
}
