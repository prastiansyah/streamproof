import { ContentAnalyzer, ContentAnalysis } from './content-analyzer.service';
import { AudioTheftDetector, AudioTheftAnalysis } from './audio-theft-detector.service';

export interface SmartVerdict {
  // Detection results
  isClip: boolean;
  overallConfidence: number;
  
  // Content analysis
  contentAnalysis: ContentAnalysis;
  audioTheftAnalysis: AudioTheftAnalysis;
  
  // Final recommendation
  finalVerdict: {
    action: 'AUTO_CLAIM' | 'REVIEW_CLAIM' | 'MANUAL_REVIEW' | 'LEGAL_CONSULT' | 'MONITOR' | 'IGNORE';
    legalStanding: 'CLEAR_VIOLATION' | 'GRAY_AREA' | 'FAIR_USE' | 'TRANSFORMATIVE' | 'UNCLEAR';
    confidence: number;
    reasoning: string[];
  };
}

export class SmartVerdictEngine {
  private contentAnalyzer: ContentAnalyzer;
  private audioTheftDetector: AudioTheftDetector;
  
  constructor() {
    this.contentAnalyzer = new ContentAnalyzer();
    this.audioTheftDetector = new AudioTheftDetector();
  }
  
  /**
   * Generate comprehensive smart verdict
   */
  generateVerdict(
    clipFingerprints: any[],
    matches: any[],
    detectionConfidence: number
  ): SmartVerdict {
    
    console.log('🧠 Generating smart verdict...\n');
    
    // Analyze content composition
    const contentAnalysis = this.contentAnalyzer.analyzeContent(
      clipFingerprints,
      matches
    );
    
    // Count audio vs visual matches
    const audioMatches = matches.filter(m => m.audioSimilarity >= 75).length;
    const visualMatches = matches.filter(m => m.visualSimilarity >= 75).length;
    
    // Analyze audio theft
    const audioTheftAnalysis = this.audioTheftDetector.analyzeAudioTheft(
      audioMatches,
      visualMatches,
      clipFingerprints.length
    );
    
    // Determine final verdict
    const finalVerdict = this.determineFinalVerdict(
      contentAnalysis,
      audioTheftAnalysis,
      detectionConfidence
    );
    
    console.log('✅ Smart verdict generated\n');
    
    return {
      isClip: contentAnalysis.verdict.isClip || audioTheftAnalysis.verdict.isTheft,
      overallConfidence: detectionConfidence,
      contentAnalysis,
      audioTheftAnalysis,
      finalVerdict,
    };
  }
  
  private determineFinalVerdict(
    content: ContentAnalysis,
    audioTheft: AudioTheftAnalysis,
    detectionConfidence: number
  ): SmartVerdict['finalVerdict'] {
    
    const reasoning: string[] = [];
    
    // Priority 1: Audio+Visual theft
    if (audioTheft.theftType === 'AUDIO_AND_VISUAL' && detectionConfidence >= 85) {
      reasoning.push('Standard clip detected (audio + visual match)');
      reasoning.push(`Original content ratio: ${(content.originalContentRatio * 100).toFixed(0)}%`);
      reasoning.push(`Detection confidence: ${detectionConfidence.toFixed(0)}%`);
      
      return {
        action: 'AUTO_CLAIM',
        legalStanding: 'CLEAR_VIOLATION',
        confidence: detectionConfidence,
        reasoning,
      };
    }
    
    // Priority 2: Audio-only theft
    if (audioTheft.theftType === 'AUDIO_ONLY') {
      reasoning.push('Audio theft detected (voice/commentary reused)');
      reasoning.push(`Audio match ratio: ${(audioTheft.audioMatchRatio * 100).toFixed(0)}%`);
      reasoning.push('Visual content different - may be transformative use');
      
      return {
        action: 'LEGAL_CONSULT',
        legalStanding: 'GRAY_AREA',
        confidence: audioTheft.confidence,
        reasoning,
      };
    }
    
    // Priority 3: High original content
    if (content.originalContentRatio > 0.70 && detectionConfidence >= 75) {
      reasoning.push(`High original content ratio (${(content.originalContentRatio * 100).toFixed(0)}%)`);
      reasoning.push(`Detection confidence: ${detectionConfidence.toFixed(0)}%`);
      
      return {
        action: 'REVIEW_CLAIM',
        legalStanding: 'CLEAR_VIOLATION',
        confidence: detectionConfidence,
        reasoning,
      };
    }
    
    // Priority 4: Medium original content
    if (content.originalContentRatio > 0.50) {
      reasoning.push(`Medium original content (${(content.originalContentRatio * 100).toFixed(0)}%)`);
      reasoning.push('Substantial editing detected');
      reasoning.push('Manual review recommended');
      
      return {
        action: 'MANUAL_REVIEW',
        legalStanding: 'GRAY_AREA',
        confidence: detectionConfidence,
        reasoning,
      };
    }
    
    // Priority 5: Low original content (transformative)
    if (content.originalContentRatio > 0.30) {
      reasoning.push('Partial content reuse detected');
      reasoning.push('May be transformative use');
      reasoning.push('Legal consultation recommended');
      
      return {
        action: 'LEGAL_CONSULT',
        legalStanding: 'TRANSFORMATIVE',
        confidence: detectionConfidence,
        reasoning,
      };
    }
    
    // Default: Minimal content
    reasoning.push('Minimal original content detected');
    reasoning.push('Likely fair use or coincidental similarity');
    
    return {
      action: 'IGNORE',
      legalStanding: 'FAIR_USE',
      confidence: detectionConfidence,
      reasoning,
    };
  }
}