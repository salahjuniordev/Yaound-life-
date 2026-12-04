import type { QualityTier } from './controls';

export type CrowdLod = 'full' | 'simple' | 'impostor';

export interface LodDistances {
  full: number;
  simple: number;
  impostor: number;
}

export const LOD_DISTANCES: Record<QualityTier, LodDistances> = {
  low: { full: 14, simple: 38, impostor: 124 },
  mid: { full: 20, simple: 56, impostor: 168 },
  high: { full: 28, simple: 78, impostor: 220 },
};

export function crowdLodFor(distance: number, quality: QualityTier): CrowdLod {
  const d = LOD_DISTANCES[quality] ?? LOD_DISTANCES.mid;
  if (!Number.isFinite(distance) || distance <= 0) return 'full';
  if (distance <= d.full) return 'full';
  if (distance <= d.simple) return 'simple';
  return 'impostor';
}
