#!/usr/bin/env node
/**
 * Drive the morning matrix captures through a running visual-capture harness.
 *
 * The repo has no local Chromium in the chat workspace, so this script is a
 * thin runner for a Playwright `page` that the caller supplies — it is used from
 * the chat's cloud browser, not from CI. It navigates the harness once per
 * entry, waits for `window.__visualCapture.ready`, screenshots the page and
 * writes the sidecar next to the PNG.
 *
 * Usage from preview_playwright:
 *   const { runMorningCaptures } = await import('/workspace/.../scripts/capture-morning.mjs')
 *   await runMorningCaptures(page, { baseUrl, outDir, phase: 'before', ids: [...] })
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const READY_TIMEOUT_MS = 90_000;

async function captureEntry(page, { baseUrl, outDir, phase, id, viewport }) {
  await page.setViewportSize({ width: viewport[0], height: viewport[1] });
  await page.goto(`${baseUrl}/review/visual-capture.html?entry=${encodeURIComponent(id)}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForFunction(
    () => {
      const capture = window.__visualCapture;
      return Boolean(capture && (capture.ready === true || capture.error));
    },
    null,
    { timeout: READY_TIMEOUT_MS },
  );
  const result = await page.evaluate(() => window.__visualCapture);
  if (!result?.ready) throw new Error(`${id}: capture failed: ${result?.error ?? 'unknown error'}`);

  const file = join(outDir, `${id}-${phase}.png`);
  await page.screenshot({ path: file, type: 'png' });
  const sidecar = {
    ...result,
    phase,
    capturedAt: new Date().toISOString(),
    captureMethod: `chat cloud browser (preview_playwright), ${viewport[0]}x${viewport[1]}, dpr 1`,
  };
  const sidecarPath = join(outDir, `${id}-${phase}.json`);
  await writeFile(sidecarPath, `${JSON.stringify(sidecar, null, 2)}\n`);
  return { id, file, sidecarPath, result };
}

/**
 * Capture every entry id for one phase, in small batches so a single browser
 * call stays inside its time limit.
 */
export async function runMorningCaptures(page, { baseUrl, outDir, phase, ids, viewport = [1280, 720] }) {
  await mkdir(outDir, { recursive: true });
  const done = [];
  for (const id of ids) {
    const captured = await captureEntry(page, { baseUrl, outDir, phase, id, viewport });
    done.push({
      id,
      triangles: captured.result.triangles,
      calls: captured.result.calls,
      frame: captured.result.frame,
    });
  }
  return done;
}
