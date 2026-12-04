#!/usr/bin/env node
/**
 * Generate review/visual-palettes.json — the Phase 2 palette and landmark matrix.
 *
 * Phase 2 compares the same 12 fixed anchors at 07:30 clear and rain, so only
 * the palette/accent geometry differs between a before and an after pair.
 * Entries are derived from review/visual-baseline.json: no new anchor, camera
 * or coordinate is introduced here.
 *
 * Run: node scripts/visual-palettes.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const IN = join(ROOT, 'review', 'visual-baseline.json');
const OUT = join(ROOT, 'review', 'visual-palettes.json');

const baseline = JSON.parse(readFileSync(IN, 'utf8'));
const entries = [];
for (const source of baseline.entries) {
  for (const weather of ['clear', 'rain']) {
    entries.push({
      ...source,
      id: `${source.id}-palette-${weather}`,
      weather,
      minute: 450,
      note: `${source.note} Phase 2 palette/landmark matrix: 0730 ${weather}.`,
    });
  }
}

const manifest = {
  format: 'yaounde-life-visual-palettes',
  formatVersion: 1,
  generatedAt: new Date().toISOString(),
  note:
    'Phase 2 palette and landmark matrix. Same anchors, coordinates, framing, quality tier and viewport as review/visual-baseline.json; only weather varies (07:30).',
  source: 'review/visual-baseline.json',
  entries,
};

writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${entries.length} entries to review/visual-palettes.json`);
for (const entry of entries) {
  console.log(`  ${entry.id.padEnd(40)} ${entry.weather}`);
}
