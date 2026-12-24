/**
 * Provisional district façade palettes for the geographic renderer (graphics
 * Phase 2A).
 *
 * Renderer-only. These palettes change vertex colours in the existing merged
 * building meshes; they do not touch world packs, manifests, building IDs or
 * saves. Colours are sampled deterministically per building so a street keeps
 * variation instead of one flat district colour.
 *
 * Source status is `provisional` for every district until named reviewer
 * references exist (Phase 5). The colour ranges are plausible painted concrete,
 * render, corrugated metal and warm/cool trim, not claims of cultural accuracy.
 */
import type { DistrictId } from '../sim/types';
import { hashString } from '../world/buildings';

export type PaletteStatus = 'provisional' | 'reviewer-confirmed';

export interface DistrictPalette {
  status: PaletteStatus;
  /** Painted wall base colours, sampled per building. */
  walls: string[];
  /** Window frames, cornices, door surrounds and parapet caps. */
  trims: string[];
  /** Roof sheet / slab colours. */
  roofs: string[];
  /** Awnings, shop accents and rail paint. */
  accents: string[];
  /** Shop-board background/lettering pairs, sampled per building. */
  signs: [string, string][];
}

const SIGN_SET: [string, string][] = [
  ['#f1e4c8', '#4a2f1d'],
  ['#1f4f5c', '#f4ecd8'],
  ['#8a2f2c', '#f7e9cf'],
  ['#d9a12f', '#2c2418'],
  ['#2d3c2c', '#f0e4c4'],
  ['#e8e3d6', '#8a2f2c'],
];

function palette(
  status: PaletteStatus,
  walls: string[],
  trims: string[],
  roofs: string[],
  accents: string[],
  signs: [string, string][] = SIGN_SET,
): DistrictPalette {
  return { status, walls, trims, roofs, accents, signs };
}

export const DISTRICT_PALETTES: Record<DistrictId, DistrictPalette> = {
  nlongkak: palette(
    'provisional',
    ['#c8bca8', '#b8a88f', '#d2c7b4', '#a99b86', '#c47d5c', '#93a7b0', '#d8d0c0', '#bfae93'],
    ['#ece4d4', '#d8cdb8', '#9a8a74'],
    ['#8a4a34', '#6e665c', '#7d4634', '#5b6068', '#96795a'],
    ['#c0403a', '#2a7a55', '#d49228', '#3568a0'],
  ),
  mvog_mbi: palette(
    'provisional',
    ['#c8b69c', '#b7a184', '#d4c4a8', '#a88f73', '#c98a64', '#9fae96', '#d6cbb5', '#bba98a'],
    ['#ece1cc', '#d6c6ac', '#95826a'],
    ['#915038', '#75604a', '#8a4a30', '#62605a', '#9a7a55'],
    ['#b9632f', '#3f7b50', '#c9922f', '#406a8a'],
  ),
  mokolo: palette(
    'provisional',
    ['#cab89e', '#b9a488', '#d6c8ae', '#ab9278', '#c47c58', '#9aa7a4', '#d8cdb8', '#bea586'],
    ['#f0e5d0', '#dac9ae', '#9a8468'],
    ['#8f4c33', '#6d6458', '#7f4431', '#596068', '#a07e58'],
    ['#c0403a', '#d49228', '#2a7a55', '#8a4890'],
  ),
  bastos: palette(
    'provisional',
    ['#d8d0c0', '#c9bca6', '#e0d8c8', '#b9aa92', '#cdb79c', '#aeb8b0', '#e2d8c4'],
    ['#f4eee0', '#e4dac6', '#a3947e'],
    ['#7c4a38', '#5e6168', '#8a4e3a', '#6f6a5e', '#a58b68'],
    ['#7a3a34', '#3d6a58', '#b78a3c', '#3e6080'],
  ),
  ngoa_ekelle: palette(
    'provisional',
    ['#cfc3ae', '#bca98f', '#dcd1bc', '#ad9c83', '#c88662', '#9db0ad', '#d9cfba', '#c2ad8e'],
    ['#f2e8d4', '#decfb6', '#9d8b72'],
    ['#8b4c36', '#69675f', '#7e4a34', '#586168', '#9c805e'],
    ['#b0463c', '#2f7460', '#c9912f', '#3c6a9a'],
  ),
  boulevard: palette(
    'provisional',
    ['#d4ccbd', '#c4b8a4', '#ddd5c6', '#b6a78f', '#c9b193', '#a9b6b4', '#dfd5c0'],
    ['#f4ecdc', '#e2d7c2', '#a09078'],
    ['#844834', '#626062', '#7c4636', '#545c66', '#9a7e5c'],
    ['#a33d36', '#2f6f56', '#c18f30', '#39658f'],
  ),
  lac_municipal: palette(
    'provisional',
    ['#d2cbbd', '#c2b7a4', '#dcd4c4', '#b4a78f', '#c7b39c', '#aab6b2', '#dcd3c0'],
    ['#f2eadc', '#e0d6c4', '#9f917b'],
    ['#83503c', '#65666a', '#7e4c3a', '#5a6470', '#9b8766'],
    ['#9f453a', '#3a735e', '#ba8d3c', '#3d6c96'],
  ),
  mvan: palette(
    'provisional',
    ['#bdb3a2', '#a99c88', '#c8bca6', '#9b8e7a', '#b88a6a', '#8f9fa4', '#c9c0b0', '#b0a084'],
    ['#e4dccb', '#cfc3af', '#8f806c'],
    ['#8a523c', '#686660', '#7c523e', '#5a626c', '#92785a'],
    ['#b04a38', '#3f7350', '#b78f3a', '#3d6488'],
  ),
  mont_febe: palette(
    'provisional',
    ['#d6cfc0', '#c6bba7', '#ded7c8', '#b7ab95', '#c9b49a', '#afb8ae', '#dfd6c3'],
    ['#f1e9da', '#dfd5c2', '#9e917c'],
    ['#7e4c3a', '#606268', '#874e3a', '#6a665a', '#9c8362'],
    ['#83443a', '#3d6b58', '#b28c40', '#45698a'],
  ),
};

function pick<T>(items: readonly T[], key: string): T {
  return items[hashString(key) % items.length];
}

export function paletteForDistrict(districtId: string | undefined): DistrictPalette | null {
  if (!districtId) return null;
  if (!Object.prototype.hasOwnProperty.call(DISTRICT_PALETTES, districtId)) return null;
  return DISTRICT_PALETTES[districtId as DistrictId];
}

export interface SampledBuildingPalette {
  wall: string;
  trim: string;
  roof: string;
  accent: string;
  sign: [string, string];
}

/**
 * Deterministic per-building sample from a district palette. Returns null for
 * unknown districts so callers keep the pack's original vertex colours.
 */
export function sampleDistrictPalette(
  districtId: string | undefined,
  buildingId: string,
): SampledBuildingPalette | null {
  const pal = paletteForDistrict(districtId);
  if (!pal) return null;
  return {
    wall: pick(pal.walls, `${buildingId}:wall`),
    trim: pick(pal.trims, `${buildingId}:trim`),
    roof: pick(pal.roofs, `${buildingId}:roof`),
    accent: pick(pal.accents, `${buildingId}:accent`),
    sign: pick(pal.signs, `${buildingId}:sign`),
  };
}
