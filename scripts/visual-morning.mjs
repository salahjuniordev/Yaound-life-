#!/usr/bin/env node
/**
 * Generate review/visual-morning.json — the Phase 1 morning lighting matrix.
 *
 * Phase 0 pinned one fixed view per landmark at 07:30 clear. Phase 1 compares
 * the same views at three morning times (06:30, 07:30, 08:30) in clear and rain
 * weather, at the same coordinates, framing, quality tier and viewport, so only
 * the lighting model differs between a before and after pair.
 *
 * Entries are derived from review/visual-baseline.json: no new anchor, camera
 * or coordinate is introduced here.
 *
 * Run: node scripts/visual-morning.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const IN = join(ROOT, 'review', 'visual-baseline.json');
const OUT = join(ROOT, 'review', 'visual-morning.json');

/** The four Nlongkak views carry the morning matrix; other packs stay at 07:30. */
const VIEWS = ['nlongkak-roundabout', 'nlongkak-compound-gate', 'nlongkak-balcony', 'nlongkak-market'];
const TIMES = [
  { minute: 390, label: '0630' },
  { minute: 450, label: '0730' },
  { minute: 510, label: '0830' },
];
const WEATHER = ['clear', 'rain'];

const baseline = JSON.parse(readFileSync(IN, 'utf8'));
const base = new Map(baseline.entries.map((entry) => [entry.id, entry]));
const entries = [];

for (const view of VIEWS) {
  const source = base.get(view);
  if (!source) throw new Error(`visual-baseline.json has no entry ${view}`);
  for (const time of TIMES) {
    for (const weather of WEATHER) {
      entries.push({
        ...source,
        id: `${view}-${time.label}-${weather}`,
        minute: time.minute,
        weather,
        note: `${source.note} Phase 1 morning matrix: ${time.label} ${weather}.`,
      });
    }
  }
}

const manifest = {
  format: 'yaounde-life-visual-morning',
  formatVersion: 1,
  generatedAt: new Date().toISOString(),
  note:
    'Phase 1 morning lighting matrix. Same anchors, coordinates, framing, quality tier and viewport as review/visual-baseline.json; only minute and weather vary.',
  source: 'review/visual-baseline.json',
  entries,
};

writeFileSync(OUT, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${entries.length} entries to review/visual-morning.json`);
for (const entry of entries) {
  console.log(`  ${entry.id.padEnd(38)} minute ${entry.minute} ${entry.weather}`);
}
