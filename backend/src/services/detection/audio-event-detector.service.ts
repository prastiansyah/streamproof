export interface AudioEvent {
  timestamp: number;
  type: 'loud' | 'sudden_change' | 'silence' | 'distinctive';
  confidence: number;
  fingerprint?: string;
}

export class AudioEventDetector {
  
  /**
   * Detect distinctive audio events
   * (Simplified - production would use real audio analysis)
   */
  detectEvents(
    audioFingerprints: { timestamp: number; hash: string }[]
  ): AudioEvent[] {
    const events: AudioEvent[] = [];

    for (let i = 0; i < audioFingerprints.length; i++) {
      const current = audioFingerprints[i];
      const prev = i > 0 ? audioFingerprints[i - 1] : null;

      // Detect sudden changes (simplified)
      if (prev) {
        const similarity = this.compareHashes(current.hash, prev.hash);
        
        if (similarity < 50) {
          // Sudden change detected
          events.push({
            timestamp: current.timestamp,
            type: 'sudden_change',
            confidence: 100 - similarity,
            fingerprint: current.hash,
          });
        }
      }

      // Mark as distinctive event (every fingerprint is potentially distinctive)
      events.push({
        timestamp: current.timestamp,
        type: 'distinctive',
        confidence: 80,
        fingerprint: current.hash,
      });
    }

    return events;
  }

  /**
   * Match events between clip and original
   */
  matchEvents(
    clipEvents: AudioEvent[],
    originalEvents: AudioEvent[]
  ): {
    matchCount: number;
    matchRate: number;
    matches: { clipTimestamp: number; originalTimestamp: number; similarity: number }[];
  } {
    const matches: { clipTimestamp: number; originalTimestamp: number; similarity: number }[] = [];

    for (const clipEvent of clipEvents) {
      if (!clipEvent.fingerprint) continue;

      for (const originalEvent of originalEvents) {
        if (!originalEvent.fingerprint) continue;

        const similarity = this.compareHashes(clipEvent.fingerprint, originalEvent.fingerprint);

        if (similarity >= 70) {
          matches.push({
            clipTimestamp: clipEvent.timestamp,
            originalTimestamp: originalEvent.timestamp,
            similarity,
          });
        }
      }
    }

    const matchRate = clipEvents.length > 0 ? matches.length / clipEvents.length : 0;

    return {
      matchCount: matches.length,
      matchRate: Math.round(matchRate * 100) / 100,
      matches,
    };
  }

  private compareHashes(hash1: string, hash2: string): number {
    if (hash1 === hash2) return 100;

    let distance = 0;
    for (let i = 0; i < Math.min(hash1.length, hash2.length); i++) {
      if (hash1[i] !== hash2[i]) distance++;
    }

    return ((hash1.length - distance) / hash1.length) * 100;
  }
}