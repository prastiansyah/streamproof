import crypto from 'crypto';
import path from 'path';
import fs from 'fs-extra';
import { BaseFingerprintService, FingerprintResult } from './base-fingerprint.service';

export class AudioFingerprintService extends BaseFingerprintService {
  protected tempDir: string;

  constructor() {
    super();
    this.tempDir = path.join('C:', 'temp', 'streamproof', 'audio');
    fs.ensureDirSync(this.tempDir);
  }

  async generateFingerprint(videoPath: string): Promise<FingerprintResult> {
    try {
      console.log('🎵 Generating audio fingerprint from video file...');
      
      const fileHash = await this.hashVideoFile(videoPath);
      
      console.log('✅ Audio fingerprint generated (file content hash)');
      
      return {
        chromaprint: undefined,
        hash: fileHash,
      };
    } catch (error: any) {
      console.error('❌ Audio fingerprint generation failed:', error.message);
      throw error;
    }
  }

  private async hashVideoFile(videoPath: string): Promise<string> {
    try {
      const buffer = await fs.readFile(videoPath);
      return crypto.createHash('sha256').update(buffer).digest('hex');
    } catch (error: any) {
      throw new Error(`Failed to hash video file: ${error.message}`);
    }
  }

  async cleanup(): Promise<void> {
    console.log('🧹 Cleaning up temp directory...');
    await fs.emptyDir(this.tempDir);
    console.log('✅ Cleanup complete');
  }
}