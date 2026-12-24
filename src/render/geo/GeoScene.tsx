import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame, type NearbyInfo } from '../../state/store';
import type { DistrictId } from '../../sim/types';
import { loadChunk, loadManifest, loadWorldData, assertLoadedPackManifest, type LoadedChunk } from '../../world/loader';
import { worldPackBaseUrl, type WorldPackEntry } from '../../world/registry';
import { ChunkLru } from '../../world/chunkManager';
import { heightAt } from '../../world/terrain';
import { daylight } from '../sun';
import { roadsForChunk } from '../../world/roads';
import type { Heightfield, WorldData, WorldManifest, WorldRoad } from '../../world/types';
import type { QualityTier } from '../controls';
import { Crowd } from '../Crowd';
import { PlayerRig } from '../PlayerRig';
import { GeoCollisionWorld } from './collision';
import { RoadIndex } from './roadIndex';
import { createGeoAdapter } from './adapter';
import { bridgeSurfaceAt } from './bridges';
import type { WorldAdapter } from './types';
import {
  buildBuildingGeometry,
  buildPropsGeometry,
  buildRoadGeometry,
  buildTerrainGeometry,
  buildWaterGeometry,
  buildWaterwaysGeometry,
} from './geometry';
import { publishWorldMetrics } from './metrics';
import { GEO_LOD_POLICY, shouldBuildNear, shouldRetainNear } from './lodPolicy';
import { terrainEdgeMask } from './terrainEdges';

export interface GeoStatus {
  phase: 'loading' | 'ready' | 'error';
  message: string;
}

interface GeoSceneProps {
  pack: WorldPackEntry;
  quality: QualityTier;
  onInteract: (nearby: NearbyInfo) => void;
  onStatus?: (status: GeoStatus) => void;
  onUnavailable?: (reason: string) => void;
}

interface ChunkVisual {
  id: string;
  ref: LoadedChunk['ref'];
  group: THREE.Group;
  terrain: THREE.Mesh;
  roads: THREE.Mesh | null;
  buildingsNear: THREE.Mesh | null;
  buildingsFar: THREE.Mesh | null;
  windowsNear: THREE.Mesh | null;
  /** Whether the near detail tier has already been built, even if empty. */
  nearBuilt: boolean;
  /** Retained source data for a lazy near-detail upgrade. */
  buildings: LoadedChunk['buildings'];
  decodedBuildings: LoadedChunk['decodedBuildings'];
  districtId: string;
  localRoads: WorldRoad[];
  wet: boolean;
  props: THREE.Mesh | null;
  emissiveProps: THREE.Mesh | null;
  heightfield: Heightfield;
}

function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  const list = Array.isArray(material) ? material : [material];
  for (const item of list) item.dispose();
}

function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      disposeMaterial(child.material);
    }
  });
}

function chunkAt(manifest: WorldManifest, x: number, z: number): WorldManifest['chunks'][number] | null {
  const ix = Math.floor((x - manifest.bounds.minX) / manifest.chunkSize);
  const iz = Math.floor((z - manifest.bounds.minZ) / manifest.chunkSize);
  return manifest.chunks.find((chunk) => chunk.ix === ix && chunk.iz === iz) ?? null;
}

function chunkCenter(chunk: WorldManifest['chunks'][number]): [number, number] {
  return [(chunk.bounds.minX + chunk.bounds.maxX) / 2, (chunk.bounds.minZ + chunk.bounds.maxZ) / 2];
}

/**
 * Distance from a point to the chunk rectangle, not to its centre. Chunks are
 * 512 m across, so centre-based LOD could hide street furniture for most of the
 * chunk the player is standing in.
 */
function distanceToChunk(chunk: WorldManifest['chunks'][number], x: number, z: number): number {
  const dx = Math.max(chunk.bounds.minX - x, 0, x - chunk.bounds.maxX);
  const dz = Math.max(chunk.bounds.minZ - z, 0, z - chunk.bounds.maxZ);
  return Math.hypot(dx, dz);
}

function triangleCount(geometry: THREE.BufferGeometry | undefined): number {
  if (!geometry) return 0;
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

function addNearBuildings(visual: ChunkVisual, quality: QualityTier, distance: number): void {
  if (visual.nearBuilt || quality === 'low') return;
  visual.nearBuilt = true;
  const geometry = buildBuildingGeometry(visual.buildings, visual.decodedBuildings, visual.heightfield, quality, 'solid', visual.districtId);
  if (!geometry) return;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `buildings-near-${visual.id}`;
  mesh.castShadow = quality === 'high' && distance < GEO_LOD_POLICY[quality].shadowCasters;
  mesh.visible = true;
  visual.group.add(mesh);
  visual.buildingsNear = mesh;
  const windowsGeometry = buildBuildingGeometry(visual.buildings, visual.decodedBuildings, visual.heightfield, quality, 'windows', visual.districtId);
  if (windowsGeometry) {
    const minute = useGame.getState().engine?.state.world.minute ?? 420;
    const weather = useGame.getState().engine?.state.world.weather ?? 'sun';
    const dl = daylight(minute, weather);
    const glow = 1 - dl.day;
    const wmesh = new THREE.Mesh(
      windowsGeometry,
      new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.15 + 0.75 * glow, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -20, polygonOffsetUnits: -20 }),
    );
    wmesh.name = `windows-near-${visual.id}`;
    wmesh.visible = glow > 0.15;
    visual.group.add(wmesh);
    visual.windowsNear = wmesh;
  } else {
    visual.windowsNear = null;
  }
  if (visual.buildingsFar && visual.buildingsFar !== mesh) visual.buildingsFar.visible = false;
}

function dropNearBuildings(visual: ChunkVisual): void {
  if (!visual.nearBuilt) return;
  if (visual.buildingsNear) {
    visual.group.remove(visual.buildingsNear);
    disposeObject(visual.buildingsNear);
    visual.buildingsNear = null;
  }
  if (visual.windowsNear) {
    visual.group.remove(visual.windowsNear);
    disposeObject(visual.windowsNear);
    visual.windowsNear = null;
  }
  visual.nearBuilt = false;
  if (visual.buildingsFar) visual.buildingsFar.visible = true;
}

export function GeoScene({ pack, quality, onInteract, onStatus, onUnavailable }: GeoSceneProps) {
  const { gl } = useThree();
  const collision = useMemo(() => new GeoCollisionWorld(), []);
  const visualGroup = useMemo(() => new THREE.Group(), []);
  const terrainGroup = useMemo(() => new THREE.Group(), []);
  const waterGroup = useMemo(() => new THREE.Group(), []);
  const [adapter, setAdapter] = useState<WorldAdapter | null>(null);
  const [spawn, setSpawn] = useState<[number, number] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const chunkVisuals = useRef(new Map<string, ChunkVisual>());
  const chunkTerrains = useRef(new Map<string, Heightfield>());
  const loading = useRef(new Set<string>());
  const chunkLru = useRef(new ChunkLru(10));
  const focusRef = useRef({ x: 0, z: 0 });
  const metricFrames = useRef(0);
  const metricElapsed = useRef(0);
  const worldRef = useRef<{ baseUrl: string; manifest: WorldManifest; data: WorldData; roads: RoadIndex } | null>(null);
  const qualityRef = useRef(quality);
  const statusRef = useRef(onStatus);
  const unavailableRef = useRef(onUnavailable);
  const ensureRef = useRef<(x: number, z: number) => void>(() => undefined);
  const chunkTimer = useRef(0);
  const lodTimer = useRef(0);
  const initialised = useRef(false);

  qualityRef.current = quality;
  statusRef.current = onStatus;
  unavailableRef.current = onUnavailable;

  useEffect(() => {
    visualGroup.add(terrainGroup);
    visualGroup.add(waterGroup);
    return () => {
      visualGroup.remove(terrainGroup);
      visualGroup.remove(waterGroup);
    };
  }, [visualGroup, terrainGroup, waterGroup]);

  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    const controller = new AbortController();
    const baseUrl = worldPackBaseUrl(import.meta.env.BASE_URL, pack);

    const removeChunk = (id: string) => {
      const visual = chunkVisuals.current.get(id);
      if (!visual) return;
      visualGroup.remove(visual.group);
      terrainGroup.remove(visual.terrain);
      disposeObject(visual.terrain);
      disposeObject(visual.group);
      chunkVisuals.current.delete(id);
      chunkTerrains.current.delete(id);
      chunkLru.current.unload(id);
      collision.removeChunk(id);
    };

    const clearChunks = () => {
      for (const id of [...chunkVisuals.current.keys()]) removeChunk(id);
    };

    const buildChunk = (chunk: LoadedChunk): ChunkVisual => {
      const group = new THREE.Group();
      group.name = `chunk-${chunk.ref.id}`;
      const terrainMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
      const outerEdges = worldRef.current
        ? terrainEdgeMask(worldRef.current.manifest.chunks, chunk.ref.ix, chunk.ref.iz)
        : undefined;
      const terrain = new THREE.Mesh(buildTerrainGeometry(chunk.terrain, qualityRef.current, outerEdges), terrainMaterial);
      terrain.name = `terrain-${chunk.ref.id}`;
      terrain.receiveShadow = qualityRef.current === 'high';
      terrainGroup.add(terrain);

      // The pack stores each OSM way in the chunk containing its midpoint.
      // Clip the global network to this chunk so long ways do not disappear or
      // sink under a neighbouring heightfield, and so props use the same local
      // road set the player can actually see.
      const localRoads = roadsForChunk(worldRef.current?.data.roads ?? chunk.roads, chunk.ref.bounds);
      const roadWeather = useGame.getState().engine?.state.world.weather ?? 'sun';
      const wetNow = roadWeather === 'rain';
      const roadGeometry = buildRoadGeometry(localRoads, chunk.terrain, qualityRef.current, wetNow);
      const roads = roadGeometry
        ? new THREE.Mesh(roadGeometry, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }))
        : null;
      if (roads) {
        roads.name = `roads-${chunk.ref.id}`;
        roads.receiveShadow = qualityRef.current === 'high';
        group.add(roads);
      }

      const qualityNow = qualityRef.current;
      const chunkDistance = distanceToChunk(chunk.ref, focusRef.current.x, focusRef.current.z);
      const ranges = GEO_LOD_POLICY[qualityNow];
      const buildNear = shouldBuildNear(qualityNow, chunkDistance);
      const nearGeometry = buildNear
        ? buildBuildingGeometry(chunk.buildings, chunk.decodedBuildings, chunk.terrain, qualityNow, 'solid', pack.districtId)
        : null;
      const nearWindowsGeometry = buildNear
        ? buildBuildingGeometry(chunk.buildings, chunk.decodedBuildings, chunk.terrain, qualityNow, 'windows', pack.districtId)
        : null;
      const farGeometry =
        qualityNow === 'low' ? nearGeometry : buildBuildingGeometry(chunk.buildings, chunk.decodedBuildings, chunk.terrain, 'low', 'solid', pack.districtId);
      const buildingsNear = nearGeometry
        ? new THREE.Mesh(
            nearGeometry,
            new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }),
          )
        : null;
      let buildingsFar: THREE.Mesh | null = buildingsNear;
      if (qualityNow !== 'low' && farGeometry) {
        buildingsFar = new THREE.Mesh(
          farGeometry,
          new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }),
        );
      }
      const nearVisible = chunkDistance < ranges.building;
      if (buildingsNear) {
        buildingsNear.name = `buildings-near-${chunk.ref.id}`;
        buildingsNear.castShadow = qualityNow === 'high' && chunkDistance < ranges.shadowCasters;
        buildingsNear.visible = nearVisible;
        group.add(buildingsNear);
      }
      const minuteNow = useGame.getState().engine?.state.world.minute ?? 420;
      const weatherNow = useGame.getState().engine?.state.world.weather ?? 'sun';
      const dlNow = daylight(minuteNow, weatherNow);
      const glowNow = 1 - dlNow.day;
      const windowsNear = nearWindowsGeometry
        ? new THREE.Mesh(
            nearWindowsGeometry,
            new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.15 + 0.75 * glowNow, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -20, polygonOffsetUnits: -20 }),
          )
        : null;
      if (windowsNear) {
        windowsNear.name = `windows-near-${chunk.ref.id}`;
        windowsNear.visible = nearVisible && glowNow > 0.15;
        group.add(windowsNear);
      }
      if (buildingsFar && buildingsFar !== buildingsNear) {
        buildingsFar.name = `buildings-far-${chunk.ref.id}`;
        buildingsFar.visible = !nearVisible;
        group.add(buildingsFar);
      }

      const props = buildPropsGeometry(chunk.ref.id, localRoads, chunk.buildings, chunk.terrain, qualityNow, chunk.pois);
      const propsMesh = props.geometry
        ? new THREE.Mesh(props.geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
        : null;
      if (propsMesh) {
        propsMesh.name = `props-${chunk.ref.id}`;
        propsMesh.castShadow = qualityNow === 'high' && chunkDistance < ranges.shadowCasters;
        propsMesh.visible = chunkDistance < ranges.props;
        group.add(propsMesh);
      }
      const emissiveMesh = props.emissiveGeometry
        ? new THREE.Mesh(
            props.emissiveGeometry,
            new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false }),
          )
        : null;
      if (emissiveMesh) {
        emissiveMesh.name = `lamps-${chunk.ref.id}`;
        emissiveMesh.visible = chunkDistance < ranges.props;
        group.add(emissiveMesh);
      }

      collision.addChunk(chunk.ref.id, chunk.buildings, props.obstacles);
      chunkTerrains.current.set(chunk.ref.id, chunk.terrain);
      const visual: ChunkVisual = {
        id: chunk.ref.id,
        ref: chunk.ref,
        group,
        terrain,
        roads,
        buildingsNear,
        buildingsFar,
        windowsNear,
        nearBuilt: buildNear,
        buildings: chunk.buildings,
        decodedBuildings: chunk.decodedBuildings,
        districtId: pack.districtId,
        localRoads,
        wet: wetNow,
        props: propsMesh,
        emissiveProps: emissiveMesh,
        heightfield: chunk.terrain,
      };
      return visual;
    };

    const loadOne = async (ref: WorldManifest['chunks'][number]) => {
      const world = worldRef.current;
      if (!world || loading.current.has(ref.id) || chunkVisuals.current.has(ref.id) || controller.signal.aborted) return;
      loading.current.add(ref.id);
      try {
        const chunk = await loadChunk(world.baseUrl, world.manifest, ref, { signal: controller.signal });
        if (controller.signal.aborted || !worldRef.current) return;
        const visual = buildChunk(chunk);
        chunkVisuals.current.set(ref.id, visual);
        chunkLru.current.markLoaded(ref.id);
        visualGroup.add(visual.group);
        statusRef.current?.({ phase: 'ready', message: pack.name });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Geo chunk failed', ref.id, error);
        statusRef.current?.({ phase: 'error', message: `Could not load ${ref.id}` });
      } finally {
        loading.current.delete(ref.id);
      }
    };

    const ensure = (x: number, z: number) => {
      const world = worldRef.current;
      if (!world) return;
      focusRef.current = { x, z };
      const radius = 1;
      const keepRadius = radius + 1;
      chunkLru.current.maxLoaded = GEO_LOD_POLICY[qualityRef.current].chunkCap;
      const current = chunkAt(world.manifest, x, z);
      if (!current) return;
      const desired = new Set<string>();
      const keep = new Set<string>();
      const nearby = world.manifest.chunks
        .map((chunk) => {
          const [cx, cz] = chunkCenter(chunk);
          return {
            chunk,
            dx: Math.abs(chunk.ix - current.ix),
            dz: Math.abs(chunk.iz - current.iz),
            distance: Math.hypot(cx - x, cz - z),
          };
        })
        .filter((entry) => entry.dx <= keepRadius && entry.dz <= keepRadius)
        .sort((a, b) => a.distance - b.distance);
      for (const entry of nearby) {
        if (entry.dx <= radius && entry.dz <= radius) desired.add(entry.chunk.id);
        keep.add(entry.chunk.id);
      }
      const plan = chunkLru.current.plan(desired, keep, loading.current);
      for (const id of plan.evict) removeChunk(id);
      for (const id of desired) {
        if (chunkVisuals.current.has(id)) chunkLru.current.touch(id);
      }
      for (const id of plan.load) {
        const ref = world.manifest.chunks.find((chunk) => chunk.id === id);
        if (ref) void loadOne(ref);
      }
    };
    ensureRef.current = ensure;

    const load = async () => {
      try {
        statusRef.current?.({ phase: 'loading', message: `Loading ${pack.name} geography…` });
        const manifest = await loadManifest(baseUrl, {
          signal: controller.signal,
          expectedWorldVersion: pack.worldVersion,
          expectedAreaId: pack.districtId,
        });
        assertLoadedPackManifest(manifest, pack);
        const data = await loadWorldData(baseUrl, manifest, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const roads = new RoadIndex(data.roads);
        const coarse = data.coarseTerrain;
        const bridgeRoads = data.roads.filter((road) => road.bridge);
        const baseTerrainHeight = (x: number, z: number): number => {
          const chunk = chunkAt(manifest, x, z);
          const hf = chunk ? chunkTerrains.current.get(chunk.id) : undefined;
          return heightAt(hf ?? coarse, x, z);
        };
        const terrainHeight = (x: number, z: number): number => {
          const value = bridgeSurfaceAt(bridgeRoads, x, z, baseTerrainHeight) ?? baseTerrainHeight(x, z);
          return Number.isFinite(value) ? value : baseTerrainHeight(x, z);
        };
        const geoAdapter = createGeoAdapter({ world: data, collision, roads, terrainHeight });
        const spawnPoint = geoAdapter.spawnForDistrict(pack.districtId as DistrictId);
        worldRef.current = { baseUrl, manifest, data, roads };
        setAdapter(geoAdapter);
        setSpawn(spawnPoint);
        const water = buildWaterGeometry(data.water, manifest.waterLevel ?? 0);
        if (water) {
          const mesh = new THREE.Mesh(water, new THREE.MeshLambertMaterial({ color: '#3f6f8a', transparent: true, opacity: 0.86 }));
          mesh.name = 'water';
          waterGroup.add(mesh);
        }
        const waterways = buildWaterwaysGeometry(data.waterways);
        if (waterways) {
          const mesh = new THREE.Mesh(
            waterways,
            new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }),
          );
          mesh.name = 'waterways';
          waterGroup.add(mesh);
        }
        ensure(spawnPoint[0], spawnPoint[1]);
        statusRef.current?.({ phase: 'ready', message: pack.name });
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error ? error.message : String(error);
        console.error('Geo world unavailable', error);
        setLoadError(message);
        statusRef.current?.({ phase: 'error', message });
        unavailableRef.current?.(message);
      }
    };

    void load();

    return () => {
      controller.abort();
      clearChunks();
      collision.clear();
      for (const child of [...waterGroup.children]) {
        waterGroup.remove(child);
        disposeObject(child);
      }
      ensureRef.current = () => undefined;
      worldRef.current = null;
      initialised.current = false;
    };
  }, [collision, visualGroup, terrainGroup, waterGroup]);

  useFrame((_, dt) => {
    if (!adapter) return;
    const state = useGame.getState();
    const px = state.player.x;
    const pz = state.player.z;
    chunkTimer.current += Math.min(dt, 0.1);
    if (chunkTimer.current > 0.35) {
      chunkTimer.current = 0;
      ensureRef.current(px, pz);
    }
      lodTimer.current += Math.min(dt, 0.1);
      if (lodTimer.current > 0.6) {
        lodTimer.current = 0;
        const qualityNow = qualityRef.current;
        const policy = GEO_LOD_POLICY[qualityNow];
        const minuteNow = useGame.getState().engine?.state.world.minute ?? 420;
        const weatherNow = useGame.getState().engine?.state.world.weather ?? 'sun';
        const wetNow = weatherNow === 'rain';
        const dlNow = daylight(minuteNow, weatherNow);
      const glowNow = 1 - dlNow.day;
      let upgrade: { visual: ChunkVisual; distance: number } | null = null;
      for (const visual of chunkVisuals.current.values()) {
        const distance = distanceToChunk(visual.ref, px, pz);
        const near = distance < policy.building;
        if (near && !visual.nearBuilt && (!upgrade || distance < upgrade.distance)) {
          upgrade = { visual, distance };
        }
        if (!near && qualityNow !== 'low' && !shouldRetainNear(qualityNow, distance)) {
          dropNearBuildings(visual);
        }
        if (visual.buildingsNear) {
          visual.buildingsNear.visible = near;
          visual.buildingsNear.castShadow = qualityNow === 'high' && distance < policy.shadowCasters;
        }
        if (visual.buildingsFar && visual.buildingsFar !== visual.buildingsNear) {
          visual.buildingsFar.visible = !near || !visual.buildingsNear;
        }
        if (visual.props) {
          visual.props.visible = distance < policy.props;
          visual.props.castShadow = qualityNow === 'high' && distance < policy.shadowCasters;
        }
        if (visual.emissiveProps) {
          visual.emissiveProps.visible = distance < policy.props && glowNow > 0.15;
          const mat = visual.emissiveProps.material as THREE.MeshBasicMaterial;
          if (mat) mat.opacity = 0.45 + 0.35 * glowNow;
        }
        if (visual.wet !== wetNow) {
          visual.wet = wetNow;
          const newRoadGeometry = buildRoadGeometry(visual.localRoads, visual.heightfield, qualityNow, wetNow);
          if (visual.roads) {
            const oldGeometry = visual.roads.geometry;
            if (newRoadGeometry) visual.roads.geometry = newRoadGeometry;
            if (newRoadGeometry && oldGeometry !== newRoadGeometry) oldGeometry.dispose();
          } else if (newRoadGeometry) {
            const mesh = new THREE.Mesh(
              newRoadGeometry,
              new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }),
            );
            mesh.name = `roads-${visual.id}`;
            mesh.receiveShadow = qualityNow === 'high';
            visual.group.add(mesh);
            visual.roads = mesh;
          }
        }
        if (visual.windowsNear) {
          visual.windowsNear.visible = near && glowNow > 0.15;
          const mat = visual.windowsNear.material as THREE.MeshBasicMaterial;
          if (mat) mat.opacity = 0.15 + 0.75 * glowNow;
        }
      }
      // Upgrading a dense chunk is synchronous geometry work; spread it across
      // LOD ticks so entering a new block does not create a long frame.
      if (upgrade) addNearBuildings(upgrade.visual, qualityNow, upgrade.distance);
    }
    metricFrames.current += 1;
    metricElapsed.current += Math.min(dt, 0.25);
    if (metricElapsed.current >= 1) {
      let activeBuildings = 0;
      let triangles = 0;
      for (const visual of chunkVisuals.current.values()) {
        activeBuildings += visual.ref.buildingCount;
        triangles += triangleCount(visual.terrain.geometry);
        triangles += triangleCount(visual.roads?.geometry);
        const buildings = visual.buildingsNear?.visible ? visual.buildingsNear : visual.buildingsFar;
        triangles += triangleCount(buildings?.geometry);
        if (visual.props?.visible) triangles += triangleCount(visual.props.geometry);
      }
      publishWorldMetrics({
        fps: metricFrames.current / Math.max(0.001, metricElapsed.current),
        frameMs: (metricElapsed.current * 1000) / Math.max(1, metricFrames.current),
        loadedChunks: chunkVisuals.current.size,
        activeBuildings,
        triangles,
        drawCalls: gl.info.render.calls,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        updatedAt: Date.now(),
      });
      metricFrames.current = 0;
      metricElapsed.current = 0;
    }
  });

  if (loadError) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[120, 120]} />
        <meshLambertMaterial color="#6f7a52" />
      </mesh>
    );
  }

  if (!adapter || !spawn) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[200, 200]} />
        <meshLambertMaterial color="#7a845c" />
      </mesh>
    );
  }

  return (
    <>
      <primitive object={visualGroup} />
      <Crowd quality={quality} world={adapter} />
      <PlayerRig key={`geo-${spawn[0].toFixed(1)}-${spawn[1].toFixed(1)}`} quality={quality} onInteract={onInteract} terrain={terrainGroup} world={adapter} spawn={spawn} />
    </>
  );
}
