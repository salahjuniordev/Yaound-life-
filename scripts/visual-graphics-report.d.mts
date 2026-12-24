export interface GraphicsCaptureSidecar {
  ready: boolean;
  renderer: string;
  triangles: number;
  calls: number;
  tier: string;
  pack: { id: string; worldVersion: string; contentHash: string | null };
  camera: { eye: [number, number, number]; target: [number, number, number]; fov: number };
  frame: {
    lumaP05: number;
    lumaP50: number;
    lumaP95: number;
    crushedFraction: number;
    clippedFraction: number;
    width: number;
    height: number;
  };
  entry?: { id: string; game: { x: number; z: number } };
  phase?: string;
}

export interface GraphicsSummaryRow {
  entry: { id: string; quality: string; pack: string; view: string };
  before: GraphicsCaptureSidecar;
  after: GraphicsCaptureSidecar;
  diff: number;
}

export function buildGraphicsSummary(): {
  body: string;
  missing: number;
  callsChanged: number;
  cameraChanged: number;
  viewportWrong: number;
  rows: GraphicsSummaryRow[];
};
