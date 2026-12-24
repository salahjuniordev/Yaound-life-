import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

import { LANDMARKS } from '../src/data/districts.ts';
import { PLACES } from '../src/data/places.ts';
import { WorldTransform } from '../src/world/transform.ts';
import type { WorldManifest } from '../src/world/types.ts';
import { createHeightfield } from '../src/world/terrain.ts';
import type { BuildingGeometry } from '../src/world/types.ts';
import type { DecodedBuilding } from '../src/world/buildings.ts';
import {
  LANDMARK_REGISTER,
  landmarkForBuilding,
} from '../src/render/landmarks.ts';
import { buildBuildingGeometry } from '../src/render/geo/geometry.ts';

function gameplayLandmarkIds(): string[] {
  const ids = new Set<string>();
  for (const landmark of LANDMARKS) ids.add(landmark.id);
  for (const place of PLACES) if (place.landmarkId) ids.add(place.landmarkId);
  return [...ids].sort();
}

function flatField() {
  return createHeightfield(3, 3, 10, 0, -20, new Float32Array(9), 0, 0);
}

function museumBuilding(id = 'osm-a376559242'): BuildingGeometry {
  return {
    meta: {
      id,
      source: 'openstreetmap',
      sourceId: 'a376559242',
      name: 'Musée National',
      classification: 'public',
      height: 9.7,
      floors: 3,
      area: 963.8,
      confidence: 1,
      geometryStatus: 'real',
      heightStatus: 'real',
      architectureStatus: 'procedural',
      gameplayStatus: 'designed',
    },
    ring: [[0, -10], [28, -10], [28, -44], [0, -44]],
  };
}

function museumDecoded(): DecodedBuilding {
  return {
    ring: [[0, -10], [28, -10], [28, -44], [0, -44]],
    classification: 'public',
    flags: 0,
    height: 9.7,
    wall: [200, 190, 175],
    roof: [120, 80, 60],
  };
}

function triangles(geometry: THREE.BufferGeometry | null): number {
  if (!geometry) return 0;
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

test('landmark register maps one-to-one to the gameplay landmark IDs', () => {
  const expected = gameplayLandmarkIds();
  const registered = Object.keys(LANDMARK_REGISTER).sort();
  assert.deepEqual(registered, expected);
  assert.equal(new Set(registered).size, registered.length);
  for (const id of expected) {
    const entry = LANDMARK_REGISTER[id];
    assert.equal(entry.id, id);
    assert.ok(entry.districtId);
    assert.ok(entry.name);
    if (entry.rendered) {
      assert.ok(entry.buildingId, `${id} rendered landmark needs an OSM building id`);
      assert.equal(entry.massingSource, 'osm_building_footprint');
      assert.equal(entry.status, 'sourced_building_detail');
    }
    assert.ok(entry.provenance.source);
    assert.ok(entry.provenance.sourceVersion);
    assert.ok(entry.provenance.license);
    assert.ok(entry.renderSpec.length > 10);
  }
});

test('landmark anchors resolve through each pack projection, not gameplay pos', () => {
  const manifests = new Map<string, WorldManifest>();
  const load = (basePath: string): WorldManifest => {
    const cached = manifests.get(basePath);
    if (cached) return cached;
    const manifest = JSON.parse(
      readFileSync(new URL(`../public/${basePath}/manifest.json`, import.meta.url), 'utf8'),
    ) as WorldManifest;
    manifests.set(basePath, manifest);
    return manifest;
  };
  const baseFor: Record<string, string> = {
    nlongkak: 'world/v1',
    mokolo: 'world/mokolo/v1',
    ngoa_ekelle: 'world/ngoa-ekelle/v1',
    boulevard: 'world/boulevard/v1',
    lac_municipal: 'world/lac-municipal/v1',
    mont_febe: 'world/mont-febe/v1',
  };
  for (const entry of Object.values(LANDMARK_REGISTER)) {
    assert.ok(entry.wgs84 && entry.game, `${entry.id} needs a sourced anchor`);
    const manifest = load(baseFor[entry.districtId]);
    const transform = WorldTransform.fromManifest(manifest);
    const derived = transform.lonLatFromGame(entry.game!);
    assert.ok(Math.abs(derived.lon - entry.wgs84!.lon) < 2e-5, `${entry.id} lon`);
    assert.ok(Math.abs(derived.lat - entry.wgs84!.lat) < 2e-5, `${entry.id} lat`);
    assert.ok(entry.game!.x >= manifest.bounds.minX && entry.game!.x <= manifest.bounds.maxX);
    assert.ok(entry.game!.z >= manifest.bounds.minZ && entry.game!.z <= manifest.bounds.maxZ);
  }
});

test('museum landmark anchors on the real OSM building footprint in boulevard', () => {
  const entry = LANDMARK_REGISTER.museum;
  assert.equal(entry.buildingId, 'osm-a376559242');
  const meta = JSON.parse(
    readFileSync(new URL('../public/world/boulevard/v1/buildings/c_0_0.json', import.meta.url), 'utf8'),
  ) as Array<{ id: string; sourceId: string; tags?: Record<string, string> }>;
  const match = meta.find((building) => building.id === entry.buildingId);
  assert.ok(match, 'museum OSM building missing from c_0_0');
  assert.equal(match!.sourceId, 'a376559242');
  assert.equal(match!.tags?.tourism, 'museum');
  assert.equal(entry.osmFeature, 'area/376559242');
});

test('skipped landmarks add no geometry and keep existing OSM meshes only', () => {
  for (const id of ['febe_viewpoint', 'lac_path', 'nlongkak_roundabout', 'university_gate', 'mokolo_hall', 'boulevard_parade']) {
    const entry = LANDMARK_REGISTER[id];
    assert.equal(entry.rendered, false, `${id} should not add geometry`);
    assert.equal(entry.buildingId, undefined);
    assert.ok(['skipped_no_safe_match', 'existing_osm_mesh'].includes(entry.status));
  }
  assert.equal(landmarkForBuilding('boulevard', 'osm-a376559242')?.id, 'museum');
  assert.equal(landmarkForBuilding('nlongkak', 'osm-a376559242'), null);
  assert.equal(landmarkForBuilding('boulevard', 'osm-other'), null);
});

test('museum detail is deterministic, finite and bounded in the near mesh only', () => {
  const hf = flatField();
  const building = museumBuilding();
  const first = buildBuildingGeometry([building], [museumDecoded()], hf, 'high', 'solid', 'boulevard');
  const second = buildBuildingGeometry([building], [museumDecoded()], hf, 'high', 'solid', 'boulevard');
  const control = buildBuildingGeometry([museumBuilding('osm-control')], [museumDecoded()], hf, 'high', 'solid', 'boulevard');
  const far = buildBuildingGeometry([building], [museumDecoded()], hf, 'low', 'solid', 'boulevard');
  assert.ok(first && second && control && far);
  for (const geometry of [first!, second!, control!, far!]) {
    const positions = (geometry.attributes.position as THREE.BufferAttribute).array;
    for (let i = 0; i < positions.length; i++) assert.ok(Number.isFinite(positions[i]));
  }
  assert.deepEqual(
    Array.from((first!.attributes.position as THREE.BufferAttribute).array),
    Array.from((second!.attributes.position as THREE.BufferAttribute).array),
  );
  const added = triangles(first) - triangles(control);
  assert.ok(added > 0, 'museum frontage should add geometry');
  assert.ok(added <= 400, `museum frontage added ${added} triangles, above the cap`);
  // Low tier is far massing only: no bespoke frontage.
  assert.ok(triangles(far) < triangles(first!));
  first!.dispose();
  second!.dispose();
  control!.dispose();
  far!.dispose();
});

test('museum frontage avoids a blocked longest edge and stays on the clear side', () => {
  const hf = flatField();
  const museum = museumBuilding();
  const blocker: BuildingGeometry = {
    meta: {
      ...museum.meta,
      id: 'osm-blocker',
      sourceId: 'blocker',
      classification: 'small_house',
      name: 'Blocker house',
    },
    // Sits directly in front of the museum's longest edge (x = 28).
    ring: [[34, -36], [46, -36], [46, -18], [34, -18]],
  };
  const blockerDecoded: DecodedBuilding = {
    ...museumDecoded(),
    ring: blocker.ring as [number, number][],
    classification: 'small_house',
  };
  const control = buildBuildingGeometry([blocker], [blockerDecoded], hf, 'high', 'solid', 'boulevard');
  const withLandmark = buildBuildingGeometry(
    [museum, blocker],
    [museumDecoded(), blockerDecoded],
    hf,
    'high',
    'solid',
    'boulevard',
  );
  const museumControl = buildBuildingGeometry([museum], [museumDecoded()], hf, 'high', 'solid', undefined);
  assert.ok(control && withLandmark && museumControl);
  // Added vertices are present in the combined mesh and not in either control.
  const keys = (geometry: THREE.BufferGeometry) => {
    const values = (geometry.attributes.position as THREE.BufferAttribute).array;
    const set = new Set<string>();
    for (let i = 0; i < values.length; i += 3) {
      set.add(`${values[i].toFixed(2)},${values[i + 1].toFixed(2)},${values[i + 2].toFixed(2)}`);
    }
    return set;
  };
  const combined = (withLandmark!.attributes.position as THREE.BufferAttribute).array;
  const blockerKeys = keys(control!);
  const museumKeys = keys(museumControl!);
  const added: number[][] = [];
  for (let i = 0; i < combined.length; i += 3) {
    const key = `${combined[i].toFixed(2)},${combined[i + 1].toFixed(2)},${combined[i + 2].toFixed(2)}`;
    if (!blockerKeys.has(key) && !museumKeys.has(key)) added.push([combined[i], combined[i + 1], combined[i + 2]]);
  }
  assert.ok(added.length > 0, 'landmark frontage should be present');
  const maxX = Math.max(...added.map((vertex) => vertex[0]));
  assert.ok(maxX < 5, `frontage should move to the clear x=0 side, got maxX=${maxX.toFixed(2)}`);
  control!.dispose();
  withLandmark!.dispose();
  museumControl!.dispose();
});
