import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeviceDiagnostics, formatDeviceDiagnostics } from '../src/render/deviceDiagnostics.ts';

test('device diagnostics capture the acceptance fields as copyable JSON', () => {
  const diagnostics = buildDeviceDiagnostics({
    userAgent: 'TestBrowser/1.0',
    platform: 'Android',
    deviceMemoryGb: 4,
    cores: 8,
    dpr: 2.625,
    viewportWidth: 412,
    viewportHeight: 915,
    quality: 'mid',
    qualityAuto: true,
    dataSaver: false,
    mode: 'geographic',
    packId: 'nlongkak',
    worldVersion: 'nlongkak-2026-10-30-v2',
    gpu: 'Mali-G78',
    status: 'ready',
    metrics: {
      fps: 57.5,
      frameMs: 17.4,
      loadedChunks: 9,
      activeBuildings: 320,
      triangles: 781719,
      drawCalls: 33,
      geometries: 44,
      textures: 4,
      updatedAt: 1234,
    },
    capturedAt: Date.UTC(2026, 11, 3, 12, 0, 0),
  });
  assert.equal(diagnostics.schema, 1);
  assert.equal(diagnostics.capturedAt, '2026-12-03T12:00:00.000Z');
  assert.equal(diagnostics.device.viewport, '412x915');
  assert.equal(diagnostics.device.dpr, 2.625);
  assert.equal(diagnostics.quality.tier, 'mid');
  assert.equal(diagnostics.world.mode, 'geographic');
  assert.equal(diagnostics.world.metrics?.drawCalls, 33);
  const parsed = JSON.parse(formatDeviceDiagnostics(diagnostics)) as typeof diagnostics;
  assert.equal(parsed.device.gpu, 'Mali-G78');
  assert.equal(parsed.world.packId, 'nlongkak');
});

test('device diagnostics keep unknown optional values out of the JSON', () => {
  const diagnostics = buildDeviceDiagnostics({
    userAgent: 'TestBrowser/1.0',
    platform: 'Linux',
    dpr: 1,
    viewportWidth: 800,
    viewportHeight: 600,
    quality: 'low',
    qualityAuto: false,
    dataSaver: true,
    mode: 'legacy',
    metrics: null,
    capturedAt: 0,
  });
  const parsed = JSON.parse(formatDeviceDiagnostics(diagnostics)) as Record<string, unknown>;
  const device = parsed.device as Record<string, unknown>;
  assert.equal(device.deviceMemoryGb, undefined);
  assert.equal(device.gpu, undefined);
  assert.equal(diagnostics.world.packId, undefined);
});
