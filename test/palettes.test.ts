import assert from 'node:assert/strict';
import test from 'node:test';

import * as mod from '../src/render/palettes';

const HEX = /^#[0-9a-f]{6}$/i;

test('palette constants are well-formed hex', () => {
  const hexKeys = [
    'ROUNDABOUT_ISLAND', 'ROUNDABOUT_RING', 'WATER_DEEP', 'WATER_SHALLOW',
    'WATERWAY', 'WATERWAY_RIPPLE', 'LAKE_OVERLAY', 'INTERIOR_WATER',
  ] as const;
  for (const key of hexKeys) {
    assert.match((mod as unknown as Record<string, string>)[key], HEX, `${key}`);
  }
  for (const c of mod.BALCONY_RAILS) assert.match(c, HEX);
  for (const c of mod.MARKET_FABRIC) assert.match(c, HEX);
  for (const c of mod.AWNING_COLOURS) assert.match(c, HEX);
  for (const [a, b] of mod.SIGN_STYLES) { assert.match(a, HEX); assert.match(b, HEX); }
});

test('water palettes are consistent (deep/overlay/interior match)', () => {
  assert.equal(mod.WATER_DEEP, mod.LAKE_OVERLAY);
  assert.equal(mod.WATER_DEEP, mod.INTERIOR_WATER);
});

test('balcony rails and market fabric provide enough variety', () => {
  assert.ok(mod.BALCONY_RAILS.length >= 3);
  assert.ok(mod.MARKET_FABRIC.length >= 4);
  assert.ok(mod.AWNING_COLOURS.length >= 4);
  assert.ok(mod.SIGN_STYLES.length >= 4);
  assert.ok(new Set(mod.BALCONY_RAILS).size === mod.BALCONY_RAILS.length);
  assert.ok(new Set(mod.MARKET_FABRIC).size === mod.MARKET_FABRIC.length);
});

test('roundabout island and ring differ', () => {
  assert.notEqual(mod.ROUNDABOUT_ISLAND, mod.ROUNDABOUT_RING);
});
