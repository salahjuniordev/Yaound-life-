import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

test('visual palette captures: complete, geometry-invariant, metrics sane, summary fresh', () => {
  let stdout = '';
  let failed = false;
  try {
    stdout = execFileSync(process.execPath, ['scripts/visual-palettes-check.mjs'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    failed = true;
    const e = err as { stdout?: string; stderr?: string };
    stdout = (e.stdout ?? '') + (e.stderr ?? '');
  }
  assert.equal(failed, false, stdout);
  assert.match(stdout, /visual-palettes check: OK/);
});
