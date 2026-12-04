/**
 * Fixed-coordinate visual capture for the graphics phases.
 *
 * Review-only: this file is not part of the production bundle. It renders the
 * real production lighting (`SkyAndWeather`) and the real production geometry
 * builders through the real pack loader, from a fixed camera defined in
 * `review/visual-baseline.json`, so a before/after pair can be compared at the
 * same coordinates, clock, weather and quality tier.
 *
 * Gating: Vite's build input is `index.html`, so nothing under `review/` ends up
 * in `dist/` or the app-shell precache. The page exists only while
 * `npm run dev` is running. No gameplay code path imports it.
 *
 * URL: /review/visual-capture.html?entry=<id>[&quality=high]
 */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAndWeather } from '../src/render/Sky';
import { qualityTiers, type QualityTier } from '../src/render/controls';
import { useGame } from '../src/state/store';
import { findChunkRef, loadChunk, loadManifest, loadWorldData, type LoadedChunk } from '../src/world/loader';
import { heightAt } from '../src/world/terrain';
import { WorldTransform } from '../src/world/transform';
import {
  buildBuildingGeometry,
  buildPropsGeometry,
  buildRoadGeometry,
  buildTerrainGeometry,
  buildWaterGeometry,
  buildWaterwaysGeometry,
} from '../src/render/geo/geometry';
import { GEO_LOD_POLICY } from '../src/render/geo/lodPolicy';
import { roadsForChunk } from '../src/world/roads';
import type { Heightfield, WorldManifest, WorldRoad } from '../src/world/types';

interface BaselineEntry {
  id: string;
  pack: string;
  districtId: string;
  basePath: string;
  worldVersion: string;
  manifestContentHash: string | null;
  view: string;
  osmFeature: string | null;
  matchedFeature: string;
  anchorSource: string;
  note: string;
  wgs84: { lon: number; lat: number };
  game: { x: number; z: number };
  framing: { eye: [number, number, number]; target: [number, number, number]; fov: number };
  quality: QualityTier;
  minute: number;
  weather: string;
  viewport: [number, number];
  dpr: number;
  hidden: string[];
}

interface CaptureResult {
  ready: boolean;
  error?: string;
  entry?: BaselineEntry;
  pack?: { id: string; worldVersion: string; contentHash: string | null };
  camera?: { eye: [number, number, number]; target: [number, number, number]; fov: number };
  ground?: { eye: number; target: number };
  renderer?: string;
  triangles?: number;
  calls?: number;
  chunks?: string[];
  tier?: string;
}

declare global {
  interface Window {
    __visualCapture?: CaptureResult;
  }
}

const params = new URLSearchParams(location.search);
const entryId = params.get('entry') ?? '';
const qualityParam = (params.get('quality') ?? '') as QualityTier;
const statusEl = document.getElementById('status')!;
const labelEl = document.getElementById('label')!;

const MULTI_MATERIALS = {
  terrain: () => new THREE.MeshLambertMaterial({ vertexColors: true }),
  roads: () =>
    new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }),
  buildings: () =>
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }),
  props: () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  water: () => new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.86 }),
};

function chunkDistance(manifest: WorldManifest, chunk: WorldManifest['chunks'][number], x: number, z: number): number {
  const dx = Math.max(chunk.bounds.minX - x, 0, x - chunk.bounds.maxX);
  const dz = Math.max(chunk.bounds.minZ - z, 0, z - chunk.bounds.maxZ);
  return Math.hypot(dx, dz);
}

/** Nearest chunks to the anchor, matching the high-tier 9-chunk working set. */
function chunksNear(manifest: WorldManifest, x: number, z: number, count: number): string[] {
  return [...manifest.chunks]
    .sort((a, b) => {
      const da = chunkDistance(manifest, a, x, z);
      const db = chunkDistance(manifest, b, x, z);
      if (da !== db) return da - db;
      return a.id.localeCompare(b.id);
    })
    .slice(0, count)
    .map((c) => c.id);
}

function groundFrom(chunks: Map<string, LoadedChunk>, x: number, z: number): number {
  let best: Heightfield | null = null;
  let bestD = Infinity;
  for (const chunk of chunks.values()) {
    const hf = chunk.terrain;
    const maxX = hf.originX + (hf.width - 1) * hf.cellSize;
    const maxZ = hf.originZ + (hf.height - 1) * hf.cellSize;
    const cx = Math.max(hf.originX, Math.min(maxX, x));
    const cz = Math.max(hf.originZ, Math.min(maxZ, z));
    const d = Math.hypot(cx - x, cz - z);
    if (d < bestD) {
      bestD = d;
      best = hf;
    }
  }
  return best ? heightAt(best, x, z) : 0;
}

function CaptureScene({ entry }: { entry: BaselineEntry }) {
  const { scene, gl, camera, size } = useThree();
  const chunksRef = useRef(new Map<string, LoadedChunk>());
  const resolvedRef = useRef<CaptureResult>({ ready: false });
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let live = true;
    const quality = entry.quality;
    const tier = qualityTiers[quality] ?? qualityTiers.mid;

    async function run() {
      try {
        const baseUrl = `/${entry.basePath}`;
        const manifest = await loadManifest(baseUrl);
        const networkResponse = await fetch(`${baseUrl.replace(/\/$/, '')}/roads/network.json`);
        if (!networkResponse.ok) throw new Error(`HTTP ${networkResponse.status} for roads/network.json`);
        const globalRoads = (await networkResponse.json()) as WorldRoad[];
        const worldData = await loadWorldData(baseUrl, manifest);
        const ids = chunksNear(manifest, entry.game.x, entry.game.z, 9);
        const chunks = chunksRef.current;
        for (const id of ids) {
          const ref = findChunkRef(manifest, id);
          if (!ref) throw new Error(`missing chunk ${id}`);
          if (!live) return;
          const chunk = await loadChunk(baseUrl, manifest, ref);
          chunks.set(id, chunk);
          const localRoads = roadsForChunk(globalRoads, chunk.ref.bounds);
          const group = new THREE.Group();
          group.name = `capture-${id}`;
          const distance = chunkDistance(manifest, ref, entry.game.x, entry.game.z);
          const shadowCaster = quality === 'high' && distance < GEO_LOD_POLICY[quality].shadowCasters;

          const terrain = buildTerrainGeometry(chunk.terrain, quality);
          if (terrain) {
            const mesh = new THREE.Mesh(terrain, MULTI_MATERIALS.terrain());
            mesh.name = `terrain-${id}`;
            mesh.receiveShadow = tier.shadows;
            group.add(mesh);
          }
          const roads = buildRoadGeometry(localRoads, chunk.terrain, quality);
          if (roads) {
            const mesh = new THREE.Mesh(roads, MULTI_MATERIALS.roads());
            mesh.name = `roads-${id}`;
            mesh.receiveShadow = tier.shadows;
            group.add(mesh);
          }
          const buildings = buildBuildingGeometry(chunk.buildings, chunk.decodedBuildings, chunk.terrain, quality);
          if (buildings) {
            const mesh = new THREE.Mesh(buildings, MULTI_MATERIALS.buildings());
            mesh.name = `buildings-${id}`;
            mesh.castShadow = shadowCaster;
            mesh.receiveShadow = tier.shadows;
            group.add(mesh);
          }
          const props = buildPropsGeometry(id, localRoads, chunk.buildings, chunk.terrain, quality, chunk.pois);
          if (props.geometry) {
            const mesh = new THREE.Mesh(props.geometry, MULTI_MATERIALS.props());
            mesh.name = `props-${id}`;
            mesh.castShadow = shadowCaster;
            mesh.receiveShadow = tier.shadows;
            group.add(mesh);
          }
          scene.add(group);
        }

        // Water is a pack-level layer, exactly as GeoScene builds it.
        const water = buildWaterGeometry(worldData.water, manifest.waterLevel ?? 0);
        if (water) {
          const mesh = new THREE.Mesh(water, MULTI_MATERIALS.water());
          mesh.name = 'water';
          scene.add(mesh);
        }
        const waterways = buildWaterwaysGeometry(worldData.waterways);
        if (waterways) {
          const mesh = new THREE.Mesh(waterways, MULTI_MATERIALS.water());
          mesh.name = 'waterways';
          scene.add(mesh);
        }

        const transform = WorldTransform.fromManifest(manifest);
        const anchorWgs = transform.lonLatFromGame({ x: entry.game.x, z: entry.game.z });
        const eyeX = entry.game.x + entry.framing.eye[0];
        const eyeZ = entry.game.z + entry.framing.eye[2];
        const targetX = entry.game.x + entry.framing.target[0];
        const targetZ = entry.game.z + entry.framing.target[2];
        const eyeGround = groundFrom(chunks, eyeX, eyeZ);
        const targetGround = groundFrom(chunks, targetX, targetZ);
        const eye: [number, number, number] = [eyeX, eyeGround + entry.framing.eye[1], eyeZ];
        const target: [number, number, number] = [targetX, targetGround + entry.framing.target[1], targetZ];

        const perspective = camera as THREE.PerspectiveCamera;
        perspective.fov = entry.framing.fov;
        perspective.aspect = size.width / size.height;
        perspective.position.set(...eye);
        perspective.lookAt(new THREE.Vector3(...target));
        perspective.updateProjectionMatrix();
        perspective.updateMatrixWorld(true);

        const context = gl.getContext();
        const info = context.getExtension('WEBGL_debug_renderer_info') as
          | { UNMASKED_RENDERER_WEBGL: number }
          | null;
        const rendererString = info
          ? String(context.getParameter(info.UNMASKED_RENDERER_WEBGL))
          : String(context.getParameter(context.RENDERER));

        // Two frames so the first frame's shadow map and fog are current.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        gl.render(scene, camera);

        resolvedRef.current = {
          ready: true,
          entry,
          pack: {
            id: entry.pack,
            worldVersion: manifest.worldVersion,
            contentHash: manifest.contentHash ?? null,
          },
          camera: { eye, target, fov: entry.framing.fov },
          ground: { eye: eyeGround, target: targetGround },
          renderer: rendererString,
          triangles: gl.info.render.triangles,
          calls: gl.info.render.calls,
          chunks: [...chunks.keys()],
          tier: quality,
        };
        // The WGS84 of the anchor is re-derived here as a runtime cross-check.
        (resolvedRef.current as CaptureResult & { anchorWgs84?: { lon: number; lat: number } }).anchorWgs84 = {
          lon: Number(anchorWgs.lon.toFixed(7)),
          lat: Number(anchorWgs.lat.toFixed(7)),
        };
        window.__visualCapture = resolvedRef.current;
        labelEl.textContent = `${entry.id} · ${entry.view}\n${Math.round(gl.info.render.triangles).toLocaleString()} triangles · ${gl.info.render.calls} draw calls · ${quality} tier\n${rendererString}`;
        statusEl.textContent = `ready · ${entry.pack} ${manifest.worldVersion} · minute ${entry.minute} · ${entry.weather}`;
        if (live) setPhase('ready');
      } catch (error) {
        const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
        window.__visualCapture = { ready: false, error: message };
        statusEl.textContent = `ERROR ${message}`;
        if (live) setPhase('error');
      }
    }

    void run();
    return () => {
      live = false;
    };
  }, [camera, entry, gl, scene, size.height, size.width]);

  useFrame(() => {
    if (phase === 'ready') gl.render(scene, camera);
  });

  return null;
}

function App({ entry }: { entry: BaselineEntry }) {
  const tier = qualityTiers[entry.quality] ?? qualityTiers.mid;
  return (
    <Canvas
      dpr={entry.dpr}
      shadows={tier.shadows}
      gl={{ antialias: entry.quality !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
      camera={{ fov: entry.framing.fov, near: 0.25, far: 900, position: [18, 12, 97] }}
      onCreated={({ gl }) => {
        // Mirrors GameCanvas.onCreated exactly (same constants, same order).
        gl.setClearColor('#cfe3f0');
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.04;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <SkyAndWeather quality={entry.quality} />
      <CaptureScene entry={entry} />
    </Canvas>
  );
}

async function boot() {
  let baseline: { entries: BaselineEntry[] };
  try {
    const response = await fetch('/review/visual-baseline.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status} for /review/visual-baseline.json`);
    baseline = (await response.json()) as { entries: BaselineEntry[] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    window.__visualCapture = { ready: false, error: message };
    statusEl.textContent = `ERROR ${message}`;
    return;
  }

  const entry = baseline.entries.find((candidate) => candidate.id === entryId) ?? baseline.entries[0];
  if (!entry) {
    window.__visualCapture = { ready: false, error: 'baseline has no entries' };
    statusEl.textContent = 'ERROR baseline has no entries';
    return;
  }
  if (qualityParam && qualityTiers[qualityParam]) entry.quality = qualityParam;

  try {
    // Production SkyAndWeather reads the game clock and weather from the store.
    useGame.setState({
      engine: {
        state: { world: { minute: entry.minute, weather: entry.weather } },
      } as never,
      player: { x: entry.game.x, z: entry.game.z } as never,
    });

    statusEl.textContent = `mounting · ${entry.id} (${entry.pack})`;
    createRoot(document.getElementById('root') ?? createAppRoot()).render(<App entry={entry} />);
  } catch (error) {
    const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
    console.error('[visual-capture] mount failed', error);
    window.__visualCapture = { ready: false, error: message };
    statusEl.textContent = `ERROR mount ${message}`;
  }
}

function createAppRoot(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  return root;
}

void boot();
