import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { buildGraphicsSummary } from '../scripts/visual-graphics-report.mjs';

const DIR = new URL('../review/captures/graphics-phases/', import.meta.url);
const MATRIX = new URL('../review/visual-graphics.json', import.meta.url);

test('graphics Phase 2-3 comparison matrix has complete before/after evidence', () => {
  const matrix = JSON.parse(readFileSync(MATRIX, 'utf8')) as {
    entries: Array<{ id: string; quality: string; pack: string }>;
  };
  assert.ok(matrix.entries.length >= 18);
  const ids = new Set<string>();
  for (const entry of matrix.entries) {
    assert.ok(!ids.has(entry.id), `duplicate matrix id ${entry.id}`);
    ids.add(entry.id);
    for (const phase of ['before', 'after']) {
      const json = new URL(`${entry.id}-${phase}.json`, DIR);
      const png = new URL(`${entry.id}-${phase}.png`, DIR);
      assert.ok(existsSync(json), `${entry.id} ${phase} sidecar missing`);
      assert.ok(existsSync(png), `${entry.id} ${phase} png missing`);
      assert.ok(statSync(png).size > 1000, `${entry.id} ${phase} png too small`);
      const sidecar = JSON.parse(readFileSync(json, 'utf8'));
      assert.equal(sidecar.phase, phase);
      assert.equal(sidecar.tier, entry.quality);
      assert.equal(sidecar.pack.id, entry.pack);
      assert.equal(sidecar.frame.width, 1280);
      assert.equal(sidecar.frame.height, 720);
      assert.equal(sidecar.entry.id, entry.id);
    }
  }
});

test('graphics Phase 2-3 comparisons keep draw calls, cameras and viewport equal', () => {
  const summary = buildGraphicsSummary();
  assert.equal(summary.missing, 0);
  assert.equal(summary.callsChanged, 0);
  assert.equal(summary.cameraChanged, 0);
  assert.equal(summary.viewportWrong, 0);
  for (const row of summary.rows) {
    assert.equal(row.before.pack.contentHash, row.after.pack.contentHash, `${row.entry.id} pack changed`);
    assert.equal(row.before.renderer, row.after.renderer, `${row.entry.id} renderer changed`);
    assert.ok(row.after.triangles >= row.before.triangles, `${row.entry.id} lost triangles`);
    assert.ok(row.diff > 0, `${row.entry.id} before and after frames are identical`);
  }
});

test('graphics Phase 2-3 summary.md is fresh', () => {
  const { body } = buildGraphicsSummary();
  const committed = readFileSync(new URL('summary.md', DIR), 'utf8');
  assert.equal(committed, body, 'regenerate with: node scripts/visual-graphics-report.mjs');
});
