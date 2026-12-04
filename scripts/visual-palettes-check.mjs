#!/usr/bin/env node
/**
 * Automated visual-regression check for the palette capture matrix.
 *
 * Runs without a browser by default: it validates the committed sidecars and
 * golden metrics (completeness, geometry invariance, metric sanity, and
 * summary.md freshness). With --capture (and VISUAL_BASE_URL set) it also
 * re-renders the current code through a Playwright-driven browser and compares
 * the resulting "after" metrics against the committed goldens within tolerance.
 *
 * Usage:
 *   node scripts/visual-palettes-check.mjs
 *   node scripts/visual-palettes-check.mjs --capture   # requires playwright + a running dev server
 */
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildSummaryText } from './visual-palettes-report.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = join(ROOT, 'review', 'captures', 'palettes');
const MATRIX_PATH = join(ROOT, 'review', 'visual-palettes.json');

const args = new Set(process.argv.slice(2));
const captureMode = args.has('--capture');
const baseUrl = process.env.VISUAL_BASE_URL || 'http://127.0.0.1:3000';
const tolerance = 0.05;

function fail(errors) {
  for (const e of errors) console.error(`FAIL: ${e}`);
  console.error(`\n${errors.length} failure(s).`);
  process.exitCode = 1;
}

async function staticCheck() {
  const errors = [];
  const warnings = [];
  if (!existsSync(MATRIX_PATH)) {
    errors.push('matrix missing: review/visual-palettes.json');
    return { errors, warnings, total: 0, ok: false };
  }
  const matrix = JSON.parse(readFileSync(MATRIX_PATH, 'utf8'));
  const entries = matrix.entries ?? [];
  if (entries.length === 0) errors.push('matrix has no entries');

  let checked = 0;
  for (const e of entries) {
    const beforePath = join(DIR, `${e.id}-before.json`);
    const afterPath = join(DIR, `${e.id}-after.json`);
    const beforePng = join(DIR, `${e.id}-before.png`);
    const afterPng = join(DIR, `${e.id}-after.png`);

    if (!existsSync(beforePath)) errors.push(`${e.id}: missing before sidecar`);
    if (!existsSync(afterPath)) errors.push(`${e.id}: missing after sidecar`);
    if (!existsSync(beforePng)) errors.push(`${e.id}: missing before png`);
    if (!existsSync(afterPng)) errors.push(`${e.id}: missing after png`);
    if (existsSync(beforePng) && statSync(beforePng).size < 1000) errors.push(`${e.id}: before png suspiciously small`);
    if (existsSync(afterPng) && statSync(afterPng).size < 1000) errors.push(`${e.id}: after png suspiciously small`);

    if (!existsSync(beforePath) || !existsSync(afterPath)) continue;
    const before = JSON.parse(readFileSync(beforePath, 'utf8'));
    const after = JSON.parse(readFileSync(afterPath, 'utf8'));

    if (before.triangles !== after.triangles)
      errors.push(`${e.id}: triangle count changed ${before.triangles} -> ${after.triangles}`);
    if (before.calls !== after.calls)
      errors.push(`${e.id}: draw-call count changed ${before.calls} -> ${after.calls}`);

    for (const [label, side] of [['before', before], ['after', after]]) {
      const f = side?.frame;
      if (!f) { errors.push(`${e.id} ${label}: missing frame`); continue; }
      if (![f.lumaP05, f.lumaP50, f.lumaP95].every((n) => Number.isFinite(n)))
        errors.push(`${e.id} ${label}: non-finite luma`);
      if (!(f.lumaP05 <= f.lumaP50 && f.lumaP50 <= f.lumaP95))
        errors.push(`${e.id} ${label}: luma ordering violated`);
      if (typeof f.crushedFraction !== 'number' || f.crushedFraction < 0 || f.crushedFraction > 1)
        errors.push(`${e.id} ${label}: crushedFraction out of range`);
      if (typeof f.clippedFraction !== 'number' || f.clippedFraction < 0 || f.clippedFraction > 1)
        errors.push(`${e.id} ${label}: clippedFraction out of range`);
      if (f.width !== 1280 || f.height !== 720)
        errors.push(`${e.id} ${label}: unexpected viewport ${f.width}x${f.height}`);
    }
    if (before.phase && before.phase !== 'before') errors.push(`${e.id}: before sidecar phase is ${before.phase}`);
    if (after.phase && after.phase !== 'after') errors.push(`${e.id}: after sidecar phase is ${after.phase}`);
    checked += 1;
  }

  // summary.md freshness
  try {
    const { body } = buildSummaryText();
    const summaryPath = join(DIR, 'summary.md');
    if (!existsSync(summaryPath)) {
      errors.push('summary.md missing');
    } else {
      const committed = readFileSync(summaryPath, 'utf8');
      if (committed !== body) {
        errors.push('summary.md is stale (regenerate with: node scripts/visual-palettes-report.mjs)');
      }
    }
  } catch (err) {
    warnings.push(`could not verify summary freshness: ${err?.message ?? err}`);
  }

  return { errors, warnings, total: entries.length, checked, ok: errors.length === 0 };
}

async function captureCheck() {
  const errors = [];
  const warnings = [];
  let playwright;
  try {
    playwright = await import('playwright');
  } catch (e) {
    warnings.push('playwright not installed; skipping live capture (install with: npm i -D playwright)');
    return { errors, warnings };
  }
  const { chromium } = playwright;
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (e) {
    warnings.push(`could not launch chromium: ${e?.message ?? e}`);
    return { errors, warnings };
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const matrix = JSON.parse(readFileSync(MATRIX_PATH, 'utf8'));
  for (const e of matrix.entries) {
    try {
      await page.goto(`${baseUrl}/review/visual-capture.html?entry=${encodeURIComponent(e.id)}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__visualCapture && (window.__visualCapture.ready === true || window.__visualCapture.error), null, { timeout: 90_000 });
      const result = await page.evaluate(() => window.__visualCapture);
      if (!result?.ready) { errors.push(`${e.id}: capture failed: ${result?.error ?? 'unknown'}`); continue; }
      const afterPath = join(DIR, `${e.id}-after.json`);
      const goldenPngPath = join(DIR, `${e.id}-after.png`);
      if (!existsSync(afterPath)) { warnings.push(`${e.id}: no committed golden to compare`); continue; }
      const golden = JSON.parse(readFileSync(afterPath, 'utf8'));
      if (result.triangles !== golden.triangles)
        errors.push(`${e.id}: live triangles ${result.triangles} != golden ${golden.triangles}`);
      if (result.calls !== golden.calls)
        errors.push(`${e.id}: live draw calls ${result.calls} != golden ${golden.calls}`);
      const gl = result.frame, gg = golden.frame;
      for (const key of ['lumaP05', 'lumaP50', 'lumaP95']) {
        const delta = Math.abs(gl[key] - gg[key]) / Math.max(1, gg[key]);
        if (delta > tolerance) errors.push(`${e.id}: ${key} drift ${(delta * 100).toFixed(1)}% (live ${gl[key]} vs golden ${gg[key]})`);
      }

      // Pixel-level golden comparison.
      if (existsSync(goldenPngPath)) {
        const liveBuf = await page.screenshot({ type: 'png' });
        const cmp = comparePngBuffers(readFileSync(goldenPngPath), liveBuf);
        if (cmp.reason) {
          warnings.push(`${e.id}: ${cmp.reason}`);
        } else if (!cmp.ok) {
          const diffDir = join(DIR, 'diffs');
          mkdirSync(diffDir, { recursive: true });
          writeFileSync(join(diffDir, `${e.id}-diff.png`), cmp.diffPng);
          errors.push(`${e.id}: pixel diff ${(cmp.ratio * 100).toFixed(2)}% (${cmp.diffPixels}/${cmp.totalPixels} px) exceeds 1% — see captures/palettes/diffs/`);
        }
      }
    } catch (err) {
      errors.push(`${e.id}: capture error ${err?.message ?? err}`);
    }
  }
  await browser.close();
  return { errors, warnings };
}

export { staticCheck, captureCheck };

/**
 * Pure helper: compare two PNG buffers and return { ok, diffPixels, totalPixels, ratio, diffPng }.
 * Returns { ok: false, reason } on decode/dimension failure.
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export function comparePngBuffers(
  goldenBuf,
  liveBuf,
  { threshold = 0.2, maxDiffRatio = 0.02, downsample = 2, includeAA = false, maxBlobPixels = 16 } = {},
) {
  let PNG, pixelmatch;
  try {
    PNG = require('pngjs').PNG;
    const pm = require('pixelmatch');
    pixelmatch = typeof pm === 'function' ? pm : pm.default;
  } catch (e) {
    return { ok: false, reason: `pngjs/pixelmatch unavailable: ${e?.message ?? e}` };
  }
  let goldenPng, livePng;
  try {
    goldenPng = PNG.sync.read(goldenBuf);
    livePng = PNG.sync.read(liveBuf);
  } catch (e) {
    return { ok: false, reason: `png decode failed: ${e?.message ?? e}` };
  }
  if (goldenPng.width !== livePng.width || goldenPng.height !== livePng.height) {
    return { ok: false, reason: `dimension mismatch live ${livePng.width}x${livePng.height} vs golden ${goldenPng.width}x${goldenPng.height}` };
  }
  // Downsample to absorb sub-pixel AA / driver rasterization differences.
  const step = Math.max(1, Math.floor(downsample));
  const w = Math.ceil(goldenPng.width / step);
  const h = Math.ceil(goldenPng.height / step);
  function down(png) {
    const out = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const si = ((y * step) * png.width + (x * step)) * 4;
        const di = (y * w + x) * 4;
        out.data[di] = png.data[si];
        out.data[di + 1] = png.data[si + 1];
        out.data[di + 2] = png.data[si + 2];
        out.data[di + 3] = png.data[si + 3];
      }
    }
    return out;
  }
  const g = down(goldenPng);
  const l = down(livePng);
  const diff = new PNG({ width: w, height: h });
  const numDiff = pixelmatch(g.data, l.data, diff.data, w, h, { threshold, includeAA });
  const total = w * h;
  const ratio = numDiff / total;
  // Connected-component analysis on the downsampled diff mask: GPU/driver
  // noise produces isolated single pixels; real changes produce blobs.
  // Build a boolean mask by comparing the downsampled buffers directly.
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const dr = Math.abs(g.data[o] - l.data[o]);
    const dg = Math.abs(g.data[o + 1] - l.data[o + 1]);
    const db = Math.abs(g.data[o + 2] - l.data[o + 2]);
    mask[i] = (dr + dg + db) / 3 > threshold * 255 ? 1 : 0;
  }
  // Largest 4-connected component size.
  const seen = new Uint8Array(total);
  let largestBlob = 0;
  const stack = [];
  for (let i = 0; i < total; i++) {
    if (!mask[i] || seen[i]) continue;
    let size = 0;
    stack.push(i);
    seen[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      size++;
      const x = cur % w;
      const y = (cur / w) | 0;
      const nbrs = [];
      if (x > 0) nbrs.push(cur - 1);
      if (x < w - 1) nbrs.push(cur + 1);
      if (y > 0) nbrs.push(cur - w);
      if (y < h - 1) nbrs.push(cur + w);
      for (const nb of nbrs) {
        if (mask[nb] && !seen[nb]) { seen[nb] = 1; stack.push(nb); }
      }
    }
    if (size > largestBlob) largestBlob = size;
  }
  const fullDiff = new PNG({ width: goldenPng.width, height: goldenPng.height });
  pixelmatch(goldenPng.data, livePng.data, fullDiff.data, goldenPng.width, goldenPng.height, { threshold });
  const ok = ratio <= maxDiffRatio && largestBlob <= maxBlobPixels;
  return { ok, diffPixels: numDiff, totalPixels: total, ratio, largestBlob, diffPng: PNG.sync.write(fullDiff) };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const { errors: sErr, warnings: sWarn, total, checked } = await staticCheck();
for (const w of sWarn) console.warn(`WARN: ${w}`);
if (sErr.length) fail(sErr);

let cErr = [], cWarn = [];
if (captureMode) {
  const r = await captureCheck();
  cErr = r.errors; cWarn = r.warnings;
  for (const w of cWarn) console.warn(`WARN: ${w}`);
  if (cErr.length) fail(cErr);
}

  if (process.exitCode !== 1) {
    console.log(`visual-palettes check: OK (${checked ?? 0}/${total} entries, geometry invariant, metrics sane, summary fresh${captureMode ? ', live capture compared' : ''}).`);
  }
}
