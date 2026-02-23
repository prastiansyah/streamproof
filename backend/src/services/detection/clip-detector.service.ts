import { YouTubeVideoProcessor } from '../youtube-video-processor.service';
import { FingerprintMatcher } from './fingerprint-matcher.service';
import prisma from '../../config/database';

export interface DetectionResult {
  isMatch: boolean;
  confidence: number;
  clipVideoId: string;
  clipTitle: string;
  matchedStreams: Array<{
    streamId: string;
    streamTitle: string;
    matchCount: number;
    averageSimilarity: number;
    coverage: number;
  }>;
  overallConfidence: number;
  matchedSegments: number;
  processingTime: number;
}

export class ClipDetector {
  private processor: YouTubeVideoProcessor;
  private matcher: FingerprintMatcher;

  constructor() {
    this.processor = new YouTubeVideoProcessor();
    this.matcher = new FingerprintMatcher();
  }

  async detectClip(
    clipUrl: string,
    options: {
      threshold?: number;
      userId?: string;
      accessToken?: string;
    } = {}
  ): Promise<DetectionResult> {
    const startTime = Date.now();
    const threshold = options.threshold || 70;

    console.log(`\n🔍 Starting clip detection...`);
    console.log(`📊 Threshold: ${threshold}%`);

    try {
      console.log('📥 Processing clip video...');
      const clipResult = await this.processor.processVideo(clipUrl, {
        maxDuration: 300,
        interval: 10,
        accessToken: options.accessToken,
      });

      console.log(`✅ Clip processed: ${clipResult.fingerprints.length} fingerprints`);

      console.log('🔍 Fetching database fingerprints...');
      const allDbFingerprints = await prisma.fingerprint.findMany({
        include: {
          stream: {
            select: {
              id: true,
              title: true,
              youtubeVideoId: true,
            },
          },
        },
      });

      console.log(`📊 Database fingerprints: ${allDbFingerprints.length}`);

      const matches = this.matcher.findAllMatches(
        clipResult.fingerprints,
        allDbFingerprints,
        threshold
      );

      console.log(`✅ Found ${matches.length} matches`);

      const analysis = this.matcher.analyzeMatches(matches);

      const matchedStreamTitles = new Map<string, string>();
      for (const [streamId, _data] of analysis.entries()) {
        const stream = await prisma.stream.findUnique({
          where: { id: streamId },
          select: { title: true },
        });
        if (stream) {
          matchedStreamTitles.set(streamId, stream.title || 'Unknown');
        }
      }

      const matchedStreams = Array.from(analysis.values()).map((a: any) => ({
        streamId: a.streamId,
        streamTitle: matchedStreamTitles.get(a.streamId) || 'Unknown',
        matchCount: a.matchCount,
        averageSimilarity: a.averageSimilarity,
        highConfidenceCount: a.highConfidenceCount,
        coverage: (a.matchCount / clipResult.fingerprints.length) * 100,
      }));

      matchedStreams.sort((a, b) => b.coverage - a.coverage);

      const processingTime = Date.now() - startTime;

      const result: DetectionResult = {
        isMatch: matches.length > 0,
        confidence: matchedStreams.length > 0 ? matchedStreams[0].averageSimilarity : 0,
        clipVideoId: clipResult.videoId,
        clipTitle: clipResult.title,
        matchedStreams,
        overallConfidence: matchedStreams.length > 0 ? matchedStreams[0].averageSimilarity : 0,
        matchedSegments: matches.length,
        processingTime,
      };

      if (options.userId && matchedStreams.length > 0) {
        await this.saveDetection(
          options.userId,
          clipResult.videoId,
          clipResult.title,
          result
        );
      }

      return result;

    } catch (error: any) {
      console.error('❌ Detection failed:', error);
      throw error;
    }
  }

  private async saveDetection(
    userId: string,
    clipVideoId: string,
    _clipTitle: string,
    detectionResult: any
  ): Promise<any> {
    try {
      const bestMatch = detectionResult.matchedStreams[0];

      const detection = await prisma.detection.upsert({
        where: {
          youtubeShortsId: clipVideoId,
        },
        update: {
          matchConfidence: detectionResult.overallConfidence,
          status: detectionResult.isMatch ? 'pending_review' : 'dismissed',
          estimatedRevenue: detectionResult.isMatch ? 10.0 : 0,
          detectedAt: new Date(),
        },
        create: {
          userId,
          streamId: bestMatch.streamId,
          youtubeShortsId: clipVideoId,
          youtubeShortsUrl: `https://youtube.com/watch?v=${clipVideoId}`,
          matchConfidence: detectionResult.overallConfidence,
          status: detectionResult.isMatch ? 'pending_review' : 'dismissed',
          estimatedRevenue: detectionResult.isMatch ? 10.0 : 0,
          detectedAt: new Date(),
        },
      });

      console.log('✅ Detection saved to database');
      return detection;

    } catch (error: any) {
      console.error('❌ Error saving detection:', error.message);
      throw error;
    }
  }
}