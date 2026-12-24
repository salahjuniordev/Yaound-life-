import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import { createHeightfield } from '../src/world/terrain.ts';
import type { BuildingGeometry, Heightfield, WorldRoad } from '../src/world/types.ts';
import type { DecodedBuilding } from '../src/world/buildings.ts';
import {
  FRONTAGE_DETAIL_LIMITS,
  ROOF_DETAIL_LIMITS,
  STREET_EDGE_LIMITS,
  buildBuildingGeometry,
  buildPropsGeometry,
} from '../src/render/geo/geometry.ts';

function bigFlatField(): Heightfield {
  const n = 65;
  return createHeightfield(n, n, 10, 0, -640, new Float32Array(n * n), 0, 0);
}

function road(overrides: Partial<WorldRoad> = {}): WorldRoad {
  return {
    id: 'w-detail',
    sourceId: 'w-detail',
    name: 'Detail road',
    roadClass: 'residential',
    points: [[20, -100], [300, -100], [560, -120]],
    nodeIds: [1, 2, 3],
    width: 7,
    widthStatus: 'inferred',
    oneway: false,
    bridge: false,
    tunnel: false,
    surface: 'asphalt',
    walkable: true,
    provenance: {
      source: 'openstreetmap',
      sourceId: 'w-detail',
      sourceVersion: 'test',
      license: 'ODbL-1.0',
      geometryStatus: 'real',
      heightStatus: 'inferred',
    },
    ...overrides,
  };
}

function flatBuilding(): BuildingGeometry {
  return {
    meta: {
      id: 'osm-detail-a',
      source: 'openstreetmap',
      sourceId: 'a-detail',
      classification: 'apartment',
      height: 7,
      floors: 2,
      area: 160,
      confidence: 1,
      geometryStatus: 'real',
      heightStatus: 'inferred',
      architectureStatus: 'procedural',
      gameplayStatus: 'designed',
    },
    ring: [[100, -140], [116, -140], [116, -124], [100, -124]],
  };
}

function flatDecoded(): DecodedBuilding {
  return {
    ring: [[100, -140], [116, -140], [116, -124], [100, -124]],
    classification: 'apartment',
    flags: 0,
    height: 7,
    wall: [190, 180, 165],
    roof: [120, 80, 60],
  };
}

function triangles(geometry: THREE.BufferGeometry | null): number {
  if (!geometry) return 0;
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

function assertFinite(geometry: THREE.BufferGeometry | null, label: string) {
  assert.ok(geometry, `${label} should build`);
  const values = (geometry!.attributes.position as THREE.BufferAttribute).array;
  assert.ok(values.length > 0, `${label} should have positions`);
  for (let i = 0; i < values.length; i++) assert.ok(Number.isFinite(values[i]), `${label} finite`);
}

test('detail caps are progressive and keep low tier empty', () => {
  assert.equal(ROOF_DETAIL_LIMITS.low, 0);
  assert.equal(FRONTAGE_DETAIL_LIMITS.low, 0);
  assert.equal(STREET_EDGE_LIMITS.low, 0);
  assert.ok(ROOF_DETAIL_LIMITS.mid > 0 && ROOF_DETAIL_LIMITS.high >= ROOF_DETAIL_LIMITS.mid);
  assert.ok(FRONTAGE_DETAIL_LIMITS.mid > 0 && FRONTAGE_DETAIL_LIMITS.high >= FRONTAGE_DETAIL_LIMITS.mid);
  assert.ok(STREET_EDGE_LIMITS.mid > 0 && STREET_EDGE_LIMITS.high >= STREET_EDGE_LIMITS.mid);
});

test('roof clutter is deterministic, finite and near-tier only', () => {
  const hf = bigFlatField();
  const building = flatBuilding();
  const decoded = flatDecoded();
  const highA = buildBuildingGeometry([building], [decoded], hf, 'high', 'solid', 'nlongkak');
  const highB = buildBuildingGeometry([building], [decoded], hf, 'high', 'solid', 'nlongkak');
  const mid = buildBuildingGeometry([building], [decoded], hf, 'mid', 'solid', 'nlongkak');
  const low = buildBuildingGeometry([building], [decoded], hf, 'low', 'solid', 'nlongkak');
  for (const geometry of [highA, highB, mid, low]) assertFinite(geometry, 'roof building');
  assert.deepEqual(
    Array.from((highA!.attributes.position as THREE.BufferAttribute).array),
    Array.from((highB!.attributes.position as THREE.BufferAttribute).array),
  );
  assert.ok(triangles(highA) > triangles(low), 'high roof detail should add triangles over low');
  assert.ok(triangles(mid) > triangles(low), 'mid roof detail should add triangles over low');
  highA!.dispose();
  highB!.dispose();
  mid!.dispose();
  low!.dispose();
});

test('street-edge detail is capped per chunk, deterministic and finite', () => {
  const hf = bigFlatField();
  const detailRoad = road();
  const highA = buildPropsGeometry('chunk-detail', [detailRoad], [], hf, 'high', []);
  const highB = buildPropsGeometry('chunk-detail', [detailRoad], [], hf, 'high', []);
  const mid = buildPropsGeometry('chunk-detail', [detailRoad], [], hf, 'mid', []);
  const low = buildPropsGeometry('chunk-detail', [detailRoad], [], hf, 'low', []);
  assertFinite(highA.geometry, 'high props');
  assertFinite(mid.geometry, 'mid props');
  assertFinite(low.geometry, 'low props');
  assert.ok(highA.counts.streetEdge > 0, 'high tier should place street-edge items');
  assert.ok(highA.counts.streetEdge <= STREET_EDGE_LIMITS.high);
  assert.ok(mid.counts.streetEdge <= STREET_EDGE_LIMITS.mid);
  assert.equal(low.counts.streetEdge, 0);
  assert.deepEqual(
    Array.from((highA.geometry!.attributes.position as THREE.BufferAttribute).array),
    Array.from((highB.geometry!.attributes.position as THREE.BufferAttribute).array),
  );
  for (const obstacle of highA.obstacles) {
    assert.ok(Number.isFinite(obstacle.x) && Number.isFinite(obstacle.z) && obstacle.r > 0);
  }
  highA.geometry?.dispose();
  highB.geometry?.dispose();
  mid.geometry?.dispose();
  low.geometry?.dispose();
});
