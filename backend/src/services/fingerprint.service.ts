import crypto from 'crypto';

export class FingerprintService {
  /**
   * Generate audio fingerprint hash
   * In production: use actual audio analysis (e.g., chromaprint)
   * For demo: use timestamp-based hash
   */
  generateAudioHash(streamId: string, timestampOffset: number, seed?: string): string {
    const data = `${streamId}-audio-${timestampOffset}-${seed || 'default'}`;
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate visual fingerprint hash
   * In production: use frame analysis (e.g., perceptual hashing)
   * For demo: use timestamp-based hash
   */
  generateVisualHash(streamId: string, timestampOffset: number, seed?: string): string {
    const data = `${streamId}-visual-${timestampOffset}-${seed || 'default'}`;
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Generate combined fingerprint
   */
  generateFingerprint(
    streamId: string,
    timestampOffset: number,
    seed?: string
  ): {
    audioHash: string;
    visualHash: string;
    combinedHash: string;
  } {
    const audioHash = this.generateAudioHash(streamId, timestampOffset, seed);
    const visualHash = this.generateVisualHash(streamId, timestampOffset, seed);
    const combinedHash = crypto
      .createHash('sha256')
      .update(audioHash + visualHash)
      .digest('hex');

    return {
      audioHash,
      visualHash,
      combinedHash,
    };
  }

  /**
   * Generate fingerprints for a duration (every 10 seconds)
   */
  generateBatchFingerprints(
    streamId: string,
    durationSeconds: number,
    intervalSeconds: number = 10
  ): Array<{
    timestampOffset: number;
    audioHash: string;
    visualHash: string;
  }> {
    const fingerprints = [];
    
    for (let offset = 0; offset < durationSeconds; offset += intervalSeconds) {
      const { audioHash, visualHash } = this.generateFingerprint(streamId, offset);
      
      fingerprints.push({
        timestampOffset: offset,
        audioHash,
        visualHash,
      });
    }

    console.log(`📊 Generated ${fingerprints.length} fingerprints for ${durationSeconds}s stream`);

    return fingerprints;
  }

  /**
   * Compare two fingerprints for similarity
   * Returns similarity percentage (0-100)
   */
  compareFingerprints(hash1: string, hash2: string): number {
    if (hash1 === hash2) return 100;

    // Hamming distance for demo
    let matches = 0;
    const length = Math.min(hash1.length, hash2.length);

    for (let i = 0; i < length; i++) {
      if (hash1[i] === hash2[i]) matches++;
    }

    return (matches / length) * 100;
  }
}