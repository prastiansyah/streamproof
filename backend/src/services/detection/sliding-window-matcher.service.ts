import { CompleteFingerprintResult } from '../fingerprinting/combined-fingerprint.service';
import { FingerprintMatcher } from './fingerprint-matcher.service';

export interface WindowMatch {
  clipStartOffset: number;
  clipEndOffset: number;
  originalStreamId: string;
  originalStartOffset: number;
  originalEndOffset: number;
  similarity: number;
  confidence: 'high' | 'medium' | 'low';
}

export class SlidingWindowMatcher {
  private matcher: FingerprintMatcher;

  constructor() {
    this.matcher = new FingerprintMatcher();
  }

  /**
   * Find matching windows between clip and original content
   * Handles jump cuts by matching ANY segment to ANY segment
   */
  findMatchingWindows(
    clipFingerprints: CompleteFingerprintResult[],
    dbFingerprints: any[],
    options: {
      windowSize?: number; // Number of fingerprints per window (default: 3)
      threshold?: number; // Similarity threshold (default: 75%)
      minMatches?: number; // Minimum matches to consider valid (default: 2)
    } = {}
  ): WindowMatch[] {
    const windowSize = options.windowSize || 3;
    const threshold = options.threshold || 75;
    const minMatches = options.minMatches || 2;

    console.log(`🔍 Sliding window matching...`);
    console.log(`   Window size: ${windowSize} fingerprints`);
    console.log(`   Threshold: ${threshold}%`);

    const matches: WindowMatch[] = [];

    // For each possible window in clip
    for (let i = 0; i <= clipFingerprints.length - windowSize; i++) {
      const clipWindow = clipFingerprints.slice(i, i + windowSize);

      // Try to find this window anywhere in database fingerprints
      // Group by stream first
      const byStream = new Map<string, any[]>();
      for (const fp of dbFingerprints) {
        if (!byStream.has(fp.streamId)) {
          byStream.set(fp.streamId, []);
        }
        byStream.get(fp.streamId)!.push(fp);
      }

      // Check each stream
      for (const [streamId, streamFps] of byStream.entries()) {
        // Sliding window through original stream
        for (let j = 0; j <= streamFps.length - windowSize; j++) {
          const originalWindow = streamFps.slice(j, j + windowSize);

          // Compare windows
          const windowSimilarity = this.compareWindows(clipWindow, originalWindow);

          if (windowSimilarity.averageSimilarity >= threshold && 
              windowSimilarity.matchCount >= minMatches) {
            
            const matchInfo = this.matcher.isMatch(windowSimilarity.averageSimilarity);

            matches.push({
              clipStartOffset: clipWindow[0].timestampOffset,
              clipEndOffset: clipWindow[clipWindow.length - 1].timestampOffset,
              originalStreamId: streamId,
              originalStartOffset: originalWindow[0].timestampOffset,
              originalEndOffset: originalWindow[originalWindow.length - 1].timestampOffset,
              similarity: windowSimilarity.averageSimilarity,
              confidence: matchInfo.confidence,
            });
          }
        }
      }
    }

    console.log(`✅ Found ${matches.length} matching windows`);

    return matches;
  }

  /**
   * Compare two windows (sequences of fingerprints)
   */
  private compareWindows(
    clipWindow: CompleteFingerprintResult[],
    originalWindow: any[]
  ): {
    matchCount: number;
    averageSimilarity: number;
  } {
    let totalSimilarity = 0;
    let matchCount = 0;

    for (let i = 0; i < clipWindow.length; i++) {
      const clipFp = clipWindow[i];
      const originalFp = originalWindow[i];

      const similarity = this.matcher.compareFingerprints(clipFp, originalFp);

      if (similarity.overallSimilarity >= 70) {
        matchCount++;
      }
      totalSimilarity += similarity.overallSimilarity;
    }

    const averageSimilarity = totalSimilarity / clipWindow.length;

    return {
      matchCount,
      averageSimilarity: Math.round(averageSimilarity * 100) / 100,
    };
  }

  /**
   * Analyze windows to determine coverage and confidence
   */
  analyzeWindowMatches(
    matches: WindowMatch[],
    totalClipDuration: number
  ): {
    coverage: number; // Percentage of clip that matches
    totalMatchedSeconds: number;
    averageConfidence: number;
    matchedStreams: Map<string, {
      matchCount: number;
      coverage: number;
      avgSimilarity: number;
    }>;
  } {
    // Calculate coverage
    const matchedOffsets = new Set<number>();
    for (const match of matches) {
      for (let offset = match.clipStartOffset; offset <= match.clipEndOffset; offset += 10) {
        matchedOffsets.add(offset);
      }
    }

    const totalMatchedSeconds = matchedOffsets.size * 10;
    const coverage = (totalMatchedSeconds / totalClipDuration) * 100;

    // Group by stream
    const byStream = new Map<string, WindowMatch[]>();
    for (const match of matches) {
      if (!byStream.has(match.originalStreamId)) {
        byStream.set(match.originalStreamId, []);
      }
      byStream.get(match.originalStreamId)!.push(match);
    }

    const matchedStreams = new Map();
    for (const [streamId, streamMatches] of byStream.entries()) {
      const avgSimilarity = streamMatches.reduce((sum, m) => sum + m.similarity, 0) / streamMatches.length;
      const streamCoverage = (streamMatches.length * 30) / totalClipDuration * 100; // Approx

      matchedStreams.set(streamId, {
        matchCount: streamMatches.length,
        coverage: Math.round(streamCoverage * 100) / 100,
        avgSimilarity: Math.round(avgSimilarity * 100) / 100,
      });
    }

    const averageConfidence = matches.reduce((sum, m) => sum + m.similarity, 0) / matches.length;

    return {
      coverage: Math.round(coverage * 100) / 100,
      totalMatchedSeconds,
      averageConfidence: Math.round(averageConfidence * 100) / 100,
      matchedStreams,
    };
  }
}