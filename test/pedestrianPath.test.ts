import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHeightfield } from '../src/world/terrain.ts';
import type { BuildingGeometry, WorldData, WorldManifest, WorldRoad } from '../src/world/types.ts';
import { loadChunk, loadManifest, loadWorldData } from '../src/world/loader.ts';
import { npcSchedulePosition } from '../src/data/places.ts';
import { GeoCollisionWorld } from '../src/render/geo/collision.ts';
import { RoadIndex } from '../src/render/geo/roadIndex.ts';
import { createGeoAdapter } from '../src/render/geo/adapter.ts';
import { bridgeDeckHalfWidth } from '../src/render/geo/bridges.ts';

function field() {
  return createHeightfield(3, 3, 10, 0, -20, new Float32Array(9), 0, 0);
}

function road(overrides: Partial<WorldRoad> = {}): WorldRoad {
  return {
    id: 'r',
    sourceId: 'r',
    name: 'Road',
    roadClass: 'residential',
    points: [[0, 0], [10, 0]],
    nodeIds: [1, 2],
    width: 6.5,
    widthStatus: 'inferred',
    oneway: false,
    bridge: false,
    tunnel: false,
    surface: 'asphalt',
    walkable: true,
    provenance: {
      source: 'openstreetmap',
      sourceId: 'r',
      sourceVersion: 'test',
      license: 'ODbL-1.0',
      geometryStatus: 'real',
      heightStatus: 'inferred',
    },
    ...overrides,
  };
}

function blocker(): BuildingGeometry {
  return {
    meta: {
      id: 'blocker',
      source: 'openstreetmap',
      sourceId: 'blocker',
      classification: 'shop',
      height: 8,
      floors: 2,
      area: 400,
      confidence: 0.8,
      geometryStatus: 'real',
      heightStatus: 'inferred',
      architectureStatus: 'designed',
      gameplayStatus: 'designed',
    },
    ring: [[90, -110], [110, -110], [110, -90], [90, -90]],
  };
}

function world(roads: WorldRoad[]): WorldData {
  const manifest: WorldManifest = {
    format: 'yaounde-life-world',
    formatVersion: 1,
    worldVersion: 'path-test-v1',
    generatorVersion: 'test',
    generatedAt: new Date(0).toISOString(),
    area: { id: 'nlongkak', name: 'Nlongkak', description: 'test' },
    projection: { id: 'EPSG:32632', name: 'UTM 32N', zone: 32, hemisphere: 'N', datum: 'WGS84', centralMeridian: 9 },
    origin: { lon: 11.5, lat: 3.87, east: 0, north: 0 },
    unitsPerMetre: 1,
    verticalScale: 1,
    verticalOffset: 0,
    elevationDatum: 'test',
    terrainCellSize: 8,
    coarseTerrainCellSize: 16,
    chunkSize: 512,
    bounds: { minX: 0, maxX: 512, minZ: -512, maxZ: 0, minEast: 0, maxEast: 512, minNorth: 0, maxNorth: 512 },
    waterLevel: null,
    sources: [],
    featureCounts: { chunks: 1, roads: roads.length, buildings: 1, pois: 0, waterPolygons: 0, waterways: 0, terrainSamples: 9 },
    chunks: [],
    contentHash: '',
    validation: { ok: true, errors: [], warnings: [] },
  };
  return {
    manifest,
    roads,
    pois: [],
    water: [],
    waterways: [],
    districts: [{
      id: 'nlongkak',
      name: 'Nlongkak',
      nameFr: 'Nlongkak',
      lon: 11.5,
      lat: 3.88,
      gameX: 100,
      gameZ: -100,
      provenance: { source: 'openstreetmap', sourceVersion: 'test', license: 'ODbL-1.0', geometryStatus: 'real' },
    }],
    coarseTerrain: field(),
  };
}

test('named NPC walk routes follow the road network around buildings', () => {
  const roads = [
    road({ id: 'west', points: [[50, -100], [50, -150]], nodeIds: [10, 11] }),
    road({ id: 'south', points: [[50, -150], [150, -150]], nodeIds: [11, 12] }),
    road({ id: 'east', points: [[150, -150], [150, -100]], nodeIds: [12, 13] }),
  ];
  const collision = new GeoCollisionWorld();
  collision.addChunk('c', [blocker()]);
  const adapter = createGeoAdapter({
    world: world(roads),
    collision,
    roads: new RoadIndex(roads),
    terrainHeight: () => 0,
  });
  const route: Array<[number, number]> | null = adapter.walkRoute?.(50, -100, 150, -100) ?? null;
  assert.ok(route, 'a connected road network should produce a route');
  assert.ok(route!.length >= 4);
  assert.ok(route!.some(([, z]) => z < -130), 'route should detour south of the blocked direct line');
  assert.ok(Math.abs(route![1][1] + 100) < 0.5 && Math.abs(route![1][0] - 50) > 3, 'route should step onto a sidewalk offset');
  assert.ok(Math.hypot(route![0][0] - 50, route![0][1] + 100) < 0.6);
  const end = route![route!.length - 1];
  assert.ok(Math.hypot(end[0] - 150, end[1] + 100) < 0.6);

  for (let i = 0; i < route!.length - 1; i++) {
    const ax: number = route![i][0];
    const az: number = route![i][1];
    const bx: number = route![i + 1][0];
    const bz: number = route![i + 1][1];
    const length = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(length / 2));
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      assert.equal(collision.nearBuilding(x, z, 0.1), false, `route leg enters blocker at ${x.toFixed(1)},${z.toFixed(1)}`);
      const [rx, rz] = collision.resolve(x, z, 0.36);
      assert.ok(Math.hypot(rx - x, rz - z) < 0.4, `route leg is blocked at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
});

test('named NPC walk routes are null when no road is in reach', () => {
  const roads = [road()];
  const adapter = createGeoAdapter({
    world: world(roads),
    collision: new GeoCollisionWorld(),
    roads: new RoadIndex(roads),
    terrainHeight: () => 0,
  });
  assert.equal(adapter.walkRoute?.(5000, 5000, 4000, 4000), null);
});

test('named NPC routes bridge a short disconnected footpath gap directly', () => {
  const roads = [
    road({ id: 'west', points: [[50, -100], [50, -150]], nodeIds: [40, 41] }),
    road({ id: 'east', points: [[74, -100], [74, -150]], nodeIds: [42, 43] }),
  ];
  const collision = new GeoCollisionWorld();
  const adapter = createGeoAdapter({
    world: world(roads),
    collision,
    roads: new RoadIndex(roads),
    terrainHeight: () => 0,
  });
  const route: Array<[number, number]> | null = adapter.walkRoute?.(50, -125, 74, -125) ?? null;
  assert.ok(route, 'a safe short gap should keep the NPC walking');
  assert.equal(route!.length, 2);
  assert.ok(Math.abs(route![0][0] - 50) < 0.1);
  assert.ok(Math.abs(route![1][0] - 74) < 0.1);
  assert.equal(collision.nearBuilding(62, -125, 0.2), false);
});

test('named NPC routes do not invent long off-road shortcuts', () => {
  const roads = [
    road({ id: 'west', points: [[50, -100], [50, -150]], nodeIds: [40, 41] }),
    road({ id: 'east', points: [[150, -100], [150, -150]], nodeIds: [42, 43] }),
  ];
  const adapter = createGeoAdapter({
    world: world(roads),
    collision: new GeoCollisionWorld(),
    roads: new RoadIndex(roads),
    terrainHeight: () => 0,
  });
  assert.equal(adapter.walkRoute?.(50, -125, 150, -125), null);
});

test('bridge parapets keep the player and pedestrians on the deck', () => {
  const bridgeRoad = road({
    id: 'deck',
    bridge: true,
    width: 6.5,
    points: [[0, -100], [200, -100]],
    nodeIds: [50, 51],
  });
  const half = bridgeDeckHalfWidth(bridgeRoad);
  const adapter = createGeoAdapter({
    world: world([bridgeRoad]),
    collision: new GeoCollisionWorld(),
    roads: new RoadIndex([bridgeRoad]),
    terrainHeight: () => 0,
  });
  const [centerX, centerZ] = adapter.collide(100, -100, 0.42);
  assert.equal(centerX, 100);
  assert.equal(centerZ, -100);
  const [edgeX, edgeZ] = adapter.collide(100, -100 + half - 0.1, 0.42);
  assert.equal(edgeX, 100);
  assert.ok(edgeZ <= -100 + half - 0.25 - 0.42 + 1e-6, `expected parapet clamp, got ${edgeZ}`);
  assert.ok(edgeZ > -100 + 4, 'clamp should stay near the deck edge');
});

test('anonymous crowd anchors snap to a street instead of staying off-road', () => {
  const roads = [
    road({ id: 'far-street', points: [[0, -160], [0, -100]], width: 6.5, nodeIds: [70, 71] }),
  ];
  const adapter = createGeoAdapter({
    world: world(roads),
    collision: new GeoCollisionWorld(),
    roads: new RoadIndex(roads),
    terrainHeight: () => 0,
  });
  const placed = adapter.placePedestrian(0, -40);
  assert.ok(Math.hypot(placed[0], placed[1] + 40) > 20, 'the anchor should move to the street');
  const hit = new RoadIndex(roads).nearest(placed[0], placed[1], 20);
  assert.ok(hit, 'the placed pedestrian should be near a road');
  assert.equal(hit!.road.id, 'far-street');
  assert.ok(hit!.distance <= 6.5 / 2 + 0.9 + 0.4);
});

test('named NPC schedule anchors snap onto a street from beyond the crowd radius', () => {
  const roads = [road({ points: [[0, -100], [200, -100]], nodeIds: [1, 2] })];
  const collision = new GeoCollisionWorld();
  const adapter = createGeoAdapter({
    world: world(roads),
    collision,
    roads: new RoadIndex(roads),
    terrainHeight: () => 0,
  });
  const placed = adapter.placeNamedPedestrian?.(100, -150);
  assert.ok(placed, 'the adapter should expose scheduled placement');
  assert.ok(Math.abs(placed![1] + 100) < 6, `scheduled target should be on the road, got ${placed}`);
  assert.equal(collision.nearBuilding(placed![0], placed![1], 0.2), false);
  const [rx, rz] = collision.resolve(placed![0], placed![1], 0.36);
  assert.ok(Math.hypot(rx - placed![0], rz - placed![1]) < 0.05);
});

test('a real Nlongkak schedule leg produces a safe named-NPC route', async () => {
  const PUBLIC = new URL('../public/', import.meta.url);
  const fetchImpl = (async (input: string | URL | Request) => {
    const url = String(input).replace(/^https?:\/\/[^/]+/, '');
    return new Response(readFileSync(new URL(url.replace(/^\/app\//, ''), PUBLIC)));
  }) as typeof fetch;
  const baseUrl = '/app/world/v1';
  const manifest = await loadManifest(baseUrl, {
    fetchImpl,
    expectedWorldVersion: 'nlongkak-2026-10-30-v2',
    expectedAreaId: 'nlongkak',
  });
  const world = await loadWorldData(baseUrl, manifest, { fetchImpl });
  const collision = new GeoCollisionWorld();
  for (const ref of manifest.chunks) {
    const chunk = await loadChunk(baseUrl, manifest, ref, { fetchImpl });
    collision.addChunk(ref.id, chunk.buildings);
  }
  const adapter = createGeoAdapter({
    world,
    collision,
    roads: new RoadIndex(world.roads),
    terrainHeight: () => 0,
  });
  const from = npcSchedulePosition('restaurant_nlongkak');
  const to = npcSchedulePosition('street_nlongkak');
  const fromAnchor = adapter.toWorldPosition(from.district, from.pos);
  const toAnchor = adapter.toWorldPosition(to.district, to.pos);
  const placedFrom = adapter.placeNamedPedestrian?.(fromAnchor[0], fromAnchor[1]);
  const placedTo = adapter.placeNamedPedestrian?.(toAnchor[0], toAnchor[1]);
  assert.ok(placedFrom && placedTo);
  const route = adapter.walkRoute?.(placedFrom![0], placedFrom![1], placedTo![0], placedTo![1]) ?? null;
  assert.ok(route, 'the real street graph should route this schedule leg');
  assert.ok(Math.hypot(route![0][0] - placedFrom![0], route![0][1] - placedFrom![1]) < 0.6);
  const end = route![route!.length - 1];
  assert.ok(Math.hypot(end[0] - placedTo![0], end[1] - placedTo![1]) < 0.6);
  for (let i = 0; i < route!.length - 1; i++) {
    const ax: number = route![i][0];
    const az: number = route![i][1];
    const bx: number = route![i + 1][0];
    const bz: number = route![i + 1][1];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      assert.equal(collision.nearBuilding(x, z, 0.1), false, `real route enters a building at ${x.toFixed(1)},${z.toFixed(1)}`);
      const [rx, rz] = collision.resolve(x, z, 0.36);
      assert.ok(Math.hypot(rx - x, rz - z) < 0.4, `real route is blocked at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
});
