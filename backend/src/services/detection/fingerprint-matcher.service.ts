import { CompleteFingerprintResult } from '../fingerprinting/combined-fingerprint.service';

export interface MatchResult {
  clipFingerprint: CompleteFingerprintResult;
  dbFingerprint: any;
  audioSimilarity: number;
  visualSimilarity: number;
  overallSimilarity: number;
}

export class FingerprintMatcher {
  
  /**
   * Compare two hashes using Hamming distance
   */
  private compareHashes(hash1: string, hash2: string): number {
    if (!hash1 || !hash2) return 0;
    if (hash1 === hash2) return 100;

    let distance = 0;
    const length = Math.min(hash1.length, hash2.length);

    for (let i = 0; i < length; i++) {
      if (hash1[i] !== hash2[i]) {
        distance++;
      }
    }

    const similarity = ((length - distance) / length) * 100;
    return Math.round(similarity * 100) / 100;
  }

  /**
   * Compare two fingerprints (audio + visual)
   */
  compareFingerprints(clipFp: any, dbFp: any): {
    audioSimilarity: number;
    visualSimilarity: number;
    overallSimilarity: number;
  } {
    const audioSimilarity = this.compareHashes(clipFp.audioHash, dbFp.audioHash);
    const visualSimilarity = this.compareHashes(clipFp.visualHash, dbFp.visualHash);
    const overallSimilarity = audioSimilarity * 0.6 + visualSimilarity * 0.4;

    return {
      audioSimilarity,
      visualSimilarity,
      overallSimilarity,
    };
  }

  /**
   * Determine if similarity indicates a match
   */
  isMatch(similarity: number, threshold: number = 75): {
    isMatch: boolean;
    confidence: 'high' | 'medium' | 'low';
  } {
    const isMatch = similarity >= threshold;
    
    let confidence: 'high' | 'medium' | 'low';
    if (similarity >= 90) {
      confidence = 'high';
    } else if (similarity >= 75) {
      confidence = 'medium';
    } else {
      confidence = 'low';
    }

    return { isMatch, confidence };
  }

  /**
   * Find best matching fingerprint from candidates
   */
  findBestMatch(
    clipFp: CompleteFingerprintResult,
    candidates: any[]
  ): MatchResult | null {
    let bestMatch: MatchResult | null = null;
    let highestSimilarity = 0;

    for (const dbFp of candidates) {
      const comparison = this.compareFingerprints(clipFp, dbFp);

      if (comparison.overallSimilarity > highestSimilarity) {
        highestSimilarity = comparison.overallSimilarity;
        bestMatch = {
          clipFingerprint: clipFp,
          dbFingerprint: dbFp,
          audioSimilarity: comparison.audioSimilarity,
          visualSimilarity: comparison.visualSimilarity,
          overallSimilarity: comparison.overallSimilarity,
        };
      }
    }

    return bestMatch;
  }

  /**
   * Find all matches above threshold
   */
  findAllMatches(
    clipFingerprints: CompleteFingerprintResult[],
    dbFingerprints: any[],
    threshold: number = 75
  ): MatchResult[] {
    const matches: MatchResult[] = [];

    console.log(`🔍 Comparing ${clipFingerprints.length} clip fingerprints against ${dbFingerprints.length} database fingerprints...`);

    for (const clipFp of clipFingerprints) {
      for (const dbFp of dbFingerprints) {
        const comparison = this.compareFingerprints(clipFp, dbFp);

        if (comparison.overallSimilarity >= threshold) {
          matches.push({
            clipFingerprint: clipFp,
            dbFingerprint: dbFp,
            audioSimilarity: comparison.audioSimilarity,
            visualSimilarity: comparison.visualSimilarity,
            overallSimilarity: comparison.overallSimilarity,
          });
        }
      }
    }

    console.log(`✅ Found ${matches.length} matches above ${threshold}% threshold`);

    return matches;
  }

  /**
   * Analyze matches by stream
   */
  analyzeMatches(matches: MatchResult[]): Map<string, {
    streamId: string;
    matchCount: number;
    averageSimilarity: number;
    highConfidenceCount: number;
    timestamps: number[];
  }> {
    const byStream = new Map<string, MatchResult[]>();

    for (const match of matches) {
      const streamId = match.dbFingerprint.streamId;
      if (!byStream.has(streamId)) {
        byStream.set(streamId, []);
      }
      byStream.get(streamId)!.push(match);
    }

    const analysis = new Map();

    for (const [streamId, streamMatches] of byStream.entries()) {
      const avgSimilarity = streamMatches.reduce((sum, m) => sum + m.overallSimilarity, 0) / streamMatches.length;
      const highConfidence = streamMatches.filter(m => m.overallSimilarity >= 90).length;
      const timestamps = streamMatches.map(m => m.clipFingerprint.timestampOffset);

      analysis.set(streamId, {
        streamId,
        matchCount: streamMatches.length,
        averageSimilarity: Math.round(avgSimilarity * 100) / 100,
        highConfidenceCount: highConfidence,
        timestamps,
      });
    }

    return analysis;
  }
}