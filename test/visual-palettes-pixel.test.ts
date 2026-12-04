import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';

function runCheck(code: string): any {
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out.trim());
}

const helper = `
import { PNG } from 'pngjs';
import { comparePngBuffers } from './scripts/visual-palettes-check.mjs';
function makePng(color, w=8, h=8) {
  const png = new PNG({ width: w, height: h });
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const i=(y*w+x)*4;
    png.data[i]=color[0]; png.data[i+1]=color[1]; png.data[i+2]=color[2]; png.data[i+3]=255;
  }
  return PNG.sync.write(png);
}
`;

test('comparePngBuffers: identical images pass', () => {
  const code = helper + `
    const a = makePng([100,150,200]);
    const r = comparePngBuffers(a, a);
    console.log(JSON.stringify({ ok: r.ok, diff: r.diffPixels }));
  `;
  const r = runCheck(code);
  assert.equal(r.ok, true);
  assert.equal(r.diff, 0);
});

test('comparePngBuffers: large difference fails', () => {
  const code = helper + `
    const a = makePng([0,0,0]);
    const b = makePng([255,255,255]);
    const r = comparePngBuffers(a, b);
    console.log(JSON.stringify({ ok: r.ok, diff: r.diffPixels }));
  `;
  const r = runCheck(code);
  assert.equal(r.ok, false);
  assert.ok(r.diff > 0);
});

test('comparePngBuffers: dimension mismatch fails', () => {
  const code = helper + `
    const a = makePng([0,0,0], 8, 8);
    const b = makePng([0,0,0], 4, 4);
    const r = comparePngBuffers(a, b);
    console.log(JSON.stringify({ ok: r.ok, reason: r.reason }));
  `;
  const r = runCheck(code);
  assert.equal(r.ok, false);
  assert.match(r.reason, /dimension mismatch/);
});

test('comparePngBuffers: returns diffPng buffer on failure', () => {
  const code = helper + `
    const a = makePng([0,0,0]);
    const b = makePng([255,255,255]);
    const r = comparePngBuffers(a, b);
    console.log(JSON.stringify({ hasDiff: Buffer.isBuffer(r.diffPng) }));
  `;
  const r = runCheck(code);
  assert.equal(r.hasDiff, true);
});