import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadChunk, loadManifest, loadWorldData } from '../src/world/loader.ts';
import { GeoCollisionWorld } from '../src/render/geo/collision.ts';
import { RoadIndex, type NearestRoadPoint } from '../src/render/geo/roadIndex.ts';
import { createGeoAdapter } from '../src/render/geo/adapter.ts';
import { crowdForDistrict } from '../src/sim/npcsim.ts';
import type { DistrictId } from '../src/sim/types.ts';

interface Pack {
  id: string;
  basePath: string;
  version: string;
}

const PACKS: Pack[] = [
  { id: 'nlongkak', basePath: 'world/v1', version: 'nlongkak-2026-10-30-v2' },
  { id: 'mvog_mbi', basePath: 'world/mvog-mbi/v1', version: 'mvog-mbi-2026-10-30-v1' },
  { id: 'mokolo', basePath: 'world/mokolo/v1', version: 'mokolo-2026-10-30-v1' },
  { id: 'bastos', basePath: 'world/bastos/v1', version: 'bastos-2026-10-30-v1' },
  { id: 'ngoa_ekelle', basePath: 'world/ngoa-ekelle/v1', version: 'ngoa-ekelle-2026-10-30-v1' },
  { id: 'boulevard', basePath: 'world/boulevard/v1', version: 'boulevard-2026-10-30-v1' },
  { id: 'lac_municipal', basePath: 'world/lac-municipal/v1', version: 'lac-municipal-2026-10-30-v1' },
  { id: 'mvan', basePath: 'world/mvan/v1', version: 'mvan-2026-10-30-v1' },
  { id: 'mont_febe', basePath: 'world/mont-febe/v1', version: 'mont-febe-2026-10-30-v1' },
];

const PATH_SURFACES = new Set(['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track']);

function roadOffset(road: { roadClass: string; width: number }): number {
  return PATH_SURFACES.has(road.roadClass)
    ? Math.max(0, Math.min(0.9, road.width / 2 - 0.3))
    : Math.max(0.85, road.width / 2 + 0.9);
}

test('anonymous crowds stay on the street network across every pack', async () => {
  const PUBLIC = new URL('../public/', import.meta.url);
  const fetchImpl = (async (input: string | URL | Request) => {
    const url = String(input).replace(/^https?:\/\/[^/]+/, '');
    return new Response(readFileSync(new URL(url.replace(/^\/app\//, ''), PUBLIC)));
  }) as typeof fetch;

  let checked = 0;
  for (const pack of PACKS) {
    const baseUrl = `/app/${pack.basePath}`;
    const manifest = await loadManifest(baseUrl, {
      fetchImpl,
      expectedWorldVersion: pack.version,
      expectedAreaId: pack.id,
    });
    const world = await loadWorldData(baseUrl, manifest, { fetchImpl });
    const collision = new GeoCollisionWorld();
    for (const ref of manifest.chunks) {
      const chunk = await loadChunk(baseUrl, manifest, ref, { fetchImpl });
      collision.addChunk(ref.id, chunk.buildings);
    }
    const roads = new RoadIndex(world.roads);
    const adapter = createGeoAdapter({
      world,
      collision,
      roads,
      terrainHeight: () => 0,
    });
    const district = pack.id as DistrictId;
    const center = adapter.crowdCenter(district);
    const radius = adapter.crowdRadius(district);

    for (const day of [1, 4, 7]) {
      for (const minute of [8 * 60, 12 * 60, 18 * 60]) {
        const crowd = crowdForDistrict(district, day, minute, 40, center, radius);
        for (const member of crowd) {
          const [x, z] = adapter.placePedestrian(member.pos[0], member.pos[1]);
          checked += 1;
          assert.equal(
            collision.nearBuilding(x, z, 0.15),
            false,
            `${pack.id}: pedestrian placed in a building at ${x.toFixed(1)},${z.toFixed(1)}`,
          );
          let hit: NearestRoadPoint | null = null;
          let onStreet = false;
          const seen = new Set<string>();
          for (let attempt = 0; attempt < 8; attempt++) {
            hit = roads.nearest(x, z, 40, (road) => !road.tunnel && !seen.has(road.id));
            if (!hit) break;
            if (hit.distance <= roadOffset(hit.road) + 0.8) {
              onStreet = true;
              break;
            }
            seen.add(hit.road.id);
          }
          assert.ok(
            onStreet,
            `${pack.id}: pedestrian from ${member.pos[0].toFixed(1)},${member.pos[1].toFixed(1)} ` +
              `landed off-street at ${x.toFixed(1)},${z.toFixed(1)} ` +
              `(nearest ${hit?.road.id ?? 'none'} ${hit?.distance.toFixed(1) ?? '?'}m)`,
          );
        }
      }
    }
  }
  assert.ok(checked >= 500, `expected broad crowd coverage, checked ${checked} placements`);
});
