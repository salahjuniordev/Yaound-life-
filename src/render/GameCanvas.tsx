import { useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame, type NearbyInfo } from '../state/store';
import { loadWorldRegistry } from '../world/loader';
import {
  compatibleWorldPackForDistrict,
  worldPackCompatibilityError,
  BUILTIN_WORLD_REGISTRY,
  type WorldPackRegistry,
} from '../world/registry';
import { qualityTiers, type QualityTier } from './controls';
import { SkyAndWeather } from './Sky';
import { InteriorScene } from './Interior';
import { LegacyScene } from './LegacyScene';
import { GeoScene, type GeoStatus } from './geo/GeoScene';
import { isWorldDebugEnabled, readWorldMetrics, type WorldRenderMetrics } from './geo/metrics';
import {
  buildDeviceDiagnostics,
  formatDeviceDiagnostics,
  publishDeviceDiagnostics,
} from './deviceDiagnostics';
import { isGeographicWorldEnabled, WORLD_MODE_EVENT } from './worldMode';

export function GameCanvas({ onInteract }: { onInteract: (n: NearbyInfo) => void }) {
  const engine = useGame((s) => s.engine);
  const modal = useGame((s) => s.modal);
  const district = useGame((s) => s.engine?.state.player.district ?? 'mvog_mbi');
  const [geoEnabled, setGeoEnabled] = useState(() => isGeographicWorldEnabled());
  const [geoFailed, setGeoFailed] = useState(false);
  const [geoStatus, setGeoStatus] = useState<GeoStatus | null>(null);
  const [registry, setRegistry] = useState<WorldPackRegistry>(BUILTIN_WORLD_REGISTRY);
  const [worldDebug] = useState(() => isWorldDebugEnabled());
  const [worldMetrics, setWorldMetrics] = useState<WorldRenderMetrics | null>(null);
  const [gpu, setGpu] = useState('');
  const [diagnosticsCopied, setDiagnosticsCopied] = useState(false);
  const pack = useMemo(() => compatibleWorldPackForDistrict(registry, district), [registry, district]);
  const dataSaver = engine?.state.settings.dataSaver ?? false;
  const qualityAuto = engine?.state.settings.qualityAuto ?? false;
  const declared = (engine?.state.settings.quality ?? 'mid') as QualityTier;
  const quality: QualityTier = dataSaver ? (declared === 'high' ? 'mid' : 'low') : declared;
  const tier = qualityTiers[quality] ?? qualityTiers.mid;
  const useGeo = Boolean(pack) && geoEnabled && !geoFailed;
  const diagnostics = useMemo(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return buildDeviceDiagnostics({
      userAgent: nav.userAgent,
      platform: nav.platform,
      deviceMemoryGb: nav.deviceMemory,
      cores: nav.hardwareConcurrency,
      dpr: window.devicePixelRatio || 1,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      quality,
      qualityAuto,
      dataSaver,
      mode: useGeo ? 'geographic' : 'legacy',
      packId: pack?.id,
      worldVersion: pack?.worldVersion,
      gpu: gpu || undefined,
      status: geoStatus?.phase,
      metrics: worldMetrics,
    });
  }, [quality, qualityAuto, dataSaver, useGeo, pack?.id, pack?.worldVersion, gpu, geoStatus?.phase, worldMetrics]);

  useEffect(() => {
    const sync = () => setGeoEnabled(isGeographicWorldEnabled());
    window.addEventListener(WORLD_MODE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(WORLD_MODE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    let live = true;
    loadWorldRegistry(import.meta.env.BASE_URL)
      .then((next) => {
        if (!live) return;
        setRegistry(next);
        for (const entry of next.packs) {
          const issue = worldPackCompatibilityError(entry);
          if (issue) console.warn(issue);
        }
      })
      .catch((error) => {
        if (live) console.warn('World registry unavailable; using the built-in district pack mapping.', error);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    setGeoFailed(false);
    setGeoStatus(null);
  }, [district, pack?.id, pack?.worldVersion]);

  useEffect(() => {
    if (!worldDebug) return;
    const update = () => setWorldMetrics(readWorldMetrics());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [worldDebug]);

  useEffect(() => {
    publishDeviceDiagnostics(diagnostics);
  }, [diagnostics]);

  const copyDiagnostics = useCallback(async () => {
    const text = formatDeviceDiagnostics(diagnostics);
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setDiagnosticsCopied(true);
    } catch {
      console.info('Device diagnostics', text);
      window.prompt('Device diagnostics', text);
    }
  }, [diagnostics]);

  const onUnavailable = useCallback((reason: string) => {
    setGeoFailed(true);
    const label = pack?.name ?? 'geographic world';
    useGame.getState().engine?.toast(
      `Geographic ${label} is unavailable. Using the legacy neighbourhood.`,
      'info',
      `La géographie de ${label} est indisponible. Quartier classique utilisé.`,
    );
    console.warn('Geographic world fallback:', reason);
  }, [pack?.name]);

  if (!engine) return null;

  return (
    <div className="game-canvas">
      <Canvas
        dpr={tier.dpr}
        shadows={tier.shadows}
        gl={{ antialias: quality !== 'low', powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: 55, near: 0.25, far: 900, position: [18, 12, 97] }}
        onCreated={({ gl }) => {
          gl.setClearColor('#cfe3f0');
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.04;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          try {
            const context = gl.getContext();
            const info = context.getExtension('WEBGL_debug_renderer_info') as
              | { UNMASKED_RENDERER_WEBGL: number }
              | null;
            const renderer = info
              ? context.getParameter(info.UNMASKED_RENDERER_WEBGL)
              : context.getParameter(context.RENDERER);
            setGpu(String(renderer));
          } catch {
            setGpu('');
          }
        }}
      >
        {modal.kind === 'interior' ? (
          <InteriorScene interiorId={modal.interiorId} quality={quality} />
        ) : (
          <>
            <SkyAndWeather quality={quality} />
            {useGeo && pack ? (
              <GeoScene
                key={`geo-${pack.id}-${pack.worldVersion}-${quality}`}
                pack={pack}
                quality={quality}
                onInteract={onInteract}
                onStatus={setGeoStatus}
                onUnavailable={onUnavailable}
              />
            ) : (
              <LegacyScene quality={quality} onInteract={onInteract} />
            )}
          </>
        )}
      </Canvas>
      {useGeo && geoStatus && geoStatus.phase !== 'ready' && (
        <div className="world-loading" role="status">
          <span>{geoStatus.message}</span>
          <small>{geoStatus.phase === 'error' ? 'Falling back to the legacy neighbourhood…' : 'Real OSM + Copernicus data'}</small>
        </div>
      )}
      {worldDebug && worldMetrics && (
        <div className="world-metrics" role="status">
          <strong>world debug</strong>
          <span>
            {Math.round(worldMetrics.fps)} FPS · {worldMetrics.frameMs.toFixed(1)} ms
          </span>
          <span>
            chunks {worldMetrics.loadedChunks} · buildings {worldMetrics.activeBuildings.toLocaleString()}
          </span>
          <span>
            tris {Math.round(worldMetrics.triangles).toLocaleString()} · calls {worldMetrics.drawCalls}
          </span>
          <span>
            geo {worldMetrics.geometries} · tex {worldMetrics.textures}
          </span>
          <span>
            {diagnostics.quality.tier} tier · dpr {diagnostics.device.dpr} · {diagnostics.world.mode}
          </span>
          <span>
            mem {diagnostics.device.deviceMemoryGb ?? '?'} GB · cores {diagnostics.device.cores ?? '?'}
          </span>
          {diagnostics.device.gpu && <span className="world-metrics-gpu">gpu {diagnostics.device.gpu}</span>}
          <button
            type="button"
            className="world-metrics-copy"
            onClick={() => {
              void copyDiagnostics();
            }}
          >
            {diagnosticsCopied ? 'copied' : 'copy diagnostics'}
          </button>
        </div>
      )}
    </div>
  );
}
