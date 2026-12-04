/**
 * Solar and daylight model for Yaoundé.
 *
 * Phase 1 replaces the placeholder "sun on a circle through the camera" with a
 * latitude-based solar position and a sky-fill term that scales with the sun's
 * height. Three defects motivated it, all measured from the Phase 0 captures:
 *
 * 1. Elevation. The old model put the sun at `angle = minute / 1440 * 2π - π/2`
 *    which is a 24-hour circle that reaches the zenith at 12:00 and sits on the
 *    horizon at 06:00/18:00 only for an observer on the equator with a
 *    declination of 0 *and* a horizontal axis that ignored the +z offset. At
 *    07:30 it produced ~41° elevation, so the world was lit as if it were
 *    mid-morning in a temperate city. Yaoundé (≈3.85°N) is different: the sun
 *    rises at ≈06:00, is only ≈7.5° high at 06:30, ≈22.5° at 07:30 and ≈37.4°
 *    at 08:30, and climbs to a near-zenith noon. At this latitude the morning
 *    elevation at 07:30 stays inside 20.1°–23.2° all year, so a fixed model
 *    declination is honest to ±1.6°.
 *
 * 2. Fill. Only the hemisphere light lit a surface facing away from the sun,
 *    and its intensity (0.26 + day * 0.52) was small against a sun of
 *    0.12 + day * 0.95 while its colour was the darkened fog colour. Under
 *    `MeshLambertMaterial` and ACES tone mapping that left shadowed façades at
 *    a few percent of display luminance — near-black, no material colour.
 *
 * 3. Warmth. The sun stayed `#fff2dd` for most of the day and the only dawn
 *    tint was a minute-based band around 05:50/17:40, so 07:30 was lit with the
 *    colour of noon.
 *
 * The model keeps the game's contract: it is a *pure function of the clock and
 * the weather*. Nothing here reads the world, the player, packs or saves, so a
 * renderer change cannot move an NPC, a collider, a spawn or a `landmarkId`.
 *
 * Coordinates: game `+x` is east and game `+z` is south (see
 * `WorldTransform`/`projectedToGame`, where `z = -(north - origin.north)`), so a
 * compass bearing `a` from north maps to `(sin a, 0, -cos a)`.
 */

/** Yaoundé, Cameroon. The packs are built around lon 11.51, lat 3.878. */
export const YAOUNDE_LATITUDE_DEG = 3.85;

/**
 * The game has a clock but no calendar, so one morning is modelled rather than
 * a season. Declination 0° (equinox) is the neutral choice: at 3.85°N the sun's
 * elevation at 07:30 varies only between 20.1° (June solstice) and 23.2°
 * (December solstice), i.e. ±1.6° around this model.
 */
export const YAOUNDE_MODEL_DECLINATION_DEG = 0;

const DEG = Math.PI / 180;

function clamp(value: number, low: number, high: number): number {
  return value < low ? low : value > high ? high : value;
}

/** Hermite smoothstep on [edge0, edge1]; 0 below, 1 above. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function rgbToHex(rgb: [number, number, number]): string {
  const channel = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${channel(rgb[0])}${channel(rgb[1])}${channel(rgb[2])}`;
}

/**
 * Mix two authored sRGB colours. These are art-directed colours, not physical
 * radiances, so mixing in the authored space is what keeps the palette stable;
 * `three` converts the result to linear-sRGB when the colour is set.
 */
export function mixHex(from: string, to: string, amount: number): string {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  const t = clamp(amount, 0, 1);
  return rgbToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

export interface SolarPosition {
  /** Degrees above the horizon; negative at night. */
  elevationDeg: number;
  /** Compass bearing of the sun, degrees clockwise from north. */
  azimuthDeg: number;
  /** Unit vector pointing at the sun in game axes (+x east, +y up, +z south). */
  direction: readonly [number, number, number];
}

/**
 * Solar position for a minute of the game day.
 *
 * Standard low-precision solar position: hour angle 15°/hour from solar noon,
 * elevation from the spherical law of cosines, azimuth from the same triangle.
 * Solar time is the game clock, so there is no equation of time or longitude
 * correction — the model is an approximation, and is documented as one.
 */
export function solarPosition(
  minute: number,
  latitudeDeg = YAOUNDE_LATITUDE_DEG,
  declinationDeg = YAOUNDE_MODEL_DECLINATION_DEG,
): SolarPosition {
  const lat = latitudeDeg * DEG;
  const dec = declinationDeg * DEG;
  const minutes = ((minute % 1440) + 1440) % 1440;
  const hourAngle = ((minutes / 60 - 12) * 15) * DEG;
  const sinElevation = clamp(
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle),
    -1,
    1,
  );
  const elevation = Math.asin(sinElevation);
  // atan2 form returns the azimuth measured from south; +180 makes it a
  // compass bearing. At 3.85°N the equinox 07:30 sun lands at ~91.6° (due east).
  const azimuth =
    (Math.atan2(
      Math.sin(hourAngle),
      Math.cos(hourAngle) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat),
    ) /
      DEG +
      180 +
      360) %
    360;
  const azimuthRad = azimuth * DEG;
  const horizontal = Math.cos(elevation);
  return {
    elevationDeg: elevation / DEG,
    azimuthDeg: azimuth,
    direction: [
      horizontal * Math.sin(azimuthRad),
      Math.sin(elevation),
      -horizontal * Math.cos(azimuthRad),
    ],
  };
}

/** Authored sky palette: night, full day, and the warm horizon of low sun. */
const SKY_TOP = { night: '#0b1026', day: '#4a90d9', dusk: '#e08a4a' };
const SKY_BOTTOM = { night: '#1a1f33', day: '#cfe3f0', dusk: '#e8a878' };
/** Rain advects the same palette toward these greys. */
const RAIN_TOP = '#39424e';
const RAIN_BOTTOM = '#5a6570';
/**
 * Sky fill for surfaces the sun cannot reach. This is deliberately brighter and
 * more saturated than the fog colour so a shadowed façade keeps its material
 * hue instead of collapsing to the fog grey.
 */
const AMBIENT_SKY = { night: '#1b2438', day: '#bcd7ee', dusk: '#e6c2a0' };
/** Warm bounce from the red laterite ground of the city. */
const AMBIENT_GROUND = { night: '#141210', day: '#6b5f4c', dusk: '#4a3f31' };
const SUN_LOW = '#ffab63';
const SUN_MID = '#ffd9a6';
const SUN_HIGH = '#fff4e4';

export interface Daylight {
  minute: number;
  rain: boolean;
  cloud: boolean;
  elevationDeg: number;
  azimuthDeg: number;
  /** Unit vector toward the sun in game axes. */
  direction: readonly [number, number, number];
  /** 0 at night, 1 in full daylight; drives sky blend and fill intensity. */
  day: number;
  /** 1 when the sun is on the horizon, 0 once it is 16° up. */
  dusk: number;
  sun: { color: string; intensity: number };
  hemisphere: { sky: string; ground: string; intensity: number };
  sky: { top: string; bottom: string; sunColor: string };
  fog: DaylightFog;
  /** 0..1 wet-surface factor (1 when raining). */
  wetness: number;
  /** 0..1 puddle coverage factor. */
  puddles: number;
  /** Whether a lightning flash is active this minute. */
  lightning: boolean;
  /** 0..1 lightning flash intensity. */
  lightningIntensity: number;
}

export interface DaylightFog {
  color: string;
  /** 0..1 density hint for the fog ramp (weather + time-of-day). */
  density: number;
  near: number;
  far: number;
}

/**
 * Daylight state for the clock and weather the renderer reads.
 *
 * Intensities are `three` light intensities (used directly as irradiance by the
 * Lambert BRDF, which divides by π). The sun:fill ratio is held near 2:1 at
 * 07:30 instead of the previous ≈7:1, which is what restores shadow detail
 * without flattening the light direction.
 */
export function daylight(minute: number, weather: string): Daylight {
  const rain = weather === 'rain';
  const cloud = weather === 'cloud';
  const overcast = rain || cloud;
  const sun = solarPosition(minute);
  const sinElevation = Math.sin(sun.elevationDeg * DEG);

  // Day blend for the sky gradient: fully dark a few degrees below the
  // horizon, full day by ~25°.
  const day = smoothstep(-0.08, 0.42, sinElevation);
  // Skylight fills the scene earlier than the gradient saturates: at 06:30 the
  // sun is only 7.5° up but the whole sky is already bright, which is why a
  // dawn frame lit only by the sun reads as crushed. This ramp reaches full
  // skylight at ~14° elevation, so it changes dawn and not the 07:30+ frames.
  const ambientDay = smoothstep(-0.12, 0.24, sinElevation);
  // Warm horizon light peaks near the horizon and fades both at night and in
  // full day, so nights stay cool rather than dusk-tinted.
  const dusk = smoothstep(-0.05, 0.10, sinElevation) * (1 - smoothstep(0.15, 0.35, sinElevation));

  const skyTop = mixHex(mixHex(SKY_TOP.night, SKY_TOP.day, day), SKY_TOP.dusk, dusk * 0.35);
  const skyBottom = mixHex(
    mixHex(SKY_BOTTOM.night, SKY_BOTTOM.day, day),
    SKY_BOTTOM.dusk,
    dusk * 0.55,
  );
  let ambientSky = mixHex(
    mixHex(AMBIENT_SKY.night, AMBIENT_SKY.day, ambientDay),
    AMBIENT_SKY.dusk,
    dusk * 0.5,
  );
  const ambientGround = mixHex(
    mixHex(AMBIENT_GROUND.night, AMBIENT_GROUND.day, ambientDay),
    AMBIENT_GROUND.dusk,
    dusk * 0.35,
  );

  // Sun colour warms as it approaches the horizon; below the horizon the sun
  // light stands in for cool moonlight rather than a warm dawn tint.
  const sunColor =
    sinElevation < 0
      ? '#b8c8e0'
      : sinElevation < 0.25
        ? mixHex(SUN_LOW, SUN_MID, smoothstep(0.02, 0.25, sinElevation))
        : mixHex(SUN_MID, SUN_HIGH, smoothstep(0.25, 0.65, sinElevation));

  // Ramp from the night/moon floor at the horizon to full tropical sun by
  // ~33° (the 08:30 elevation). Starting the ramp below the horizon keeps the
  // first half hour after sunrise from being darker than the old model was.
  // The night floor (0.08) is cool moonlight, not darkness.
  let sunIntensity = 0.08 + 2.27 * smoothstep(-0.06, 0.5, sinElevation);
  let hemisphereIntensity = 0.26 + 0.78 * ambientDay;
  let top = skyTop;
  let bottom = skyBottom;

  if (rain) {
    // Overcast: the sun is scattered away and the sky fill grows a little.
    top = mixHex(skyTop, RAIN_TOP, 0.55);
    bottom = mixHex(skyBottom, RAIN_BOTTOM, 0.55);
    ambientSky = mixHex(ambientSky, '#8d99a5', 0.45);
    sunIntensity *= 0.42;
    hemisphereIntensity *= 1.12;
  } else if (cloud) {
    // Overcast (non-rain): softer grey grading, modestly reduced sun.
    top = mixHex(skyTop, '#6b7480', 0.35);
    bottom = mixHex(skyBottom, '#8a929c', 0.35);
    ambientSky = mixHex(ambientSky, '#9aa4af', 0.25);
    sunIntensity *= 0.72;
    hemisphereIntensity *= 1.05;
  }

  // Fog ramp: denser at low elevation (morning/evening) and in wet weather.
  const fogDensity = clamp(
    0.006 + (1 - ambientDay) * 0.014 + (rain ? 0.032 : cloud ? 0.018 : 0),
    0.004,
    0.08,
  );
  const fogNear = rain ? 35 : cloud ? 48 : 60;
  const fogFar = rain ? 180 : cloud ? 220 : 260;

  // Wet surfaces / puddles grow with rain; cloud leaves a light damp sheen.
  const wetness = rain ? 1 : cloud ? 0.35 : 0;
  const puddles = wetness;

  // Occasional lightning during rain (deterministic per minute for testability).
  const lightningHash = Math.abs(Math.sin(minute * 97.13 + 0.37) * 43758.5453) % 1;
  const lightning = rain && lightningHash > 0.97;
  const lightningIntensity = lightning ? 0.6 + lightningHash * 0.4 : 0;

  return {
    minute,
    rain,
    cloud,
    elevationDeg: sun.elevationDeg,
    azimuthDeg: sun.azimuthDeg,
    direction: sun.direction,
    day,
    dusk,
    sun: { color: rain ? mixHex(sunColor, '#dfe6ec', 0.5) : cloud ? mixHex(sunColor, '#cfd6de', 0.25) : sunColor, intensity: sunIntensity },
    hemisphere: { sky: ambientSky, ground: ambientGround, intensity: hemisphereIntensity },
    sky: { top, bottom, sunColor },
    fog: { color: bottom, density: fogDensity, near: fogNear, far: fogFar },
    wetness,
    puddles,
    lightning,
    lightningIntensity,
  };
}
