export interface FingerprintResult {
  chromaprint?: string;
  perceptualHash?: string;
  hash: string;
}

export abstract class BaseFingerprintService {
  protected tempDir?: string;
  
  abstract generateFingerprint(videoPath: string): Promise<FingerprintResult>;
  abstract cleanup(): Promise<void>;
}