import type { WorldRenderMetrics } from './geo/metrics';

export interface DeviceDiagnosticsInput {
  userAgent: string;
  platform: string;
  deviceMemoryGb?: number;
  cores?: number;
  dpr: number;
  viewportWidth: number;
  viewportHeight: number;
  quality: string;
  qualityAuto: boolean;
  dataSaver: boolean;
  mode: 'geographic' | 'legacy';
  packId?: string;
  worldVersion?: string;
  gpu?: string;
  status?: string;
  metrics: WorldRenderMetrics | null;
  capturedAt?: number;
}

export interface DeviceDiagnostics {
  schema: 1;
  capturedAt: string;
  device: {
    userAgent: string;
    platform: string;
    deviceMemoryGb?: number;
    cores?: number;
    dpr: number;
    viewport: string;
    gpu?: string;
  };
  quality: {
    tier: string;
    auto: boolean;
    dataSaver: boolean;
  };
  world: {
    mode: 'geographic' | 'legacy';
    packId?: string;
    worldVersion?: string;
    status?: string;
    metrics: WorldRenderMetrics | null;
  };
}

export function buildDeviceDiagnostics(input: DeviceDiagnosticsInput): DeviceDiagnostics {
  return {
    schema: 1,
    capturedAt: new Date(input.capturedAt ?? Date.now()).toISOString(),
    device: {
      userAgent: input.userAgent,
      platform: input.platform,
      deviceMemoryGb: input.deviceMemoryGb,
      cores: input.cores,
      dpr: input.dpr,
      viewport: `${input.viewportWidth}x${input.viewportHeight}`,
      gpu: input.gpu,
    },
    quality: {
      tier: input.quality,
      auto: input.qualityAuto,
      dataSaver: input.dataSaver,
    },
    world: {
      mode: input.mode,
      packId: input.packId,
      worldVersion: input.worldVersion,
      status: input.status,
      metrics: input.metrics,
    },
  };
}

export function formatDeviceDiagnostics(diagnostics: DeviceDiagnostics): string {
  return JSON.stringify(diagnostics, null, 2);
}

declare global {
  interface Window {
    __yaoundeDeviceDiagnostics?: DeviceDiagnostics;
  }
}

export function publishDeviceDiagnostics(diagnostics: DeviceDiagnostics): void {
  if (typeof window === 'undefined') return;
  window.__yaoundeDeviceDiagnostics = diagnostics;
}
