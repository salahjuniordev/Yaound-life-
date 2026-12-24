#!/usr/bin/env node
/**
 * Generate review/visual-graphics.json — fixed-coordinate matrix for graphics
 * Phases 2A (district palettes), 2B (landmark register) and 3 (capped detail).
 *
 * Derived from review/visual-baseline.json (all 12 anchors at high tier) plus:
 * - mid-tier views of the four Nlongkak anchors;
 * - the museum landmark view from review/visual-landmarks.json at high and mid.
 *
 * Every entry keeps the source anchor, WGS84, framing, minute and weather from
 * the earlier manifests, so before/after captures at the same viewport differ
 * only by renderer code.
 *
 * Run: node scripts/visual-graphics.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const baseline = JSON.parse(readFileSync(join(ROOT, 'review', 'visual-baseline.json'), 'utf8'));
const landmarks = JSON.parse(readFileSync(join(ROOT, 'review', 'visual-landmarks.json'), 'utf8'));
const museum = landmarks.entries.find((entry) => entry.id === 'boulevard-museum-facade');

const entries = [];
for (const source of baseline.entries) {
  entries.push({
    ...source,
    id: `${source.id}-graphics-high`,
    quality: 'high',
    minute: 450,
    weather: 'clear',
    note: `${source.note} Graphics Phase 2-3 matrix: 07:30 clear, high tier.`,
  });
}
for (const source of baseline.entries.filter((entry) => entry.pack === 'nlongkak')) {
  entries.push({
    ...source,
    id: `${source.id}-graphics-mid`,
    quality: 'mid',
    minute: 450,
    weather: 'clear',
    note: `${source.note} Graphics Phase 2-3 matrix: 07:30 clear, mid tier.`,
  });
}
if (!museum) throw new Error('museum landmark entry missing; run node scripts/visual-landmarks.mjs first');
entries.push({
  ...museum,
  id: 'boulevard-museum-facade-graphics-high',
  quality: 'high',
});
entries.push({
  ...museum,
  id: 'boulevard-museum-facade-graphics-mid',
  quality: 'mid',
});

const manifest = {
  format: 'yaounde-life-visual-graphics',
  formatVersion: 1,
  generatedAt: new Date().toISOString(),
  note: 'Graphics Phase 2-3 fixed-coordinate matrix. Before = commit 22a22cc (Phase 0/1 baseline); after = the Phase 2A/2B/3 renderer changes.',
  source: 'review/visual-baseline.json + review/visual-landmarks.json',
  entries,
};

// Deterministic output: drop the timestamp churn from generatedAt so a
// regeneration with the same inputs produces the same committed file.
manifest.generatedAt = '2026-12-24T00:00:00.000Z';
writeFileSync(join(ROOT, 'review', 'visual-graphics.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${entries.length} entries to review/visual-graphics.json`);
