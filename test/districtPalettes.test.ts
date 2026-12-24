import assert from 'node:assert/strict';
import test from 'node:test';

import { ZONES } from '../src/data/districts.ts';
import {
  DISTRICT_PALETTES,
  paletteForDistrict,
  sampleDistrictPalette,
} from '../src/render/districtPalettes.ts';

const HEX = /^#[0-9a-f]{6}$/i;

test('every stable district id has a provisional façade palette', () => {
  for (const zone of ZONES) {
    const pal = DISTRICT_PALETTES[zone.id];
    assert.ok(pal, `${zone.id} palette missing`);
    assert.equal(pal.status, 'provisional', `${zone.id} must stay provisional until reviewer sign-off`);
    for (const list of [pal.walls, pal.trims, pal.roofs, pal.accents]) {
      assert.ok(list.length >= 3, `${zone.id} needs at least three colours per role`);
      for (const color of list) assert.match(color, HEX, `${zone.id} colour ${color}`);
    }
    assert.ok(pal.signs.length >= 4);
    for (const [bg, ink] of pal.signs) {
      assert.match(bg, HEX);
      assert.match(ink, HEX);
    }
  }
});

test('district palette sampling is deterministic and varies per building', () => {
  const first = sampleDistrictPalette('nlongkak', 'osm-a1');
  const second = sampleDistrictPalette('nlongkak', 'osm-a1');
  assert.deepEqual(first, second);
  const samples = new Set<string>();
  for (let i = 0; i < 24; i++) {
    const sample = sampleDistrictPalette('nlongkak', `osm-b${i}`);
    assert.ok(sample);
    samples.add(sample.wall);
  }
  assert.ok(samples.size >= 3, 'a street needs more than one wall colour');
});

test('district palettes differ between districts and stay finite for every building', () => {
  const firstDistrictWalls = JSON.stringify(sampleDistrictPalette('bastos', 'osm-a1')?.wall);
  const secondDistrictWalls = JSON.stringify(sampleDistrictPalette('mokolo', 'osm-a1')?.wall);
  assert.notEqual(firstDistrictWalls, secondDistrictWalls);
  for (const zone of ZONES) {
    for (let i = 0; i < 12; i++) {
      const sample = sampleDistrictPalette(zone.id, `osm-${zone.id}-${i}`);
      assert.ok(sample);
      assert.match(sample.wall, HEX);
      assert.match(sample.roof, HEX);
      assert.match(sample.trim, HEX);
      assert.match(sample.accent, HEX);
    }
  }
});

test('unknown districts fall back safely without changing pack colours', () => {
  assert.equal(paletteForDistrict('not_a_district'), null);
  assert.equal(paletteForDistrict(undefined), null);
  assert.equal(paletteForDistrict('toString'), null);
  assert.equal(sampleDistrictPalette('not_a_district', 'osm-a1'), null);
});
