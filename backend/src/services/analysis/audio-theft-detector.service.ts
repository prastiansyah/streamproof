export interface AudioTheftAnalysis {
  theftType: 'AUDIO_AND_VISUAL' | 'AUDIO_ONLY' | 'VISUAL_ONLY' | 'NONE';
  audioMatchRatio: number;
  visualMatchRatio: number;
  confidence: number;
  verdict: {
    isTheft: boolean;
    severity: 'HIGH' | 'MEDIUM' | 'LOW' | 'NONE';
    reason: string;
    legalStanding: 'CLEAR_VIOLATION' | 'GRAY_AREA' | 'FAIR_USE' | 'UNCLEAR';
    recommendation: 'AUTO_CLAIM' | 'MANUAL_REVIEW' | 'LEGAL_CONSULT' | 'MONITOR' | 'IGNORE';
  };
}

export class AudioTheftDetector {
  
  /**
   * Detect audio-only theft (voice/commentary reuse)
   */
  analyzeAudioTheft(
    audioMatches: number,
    visualMatches: number,
    totalSegments: number
  ): AudioTheftAnalysis {
    
    const audioMatchRatio = audioMatches / totalSegments;
    const visualMatchRatio = visualMatches / totalSegments;
    
    // Determine theft type
    let theftType: AudioTheftAnalysis['theftType'];
    
    if (audioMatchRatio > 0.70 && visualMatchRatio > 0.70) {
      theftType = 'AUDIO_AND_VISUAL';
    } else if (audioMatchRatio > 0.70 && visualMatchRatio < 0.30) {
      theftType = 'AUDIO_ONLY';
    } else if (audioMatchRatio < 0.30 && visualMatchRatio > 0.70) {
      theftType = 'VISUAL_ONLY';
    } else {
      theftType = 'NONE';
    }
    
    // Calculate confidence
    const confidence = Math.max(audioMatchRatio, visualMatchRatio) * 100;
    
    // Determine verdict
    const verdict = this.determineAudioTheftVerdict(
      theftType,
      audioMatchRatio,
      visualMatchRatio
    );
    
    return {
      theftType,
      audioMatchRatio: Math.round(audioMatchRatio * 100) / 100,
      visualMatchRatio: Math.round(visualMatchRatio * 100) / 100,
      confidence: Math.round(confidence * 100) / 100,
      verdict,
    };
  }
  
  private determineAudioTheftVerdict(
    theftType: string,
    audioRatio: number,
    _visualRatio: number
  ): AudioTheftAnalysis['verdict'] {
    
    // Standard clip (both match)
    if (theftType === 'AUDIO_AND_VISUAL') {
      return {
        isTheft: true,
        severity: 'HIGH',
        reason: 'Both audio and visual content stolen',
        legalStanding: 'CLEAR_VIOLATION',
        recommendation: 'AUTO_CLAIM',
      };
    }
    
    // Audio-only theft
    if (theftType === 'AUDIO_ONLY') {
      if (audioRatio > 0.80) {
        return {
          isTheft: true,
          severity: 'HIGH',
          reason: 'Your audio/commentary used with different visuals',
          legalStanding: 'GRAY_AREA',
          recommendation: 'LEGAL_CONSULT',
        };
      } else {
        return {
          isTheft: true,
          severity: 'MEDIUM',
          reason: 'Significant audio overlap with different visuals',
          legalStanding: 'UNCLEAR',
          recommendation: 'MANUAL_REVIEW',
        };
      }
    }
    
    // Visual-only theft (rare)
    if (theftType === 'VISUAL_ONLY') {
      return {
        isTheft: true,
        severity: 'MEDIUM',
        reason: 'Visual content reused with different audio',
        legalStanding: 'GRAY_AREA',
        recommendation: 'MANUAL_REVIEW',
      };
    }
    
    // No theft
    return {
      isTheft: false,
      severity: 'NONE',
      reason: 'Minimal content overlap',
      legalStanding: 'FAIR_USE',
      recommendation: 'IGNORE',
    };
  }
}