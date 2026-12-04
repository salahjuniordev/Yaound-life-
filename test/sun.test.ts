import test from 'node:test';
import assert from 'node:assert/strict';
import {
  daylight,
  mixHex,
  smoothstep,
  solarPosition,
  YAOUNDE_LATITUDE_DEG,
} from '../src/render/sun.ts';

/**
 * Phase 1 acceptance is a lighting property, so it is pinned by numbers rather
 * than by a screenshot: these are the values the 06:30 / 07:30 / 08:30 captures
 * in review/captures/morning are taken at.
 */

const MINUTES = { '06:30': 390, '07:30': 450, '08:30': 510 } as const;

test('Yaoundé sunrise is around 06:00 at the pack latitude', () => {
  // Latitude 3.85°N, equinox: the sun crosses the horizon at 06:00 solar time.
  const before = solarPosition(355); // 05:55
  const after = solarPosition(365); // 06:05
  assert.ok(before.elevationDeg < 0, `05:55 elevation ${before.elevationDeg}`);
  assert.ok(after.elevationDeg > 0, `06:05 elevation ${after.elevationDeg}`);
  // Near the equator the sun crosses the horizon almost vertically: about
  // 15°/hour x cos(3.85°) ≈ 0.25°/minute, i.e. ~2.5° over these ten minutes.
  assert.ok(Math.abs(after.elevationDeg - before.elevationDeg) < 3);
});

test('07:30 sun is 22° above the horizon and close to due east', () => {
  const sun = solarPosition(MINUTES['07:30']);
  assert.ok(
    Math.abs(sun.elevationDeg - 22.5) < 0.6,
    `07:30 elevation should be ~22.5°, got ${sun.elevationDeg.toFixed(2)}`,
  );
  // Due east is 90°; the sun is slightly south of east at this latitude/date.
  assert.ok(
    Math.abs(sun.azimuthDeg - 91.6) < 0.6,
    `07:30 azimuth should be ~91.6°, got ${sun.azimuthDeg.toFixed(2)}`,
  );
});

test('morning elevation climbs steeply: 06:30 < 07:30 < 08:30', () => {
  const elevations = [
    solarPosition(MINUTES['06:30']).elevationDeg,
    solarPosition(MINUTES['07:30']).elevationDeg,
    solarPosition(MINUTES['08:30']).elevationDeg,
  ];
  assert.ok(elevations[0] > 6 && elevations[0] < 9, `06:30 ${elevations[0]}`);
  assert.ok(elevations[1] > 21 && elevations[1] < 24, `07:30 ${elevations[1]}`);
  assert.ok(elevations[2] > 36 && elevations[2] < 39, `08:30 ${elevations[2]}`);
  for (let i = 1; i < elevations.length; i++) assert.ok(elevations[i] > elevations[i - 1]);
});

test('the sun is east in the morning, west in the afternoon and high at noon', () => {
  const morning = solarPosition(450);
  const noon = solarPosition(720);
  const evening = solarPosition(990);
  assert.ok(morning.direction[0] > 0.9, `morning x should be ~east: ${morning.direction[0]}`);
  assert.ok(evening.direction[0] < -0.9, `evening x should be ~west: ${evening.direction[0]}`);
  assert.ok(noon.elevationDeg > 85, `noon elevation ${noon.elevationDeg}`);
  assert.ok(noon.direction[1] > 0.99);
});

test('the direction vector stays a unit vector through the day', () => {
  for (const minute of [0, 90, 240, 355, 390, 450, 510, 720, 990, 1140, 1200, 1439]) {
    const [x, y, z] = solarPosition(minute).direction;
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9, `minute ${minute}`);
  }
});

test('shadowed surfaces are filled by daylight, not just by the sun', () => {
  const morning = daylight(MINUTES['07:30'], 'clear');
  // The Phase 1 defect: fill was ~0.62 with a darkened colour and a ~7:1
  // sun:fill ratio. Keep the ratio near 2:1 and the fill above 1.0.
  assert.ok(morning.hemisphere.intensity > 1.0, `fill ${morning.hemisphere.intensity}`);
  const ratio = morning.sun.intensity / morning.hemisphere.intensity;
  assert.ok(ratio > 1.4 && ratio < 2.6, `sun:fill ratio ${ratio.toFixed(2)}`);
  // The fill must carry colour (blue sky over warm ground), not fog grey.
  assert.notEqual(morning.hemisphere.sky, morning.hemisphere.ground);
});

test('morning daylight brightens monotonically between 06:30 and 08:30', () => {
  const times = [MINUTES['06:30'], MINUTES['07:30'], MINUTES['08:30']];
  const suns = times.map((minute) => daylight(minute, 'clear').sun.intensity);
  const fills = times.map((minute) => daylight(minute, 'clear').hemisphere.intensity);
  for (let i = 1; i < times.length; i++) {
    assert.ok(suns[i] > suns[i - 1], `sun intensity at ${times[i]}`);
    assert.ok(fills[i] >= fills[i - 1], `fill at ${times[i]}`);
  }
});

test('sun colour warms toward the horizon and cools as it climbs', () => {
  const low = daylight(MINUTES['06:30'], 'clear').sun.color;
  const mid = daylight(MINUTES['07:30'], 'clear').sun.color;
  const high = daylight(720, 'clear').sun.color;
  const warmth = (hex: string) => {
    const value = Number.parseInt(hex.slice(1), 16);
    return ((value >> 16) & 0xff) - (value & 0xff); // red minus blue
  };
  assert.ok(warmth(low) > warmth(mid), `${low} should be warmer than ${mid}`);
  assert.ok(warmth(mid) > warmth(high), `${mid} should be warmer than ${high}`);
});

test('rain scatters the sun and lifts the sky fill', () => {
  const clear = daylight(MINUTES['07:30'], 'clear');
  const rain = daylight(MINUTES['07:30'], 'rain');
  assert.ok(rain.sun.intensity < clear.sun.intensity * 0.5);
  assert.ok(rain.hemisphere.intensity > clear.hemisphere.intensity);
  assert.ok(rain.fog.color !== clear.fog.color);
});

test('night stays dark and does not gain daylight fill', () => {
  const midnight = daylight(0, 'clear');
  assert.ok(midnight.sun.intensity <= 0.10, `night sun ${midnight.sun.intensity}`);
  assert.ok(midnight.hemisphere.intensity <= 0.27, `night fill ${midnight.hemisphere.intensity}`);
  assert.equal(midnight.day, 0);
  assert.ok(solarPosition(0).elevationDeg < -60);
});

test('the model is bounded by Yaoundé latitude rather than a temperate circle', () => {
  // With the latitude constant in play, a 41° sun at 07:30 (the Phase 0 defect)
  // is impossible: it would need a latitude near 27°.
  assert.ok(YAOUNDE_LATITUDE_DEG > 3 && YAOUNDE_LATITUDE_DEG < 4.5);
  const temperate = solarPosition(MINUTES['07:30'], 48.85);
  assert.ok(temperate.elevationDeg < 15, `Paris 07:30 is low: ${temperate.elevationDeg}`);
  assert.ok(solarPosition(MINUTES['07:30']).elevationDeg > temperate.elevationDeg);
});

test('colour mixing helpers stay inside the authored palette', () => {
  assert.equal(mixHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(mixHex('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(smoothstep(0, 1, -1), 0);
  assert.equal(smoothstep(0, 1, 0.5), 0.5);
  assert.equal(smoothstep(0, 1, 2), 1);
});
