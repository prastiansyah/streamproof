import { SlidingWindowMatcher } from './sliding-window-matcher.service';
import { AudioEventDetector } from './audio-event-detector.service';
import { FingerprintMatcher } from './fingerprint-matcher.service';

export interface EnhancedDetectionResult {
  overallConfidence: number;
  isMatch: boolean;
  methods: {
    slidingWindow: { coverage: number; confidence: number };
    audioEvents: { matchRate: number; confidence: number };
    sequential: { similarity: number };
  };
  recommendedAction: 'AUTO_CLAIM' | 'REVIEW' | 'MONITOR' | 'IGNORE';
}

export class EnhancedDetector {
  private slidingMatcher: SlidingWindowMatcher;
  private audioDetector: AudioEventDetector;
  private baseMatcher: FingerprintMatcher;

  constructor() {
    this.slidingMatcher = new SlidingWindowMatcher();
    this.audioDetector = new AudioEventDetector();
    this.baseMatcher = new FingerprintMatcher();
  }

  /**
   * Run all detection methods and combine results
   */
  async detectWithMultipleMethods(
    clipFingerprints: any[],
    dbFingerprints: any[]
  ): Promise<EnhancedDetectionResult> {
    console.log('\n🔍 Enhanced detection (multiple methods)...\n');

    // Method 1: Sliding window
    console.log('Method 1: Sliding Window...');
    const windowMatches = this.slidingMatcher.findMatchingWindows(
      clipFingerprints,
      dbFingerprints,
      { windowSize: 2, threshold: 70 }
    );
    const windowAnalysis = this.slidingMatcher.analyzeWindowMatches(
      windowMatches,
      clipFingerprints.length * 10
    );

    // Method 2: Audio events
    console.log('Method 2: Audio Events...');
    const clipEvents = this.audioDetector.detectEvents(
      clipFingerprints.map(fp => ({ timestamp: fp.timestampOffset, hash: fp.audioHash }))
    );
    const originalEvents = this.audioDetector.detectEvents(
      dbFingerprints.map(fp => ({ timestamp: fp.timestampOffset, hash: fp.audioHash }))
    );
    const eventMatches = this.audioDetector.matchEvents(clipEvents, originalEvents);

    // Method 3: Sequential (basic)
    console.log('Method 3: Sequential Matching...');
    const sequentialMatches = this.baseMatcher.findAllMatches(
      clipFingerprints,
      dbFingerprints,
      75
    );
    const avgSequential = sequentialMatches.length > 0
      ? sequentialMatches.reduce((sum, m) => sum + m.overallSimilarity, 0) / sequentialMatches.length
      : 0;

    // Combine with weights
    const windowConfidence = windowAnalysis.coverage;
    const eventConfidence = eventMatches.matchRate * 100;
    const sequentialConfidence = avgSequential;

    // Weighted average: sliding 40%, events 35%, sequential 25%
    const overallConfidence = 
      (windowConfidence * 0.40) +
      (eventConfidence * 0.35) +
      (sequentialConfidence * 0.25);

    const isMatch = overallConfidence >= 70;

    // Determine action
    let recommendedAction: 'AUTO_CLAIM' | 'REVIEW' | 'MONITOR' | 'IGNORE';
    if (overallConfidence >= 85) {
      recommendedAction = 'AUTO_CLAIM';
    } else if (overallConfidence >= 70) {
      recommendedAction = 'REVIEW';
    } else if (overallConfidence >= 55) {
      recommendedAction = 'MONITOR';
    } else {
      recommendedAction = 'IGNORE';
    }

    console.log('\n✅ Enhanced detection complete\n');

    return {
      overallConfidence: Math.round(overallConfidence * 100) / 100,
      isMatch,
      methods: {
        slidingWindow: {
          coverage: windowAnalysis.coverage,
          confidence: windowAnalysis.averageConfidence,
        },
        audioEvents: {
          matchRate: eventMatches.matchRate,
          confidence: eventConfidence,
        },
        sequential: {
          similarity: avgSequential,
        },
      },
      recommendedAction,
    };
  }
}