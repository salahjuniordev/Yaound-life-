export declare function staticCheck(): Promise<{ errors: string[]; warnings: string[]; total: number; checked: number; ok: boolean }>;
export declare function captureCheck(): Promise<{ errors: string[]; warnings: string[] }>;
export declare function comparePngBuffers(
  goldenBuf: Buffer,
  liveBuf: Buffer,
  options?: { threshold?: number; maxDiffRatio?: number; downsample?: number; includeAA?: boolean },
): { ok: boolean; diffPixels?: number; totalPixels?: number; ratio?: number; largestBlob?: number; diffPng?: Buffer; reason?: string };
