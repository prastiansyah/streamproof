import { AudioFingerprintService } from './audio-fingerprint.service';
import { VisualFingerprintService } from './visual-fingerprint.service';
import path from 'path';
import fs from 'fs-extra';

export interface CompleteFingerprintResult {
  streamId: string;
  timestampOffset: number;
  audioHash: string;
  visualHash: string;
  combinedHash: string;
}

export class CombinedFingerprintService {
  private audioService: AudioFingerprintService;
  private visualService: VisualFingerprintService;
  private tempDir: string;

  constructor() {
    this.audioService = new AudioFingerprintService();
    this.visualService = new VisualFingerprintService();
    this.tempDir = path.join('C:', 'temp', 'streamproof', 'combined');
    fs.ensureDirSync(this.tempDir);
  }

  async generateCompleteFingerprint(
    videoPath: string,
    streamId: string,
    timestampOffset: number
  ): Promise<CompleteFingerprintResult> {
    try {
      console.log(`\n🔍 Generating fingerprints for offset ${timestampOffset}s...`);

      // Generate both audio and visual fingerprints in parallel
      const [audioResult, visualResult] = await Promise.all([
        this.audioService.generateFingerprint(videoPath),
        this.visualService.generateFingerprint(videoPath),
      ]);

      // Use chromaprint if available, otherwise fall back to SHA-256
      const audioHash = audioResult.chromaprint || audioResult.hash;
      const visualHash = visualResult.perceptualHash || visualResult.hash;

      // Combine hashes
      const combinedHash = this.combineHashes(audioHash, visualHash);

      console.log('✅ Complete fingerprint generated');

      return {
        streamId,
        timestampOffset,
        audioHash,
        visualHash,
        combinedHash,
      };
    } catch (error: any) {
      console.error('❌ Complete fingerprint generation failed:', error.message);
      throw error;
    }
  }

  private combineHashes(audioHash: string, visualHash: string): string {
    const combined = `${audioHash}:${visualHash}`;
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(combined).digest('hex');
  }

  async cleanup(): Promise<void> {
    await this.audioService.cleanup();
    await this.visualService.cleanup();
    await fs.emptyDir(this.tempDir);
  }
}