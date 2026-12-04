#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = join(ROOT, 'review', 'captures', 'palettes');
const MATRIX_PATH = join(ROOT, 'review', 'visual-palettes.json');

/**
 * Build the summary.md text from the committed sidecars.
 * Returns { body, missing, geometryChanged, rows }.
 */
export function buildSummaryText() {
  const MATRIX = JSON.parse(readFileSync(MATRIX_PATH, 'utf8'));
  const rows = [];
  let missing = 0;
  for (const entry of MATRIX.entries) {
    const read = (phase) => {
      const path = join(DIR, `${entry.id}-${phase}.json`);
      if (!existsSync(path)) return null;
      return JSON.parse(readFileSync(path, 'utf8'));
    };
    const before = read('before');
    const after = read('after');
    if (!before || !after) { missing += 1; continue; }
    rows.push({ entry, before, after });
  }
  const pct = (f) => `${(f * 100).toFixed(2)}%`;
  const table = [
    '| view | weather | triangles | draw calls | median luma | crushed (<8/255) |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  for (const { entry, before, after } of rows) {
    const geom =
      before.triangles === after.triangles && before.calls === after.calls
        ? `${after.triangles.toLocaleString()} / ${after.calls}`
        : `${before.triangles}->${after.triangles} / ${before.calls}->${after.calls} (CHANGED)`;
    table.push(
      `| ${entry.view} | ${entry.weather} | ${geom.split(' / ')[0]} | ${geom.split(' / ')[1]} | ${before.frame.lumaP50} -> ${after.frame.lumaP50} | ${pct(before.frame.crushedFraction)} -> ${pct(after.frame.crushedFraction)} |`,
    );
  }
  const geometryChanged = rows.filter((r) => r.before.triangles !== r.after.triangles || r.before.calls !== r.after.calls).length;
  const body = `# Phase 2 palette and landmark pass - captured evidence

Generated from the committed sidecars in this directory. Frames are 1280x720 at DPR 1, high tier.
Before is commit ef838fa (Phase 1); after is the Phase 2 palette/landmark change.

Geometry check: ${geometryChanged === 0 ? 'no entry changed its triangle or draw-call count' : `${geometryChanged} entries changed geometry - investigate`}.

${table.join('\n')}

${missing > 0 ? `\n${missing} matrix entries are missing a before or after capture.\n` : ''}
`;
  return { body, missing, geometryChanged, rows };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { body, missing, geometryChanged, rows } = buildSummaryText();
  writeFileSync(join(DIR, 'summary.md'), body);
  console.log(`wrote summary.md for ${rows.length} entries (${missing} missing)`);
  if (geometryChanged !== 0) process.exitCode = 1;
}
