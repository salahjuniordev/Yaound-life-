import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadChunk, loadManifest, loadWorldData } from '../src/world/loader.ts';
import { npcSchedulePosition } from '../src/data/places.ts';
import { NAMED_NPCS } from '../src/data/npcs.ts';
import { GeoCollisionWorld } from '../src/render/geo/collision.ts';
import { RoadIndex } from '../src/render/geo/roadIndex.ts';
import { createGeoAdapter } from '../src/render/geo/adapter.ts';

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

test('every named NPC schedule leg routes safely across all packs', async () => {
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
    const adapter = createGeoAdapter({
      world,
      collision,
      roads: new RoadIndex(world.roads),
      terrainHeight: () => 0,
    });

    for (const npc of NAMED_NPCS) {
      for (let i = 0; i < npc.schedule.length - 1; i++) {
        const a = npcSchedulePosition(npc.schedule[i].place);
        const b = npcSchedulePosition(npc.schedule[i + 1].place);
        if (a.district !== pack.id || b.district !== pack.id) continue;
        const fromAnchor = adapter.toWorldPosition(a.district, a.pos);
        const toAnchor = adapter.toWorldPosition(b.district, b.pos);
        const from = adapter.placeNamedPedestrian?.(fromAnchor[0], fromAnchor[1]) ?? fromAnchor;
        const to = adapter.placeNamedPedestrian?.(toAnchor[0], toAnchor[1]) ?? toAnchor;
        const direct = Math.hypot(to[0] - from[0], to[1] - from[1]);
        if (direct <= 0.5) continue;
        checked += 1;
        const route = adapter.walkRoute?.(from[0], from[1], to[0], to[1]) ?? null;
        assert.ok(
          route,
          `${pack.id}: no named route for ${npc.id} ${npc.schedule[i].place} -> ${npc.schedule[i + 1].place}`,
        );
        const end = route![route!.length - 1];
        assert.ok(
          Math.hypot(end[0] - to[0], end[1] - to[1]) < 0.6,
          `${pack.id}: ${npc.id} route stopped short of ${npc.schedule[i + 1].place}`,
        );
        for (let leg = 0; leg < route!.length - 1; leg++) {
          const ax: number = route![leg][0];
          const az: number = route![leg][1];
          const bx: number = route![leg + 1][0];
          const bz: number = route![leg + 1][1];
          const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
          for (let step = 1; step <= steps; step++) {
            const t = step / steps;
            const x = ax + (bx - ax) * t;
            const z = az + (bz - az) * t;
            assert.equal(
              collision.nearBuilding(x, z, 0.1),
              false,
              `${pack.id}: ${npc.id} route enters a building at ${x.toFixed(1)},${z.toFixed(1)}`,
            );
            const [rx, rz] = collision.resolve(x, z, 0.36);
            assert.ok(
              Math.hypot(rx - x, rz - z) < 0.4,
              `${pack.id}: ${npc.id} route is blocked at ${x.toFixed(1)},${z.toFixed(1)}`,
            );
          }
        }
      }
    }
  }
  assert.ok(checked >= 40, `expected named schedule coverage, checked ${checked} legs`);
});
