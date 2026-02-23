export interface ContentAnalysis {
  totalDuration: number;
  originalContentDuration: number;
  originalContentRatio: number;
  contentBreakdown: {
    original: number;
    broll: number;
    transitions: number;
    unknown: number;
  };
  verdict: {
    isClip: boolean;
    confidence: 'high' | 'medium' | 'low' | 'none';
    reason: string;
    legalStanding: 'CLEAR_VIOLATION' | 'GRAY_AREA' | 'FAIR_USE' | 'TRANSFORMATIVE';
    recommendation: 'AUTO_CLAIM' | 'REVIEW_CLAIM' | 'MANUAL_REVIEW' | 'LEGAL_CONSULT' | 'MONITOR' | 'IGNORE';
  };
}

export class ContentAnalyzer {
  
  /**
   * Analyze content composition and authenticity
   */
  analyzeContent(
    clipFingerprints: any[],
    matchedSegments: any[]
  ): ContentAnalysis {
    const totalDuration = clipFingerprints.length * 10; // Each fingerprint = 10s
    
    // Calculate original content duration
    const matchedOffsets = new Set<number>();
    for (const match of matchedSegments) {
      matchedOffsets.add(match.clipTimestamp);
    }
    
    const originalContentDuration = matchedOffsets.size * 10;
    const originalContentRatio = originalContentDuration / totalDuration;
    
    // Classify segments
    let originalCount = 0;
    let brollCount = 0;
    let transitionCount = 0;
    let unknownCount = 0;
    
    for (const fp of clipFingerprints) {
      const isMatched = matchedOffsets.has(fp.timestampOffset);
      
      if (isMatched) {
        originalCount++;
      } else {
        // Heuristic: assume short gaps are transitions, longer are B-roll
        unknownCount++;
      }
    }
    
    // Determine verdict
    const verdict = this.determineVerdict(originalContentRatio, {
      original: originalCount,
      broll: brollCount,
      transitions: transitionCount,
      unknown: unknownCount,
    });
    
    return {
      totalDuration,
      originalContentDuration,
      originalContentRatio: Math.round(originalContentRatio * 100) / 100,
      contentBreakdown: {
        original: originalCount * 10,
        broll: brollCount * 10,
        transitions: transitionCount * 10,
        unknown: unknownCount * 10,
      },
      verdict,
    };
  }
  
  /**
   * Determine legal standing and recommendation
   */
  private determineVerdict(
    originalRatio: number,
    breakdown: any
  ): ContentAnalysis['verdict'] {
    
    // High original content (>70%)
    if (originalRatio > 0.70) {
      return {
        isClip: true,
        confidence: 'high',
        reason: 'Majority of content is original (>70%)',
        legalStanding: 'CLEAR_VIOLATION',
        recommendation: 'AUTO_CLAIM',
      };
    }
    
    // Medium-high original content (50-70%)
    if (originalRatio > 0.50) {
      const brollRatio = breakdown.broll / (breakdown.original + breakdown.broll + breakdown.transitions + breakdown.unknown);
      
      if (brollRatio < 0.30) {
        return {
          isClip: true,
          confidence: 'medium',
          reason: 'Significant original content (50-70%) with minimal edits',
          legalStanding: 'CLEAR_VIOLATION',
          recommendation: 'REVIEW_CLAIM',
        };
      } else {
        return {
          isClip: true,
          confidence: 'low',
          reason: 'Mixed content with substantial editing (30%+ B-roll)',
          legalStanding: 'GRAY_AREA',
          recommendation: 'MANUAL_REVIEW',
        };
      }
    }
    
    // Medium original content (30-50%)
    if (originalRatio > 0.30) {
      return {
        isClip: false,
        confidence: 'low',
        reason: 'Partial content reuse (30-50%), possibly transformative',
        legalStanding: 'GRAY_AREA',
        recommendation: 'LEGAL_CONSULT',
      };
    }
    
    // Low original content (<30%)
    return {
      isClip: false,
      confidence: 'none',
      reason: 'Minimal original content (<30%), likely fair use or transformative',
      legalStanding: 'FAIR_USE',
      recommendation: 'IGNORE',
    };
  }
}