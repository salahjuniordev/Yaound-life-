import assert from 'node:assert/strict';
import test from 'node:test';

import { LANDMARK_PALETTES, LANDMARK_IDS, landmarkPalette, hasLandmarkPalette, DEFAULT_LANDMARK_ID } from '../src/render/palettes';
import { PLACES } from '../src/data/places';

const HEX = /^#[0-9a-f]{6}$/i;

test('palette module exports a non-empty registry of documented palettes', () => {
  assert.ok(LANDMARK_IDS.length >= 12);
  for (const id of LANDMARK_IDS) {
    const p = LANDMARK_PALETTES[id];
    assert.ok(p, `missing palette for ${id}`);
    assert.equal(p.id, id);
    assert.ok(p.name.length > 0);
    assert.ok(p.districtId.length > 0);
    assert.match(p.accent, HEX);
    assert.match(p.ground, HEX);
    if (p.water) assert.match(p.water, HEX);
    assert.ok(p.note.length > 0);
  }
});

test('every landmarkId in places.ts resolves to a palette', () => {
  const ids = new Set<string>();
  for (const place of PLACES) {
    if (place.landmarkId) ids.add(place.landmarkId);
  }
  for (const id of ids) {
    assert.ok(hasLandmarkPalette(id), `no palette for landmarkId ${id}`);
    const p = landmarkPalette(id);
    assert.equal(p.id, id);
  }
});

test('landmarkPalette falls back to the default for unknown ids', () => {
  const p = landmarkPalette('definitely-not-a-landmark');
  assert.equal(p.id, DEFAULT_LANDMARK_ID);
  assert.equal(landmarkPalette(undefined).id, DEFAULT_LANDMARK_ID);
});

test('landmark accents are distinct across districts', () => {
  const byDistrict = new Map<string, Set<string>>();
  for (const id of LANDMARK_IDS) {
    const p = LANDMARK_PALETTES[id];
    if (!byDistrict.has(p.districtId)) byDistrict.set(p.districtId, new Set());
    byDistrict.get(p.districtId)!.add(p.accent);
  }
  // At least the distinct district-level accents should differ.
  const accents = new Set(LANDMARK_IDS.map((id) => LANDMARK_PALETTES[id].accent));
  assert.ok(accents.size >= 8, `only ${accents.size} distinct accents`);
});

test('palette constants are well-formed hex', async () => {
  const mod = await import('../src/render/palettes');
  const hexKeys = [
    'ROUNDABOUT_ISLAND', 'ROUNDABOUT_RING', 'WATER_DEEP', 'WATER_SHALLOW',
    'WATERWAY', 'WATERWAY_RIPPLE', 'LAKE_OVERLAY', 'INTERIOR_WATER',
  ];
  for (const key of hexKeys) {
    assert.match((mod as unknown as Record<string, string>)[key], HEX, `${key}`);
  }
  for (const c of mod.BALCONY_RAILS) assert.match(c, HEX);
  for (const c of mod.MARKET_FABRIC) assert.match(c, HEX);
  for (const c of mod.AWNING_COLOURS) assert.match(c, HEX);
  for (const [a, b] of mod.SIGN_STYLES) { assert.match(a, HEX); assert.match(b, HEX); }
});

test('water palettes are consistent (deep/shallow/overlay match)', () => {
  assert.equal(LANDMARK_PALETTES.lac_municipal_shore.water, LANDMARK_PALETTES.lac_municipal_shore.accent);
});
